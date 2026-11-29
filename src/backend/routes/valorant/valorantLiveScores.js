import { createLiveScoresRouter } from "../shared/liveScores.js";
import { getValorantScores } from "../../services/valorant/valorantScoreCache.js";

export function createValorantLiveScoresRouter(options = {}) {
  return createLiveScoresRouter({
    game: "valorant",
    getSnapshot: () => getValorantScores(options.db),
  });
}

export default createValorantLiveScoresRouter();
