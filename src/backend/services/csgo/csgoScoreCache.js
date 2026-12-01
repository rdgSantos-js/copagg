// Mantém em memória o snapshot de placares reconstruído a partir do SQLite.

import { readScoreSnapshot } from "../shared/scoreSnapshot.js";
import { getCsgoDatabase } from "./csgoDatabase.js";
import { CSGO_MATCH_CONFIG } from "./csgoConfig.js";

let cache = {
  matches: [],
  updatedAt: null,
};
let cacheDatabase;
let dataVersion;

// Reconstrói o snapshot local sem consultar a PandaScore.
export function hydrateCsgoScoreCache(db = getCsgoDatabase()) {
  cacheDatabase = db;
  dataVersion = db.pragma("data_version", { simple: true });
  cache = readScoreSnapshot(db, CSGO_MATCH_CONFIG.running.syncKey, "cs-go");
  return structuredClone(cache);
}

// Retorna uma cópia do snapshot para evitar alterações no estado compartilhado.
export function getCsgoScoreCache() {
  if (cacheDatabase?.open && cacheDatabase.pragma("data_version", { simple: true }) !== dataVersion) {
    return hydrateCsgoScoreCache(cacheDatabase);
  }
  return structuredClone(cache);
}
