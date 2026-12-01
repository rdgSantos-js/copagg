// ------------------------------------------------------------------------------------------
// É o ponto de entrada executável do serviço: carrega o ambiente, valida a porta,
// inicializa o banco SQLite, recompõe o cache persistente e inicia o servidor Express.
// Os agendadores podem ser desativados com --no-scheduler.
// ------------------------------------------------------------------------------------------




import "dotenv/config";
import app from "./app.js";
import { getCsgoDatabase } from "./backend/services/csgo/csgoDatabase.js";
import { hydrateCsgoScoreCache } from "./backend/services/csgo/csgoScoreCache.js";
import { purgeOldPandaScoreErrorLogs } from "./backend/integrations/pandascore/errorLog.js";
import { purgeOldPandaScoreRequestLogs } from "./backend/integrations/pandascore/requestLog.js";
import { startCsgoScoreScheduler } from "./backend/services/csgo/csgoScheduler.js";
import { pandascore } from "./backend/integrations/pandascore/client.js";
import { getValorantDatabase } from "./backend/services/valorant/valorantDatabase.js";
import { startValorantScheduler } from "./backend/services/valorant/valorantScheduler.js";
import { manualMatchSync } from "./backend/services/shared/manualMatchSync.js";

// Lê e valida a porta HTTP configurada para o servidor.
const port = Number(process.env.PORT || 3000);

if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

// Abre o banco, remove logs expirados e carrega o cache persistido.
const db = getCsgoDatabase();
const valorantDb = getValorantDatabase();
if (valorantDb !== db) {
  throw new Error("All videogames must use the shared SQLite database.");
}
purgeOldPandaScoreErrorLogs(db);
purgeOldPandaScoreRequestLogs(db);
hydrateCsgoScoreCache(db);
manualMatchSync.recover();

// Inicia a API HTTP e, salvo quando desativados, os sincronizadores agendados.
const server = app.listen(port, () => {
  console.info(`Live-score API listening on port ${port}.`);
});

const schedulersEnabled = !process.argv.includes("--no-scheduler");
const stopScheduler = schedulersEnabled ? startCsgoScoreScheduler({ db }) : null;
const stopValorantScheduler = schedulersEnabled
  ? startValorantScheduler({ client: pandascore, db: valorantDb })
  : null;
if (!schedulersEnabled) console.info("Automatic schedulers are disabled.");
let shuttingDown = false;

// Para o agendador e fecha o servidor e o banco durante o encerramento.
function shutdown() {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;

  const csgoStopped = stopScheduler?.();
  const valorantStopped = stopValorantScheduler?.();
  const manualStopped = manualMatchSync.stop();
  server.close(async (error) => {
    if (error) {
      console.error("Could not close the HTTP server:", error.message);
      process.exitCode = 1;
    }

    await Promise.all([csgoStopped, valorantStopped, manualStopped]);
    db.close();
  });
}

// Trata sinais do sistema para encerrar o serviço de forma controlada.
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
