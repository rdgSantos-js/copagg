import { syncCatalogs } from "../shared/catalogSync.js";
import { syncMatches } from "../shared/matchSync.js";
import { createGameClient } from "../shared/gameClient.js";
import { PANDASCORE_ENDPOINTS } from "../../integrations/pandascore/endpoints.js";
import { VALORANT_CATALOGS, VALORANT_MATCH_CONFIG, VALORANT_VIDEOGAME } from "./valorantConfig.js";
import { getValorantDatabase } from "./valorantDatabase.js";
import { getValorantScores } from "./valorantScoreCache.js";

export function syncValorantMatches({ client, db = getValorantDatabase(), ...options } = {}) {
  return syncMatches({
    ...options,
    client: createGameClient(client, VALORANT_VIDEOGAME, PANDASCORE_ENDPOINTS.valorant.leagues),
    db,
    syncConfig: VALORANT_MATCH_CONFIG,
    hydrateCache: getValorantScores,
    videogame: VALORANT_VIDEOGAME,
  });
}

export function syncValorantCatalog({ client, db = getValorantDatabase(), ...options } = {}) {
  return syncCatalogs({
    ...options,
    client: createGameClient(client, VALORANT_VIDEOGAME, PANDASCORE_ENDPOINTS.valorant.leagues),
    db,
    catalogs: VALORANT_CATALOGS,
    videogame: VALORANT_VIDEOGAME,
  });
}
