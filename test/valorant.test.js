import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import express from "express";
import { createDatabase } from "../src/backend/db/database.js";
import { createCsgoCatalogRouter } from "../src/backend/routes/csgo/csgoCatalog.js";
import { createValorantCatalogRouter } from "../src/backend/routes/valorant/valorantCatalog.js";
import { createValorantLiveScoresRouter } from "../src/backend/routes/valorant/valorantLiveScores.js";
import { syncCsgoMatches } from "../src/backend/services/csgo/csgoSync.js";
import { getCsgoScoreCache } from "../src/backend/services/csgo/csgoScoreCache.js";
import { migrateLegacyValorantDatabase } from "../src/backend/services/valorant/valorantDatabase.js";
import { syncValorantCatalog, syncValorantMatches } from "../src/backend/services/valorant/valorantSync.js";
import { getValorantScores } from "../src/backend/services/valorant/valorantScoreCache.js";
import { startValorantScheduler } from "../src/backend/services/valorant/valorantScheduler.js";

test("Valorant scheduler confirms finished matches missing from the live feed", async (t) => {
  const db = createDatabase(":memory:");
  db.prepare("INSERT INTO videogames (name, slug) VALUES ('Valorant', 'valorant')").run();
  const gameId = db.prepare("SELECT id FROM videogames WHERE slug = 'valorant'").get().id;
  db.prepare("INSERT INTO matches (id, videogame_id, status, is_running, fetched_at) VALUES (501, ?, 'running', 1, ?)")
    .run(gameId, "2020-01-01T00:00:00.000Z");
  const calls = [];
  const client = {
    async get(endpoint, { params }) {
      calls.push({ endpoint, params });
      if (endpoint === "/valorant/matches/past") return { data: [{ id: 501, status: "finished" }] };
      return { data: [] };
    },
  };
  const stop = startValorantScheduler({ db, client, logger: { info() {}, error() {} } });
  t.after(async () => { await stop(); db.close(); });
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (db.prepare("SELECT status FROM matches WHERE id = 501").get().status === "finished") break;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  assert.equal(db.prepare("SELECT status FROM matches WHERE id = 501").get().status, "finished");
  assert.equal(calls.find(({ endpoint }) => endpoint === "/valorant/matches/past").params["filter[id]"], "501");
});

