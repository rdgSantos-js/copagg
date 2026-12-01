import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import express from "express";
import { createDatabase } from "../src/backend/db/database.js";
import { createManualMatchSync as createService } from "../src/backend/services/shared/manualMatchSync.js";
import { createManualMatchSyncRouter } from "../src/backend/routes/manualMatchSync.js";
import { listMatchesFromDb } from "../src/backend/services/shared/catalogQueries.js";
import { syncCsgoMatches } from "../src/backend/services/csgo/csgoSync.js";

function createManualMatchSync(options = {}) {
  let time = 0;
  return createService({
    clock: () => time,
    wait: async (ms) => { time += ms; },
    ...options,
  });
}

function activate(db, slug, name) {
  db.prepare(`
    INSERT INTO videogames (slug, name, isActive) VALUES (?, ?, 1)
    ON CONFLICT(slug) DO UPDATE SET isActive = 1
  `).run(slug, name);
}

function match(id) {
  return {
    id, status: "finished", begin_at: "2020-01-01T12:00:00Z",
    league: { id: 21, name: "League" },
    serie: { id: 22, league_id: 21, name: "Series" },
    tournament: { id: 23, league_id: 21, serie_id: 22, name: "Tournament" },
    opponents: [{ type: "Team", opponent: { id: 24, name: "Team" } }],
    games: [{ id: id + 1000, status: "finished" }],
  };
}

async function waitForRun(service) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const result = service.getRuns();
    if (!result.active) return result.data[0];
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error("Synchronization did not finish.");
}

test("recent manual update includes the exact 12-hour window across states and keeps history checkpoints", async (t) => {
  const db = createDatabase(":memory:");
  activate(db, "cs-go", "Counter-Strike");
  activate(db, "valorant", "Valorant");
  db.exec(`INSERT INTO manual_match_sync_checkpoints (slug, endpoint, sort, page_size, last_page, completed)
    VALUES ('cs-go', '/csgo/matches/past', '-begin_at,id', 100, 8, 0)`);
  const csId = db.prepare("SELECT id FROM videogames WHERE slug = 'cs-go'").get().id;
  db.prepare("INSERT INTO matches (id, videogame_id, status, is_running, fetched_at) VALUES (1, ?, 'running', 1, ?)")
    .run(csId, "2020-01-01T00:00:00.000Z");
  db.prepare("INSERT INTO matches (id, videogame_id, status, is_running, fetched_at) VALUES (99, ?, 'running', 1, ?)")
    .run(csId, "2020-01-01T00:00:00.000Z");
  const calls = [];
  const service = createManualMatchSync({
    getDb: () => db,
    getClient: async () => ({
      async get(endpoint, { params }) {
        calls.push([endpoint, params.page]);
        const startedAt = Date.parse(db.prepare("SELECT started_at FROM manual_match_syncs ORDER BY id DESC").get().started_at);
        const gameOffset = endpoint.startsWith("/valorant") ? 100 : 0;
        const dated = (id, delta, status) => ({
          ...match(id + gameOffset), status, begin_at: new Date(startedAt + delta).toISOString(),
        });
        if (endpoint.endsWith("/past") && params.page === 1) {
          return {
            data: [dated(1, -1000, "finished"), dated(2, -12 * 60 * 60 * 1000, "finished")],
            headers: { link: '<next>; rel="next"' },
          };
        }
        if (endpoint.endsWith("/past")) {
          return {
            data: [dated(3, -12 * 60 * 60 * 1000 - 1, "finished")],
            headers: { link: '<next>; rel="next"' },
          };
        }
        if (endpoint.endsWith("/running")) {
          return { data: [dated(4, -3600000, "running"), dated(5, 1, "running")] };
        }
        return { data: [dated(6, -7200000, "not_started")] };
      },
    }),
  });
  t.after(async () => { await service.stop(); db.close(); });
  assert.ok(service.start("recent").id);
  const run = await waitForRun(service);
  assert.equal(run.kind, "recent");
  assert.equal(run.status, "success");
  assert.deepEqual(run.games.map(({ slug, matches }) => [slug, matches]), [["cs-go", 4], ["valorant", 4]]);
  assert.deepEqual(calls, [
    ["/csgo/matches/past", 1], ["/csgo/matches/past", 2],
    ["/csgo/matches/running", 1], ["/csgo/matches/upcoming", 1],
    ["/valorant/matches/past", 1], ["/valorant/matches/past", 2],
    ["/valorant/matches/running", 1], ["/valorant/matches/upcoming", 1],
  ]);
  assert.deepEqual(db.prepare("SELECT id FROM matches ORDER BY id").all().map(({ id }) => id),
    [1, 2, 4, 6, 99, 101, 102, 104, 106]);
  assert.equal(db.prepare("SELECT is_running FROM matches WHERE id = 99").get().is_running, 1);
  assert.deepEqual(db.prepare("SELECT status, is_running AS live FROM matches WHERE id = 1").get(),
    { status: "finished", live: 0 });
  assert.equal(db.prepare("SELECT last_page FROM manual_match_sync_checkpoints WHERE slug = 'cs-go'").get().last_page, 8);
  assert.equal(service.start("invalid").error, "invalid_kind");
});

