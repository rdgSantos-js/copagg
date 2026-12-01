import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import axios from "axios";
import express from "express";
import { createDatabase } from "../src/backend/db/database.js";
import { createCountryFlagsRouter } from "../src/backend/routes/countryFlags.js";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
  "base64",
);

async function setup(t, options = {}) {
  const directory = mkdtempSync(join(tmpdir(), "copagg-flags-"));
  const path = join(directory, "test.sqlite");
  let db = createDatabase(path);
  const app = express();
  if (options.middleware) app.use(options.middleware);
  app.use("/api/country-flags", createCountryFlagsRouter({ getDb: () => db, download: options.download }));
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
    url: `http://127.0.0.1:${server.address().port}/api/country-flags`,
  };
}

test("downloads a country flag once and serves it after reopening the database", async (t) => {
  const get = t.mock.method(axios, "get", async () => ({ data: png }));
  const context = await setup(t);
  const first = await fetch(`${context.url}/br`);
  assert.equal(first.status, 200);
  assert.equal(first.headers.get("content-type"), "image/png");
  assert.equal(first.headers.get("x-content-type-options"), "nosniff");
  assert.deepEqual(Buffer.from(await first.arrayBuffer()), png);
  const [url, options] = get.mock.calls[0].arguments;
  assert.equal(url, "https://flags.restcountries.com/v5/w640/br.png");
  assert.equal(options.maxRedirects, 0);
  assert.equal(options.maxContentLength, 2 * 1024 * 1024);
  assert.equal(options.timeout, 5000);
  assert.equal(options.headers.Authorization, undefined);
  context.reopen();
  assert.deepEqual(Buffer.from(await (await fetch(`${context.url}/BR`)).arrayBuffer()), png);
  assert.equal(get.mock.callCount(), 1);
  assert.equal(context.db.prepare("SELECT COUNT(*) AS count FROM country_flags").get().count, 1);
});

test("coalesces concurrent requests for the same country", async (t) => {
  let requests = 0;
  let downloads = 0;
  let release;
  let receivedBoth;
  const both = new Promise((resolve) => { receivedBoth = resolve; });
  const gate = new Promise((resolve) => { release = resolve; });
  const context = await setup(t, {
    middleware(request, response, next) {
      requests += 1;
      if (requests === 2) receivedBoth();
      next();
    },
    async download() { downloads += 1; await gate; return { content: png, contentType: "image/png" }; },
  });
  const first = fetch(`${context.url}/pl`);
  const second = fetch(`${context.url}/PL`);
  await both;
  release();
  assert.deepEqual((await Promise.all([first, second])).map((response) => response.status), [200, 200]);
  assert.equal(downloads, 1);
});

test("rejects invalid codes and images, logs failures and retries later", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  const get = t.mock.method(axios, "get", async () => ({ data: Buffer.from("not a PNG") }));
  const context = await setup(t);
  assert.equal((await fetch(`${context.url}/123`)).status, 400);
  assert.equal(get.mock.callCount(), 0);
  const failed = await fetch(`${context.url}/BR`);
  assert.equal(failed.status, 502);
  assert.equal(failed.headers.get("cache-control"), "no-store");
  assert.equal(context.db.prepare("SELECT COUNT(*) AS count FROM country_flags").get().count, 0);
  get.mock.mockImplementation(async () => ({ data: Buffer.alloc(2 * 1024 * 1024 + 1) }));
  assert.equal((await fetch(`${context.url}/BR`)).status, 502);
  get.mock.mockImplementation(async () => ({ data: png }));
  assert.equal((await fetch(`${context.url}/BR`)).status, 200);
  assert.equal(log.mock.callCount(), 2);
  assert.equal(get.mock.callCount(), 3);
});