test("syncs both games in one database and serves game-scoped routes", async (t) => {
  const db = createDatabase(":memory:");
  const csgoDb = db;
  const valorantDb = db;
  t.after(() => db.close());
  const match = {
    id: 101, name: "Team A vs Team B", slug: "team-a-vs-team-b",
    status: "running", begin_at: "2026-11-29T10:00:00Z",
    league_id: 10, serie_id: 20, tournament_id: 30,
    opponents: [{ type: "Team", opponent: { id: 1, name: "Team A" } }],
    results: [{ team_id: 1, score: 0 }],
    games: [{ id: 40, status: "running", results: [] }],
  };
  const paths = [];
  const client = {
    async get(endpoint) {
      paths.push(endpoint);
      if (endpoint === "/valorant/matches/running") return { data: [match] };
      if (endpoint === "/valorant/leagues") return { data: [{ id: 10, name: "Champions" }] };
      if (endpoint === "/valorant/series") return { data: [{ id: 20, name: "Season", league_id: 10 }] };
      if (endpoint === "/valorant/tournaments/upcoming") return { data: [{ id: 30, name: "Playoffs", league_id: 10, serie_id: 20 }] };
      return { data: [] };
    },
  };
  const now = () => new Date("2026-11-29T10:00:00Z");
  await syncValorantCatalog({ client, db: valorantDb, now });
  const snapshot = await syncValorantMatches({ client, db: valorantDb, now });
  assert.deepEqual(paths, [
    "/valorant/leagues", "/valorant/series", "/valorant/tournaments/upcoming",
    "/valorant/matches/running",
  ]);
  assert.equal(snapshot.matches[0].videogame.slug, "valorant");
  assert.equal(snapshot.matches[0].league.videogame.slug, "valorant");
  assert.equal(snapshot.matches[0].teams[0].score, 0);

  await syncCsgoMatches({
    client: { get: async () => ({ data: [{ ...match, id: 202, league_id: null, serie_id: null, tournament_id: null, games: [] }] }) },
    db: csgoDb,
    now,
  });
  assert.equal(valorantDb.prepare("SELECT is_running FROM matches WHERE id = 101").get().is_running, 1);
  const csgoSnapshot = getCsgoScoreCache();
  await syncValorantMatches({ client: { get: async () => ({ data: [] }) }, db: valorantDb, now });
  assert.equal(csgoDb.prepare("SELECT is_running FROM matches WHERE id = 202").get().is_running, 1);
  assert.equal(valorantDb.prepare("SELECT is_running FROM matches WHERE id = 101").get().is_running, 0);
  assert.deepEqual(getCsgoScoreCache(), csgoSnapshot);
  await syncValorantMatches({ client, db: valorantDb, now });
  assert.deepEqual(getCsgoScoreCache().matches.map((item) => item.matchId), [202]);
  assert.deepEqual(getValorantScores(db).matches.map((item) => item.matchId), [101]);

  const app = express();
  app.use("/api/csgo", createCsgoCatalogRouter({ db }));
  app.use("/api/valorant", createValorantCatalogRouter({ db: valorantDb }));
  app.use("/api/valorant/live-scores", createValorantLiveScoresRouter({ db: valorantDb }));
  const server = app.listen(0);
  await once(server, "listening");
  t.after(async () => { server.close(); await once(server, "close"); });
  const base = `http://127.0.0.1:${server.address().port}/api/valorant`;
  const csgoBase = `http://127.0.0.1:${server.address().port}/api/csgo`;
  const matches = await (await fetch(`${base}/matches`)).json();
  assert.deepEqual(matches.data.map((item) => item.matchId), [101]);
  assert.deepEqual((await (await fetch(`${csgoBase}/matches`)).json()).data.map((item) => item.matchId), [202]);
  assert.equal((await (await fetch(`${base}/leagues/10`)).json()).videogame.slug, "valorant");
  assert.equal((await (await fetch(`${base}/matches/101/games`)).json()).data[0].id, 40);
  assert.equal((await fetch(`${base}/matches/202`)).status, 404);
  assert.equal((await fetch(`${csgoBase}/matches/101`)).status, 404);
  const live = await (await fetch(`${base}/live-scores`)).json();
  assert.equal(live.game, "valorant");
  assert.equal(live.updatedAt, now().toISOString());
  assert.equal(live.matches[0].matchId, 101);
  assert.equal((await fetch(`${base}/live-scores?sort=invalid`)).status, 400);
});

test("imports the legacy Valorant database into the shared database once", (t) => {
  const directory = mkdtempSync(join(tmpdir(), "copagg-shared-db-"));
  const sharedPath = join(directory, "shared.sqlite");
  const legacyPath = join(directory, "valorant.sqlite");
  const db = createDatabase(sharedPath);
  const legacy = createDatabase(legacyPath);
  t.after(() => {
    if (db.open) db.close();
    if (legacy.open) legacy.close();
    rmSync(sharedPath, { force: true });
    rmSync(legacyPath, { force: true });
    rmdirSync(directory);
  });

  legacy.exec(`
    INSERT INTO videogames (pandascore_id, name, slug) VALUES (26, 'Valorant', 'valorant');
    INSERT INTO leagues (id, name, videogame_id) VALUES (100, 'Valorant League', 2);
    INSERT INTO series (id, name, league_id) VALUES (200, 'Valorant Series', 100);
    INSERT INTO tournaments (id, name, league_id, series_id) VALUES (300, 'Valorant Event', 100, 200);
    INSERT INTO teams (id, name) VALUES (400, 'Valorant Team');
    INSERT INTO matches (id, status, league_id, series_id, tournament_id, videogame_id, fetched_at)
    VALUES (500, 'running', 100, 200, 300, 2, '2026-11-29T10:00:00Z');
    INSERT INTO match_teams (match_id, team_id) VALUES (500, 400);
    INSERT INTO games (id, match_id, position, status) VALUES (600, 500, 1, 'running');
    INSERT INTO game_teams (game_id, team_id) VALUES (600, 400);
    INSERT INTO sync_metadata (sync_key, last_success_at) VALUES ('valorant_running', '2026-11-29T10:00:00Z');
  `);
  db.exec(`
    INSERT INTO videogames (id, pandascore_id, name, slug)
    VALUES (2, 99, 'Other Game', 'other-game'),
           (3, 26, 'Valorant', 'valorant');
    INSERT INTO leagues (id, name, videogame_id) VALUES (100, 'Valorant League', 3);
  `);
  legacy.close();

  migrateLegacyValorantDatabase(db, legacyPath);
  migrateLegacyValorantDatabase(db, legacyPath);

  const videogame = db.prepare("SELECT id FROM videogames WHERE slug = 'valorant'").get();
  assert.ok(videogame);
  assert.equal(videogame.id, 3);
  assert.equal(db.prepare("SELECT videogame_id FROM leagues WHERE id = 100").get().videogame_id, 3);
  assert.equal(db.prepare("SELECT videogame_id FROM matches WHERE id = 500").get().videogame_id, videogame.id);
  assert.equal(db.prepare("SELECT match_id FROM games WHERE id = 600").get().match_id, 500);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM matches WHERE id = 500").get().count, 1);
  assert.equal(
    db.prepare("SELECT COUNT(*) AS count FROM sync_metadata WHERE sync_key = 'legacy_valorant_database_import_v1'").get().count,
    1,
  );
});

