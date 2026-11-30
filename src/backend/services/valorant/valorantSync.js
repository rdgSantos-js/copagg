// ------------------------------------------------------------------------------------------
// Conecta a configuração e o cache de Valorant aos sincronizadores compartilhados.
// ------------------------------------------------------------------------------------------

import { syncCatalogs } from "../shared/catalogSync.js";
import { syncMatches } from "../shared/matchSync.js";
import { createGameClient } from "../shared/gameClient.js";
import { PANDASCORE_ENDPOINTS } from "../../integrations/pandascore/endpoints.js";
import { VALORANT_CATALOGS, VALORANT_MATCH_CONFIG, VALORANT_VIDEOGAME } from "./valorantConfig.js";
import { getValorantDatabase } from "./valorantDatabase.js";
import { getValorantScores } from "./valorantScoreCache.js";

// Sincroniza as partidas de Valorant com seu banco e cache locais.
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

// Sincroniza os catálogos de Valorant usando os endpoints configurados para o jogo.
export function syncValorantCatalog({ client, db = getValorantDatabase(), ...options } = {}) {
  return syncCatalogs({
    ...options,
    client: createGameClient(client, VALORANT_VIDEOGAME, PANDASCORE_ENDPOINTS.valorant.leagues),
    db,
    catalogs: VALORANT_CATALOGS,
    videogame: VALORANT_VIDEOGAME,
  });
}