test("manual API selects the recent update and rejects invalid types", async (t) => {
  const db = createDatabase(":memory:");
  activate(db, "cs-go", "Counter-Strike");
  const service = createManualMatchSync({
    getDb: () => db,
    getClient: async () => ({ get: async () => ({ data: [] }) }),
  });
  const app = express();
  app.use(express.json());
  app.use("/api/match-syncs", createManualMatchSyncRouter(service));
  const server = app.listen(0);
  await once(server, "listening");
  t.after(async () => { await service.stop(); server.close(); await once(server, "close"); db.close(); });
  const url = `http://127.0.0.1:${server.address().port}/api/match-syncs`;
  const post = (kind) => fetch(url, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind }),
  });
  assert.equal((await post("invalid")).status, 400);
  assert.equal((await post("recent")).status, 202);
  assert.equal((await waitForRun(service)).kind, "recent");
});

test("manual API fetches only past pages, persists nested entities and reports unsupported games", async (t) => {
  const db = createDatabase(":memory:");
  activate(db, "cs-go", "Counter-Strike");
  activate(db, "other", "Other");
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const calls = [];
  const service = createManualMatchSync({
    getDb: () => db,
    getClient: async () => ({
      async get(endpoint, { params }) {
        calls.push({ endpoint, params });
        if (params.page === 1) {
          await gate;
          return { data: Array.from({ length: 100 }, (_, index) => match(index + 1)) };
        }
        return { data: [match(101)] };
      },
    }),
  });
  const app = express();
  app.use("/api/match-syncs", createManualMatchSyncRouter(service));
  const server = app.listen(0);
  await once(server, "listening");
  t.after(async () => { await service.stop(); server.close(); await once(server, "close"); db.close(); });
  const url = `http://127.0.0.1:${server.address().port}/api/match-syncs`;
  assert.equal((await fetch(url, { method: "POST" })).status, 202);
  assert.equal((await fetch(url, { method: "POST" })).status, 409);
  assert.equal((await (await fetch(`${url}?page=2`)).json()).active, true);
  release();
  const run = await waitForRun(service);
  assert.equal(run.status, "partial");
  assert.deepEqual(run.games.map(({ slug, status, pages, matches }) => ({ slug, status, pages, matches })), [
    { slug: "cs-go", status: "success", pages: 2, matches: 101 },
    { slug: "other", status: "unsupported", pages: 0, matches: 0 },
  ]);
  assert.deepEqual(calls.map(({ endpoint, params }) => [endpoint, params.page, params.per_page]), [
    ["/csgo/matches/past", 1, 100], ["/csgo/matches/past", 2, 100],
  ]);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM matches").get().count, 101);
  assert.equal(db.prepare("SELECT name FROM leagues WHERE id = 21").get().name, "League");
  assert.equal(db.prepare("SELECT name FROM series WHERE id = 22").get().name, "Series");
  assert.equal(db.prepare("SELECT name FROM tournaments WHERE id = 23").get().name, "Tournament");
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM games").get().count, 101);
  const listing = listMatchesFromDb({ state: "past", page: 1, perPage: 10, offset: 0, videogameSlug: "cs-go" }, db);
  assert.equal(listing.pagination.total, 101);
});

