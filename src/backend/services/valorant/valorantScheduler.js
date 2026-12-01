// ------------------------------------------------------------------------------------------
// Agenda a sincronização periódica de partidas e catálogos de Valorant.
// ------------------------------------------------------------------------------------------

import { startScoreScheduler } from "../shared/scoreScheduler.js";
import { reconcileMissingLiveMatches } from "../shared/matchSync.js";
import { syncValorantCatalog, syncValorantMatches } from "./valorantSync.js";
import { getValorantDatabase } from "./valorantDatabase.js";

// Configura o agendador compartilhado com os sincronizadores e recursos de Valorant.
export function startValorantScheduler({ client, db = getValorantDatabase(), logger = console } = {}) {
  return startScoreScheduler({
    gameName: "Valorant",
    includeGameInSuccess: true,
    logger,
    syncMatches: (state) => syncValorantMatches({ client, db, state }),
    reconcileMatches: () => reconcileMissingLiveMatches({
      db, videogameSlug: "valorant",
      sync: (matchIds) => syncValorantMatches({ client, db, state: "past", matchIds }),
    }),
    syncCatalog: () => syncValorantCatalog({ client, db }),
  });
}
