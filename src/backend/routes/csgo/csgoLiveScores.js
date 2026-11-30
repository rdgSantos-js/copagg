// ------------------------------------------------------------------------------------------
// Configura a rota de placares ao vivo de Counter-Strike a partir do cache local.
// ------------------------------------------------------------------------------------------

import { createLiveScoresRouter } from "../shared/liveScores.js";
import { getCsgoScoreCache } from "../../services/csgo/csgoScoreCache.js";

export { getLiveScoreMatches } from "../shared/liveScores.js";

export default createLiveScoresRouter({
  game: "counter-strike",
  getSnapshot: getCsgoScoreCache,
});
