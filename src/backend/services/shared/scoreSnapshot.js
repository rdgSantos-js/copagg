// ------------------------------------------------------------------------------------------
// Reconstrói o snapshot de placares a partir das partidas em andamento persistidas no SQLite.
// ------------------------------------------------------------------------------------------

import { getRunningMatches } from "./catalogQueries.js";

// Lê partidas em andamento e seus metadados para montar um snapshot coerente de placares.
export function readScoreSnapshot(db, syncKey, videogameSlug) {
  return db.transaction(() => {
    const metadata = db.prepare(
      "SELECT last_success_at FROM sync_metadata WHERE sync_key = ?",
    ).get(syncKey);
    return {
      matches: getRunningMatches(db, videogameSlug),
      updatedAt: metadata?.last_success_at ?? null,
    };
  })();
}
