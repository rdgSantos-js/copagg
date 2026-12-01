import "dotenv/config";
import { getCsgoDatabase } from "./backend/services/csgo/csgoDatabase.js";
import { startCsgoScoreScheduler } from "./backend/services/csgo/csgoScheduler.js";
import { getValorantDatabase } from "./backend/services/valorant/valorantDatabase.js";
import { startValorantScheduler } from "./backend/services/valorant/valorantScheduler.js";
import { pandascore } from "./backend/integrations/pandascore/client.js";
import { purgeOldPandaScoreErrorLogs } from "./backend/integrations/pandascore/errorLog.js";
import { purgeOldPandaScoreRequestLogs } from "./backend/integrations/pandascore/requestLog.js";

const db = getCsgoDatabase();
if (getValorantDatabase() !== db) {
  throw new Error("All videogames must use the shared SQLite database.");
}
purgeOldPandaScoreErrorLogs(db);
purgeOldPandaScoreRequestLogs(db);

const stopCsgo = startCsgoScoreScheduler({ db });
const stopValorant = startValorantScheduler({ client: pandascore, db });
console.info("Automatic synchronization started.");

let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  await Promise.all([stopCsgo(), stopValorant()]);
  db.close();
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