test("finds matches by their direct competition links when intermediate links are missing", async (t) => {
  const db = createDatabase(":memory:");
  db.exec(`
    INSERT INTO videogames (id, name, slug) VALUES (10, 'Valorant', 'valorant');
    INSERT INTO leagues (id, name, videogame_id) VALUES (10, 'League', 10);
    INSERT INTO series (id, name, league_id) VALUES (20, 'Series', 10);
    INSERT INTO tournaments (id, name, league_id) VALUES (30, 'Tournament', 10);
    INSERT INTO matches (id, status, league_id, series_id, tournament_id, videogame_id, fetched_at)
    VALUES (101, 'running', 10, 20, NULL, 10, '2026-11-29T10:00:00Z'),
           (102, 'running', NULL, NULL, 30, 10, '2026-11-29T10:00:00Z'),
           (103, 'running', 10, NULL, NULL, 10, '2026-11-29T10:00:00Z');
  `);
  const app = express();
  app.use("/api/valorant", createValorantCatalogRouter({ db }));
  app.use("/api/valorant/live-scores", createValorantLiveScoresRouter({ db }));
  const server = app.listen(0);
  await once(server, "listening");
  t.after(async () => { server.close(); await once(server, "close"); db.close(); });
  const base = `http://127.0.0.1:${server.address().port}/api/valorant`;
  const leagueMatches = await (await fetch(`${base}/leagues/10/matches`)).json();
  assert.deepEqual(leagueMatches.data.map((match) => match.matchId).sort(), [101, 102, 103]);
  assert.equal(leagueMatches.pagination.total, 3);
  const seriesMatches = await (await fetch(`${base}/series/20/matches`)).json();
  assert.deepEqual(seriesMatches.data.map((match) => match.matchId), [101]);
  const match = await (await fetch(`${base}/matches/101`)).json();
  assert.equal(match.league.id, 10);
  assert.equal(match.series.id, 20);
  const live = await (await fetch(`${base}/live-scores`)).json();
  assert.equal(live.matches.find((item) => item.matchId === 102).league.id, 10);
});

test("keeps the previous Valorant snapshot when synchronization fails", async (t) => {
  const db = createDatabase(":memory:");
  t.after(() => db.close());
  const now = () => new Date("2026-11-29T10:00:00Z");
  await syncValorantMatches({
    db, now, client: { get: async () => ({ data: [{ id: 1, status: "running" }] }) },
  });
  await assert.rejects(syncValorantMatches({
    db, now, client: { get: async () => ({ data: [{ id: 2, videogame: { slug: "cs-go" } }] }) },
  }), /other than Valorant/);
  assert.deepEqual(db.prepare("SELECT id, is_running FROM matches").all(), [{ id: 1, is_running: 1 }]);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM api_error_logs").get().count, 1);
});