test("failed pages preserve earlier commits, previous metadata and other games", async (t) => {
  const db = createDatabase(":memory:");
  t.after(() => db.close());
  activate(db, "cs-go", "Counter-Strike");
  activate(db, "valorant", "Valorant");
  db.prepare("INSERT INTO sync_metadata VALUES ('csgo_past', '2020-01-01T00:00:00.000Z')").run();
  const calls = [];
  const service = createManualMatchSync({
    getDb: () => db, logger: { error() {} },
    getClient: async () => ({
      async get(endpoint, { params }) {
        calls.push(endpoint);
        if (endpoint.startsWith("/csgo") && params.page === 2) throw new Error("secret");
        if (endpoint.startsWith("/csgo")) return { data: Array.from({ length: 100 }, (_, i) => match(i + 1)) };
        return { data: [match(300)] };
      },
    }),
  });
  service.start();
  const run = await waitForRun(service);
  assert.equal(run.status, "partial");
  const cs = run.games.find((game) => game.slug === "cs-go");
  assert.equal(cs.matches, 100);
  assert.equal(cs.pages, 1);
  assert.equal(cs.status, "failed");
  assert.doesNotMatch(cs.error, /secret/);
  assert.equal(run.games.find((game) => game.slug === "valorant").status, "success");
  assert.deepEqual(calls, ["/csgo/matches/past", "/csgo/matches/past", "/valorant/matches/past"]);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM matches").get().count, 101);
  assert.equal(db.prepare("SELECT last_success_at FROM sync_metadata WHERE sync_key = 'csgo_past'").get().last_success_at, "2020-01-01T00:00:00.000Z");
});

test("past jobs wait for each other and older in-flight data cannot replace a newer live update", async (t) => {
  const db = createDatabase(":memory:");
  t.after(() => db.close());
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  let firstCalled;
  const firstStarted = new Promise((resolve) => { firstCalled = resolve; });
  let pastCalls = 0;
  const client = {
    async get(endpoint) {
      if (endpoint.endsWith("/past")) {
        pastCalls += 1;
        if (pastCalls > 1) return { data: [] };
        firstCalled();
        await gate;
        return { data: [{ ...match(1), status: "finished", name: "old" }] };
      }
      return { data: [{ ...match(1), status: "running", name: "new" }] };
    },
  };
  const first = syncCsgoMatches({ db, client, state: "past", fullHistory: true });
  await firstStarted;
  const second = syncCsgoMatches({ db, client, state: "past" });
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(pastCalls, 1);
  await syncCsgoMatches({ db, client, state: "running" });
  release();
  await Promise.all([first, second]);
  assert.equal(pastCalls, 2);
  assert.deepEqual(db.prepare("SELECT name, status, is_running AS isRunning FROM matches WHERE id = 1").get(),
    { name: "new", status: "running", isRunning: 1 });
});

