import { getRunningMatches } from "./catalogQueries.js";

export function readScoreSnapshot(db, syncKey) {
  const metadata = db.prepare(
    "SELECT last_success_at FROM sync_metadata WHERE sync_key = ?",
  ).get(syncKey);
  return {
    matches: getRunningMatches(db),
    updatedAt: metadata?.last_success_at ?? null,
  };
}