test("keeps the previous catalog when a later page fails or is invalid", async (t) => {
  const db = createDatabase(":memory:");
  t.after(() => db.close());
  db.exec(`
    INSERT INTO videogames (id, name, slug) VALUES (10, 'Valorant', 'valorant');
    INSERT INTO leagues (id, name, videogame_id) VALUES (1, 'Original', 10);
    INSERT INTO sync_metadata (sync_key, last_success_at)
    VALUES ('valorant_leagues', '2026-11-28T10:00:00.000Z');
  `);
  const firstPage = Array.from({ length: 100 }, (_, index) => ({
    id: index + 1,
    name: `Changed ${index + 1}`,
  }));
  for (const invalidPage of [false, true]) {
    const client = {
      get: async (endpoint, { params }) => {
        assert.equal(endpoint, "/valorant/leagues");
        if (params.page === 1) return { data: firstPage };
        if (invalidPage) return { data: [{ name: "Missing ID" }] };
        throw new Error("Page unavailable");
      },
    };
    await assert.rejects(syncValorantCatalog({ client, db }), invalidPage ? /valid id/ : /Page unavailable/);
    assert.deepEqual(db.prepare("SELECT id, name FROM leagues").all(), [{ id: 1, name: "Original" }]);
    assert.equal(
      db.prepare("SELECT last_success_at FROM sync_metadata WHERE sync_key = ?").get("valorant_leagues").last_success_at,
      "2026-11-28T10:00:00.000Z",
    );
  }
  const errors = db.prepare("SELECT page, category FROM api_error_logs ORDER BY id").all();
  assert.deepEqual(errors.map((error) => error.page), [2, 2]);
  assert.equal(errors[1].category, "invalid_response");
});

test("restores Valorant scores and metadata from the database after reopening", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "copagg-valorant-"));
  const path = join(directory, "valorant.sqlite");
  let db = createDatabase(path);
  t.after(() => {
    if (db.open) db.close();
    rmSync(path, { force: true });
    rmdirSync(directory);
  });
  await syncValorantMatches({
    db,
    now: () => new Date("2026-11-29T10:00:00Z"),
    client: { get: async () => ({ data: [{ id: 5, status: "running" }] }) },
  });
  db.close();
  db = createDatabase(path);
  const restored = getValorantScores(db);
  assert.equal(restored.updatedAt, "2026-11-29T10:00:00.000Z");
  assert.equal(restored.matches[0].matchId, 5);
  assert.equal(restored.matches[0].videogame.slug, "valorant");
});

test("schedules Valorant synchronization without using the Counter-Strike endpoint", async (t) => {
  const db = createDatabase(":memory:");
  const paths = [];
  let resolveJob;
  let rejectJob;
  const finished = new Promise((resolve, reject) => { resolveJob = resolve; rejectJob = reject; });
  const stop = startValorantScheduler({
    db,
    client: { get: async (path) => { paths.push(path); return { data: [] }; } },
    logger: {
      info: resolveJob,
      error: (message) => rejectJob(new Error(message)),
    },
  });
  t.after(async () => { await stop(); db.close(); });
  await finished;
  await stop();
  assert.deepEqual(paths, ["/valorant/matches/running"]);
  assert.ok(db.prepare("SELECT last_success_at FROM sync_metadata WHERE sync_key = ?").get("valorant_running"));
});

test("waits for an in-flight Valorant synchronization when stopping", async (t) => {
  const db = createDatabase(":memory:");
  t.after(() => db.close());
  let release;
  let started;
  const requestStarted = new Promise((resolve) => { started = resolve; });
  const response = new Promise((resolve) => { release = resolve; });
  const stop = startValorantScheduler({
    db,
    client: { get: () => { started(); return response; } },
    logger: { info: () => {}, error: () => {} },
  });
  await requestStarted;
  let stopped = false;
  const stoppedPromise = stop().then(() => { stopped = true; });
  await Promise.resolve();
  assert.equal(stopped, false);
  release({ data: [] });
  await stoppedPromise;
  assert.equal(stopped, true);
});
