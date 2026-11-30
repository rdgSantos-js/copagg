// ------------------------------------------------------------------------------------------
// Conecta a configuração e o cache de Counter-Strike aos sincronizadores compartilhados.
// ------------------------------------------------------------------------------------------

import { syncCatalogs } from "../shared/catalogSync.js";
import { syncMatches } from "../shared/matchSync.js";
import { CSGO_CATALOGS, CSGO_MATCH_CONFIG, CSGO_VIDEOGAME } from "./csgoConfig.js";
import { getCsgoDatabase } from "./csgoDatabase.js";
import { hydrateCsgoScoreCache } from "./csgoScoreCache.js";

// Sincroniza um estado de partidas de Counter-Strike e atualiza seu cache de placares.
export function syncCsgoMatches({ db = getCsgoDatabase(), ...options } = {}) {
  return syncMatches({
    ...options,
    db,
    syncConfig: options.syncConfig ?? CSGO_MATCH_CONFIG,
    hydrateCache: options.hydrateCache ?? hydrateCsgoScoreCache,
    videogame: CSGO_VIDEOGAME,
  });
}

// Executa a sincronização específica das partidas que estão em andamento.
export function syncCsgoLiveScores(options = {}) {
  return syncCsgoMatches({ ...options, state: "running" });
}

// Sincroniza os catálogos configurados de Counter-Strike no banco local.
export function syncCsgoCatalog({ db = getCsgoDatabase(), ...options } = {}) {
  return syncCatalogs({
    ...options,
    db,
    catalogs: options.catalogs ?? CSGO_CATALOGS,
    videogame: CSGO_VIDEOGAME,
  });
}
