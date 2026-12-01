import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import axios from "axios";
import express from "express";
import { createDatabase } from "../src/backend/db/database.js";
import { createTeamLogosRouter } from "../src/backend/routes/teamLogos.js";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
  "base64",
);

async function setup(t, options = {}) {
  const directory = mkdtempSync(join(tmpdir(), "copagg-logos-"));
  const path = join(directory, "test.sqlite");
  let db = createDatabase(path);
  const app = express();
  if (options.middleware) app.use(options.middleware);
  app.use("/api/team-logos", createTeamLogosRouter({ getDb: () => db, download: options.download }));
  const server = app.listen(0);
  await once(server, "listening");
  t.after(async () => {
    server.close();
    await once(server, "close");
    db.close();
    rmSync(directory, { recursive: true, force: true });
  });
  return {
    get db() { return db; },
    reopen() { db.close(); db = createDatabase(path); },
    url: `http://127.0.0.1:${server.address().port}/api/team-logos`,
  };
}

test("downloads once per variant and serves persisted bytes after reopening and source changes", async (t) => {
  const calls = [];
  t.mock.method(axios, "get", async (url, options) => {
    calls.push({ url, options });
    return { data: png };
  });
  const context = await setup(t);
  context.db.prepare("INSERT INTO teams (id, name, image_url, dark_mode_image_url) VALUES (1, 'A', ?, ?)")
    .run("https://cdn-api.pandascore.co/a.png", "https://cdn-api.pandascore.co/dark.png");

  const first = await fetch(`${context.url}/1/normal`);
  assert.equal(first.status, 200);
  assert.equal(first.headers.get("content-type"), "image/png");
  assert.equal(first.headers.get("x-content-type-options"), "nosniff");
  assert.deepEqual(Buffer.from(await first.arrayBuffer()), png);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.maxRedirects, 0);
  assert.equal(calls[0].options.maxContentLength, 2 * 1024 * 1024);
  assert.equal(calls[0].options.timeout, 5000);
  assert.equal(calls[0].options.headers.Authorization, undefined);

  context.db.prepare("UPDATE teams SET image_url = ? WHERE id = 1").run("https://cdn-api.pandascore.co/new.png");
  context.reopen();
  const again = await fetch(`${context.url}/1/normal`);
  assert.deepEqual(Buffer.from(await again.arrayBuffer()), png);
  assert.equal(calls.length, 1);
  assert.equal((await fetch(`${context.url}/1/dark`)).status, 200);
  assert.equal(calls.length, 2);
  assert.equal(context.db.prepare("SELECT COUNT(*) AS count FROM team_logos").get().count, 2);
});

test("coalesces concurrent requests for the same logo", async (t) => {
  let count = 0;
  let downloads = 0;
  let release;
  let receivedBoth;
  const both = new Promise((resolve) => { receivedBoth = resolve; });
  const gate = new Promise((resolve) => { release = resolve; });
  const context = await setup(t, {
    middleware(request, response, next) {
      count += 1;
      if (count === 2) receivedBoth();
      next();
    },
    async download() { downloads += 1; await gate; return { content: png, contentType: "image/png" }; },
  });
  context.db.exec("INSERT INTO teams (id, name, image_url) VALUES (1, 'A', 'https://cdn-api.pandascore.co/a.png')");
  const first = fetch(`${context.url}/1/normal`);
  const second = fetch(`${context.url}/1/normal`);
  await both;
  release();
  const responses = await Promise.all([first, second]);
  assert.deepEqual(responses.map((response) => response.status), [200, 200]);
  assert.equal(downloads, 1);
  assert.equal(context.db.prepare("SELECT COUNT(*) AS count FROM team_logos").get().count, 1);
});

test("reports failures without caching them and retries on a later request", async (t) => {
  let calls = 0;
  const log = t.mock.method(console, "error", () => {});
  const context = await setup(t, {
    download() {
      calls += 1;
      if (calls === 1) throw new Error("offline");
      return { content: png, contentType: "image/png" };
    },
  });
  context.db.exec("INSERT INTO teams (id, name, image_url) VALUES (1, 'A', 'https://cdn-api.pandascore.co/a.png')");
  const failed = await fetch(`${context.url}/1/normal`);
  assert.equal(failed.status, 502);
  assert.equal(failed.headers.get("cache-control"), "no-store");
  assert.equal(context.db.prepare("SELECT COUNT(*) AS count FROM team_logos").get().count, 0);
  assert.equal(log.mock.callCount(), 1);
  assert.equal((await fetch(`${context.url}/1/normal`)).status, 200);
  assert.equal(calls, 2);
  assert.equal((await fetch(`${context.url}/1/dark`)).status, 404);
  assert.equal((await fetch(`${context.url}/2/normal`)).status, 404);
  assert.equal((await fetch(`${context.url}/invalid/normal`)).status, 400);
});

test("rejects untrusted URLs, invalid images, and oversized downloads", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  const get = t.mock.method(axios, "get", async () => ({ data: Buffer.from("not an image") }));
  const context = await setup(t);
  const insert = context.db.prepare("INSERT INTO teams (id, name, image_url) VALUES (?, 'A', ?)");
  insert.run(1, "http://cdn-api.pandascore.co/a.png");
  insert.run(2, "https://cdn-api.pandascore.co.example.com/a.png");
  insert.run(3, "https://cdn-api.pandascore.co/a.png");
  insert.run(4, "https://cdn-api.pandascore.co/b.png");
  for (const id of [1, 2, 3]) {
    assert.equal((await fetch(`${context.url}/${id}/normal`)).status, 502);
  }
  assert.equal(get.mock.callCount(), 1);
  get.mock.mockImplementation(async () => ({ data: Buffer.alloc(2 * 1024 * 1024 + 1) }));
  assert.equal((await fetch(`${context.url}/4/normal`)).status, 502);
  assert.equal(context.db.prepare("SELECT COUNT(*) AS count FROM team_logos").get().count, 0);
  assert.equal(log.mock.callCount(), 4);
});
