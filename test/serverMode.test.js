import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import test from "node:test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

async function availablePort() {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = server.address().port;
  await new Promise((resolveClose, reject) => server.close((error) => error ? reject(error) : resolveClose()));
  return port;
}

async function startIsolatedServer(t, args, { autoStart = false } = {}) {
  const directory = mkdtempSync(join(root, ".api-only-test-"));
  const source = join(directory, "src");
  mkdirSync(source);
  cpSync(join(root, "src", "backend"), join(source, "backend"), { recursive: true });
  cpSync(join(root, "src", "app.js"), join(source, "app.js"));
  cpSync(join(root, "src", "server.js"), join(source, "server.js"));
  cpSync(join(root, "src", "autoSync.js"), join(source, "autoSync.js"));
  const requestsPath = join(directory, "requests.txt");
  const preload = join(directory, "mock-pandascore.mjs");
  writeFileSync(preload, `
    import axios from "axios";
    import { appendFileSync } from "node:fs";
    axios.defaults.adapter = async (config) => {
      appendFileSync(process.env.TEST_REQUEST_LOG, config.url + "\\n");
      const data = config.url === "/csgo/matches/running"
        ? [{ id: 987, status: "running", begin_at: "2026-01-01T00:00:00Z", opponents: [] }]
        : [];
      return { data, status: 200, statusText: "OK", headers: {}, config };
    };
  `);
  const port = await availablePort();
  const children = [];
  let output = "";
  function startProcess(file, processArgs = []) {
    const process = spawn(globalThis.process.execPath, ["--import", pathToFileURL(preload).href, join(source, file), ...processArgs], {
      cwd: directory,
      env: { ...globalThis.process.env, PORT: String(port), PANDASCORE_TOKEN: "test-token", TEST_REQUEST_LOG: requestsPath },
      stdio: ["ignore", "pipe", "pipe"],
    });
    process.stdout.on("data", (chunk) => { output += chunk; });
    process.stderr.on("data", (chunk) => { output += chunk; });
    children.push(process);
    return process;
  }
  const child = startProcess("server.js", args);
  if (autoStart) startProcess("autoSync.js");
  t.after(async () => {
    for (const process of children) {
      if (process.exitCode === null && process.signalCode === null) {
        process.kill();
        await once(process, "exit");
      }
    }
    rmSync(directory, { recursive: true, force: true });
  });
  const baseUrl = `http://127.0.0.1:${port}`;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (child.exitCode !== null || child.signalCode !== null) throw new Error(`Server exited: ${output}`);
    try {
      const response = await fetch(`${baseUrl}/videogames`);
      if (response.ok) return {
        baseUrl, requestsPath, getOutput: () => output,
        startAutoSync: () => startProcess("autoSync.js"),
        children,
      };
    } catch {
      await new Promise((resolveWait) => setTimeout(resolveWait, 50));
    }
  }
  throw new Error(`Server did not start: ${output}`);
}

function requests(path) {
  return existsSync(path) ? readFileSync(path, "utf8").trim().split("\n").filter(Boolean) : [];
}

test("API-only mode skips scheduled requests but permits manual synchronization", async (t) => {
  const { baseUrl, requestsPath, getOutput } = await startIsolatedServer(t, ["--no-scheduler"]);
  await new Promise((resolveWait) => setTimeout(resolveWait, 500));
  assert.match(getOutput(), /Automatic schedulers are disabled/);
  assert.deepEqual(requests(requestsPath), []);

  const activate = await fetch(`${baseUrl}/videogames/cs-go`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ isActive: true }),
  });

  assert.equal(activate.status, 200);
  const started = await fetch(`${baseUrl}/api/match-syncs`, { method: "POST" });
  assert.equal(started.status, 202);
  let log;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    log = await (await fetch(`${baseUrl}/api/match-syncs`)).json();
    if (!log.active) break;
    await new Promise((resolveWait) => setTimeout(resolveWait, 50));
  }
  assert.equal(log.data[0].status, "success");
  assert.deepEqual(requests(requestsPath), ["/csgo/matches/past"]);
});

test("separate autosync updates the API live cache in the shared database", async (t) => {
  const { baseUrl, startAutoSync, requestsPath, getOutput } = await startIsolatedServer(t, ["--no-scheduler"]);
  const before = await (await fetch(`${baseUrl}/api/csgo/live-scores`)).json();
  assert.deepEqual(before.matches, []);
  const worker = startAutoSync();
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (worker.exitCode !== null) throw new Error(`AutoSync exited: ${getOutput()}`);
    const snapshot = await (await fetch(`${baseUrl}/api/csgo/live-scores`)).json();
    if (snapshot.matches.some((match) => match.matchId === 987)) {
      assert.ok(snapshot.updatedAt);
      assert.ok(requests(requestsPath).includes("/csgo/matches/running"));
      return;
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 50));
  }
  assert.fail(`Separate AutoSync did not update the API: ${getOutput()}`);
});

test("API and AutoSync can initialize a fresh database concurrently", async (t) => {
  const { baseUrl, children, getOutput } = await startIsolatedServer(t, ["--no-scheduler"], { autoStart: true });
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (children.some((child) => child.exitCode !== null)) throw new Error(`Process exited: ${getOutput()}`);
    const snapshot = await (await fetch(`${baseUrl}/api/csgo/live-scores`)).json();
    if (snapshot.matches.some((match) => match.matchId === 987)) return;
    await new Promise((resolveWait) => setTimeout(resolveWait, 50));
  }
  assert.fail(`Concurrent startup did not complete: ${getOutput()}`);
});

test("normal server mode still starts both schedulers", async (t) => {
  const { requestsPath } = await startIsolatedServer(t, []);
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const calls = requests(requestsPath);
    if (calls.includes("/csgo/matches/running") && calls.includes("/valorant/matches/running")) return;
    await new Promise((resolveWait) => setTimeout(resolveWait, 50));
  }
  assert.fail(`Scheduled requests were not observed: ${requests(requestsPath).join(", ")}`);
});