test("scheduled past sync defers if a manual run starts on another connection", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "copagg-sync-"));
  const db = createDatabase(join(directory, "test.sqlite"));
  const other = createDatabase(join(directory, "test.sqlite"));
  t.after(() => { db.close(); other.close(); rmSync(directory, { recursive: true, force: true }); });
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  let notify;
  const requested = new Promise((resolve) => { notify = resolve; });
  const client = {
    async get() {
      notify();
      await gate;
      return { data: [match(1)] };
    },
  };
  const scheduled = syncCsgoMatches({ db, client, state: "past" });
  await requested;
  other.prepare("INSERT INTO manual_match_syncs (started_at, status) VALUES (?, 'running')")
    .run(new Date().toISOString());
  other.prepare("INSERT INTO manual_match_sync_games (sync_id, slug, name, status) VALUES (1, 'cs-go', 'CS', 'running')").run();
  release();
  await assert.rejects(scheduled, /deferred while a manual import is running/);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM matches").get().count, 0);
  await assert.rejects(syncCsgoMatches({ db, client, state: "past" }), /deferred while a manual import is running/);
});

test("follows pagination links, keeps missing participants and lists past matches without dates", async (t) => {
  const db = createDatabase(":memory:");
  t.after(() => db.close());
  const requests = [];
  const firstMatch = match(1);
  firstMatch.results = [{ team_id: 24, score: 2 }];
  firstMatch.games[0].results = [{ team_id: 24, score: 13 }];
  const client = {
    async get(endpoint, { params }) {
      requests.push(params.page);
      if (params.page === 1) {
        return { data: [firstMatch], headers: { link: '<https://api.pandascore.co/csgo/matches/past?page=2>; rel="next"' } };
      }
      const noDate = { ...match(2), begin_at: null };
      return { data: [noDate], headers: { link: '<https://api.pandascore.co/csgo/matches/past?page=1>; rel="prev"' } };
    },
  };
  await syncCsgoMatches({ db, client, state: "past", fullHistory: true });
  assert.deepEqual(requests, [1, 2]);
  assert.equal(listMatchesFromDb({ state: "past", page: 1, perPage: 10, offset: 0 }, db).pagination.total, 2);
  const updated = { ...match(1) };
  delete updated.opponents;
  delete updated.games[0].status;
  await syncCsgoMatches({ db, state: "past", fullHistory: true, client: { get: async () => ({ data: [updated] }) } });
  assert.equal(db.prepare("SELECT score FROM match_teams WHERE match_id = 1").get().score, 2);
  assert.equal(db.prepare("SELECT score FROM game_teams WHERE game_id = 1001").get().score, 13);
  assert.equal(db.prepare("SELECT status FROM games WHERE id = 1001").get().status, "finished");
});

test("rate limits stop further requests and retain committed pages", async (t) => {
  const db = createDatabase(":memory:");
  t.after(() => db.close());
  activate(db, "cs-go", "Counter-Strike");
  activate(db, "valorant", "Valorant");
  const calls = [];
  const service = createManualMatchSync({
    getDb: () => db, logger: { error() {} },
    getClient: async () => ({
      async get(endpoint, { params }) {
        calls.push(endpoint);
        if (params.page === 1) return { data: Array.from({ length: 100 }, (_, i) => match(i + 1)) };
        const error = new Error("Too many requests");
        error.response = { status: 429 };
        throw error;
      },
    }),
  });
  service.start();
  const run = await waitForRun(service);
  assert.equal(run.status, "partial");
  assert.deepEqual(calls, ["/csgo/matches/past", "/csgo/matches/past"]);
  assert.match(run.games.find((game) => game.slug === "valorant").error, /Limite/);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM matches").get().count, 100);
  assert.deepEqual(db.prepare("SELECT last_page, completed FROM manual_match_sync_checkpoints WHERE slug = 'cs-go'").get(),
    { last_page: 1, completed: 0 });
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM manual_match_sync_checkpoints WHERE slug = 'valorant'").get().count, 0);
});

