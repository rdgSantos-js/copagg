// ------------------------------------------------------------------------------------------
// Agenda a sincronização periódica de partidas e catálogos de Valorant.
// ------------------------------------------------------------------------------------------

import { startScoreScheduler } from "../shared/scoreScheduler.js";
import { syncValorantCatalog, syncValorantMatches } from "./valorantSync.js";

// Configura o agendador compartilhado com os sincronizadores e recursos de Valorant.
export function startValorantScheduler({ client, db, logger = console } = {}) {
  return startScoreScheduler({
    gameName: "Valorant",
    includeGameInSuccess: true,
    logger,
    syncMatches: (state) => syncValorantMatches({ client, db, state }),
    syncCatalog: () => syncValorantCatalog({ client, db }),
  });
}
