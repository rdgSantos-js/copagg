import { pandascore } from "../../integrations/pandascore/client.js";
import { startScoreScheduler } from "../shared/scoreScheduler.js";
import { getCsgoDatabase } from "./csgoDatabase.js";
import { syncCsgoCatalog, syncCsgoMatches } from "./csgoSync.js";

let stopActiveScheduler;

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
    syncCatalog: () => syncCsgoCatalog({ client, db }),
  });
  const stopScheduler = () => {
    if (stopActiveScheduler === stopScheduler) {
      stopActiveScheduler = undefined;
    }
    return stop();
  };
  stopActiveScheduler = stopScheduler;
  return stopScheduler;
}