test("repeated imports update records without duplicates or replacing newer versions", async (t) => {
  const db = createDatabase(":memory:");
  t.after(() => db.close());
  const record = match(1);
  record.modified_at = "2024-01-01T00:00:00Z";
  record.serie.modified_at = "2024-01-01T00:00:00Z";
  record.tournament.modified_at = "2024-01-01T00:00:00Z";
  const sync = () => syncCsgoMatches({
    db, state: "past", fullHistory: true, client: { get: async () => ({ data: [record] }) },
  });
  await sync();
  record.name = "Updated";
  record.modified_at = "2025-01-01T00:00:00Z";
  record.serie.name = "New series";
  record.serie.modified_at = "2025-01-01T00:00:00Z";
  await sync();
  record.modified_at = "2026-01-01T00:00:00Z";
  record.serie.name = "Old series";
  record.serie.modified_at = "2024-01-01T00:00:00Z";
  await sync();
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM matches").get().count, 1);
  assert.equal(db.prepare("SELECT name FROM matches WHERE id = 1").get().name, "Updated");
  assert.equal(db.prepare("SELECT name FROM series WHERE id = 22").get().name, "New series");
});

test("shutdown marks the active import interrupted without committing its pending page", async (t) => {
  const db = createDatabase(":memory:");
  t.after(() => db.close());
  activate(db, "cs-go", "Counter-Strike");
  let started;
  const requested = new Promise((resolve) => { started = resolve; });
  const service = createManualMatchSync({
    getDb: () => db, logger: { error() {} },
    getClient: async () => ({
      get: async (endpoint, { signal }) => {
        started();
        await new Promise((resolve) => signal.addEventListener("abort", resolve, { once: true }));
        return { data: [match(1)] };
      },
    }),
  });
  service.start();
  await requested;
  await service.stop();
  assert.equal(service.getRuns().data[0].status, "interrupted");
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM matches").get().count, 0);
});

test("recovery records interrupted runs and absence of supported active games is explicit", (t) => {
  const db = createDatabase(":memory:");
  t.after(() => db.close());
  const service = createManualMatchSync({ getDb: () => db, getClient: async () => ({}) });
  assert.equal(service.start().error, "no_supported_games");
  db.prepare("INSERT INTO manual_match_syncs (started_at, status) VALUES (?, 'running')").run(new Date().toISOString());
  db.prepare("INSERT INTO manual_match_sync_games (sync_id, slug, name, status) VALUES (1, 'cs-go', 'CS', 'running')").run();
  service.recover();
  const run = service.getRuns().data[0];
  assert.equal(run.status, "interrupted");
  assert.equal(run.games[0].status, "interrupted");
  assert.ok(run.finishedAt);
});

