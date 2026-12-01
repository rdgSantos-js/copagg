// ------------------------------------------------------------------------------------------
// Mantém em memória os placares de Valorant reconstruídos a partir do SQLite.
// ------------------------------------------------------------------------------------------

import { readScoreSnapshot } from "../shared/scoreSnapshot.js";
import { VALORANT_MATCH_CONFIG } from "./valorantConfig.js";
import { getValorantDatabase } from "./valorantDatabase.js";

// Retorna o snapshot atual de placares de Valorant a partir do banco correspondente.
export function getValorantScores(db = getValorantDatabase()) {
  return readScoreSnapshot(db, VALORANT_MATCH_CONFIG.running.syncKey, "valorant");
}
