import assert from "node:assert/strict";
import test from "node:test";
import { mapMatch } from "../src/backend/services/shared/scoreMapper.js";
import { createGameClient } from "../src/backend/services/shared/gameClient.js";
import { startScoreScheduler } from "../src/backend/services/shared/scoreScheduler.js";
import { CSGO_VIDEOGAME } from "../src/backend/services/csgo/csgoConfig.js";
import { createDatabase } from "../src/backend/db/database.js";

test("the shared mapper uses the configured game when a league omits it", () => {
  const match = { id: 1, league_id: 2, status: "running" };
  const valorant = mapMatch(match, { slug: "valorant", name: "Valorant" });
  const csgo = mapMatch(match, CSGO_VIDEOGAME);

  assert.deepEqual(valorant.league.videogame, { slug: "valorant", name: "Valorant" });
  assert.deepEqual(csgo.league.videogame, { slug: "cs-go", name: "Counter-Strike" });
  assert.throws(() => mapMatch(match), /videogame is required/);
});

test("the game client fills missing metadata and rejects a league from another game", async () => {
  const game = { name: "Valorant", slug: "valorant" };
  let payload = [{ id: 1, league_id: 2 }];
  const client = createGameClient({ get: async () => ({ data: payload }) }, game, "/valorant/leagues");
  const response = await client.get("/valorant/matches/running");
  assert.deepEqual(response.data[0].videogame, game);
  assert.deepEqual(response.data[0].league.videogame, game);

  payload = [{ id: 1, league: { id: 2, videogame: { slug: "cs-go" } } }];
  await assert.rejects(client.get("/valorant/matches/running"), /other than Valorant/);
});

test("the scheduler reports an invalid sync result instead of logging success", async (t) => {
  let resolveError;
  const errorLogged = new Promise((resolve) => { resolveError = resolve; });
  const successes = [];
  const stop = startScoreScheduler({
    gameName: "Test",
    syncMatches: async () => ({}),
    syncCatalog: async () => [],
    logger: {
      info: (message) => successes.push(message),
      error: (message) => resolveError(message),
    },
  });
  t.after(() => stop());
  assert.match(await errorLogged, /Test running matches sync failed/);
  await stop();
  assert.deepEqual(successes, []);
});

test("the Counter-Strike scheduler uses its own endpoint with the shared scheduler", async (t) => {
  const previousToken = process.env.PANDASCORE_TOKEN;
  process.env.PANDASCORE_TOKEN = "test-token";
  let startCsgoScoreScheduler;
  try {
    ({ startCsgoScoreScheduler } = await import(
      "../src/backend/services/csgo/csgoScheduler.js"
    ));
  } finally {
    if (previousToken === undefined) delete process.env.PANDASCORE_TOKEN;
    else process.env.PANDASCORE_TOKEN = previousToken;
  }
  const db = createDatabase(":memory:");
  let resolveJob;
  let rejectJob;
  const finished = new Promise((resolve, reject) => { resolveJob = resolve; rejectJob = reject; });
  const paths = [];
  const stop = startCsgoScoreScheduler({
    db,
    client: { get: async (path) => { paths.push(path); return { data: [] }; } },
    logger: { info: resolveJob, error: (message) => rejectJob(new Error(message)) },
  });
  let restarted;
  let repeated;
  t.after(async () => {
    await stop();
    if (restarted) await restarted();
    if (repeated) await repeated();
    db.close();
  });
  await finished;
  await stop();
  assert.deepEqual(paths, ["/csgo/matches/running"]);

  const options = { db, client: { get: async () => ({ data: [] }) } };
  restarted = startCsgoScoreScheduler(options);
  await stop();
  repeated = startCsgoScoreScheduler(options);
  assert.equal(repeated, restarted);
});
