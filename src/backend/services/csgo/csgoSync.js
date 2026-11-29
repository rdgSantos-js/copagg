import { syncCatalogs } from "../shared/catalogSync.js";
import { syncMatches } from "../shared/matchSync.js";
import { CSGO_CATALOGS, CSGO_MATCH_CONFIG, CSGO_VIDEOGAME } from "./csgoConfig.js";
import { getCsgoDatabase } from "./csgoDatabase.js";
import { hydrateCsgoScoreCache } from "./csgoScoreCache.js";

export function syncCsgoMatches({ db = getCsgoDatabase(), ...options } = {}) {
  return syncMatches({
    ...options,
    db,
    syncConfig: options.syncConfig ?? CSGO_MATCH_CONFIG,
    hydrateCache: options.hydrateCache ?? hydrateCsgoScoreCache,
    videogame: CSGO_VIDEOGAME,
  });
}

export function syncCsgoLiveScores(options = {}) {
  return syncCsgoMatches({ ...options, state: "running" });
}

export function syncCsgoCatalog({ db = getCsgoDatabase(), ...options } = {}) {
  return syncCatalogs({
    ...options,
    db,
    catalogs: options.catalogs ?? CSGO_CATALOGS,
    videogame: CSGO_VIDEOGAME,
  });
}
