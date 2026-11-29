import { readScoreSnapshot } from "../shared/scoreSnapshot.js";
import { VALORANT_MATCH_CONFIG } from "./valorantConfig.js";
import { getValorantDatabase } from "./valorantDatabase.js";

export function getValorantScores(db = getValorantDatabase()) {
  return readScoreSnapshot(db, VALORANT_MATCH_CONFIG.running.syncKey);
}
