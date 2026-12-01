import { setTimeout as sleep } from "node:timers/promises";
import { performance } from "node:perf_hooks";
import { getDatabase } from "../../db/database.js";
import { syncCsgoMatches } from "../csgo/csgoSync.js";
import { syncValorantMatches } from "../valorant/valorantSync.js";
import { CSGO_MATCH_CONFIG } from "../csgo/csgoConfig.js";
import { VALORANT_MATCH_CONFIG } from "../valorant/valorantConfig.js";
import { FULL_HISTORY_SORT, PAGE_SIZE } from "./matchSync.js";

const integrations = {
  "cs-go": { sync: syncCsgoMatches, endpoint: CSGO_MATCH_CONFIG.past.endpoint },
  valorant: { sync: syncValorantMatches, endpoint: VALORANT_MATCH_CONFIG.past.endpoint },
};
const REQUEST_INTERVAL_MS = 4000;
const RECENT_WINDOW_MS = 12 * 60 * 60 * 1000;

function errorMessage(error) {
  const status = error?.response?.status;
  if (Number.isInteger(status)) return `PandaScore retornou HTTP ${status}.`;
  if (error?.name === "CanceledError" || error?.name === "AbortError") {
    return "Atualização interrompida.";
  }
  return "Não foi possível consultar ou salvar as partidas. Consulte os logs do servidor.";
}

