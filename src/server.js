// ------------------------------------------------------------------------------------------
// É o ponto de entrada executável do serviço: carrega o ambiente, valida a porta,
// inicializa o banco SQLite, recompõe o cache persistente e inicia o servidor Express com
// o sincronizador de Counter-Strike. Também trata sinais de encerramento para parar o
// agendamento e fechar conexões de forma controlada.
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

// Lê e valida a porta HTTP configurada para o servidor.
const port = Number(process.env.PORT || 3000);

if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

// Abre o banco, remove logs expirados e carrega o cache persistido.
const db = getCsgoDatabase();
const valorantDb = getValorantDatabase();
purgeOldPandaScoreErrorLogs(db);
purgeOldPandaScoreErrorLogs(valorantDb);
purgeOldPandaScoreRequestLogs(db);
hydrateCsgoScoreCache(db);

// Inicia a API HTTP e o sincronizador agendado de placares.
const server = app.listen(port, () => {
  console.info(`Live-score API listening on port ${port}.`);
});

const stopScheduler = startCsgoScoreScheduler({ db });
const stopValorantScheduler = startValorantScheduler({ client: pandascore, db: valorantDb });
let shuttingDown = false;

// Para o agendador e fecha o servidor e o banco durante o encerramento.
function shutdown() {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;

  const csgoStopped = stopScheduler();
  const valorantStopped = stopValorantScheduler();
  server.close(async (error) => {
    if (error) {
      console.error("Could not close the HTTP server:", error.message);
      process.exitCode = 1;
    }

    await Promise.all([csgoStopped, valorantStopped]);
    db.close();
    valorantDb.close();
  });
}

// Trata sinais do sistema para encerrar o serviço de forma controlada.
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
