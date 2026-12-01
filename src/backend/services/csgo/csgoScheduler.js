// ------------------------------------------------------------------------------------------
// Agenda a sincronização periódica de partidas e catálogos de Counter-Strike.
// ------------------------------------------------------------------------------------------

import { pandascore } from "../../integrations/pandascore/client.js";
import { startScoreScheduler } from "../shared/scoreScheduler.js";
import { reconcileMissingLiveMatches } from "../shared/matchSync.js";
import { getCsgoDatabase } from "./csgoDatabase.js";
import { syncCsgoCatalog, syncCsgoMatches } from "./csgoSync.js";

let stopActiveScheduler;

// Inicia as tarefas periódicas de Counter-Strike e reutiliza a instância já ativa.
export function startCsgoScoreScheduler({
  client = pandascore,
  db = getCsgoDatabase(),
  runningIntervalMs,
  upcomingIntervalMs,
  pastIntervalMs,
  catalogIntervalMs,
  logger = console,
} = {}) {
  if (stopActiveScheduler) return stopActiveScheduler;

  const stop = startScoreScheduler({
    gameName: "Counter-Strike",
    logger,
    runningIntervalMs,
    upcomingIntervalMs,
    pastIntervalMs,
    catalogIntervalMs,
    pastJobName: "past matches (30-day window)",
    catalogJobName: "videogame, league, series, and tournament catalogs",
    syncMatches: (state) => syncCsgoMatches({ client, db, state }),
    reconcileMatches: () => reconcileMissingLiveMatches({
      db, videogameSlug: "cs-go",
      sync: (matchIds) => syncCsgoMatches({ client, db, state: "past", matchIds }),
    }),
    syncCatalog: () => syncCsgoCatalog({ client, db }),
  });
  // Interrompe o agendador e libera a referência global para permitir reinício.
  const stopScheduler = () => {
    if (stopActiveScheduler === stopScheduler) {
      stopActiveScheduler = undefined;
    }
    return stop();
  };
  stopActiveScheduler = stopScheduler;
  return stopScheduler;
}