test("resumes with overlap without regressing, completes on an empty page, and starts a new cycle", async (t) => {
  const db = createDatabase(":memory:");
  t.after(() => db.close());
  activate(db, "cs-go", "Counter-Strike");
  let phase = 0;
  const calls = [];
  const service = createManualMatchSync({
    getDb: () => db, logger: { error() {} },
    getClient: async () => ({
      async get(endpoint, { params }) {
        calls.push(params.page);
        if ((phase === 0 && params.page === 7) || (phase === 1 && params.page === 4)) {
          throw new Error("network");
        }
        if (phase === 3 || params.page === 7) return { data: [] };
        return { data: [match(params.page)], headers: { link: '<next>; rel="next"' } };
      },
    }),
  });
  const checkpoint = () => db.prepare("SELECT last_page, completed FROM manual_match_sync_checkpoints WHERE slug = 'cs-go'").get();
  service.start();
  let run = await waitForRun(service);
  assert.deepEqual(calls.splice(0), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(checkpoint(), { last_page: 6, completed: 0 });
  assert.deepEqual([run.games[0].startPage, run.games[0].lastPage, run.games[0].pages], [1, 6, 6]);
  phase = 1;
  service.start();
  run = await waitForRun(service);
  assert.deepEqual(calls.splice(0), [3, 4]);
  assert.deepEqual(checkpoint(), { last_page: 6, completed: 0 });
  assert.deepEqual([run.games[0].startPage, run.games[0].lastPage, run.games[0].pages], [3, 3, 1]);
  phase = 2;
  service.start();
  run = await waitForRun(service);
  assert.deepEqual(calls.splice(0), [3, 4, 5, 6, 7]);
  assert.equal(run.status, "success");
  assert.deepEqual(checkpoint(), { last_page: 7, completed: 1 });
  assert.deepEqual([run.games[0].startPage, run.games[0].lastPage, run.games[0].pages, run.games[0].matches], [3, 7, 5, 4]);
  phase = 3;
  service.start();
  run = await waitForRun(service);
  assert.deepEqual(calls, [1]);
  assert.deepEqual(checkpoint(), { last_page: 1, completed: 1 });
  assert.deepEqual([run.games[0].startPage, run.games[0].lastPage], [1, 1]);
  assert.equal(service.getRuns().data[1].games[0].lastPage, 7);
});

test("rolls back matches, log, checkpoint and success metadata when page persistence fails", async (t) => {
  const db = createDatabase(":memory:");
  t.after(() => db.close());
  activate(db, "cs-go", "Counter-Strike");
  db.exec(`CREATE TRIGGER reject_checkpoint BEFORE UPDATE ON manual_match_sync_checkpoints
    BEGIN SELECT RAISE(ABORT, 'checkpoint failure'); END`);
  const service = createManualMatchSync({
    getDb: () => db, logger: { error() {} },
    getClient: async () => ({ get: async () => ({ data: [match(1)] }) }),
  });
  service.start();
  const run = await waitForRun(service);
  assert.equal(run.status, "failed");
  assert.deepEqual([run.games[0].pages, run.games[0].lastPage], [0, null]);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM matches").get().count, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM sync_metadata WHERE sync_key = 'csgo_past'").get().count, 0);
  assert.deepEqual(db.prepare("SELECT last_page, completed FROM manual_match_sync_checkpoints").get(), { last_page: 0, completed: 0 });
});

test("invalid responses do not advance a saved checkpoint", async (t) => {
  const db = createDatabase(":memory:");
  t.after(() => db.close());
  activate(db, "cs-go", "Counter-Strike");
  db.prepare("INSERT INTO manual_match_sync_checkpoints VALUES (?, ?, ?, ?, ?, ?)")
    .run("cs-go", "/csgo/matches/past", "-begin_at,id", 100, 6, 0);
  const service = createManualMatchSync({
    getDb: () => db, logger: { error() {} },
    getClient: async () => ({ get: async () => ({ data: {} }) }),
  });
  service.start();
  const run = await waitForRun(service);
  assert.deepEqual([run.status, run.games[0].startPage, run.games[0].lastPage], ["failed", 3, null]);
  assert.deepEqual(db.prepare("SELECT last_page, completed FROM manual_match_sync_checkpoints").get(), { last_page: 6, completed: 0 });
});

test("keeps per-game checkpoints through rate limits, inactivity and recovery", async (t) => {
  const db = createDatabase(":memory:");
  t.after(() => db.close());
  activate(db, "cs-go", "Counter-Strike");
  activate(db, "valorant", "Valorant");
  db.prepare(`INSERT INTO manual_match_sync_checkpoints VALUES (?, ?, ?, ?, ?, ?)`)
    .run("valorant", "/valorant/matches/past", "-begin_at,id", 100, 8, 1);
  let limited = true;
  const calls = [];
  const service = createManualMatchSync({
    getDb: () => db, logger: { error() {} },
    getClient: async () => ({
      async get(endpoint, { params }) {
        calls.push([endpoint, params.page]);
        if (limited) {
          const error = new Error("rate limit");
          error.response = { status: 429 };
          throw error;
        }
        return { data: [] };
      },
    }),
  });
  service.start();
  await waitForRun(service);
  assert.deepEqual(calls.splice(0), [["/csgo/matches/past", 1]]);
  assert.deepEqual(db.prepare("SELECT last_page, completed FROM manual_match_sync_checkpoints WHERE slug = 'valorant'").get(), { last_page: 8, completed: 1 });
  db.prepare("UPDATE videogames SET isActive = 0 WHERE slug = 'valorant'").run();
  service.recover();
  limited = false;
  service.start();
  await waitForRun(service);
  assert.deepEqual(calls.splice(0), [["/csgo/matches/past", 1]]);
  assert.deepEqual(db.prepare("SELECT last_page, completed FROM manual_match_sync_checkpoints WHERE slug = 'valorant'").get(), { last_page: 8, completed: 1 });
  activate(db, "valorant", "Valorant");
  service.start();
  await waitForRun(service);
  assert.deepEqual(calls, [["/csgo/matches/past", 1], ["/valorant/matches/past", 1]]);
});

