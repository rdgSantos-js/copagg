import { startScoreScheduler } from "../shared/scoreScheduler.js";
import { syncValorantCatalog, syncValorantMatches } from "./valorantSync.js";

export function startValorantScheduler({ client, db, logger = console } = {}) {
  return startScoreScheduler({
    gameName: "Valorant",
    includeGameInSuccess: true,
    logger,
    syncMatches: (state) => syncValorantMatches({ client, db, state }),
    syncCatalog: () => syncValorantCatalog({ client, db }),
  });
}
