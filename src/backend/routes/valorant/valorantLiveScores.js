// ------------------------------------------------------------------------------------------
// Configura a rota de placares ao vivo de Valorant a partir do cache local.
// ------------------------------------------------------------------------------------------

import { createLiveScoresRouter } from "../shared/liveScores.js";
import { getValorantScores } from "../../services/valorant/valorantScoreCache.js";

// Instancia o endpoint de placares associado ao snapshot de Valorant.
export function createValorantLiveScoresRouter(options = {}) {
  return createLiveScoresRouter({
    game: "valorant",
    getSnapshot: () => getValorantScores(options.db),
  });
}

export default createValorantLiveScoresRouter();