export function createManualMatchSync({
  getDb = getDatabase, getClient, logger = console,
  clock = () => performance.now(),
  wait = (ms, signal) => sleep(ms, undefined, { signal }),
} = {}) {
  let task;
  let controller;
  let lastRequestFinishedAt;

  function getRuns(page = 1, perPage = 10) {
    const db = getDb();
    const total = db.prepare("SELECT COUNT(*) AS count FROM manual_match_syncs").get().count;
    const runs = db.prepare(`
      SELECT id, started_at AS startedAt, finished_at AS finishedAt, status, kind
      FROM manual_match_syncs ORDER BY id DESC LIMIT ? OFFSET ?
    `).all(perPage, (page - 1) * perPage);
    const getGames = db.prepare(`
      SELECT slug, name, status, pages, matches, error,
        start_page AS startPage, last_page AS lastPage FROM manual_match_sync_games
      WHERE sync_id = ? ORDER BY name, slug
    `);
    return {
      data: runs.map((run) => ({ ...run, games: getGames.all(run.id) })),
      active: Boolean(db.prepare("SELECT 1 FROM manual_match_syncs WHERE status = 'running'").get()),
      pagination: { page, perPage, total },
    };
  }

  function recover() {
    const db = getDb();
    db.transaction(() => {
      db.prepare(`
        UPDATE manual_match_sync_games SET status = 'interrupted', error = 'Atualização interrompida.'
        WHERE sync_id IN (SELECT id FROM manual_match_syncs WHERE status = 'running')
          AND status IN ('pending', 'running')
      `).run();
      db.prepare(`
        UPDATE manual_match_syncs SET status = 'interrupted', finished_at = ?
        WHERE status = 'running'
      `).run(new Date().toISOString());
    })();
  }

  async function run(id, games, signal, kind, startedAt) {
    const db = getDb();
    const updateGame = db.prepare(`
      UPDATE manual_match_sync_games SET status = ?, error = ? WHERE sync_id = ? AND slug = ?
    `);
    const addPage = db.prepare(`
      UPDATE manual_match_sync_games SET pages = pages + 1, matches = matches + ?, last_page = ?
      WHERE sync_id = ? AND slug = ?
    `);
    const getCheckpoint = db.prepare(`
      SELECT endpoint, sort, page_size AS pageSize, last_page AS lastPage, completed
      FROM manual_match_sync_checkpoints WHERE slug = ?
    `);
    const resetCheckpoint = db.prepare(`
      INSERT INTO manual_match_sync_checkpoints (slug, endpoint, sort, page_size, last_page, completed)
      VALUES (?, ?, ?, ?, 0, 0)
      ON CONFLICT(slug) DO UPDATE SET endpoint = excluded.endpoint, sort = excluded.sort,
        page_size = excluded.page_size, last_page = 0, completed = 0
    `);
    const saveCheckpoint = db.prepare(`
      UPDATE manual_match_sync_checkpoints
      SET last_page = MAX(last_page, ?), completed = ? WHERE slug = ?
    `);
    const beginGame = db.transaction((game, endpoint) => {
      const checkpoint = getCheckpoint.get(game.slug);
      const compatible = checkpoint && checkpoint.endpoint === endpoint &&
        checkpoint.sort === FULL_HISTORY_SORT && checkpoint.pageSize === PAGE_SIZE;
      const resume = compatible && !checkpoint.completed;
      const startPage = resume ? Math.max(1, checkpoint.lastPage - 3) : 1;
      if (!resume) resetCheckpoint.run(game.slug, endpoint, FULL_HISTORY_SORT, PAGE_SIZE);
      db.prepare(`
        UPDATE manual_match_sync_games SET status = 'running', error = NULL, start_page = ?
        WHERE sync_id = ? AND slug = ?
      `).run(startPage, id, game.slug);
      return startPage;
    });
    let rateLimited = false;
    for (const game of games) {
      if (!Object.hasOwn(integrations, game.slug)) continue;
      if (signal.aborted || rateLimited) {
        updateGame.run(signal.aborted ? "interrupted" : "failed",
          signal.aborted ? "Atualização interrompida." : "Limite da PandaScore atingido; tente novamente mais tarde.",
          id, game.slug);
        continue;
      }
      try {
        const { sync, endpoint } = integrations[game.slug];
        const startPage = kind === "history" ? beginGame(game, endpoint) : 1;
        if (kind === "recent") updateGame.run("running", null, id, game.slug);
        const client = await getClient();
        const pacedClient = {
          async get(requestEndpoint, options) {
            if (lastRequestFinishedAt !== undefined) {
              let remaining = REQUEST_INTERVAL_MS - (clock() - lastRequestFinishedAt);
              while (remaining > 0) {
                await wait(Math.ceil(remaining), signal);
                remaining = REQUEST_INTERVAL_MS - (clock() - lastRequestFinishedAt);
              }
            }
            signal.throwIfAborted();
            try {
              return await client.get(requestEndpoint, options);
            } finally {
              lastRequestFinishedAt = clock();
            }
          },
        };
        if (kind === "history") {
          await sync({
            client: pacedClient, db, state: "past", fullHistory: true, signal, startPage,
            onPage: (count, page, finalPage) => {
              addPage.run(count, page, id, game.slug);
              saveCheckpoint.run(page, Number(finalPage), game.slug);
            },
          });
        } else {
          const to = Date.parse(startedAt);
          for (const state of ["past", "running", "upcoming"]) {
            await sync({
              client: pacedClient, db, state, signal,
              recentWindow: { from: to - RECENT_WINDOW_MS, to },
              onPage: (count, page) => addPage.run(count, page, id, game.slug),
            });
          }
        }
        updateGame.run("success", null, id, game.slug);
      } catch (error) {
        rateLimited = error?.response?.status === 429;
        const message = errorMessage(error);
        updateGame.run(signal.aborted ? "interrupted" : "failed", message, id, game.slug);
        logger.error(`Manual match synchronization failed for ${game.slug}: ${message}`);
      }
    }

    const items = db.prepare("SELECT status, pages FROM manual_match_sync_games WHERE sync_id = ?").all(id);
    const hasFailure = items.some((item) => item.status !== "success");
    const madeProgress = items.some((item) => item.status === "success" || item.pages > 0);
    const status = signal.aborted ? "interrupted" : !hasFailure ? "success" : madeProgress ? "partial" : "failed";
    db.prepare("UPDATE manual_match_syncs SET status = ?, finished_at = ? WHERE id = ?")
      .run(status, new Date().toISOString(), id);
  }

  function start(kind = "history") {
    if (!["history", "recent"].includes(kind)) return { error: "invalid_kind" };
    const db = getDb();
    const result = db.transaction(() => {
      if (db.prepare("SELECT 1 FROM manual_match_syncs WHERE status = 'running'").get()) {
        return { error: "already_running" };
      }
      const games = db.prepare("SELECT slug, name FROM videogames WHERE isActive = 1 ORDER BY id").all();
      if (!games.some((game) => Object.hasOwn(integrations, game.slug))) {
        return { error: "no_supported_games" };
      }
      const startedAt = new Date().toISOString();
      const id = Number(db.prepare(`
        INSERT INTO manual_match_syncs (started_at, status, kind) VALUES (?, 'running', ?)
      `).run(startedAt, kind).lastInsertRowid);
      const insert = db.prepare(`
        INSERT INTO manual_match_sync_games (sync_id, slug, name, status, error) VALUES (?, ?, ?, ?, ?)
      `);
      for (const game of games) {
        const supported = Object.hasOwn(integrations, game.slug);
        insert.run(id, game.slug, game.name, supported ? "pending" : "unsupported",
          supported ? null : "Jogo sem integração de partidas.");
      }
      return { id, games, startedAt };
    }).immediate();

    if (result.error) return result;
    controller = new AbortController();
    task = run(result.id, result.games, controller.signal, kind, result.startedAt).catch((error) => {
      logger.error("Could not complete manual match synchronization:", errorMessage(error));
      try {
        db.transaction(() => {
          db.prepare(`
            UPDATE manual_match_sync_games SET status = 'failed', error = ?
            WHERE sync_id = ? AND status IN ('running', 'pending')
          `).run("Erro interno durante a atualização.", result.id);
          const progress = db.prepare(`
            SELECT 1 FROM manual_match_sync_games WHERE sync_id = ? AND (pages > 0 OR status = 'success')
          `).get(result.id);
          db.prepare(`
            UPDATE manual_match_syncs SET status = ?, finished_at = ? WHERE id = ?
          `).run(progress ? "partial" : "failed", new Date().toISOString(), result.id);
        })();
      } catch (loggingError) {
        logger.error("Could not persist manual synchronization failure:", errorMessage(loggingError));
      }
    });
    return { id: result.id };
  }

  async function stop() {
    if (controller) controller.abort();
    if (task) await task;
  }

  return { start, getRuns, recover, stop };
}

export const manualMatchSync = createManualMatchSync({
  getClient: async () => (await import("../../integrations/pandascore/client.js")).pandascore,
});