test("restarts incompatible checkpoints and clamps short histories to page one", async (t) => {
  const db = createDatabase(":memory:");
  t.after(() => db.close());
  activate(db, "cs-go", "Counter-Strike");
  const insert = db.prepare("INSERT INTO manual_match_sync_checkpoints VALUES (?, ?, ?, ?, ?, ?)");
  insert.run("cs-go", "/old", "-begin_at,id", 100, 35, 0);
  const calls = [];
  const service = createManualMatchSync({
    getDb: () => db,
    getClient: async () => ({ get: async (endpoint, { params }) => { calls.push(params.page); return { data: [] }; } }),
  });
  service.start();
  await waitForRun(service);
  db.prepare("UPDATE manual_match_sync_checkpoints SET last_page = 2, completed = 0 WHERE slug = 'cs-go'").run();
  service.start();
  await waitForRun(service);
  assert.deepEqual(calls, [1, 1]);
  assert.equal(db.prepare("SELECT endpoint FROM manual_match_sync_checkpoints WHERE slug = 'cs-go'").get().endpoint, "/csgo/matches/past");
});

test("upgrades an existing database without deriving checkpoints from old logs", (t) => {
  const directory = mkdtempSync(join(tmpdir(), "copagg-checkpoint-"));
  const path = join(directory, "test.sqlite");
  let db;
  t.after(() => {
    if (db) db.close();
    rmSync(directory, { recursive: true, force: true });
  });
  const oldDb = createDatabase(path);
  oldDb.exec(`
    DROP TABLE manual_match_sync_checkpoints;
    ALTER TABLE manual_match_sync_games DROP COLUMN start_page;
    ALTER TABLE manual_match_sync_games DROP COLUMN last_page;
    INSERT INTO manual_match_syncs (started_at, status) VALUES ('2020-01-01', 'failed');
    INSERT INTO manual_match_sync_games (sync_id, slug, name, status, pages)
      VALUES (1, 'cs-go', 'CS', 'failed', 35);
  `);
  oldDb.close();
  db = createDatabase(path);
  const service = createManualMatchSync({ getDb: () => db });
  assert.deepEqual([service.getRuns().data[0].games[0].startPage, service.getRuns().data[0].games[0].lastPage], [null, null]);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM manual_match_sync_checkpoints").get().count, 0);
});

test("resumes a checkpoint after database restart and recovery", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "copagg-resume-"));
  const path = join(directory, "test.sqlite");
  let db = createDatabase(path);
  t.after(() => { db.close(); rmSync(directory, { recursive: true, force: true }); });
  activate(db, "cs-go", "Counter-Strike");
  db.prepare("INSERT INTO manual_match_sync_checkpoints VALUES (?, ?, ?, ?, ?, ?)")
    .run("cs-go", "/csgo/matches/past", "-begin_at,id", 100, 35, 0);
  db.prepare("INSERT INTO manual_match_syncs (started_at, status) VALUES (?, 'running')").run("2020-01-01");
  db.prepare("INSERT INTO manual_match_sync_games (sync_id, slug, name, status) VALUES (1, 'cs-go', 'CS', 'running')").run();
  db.close();
  db = createDatabase(path);
  const calls = [];
  const service = createManualMatchSync({
    getDb: () => db,
    getClient: async () => ({ get: async (endpoint, { params }) => { calls.push(params.page); return { data: [] }; } }),
  });
  service.recover();
  assert.equal(service.getRuns().data[0].status, "interrupted");
  service.start();
  const run = await waitForRun(service);
  assert.deepEqual(calls, [32]);
  assert.deepEqual([run.games[0].startPage, run.games[0].lastPage], [32, 32]);
});

