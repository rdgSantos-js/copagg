// Mantém em memória o snapshot de placares reconstruído a partir do SQLite.

import { readScoreSnapshot } from "../shared/scoreSnapshot.js";
import { getCsgoDatabase } from "./csgoDatabase.js";
import { CSGO_MATCH_CONFIG } from "./csgoConfig.js";

let cache = {
  matches: [],
  updatedAt: null,
};

// Reconstrói o snapshot local sem consultar a PandaScore.
export function hydrateCsgoScoreCache(db = getCsgoDatabase()) {
  cache = readScoreSnapshot(db, CSGO_MATCH_CONFIG.running.syncKey);
  return getCsgoScoreCache();
}

// Retorna uma cópia do snapshot para evitar alterações no estado compartilhado.
export function getCsgoScoreCache() {
  return structuredClone(cache);
}