test("waits four seconds after a request finishes before fetching the next page", { timeout: 10000 }, async (t) => {
  const db = createDatabase(":memory:");
  t.after(() => db.close());
  activate(db, "cs-go", "Counter-Strike");
  let firstFinished;
  let secondStarted;
  let notify;
  const secondRequest = new Promise((resolve) => { notify = resolve; });
  const service = createService({
    getDb: () => db,
    getClient: async () => ({
      async get(endpoint, { params }) {
        if (params.page === 1) {
          await new Promise((resolve) => setTimeout(resolve, 30));
          firstFinished = performance.now();
          return { data: [match(1)], headers: { link: '<next>; rel="next"' } };
        }
        secondStarted = performance.now();
        notify();
        return { data: [] };
      },
    }),
  });
  service.start();
  await secondRequest;
  await waitForRun(service);
  assert.ok(secondStarted - firstFinished >= 4000, `interval was ${secondStarted - firstFinished} ms`);
});

test("paces requests across failed games and subsequent manual runs", async (t) => {
  const db = createDatabase(":memory:");
  t.after(() => db.close());
  activate(db, "cs-go", "Counter-Strike");
  activate(db, "valorant", "Valorant");
  let time = 0;
  const calls = [];
  const waits = [];
  const service = createManualMatchSync({
    getDb: () => db, logger: { error() {} },
    clock: () => time,
    wait: async (ms) => { waits.push(ms); time += ms; },
    getClient: async () => ({
      async get(endpoint, { params }) {
        calls.push([endpoint, params.page, time]);
        time += 250;
        if (calls.length === 2) throw new Error("network");
        if (calls.length === 1) return { data: [match(1)], headers: { link: '<next>; rel="next"' } };
        return { data: [] };
      },
    }),
  });
  service.start();
  await waitForRun(service);
  service.start();
  await waitForRun(service);
  assert.deepEqual(calls.map(([endpoint, page, at]) => [endpoint, page, at]), [
    ["/csgo/matches/past", 1, 0],
    ["/csgo/matches/past", 2, 4250],
    ["/valorant/matches/past", 1, 8500],
    ["/csgo/matches/past", 1, 12750],
    ["/valorant/matches/past", 1, 17000],
  ]);
  assert.deepEqual(waits, [4000, 4000, 4000, 4000]);
});

test("shutdown cancels the wait without requesting or logging another page", async (t) => {
  const db = createDatabase(":memory:");
  t.after(() => db.close());
  activate(db, "cs-go", "Counter-Strike");
  let requests = 0;
  const service = createService({
    getDb: () => db, logger: { error() {} },
    getClient: async () => ({
      async get() {
        requests += 1;
        return { data: [match(1)], headers: { link: '<next>; rel="next"' } };
      },
    }),
  });
  service.start();
  for (let attempt = 0; attempt < 100 && service.getRuns().data[0].games[0].pages === 0; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  assert.equal(service.getRuns().data[0].games[0].pages, 1);
  await service.stop();
  assert.equal(requests, 1);
  assert.equal(service.getRuns().data[0].status, "interrupted");
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM api_error_logs").get().count, 0);
  assert.deepEqual(db.prepare("SELECT last_page, completed FROM manual_match_sync_checkpoints").get(),
    { last_page: 1, completed: 0 });
});
