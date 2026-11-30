// ------------------------------------------------------------------------------------------
// Reúne a identificação de Counter-Strike e os endpoints usados para sincronizar seus dados.
// ------------------------------------------------------------------------------------------

import { PANDASCORE_ENDPOINTS } from "../../integrations/pandascore/endpoints.js";

export const CSGO_VIDEOGAME = { name: "Counter-Strike", slug: "cs-go" };

export const CSGO_MATCH_CONFIG = {
  upcoming: { endpoint: PANDASCORE_ENDPOINTS.csgo.upcomingMatches, syncKey: "csgo_upcoming" },
  running: { endpoint: PANDASCORE_ENDPOINTS.csgo.runningMatches, syncKey: "csgo_running" },
  past: { endpoint: PANDASCORE_ENDPOINTS.csgo.pastMatches, syncKey: "csgo_past" },
};

export const CSGO_CATALOGS = [
  { key: "videogames", endpoint: PANDASCORE_ENDPOINTS.videogames, type: "videogame" },
  { key: "csgo_leagues", endpoint: PANDASCORE_ENDPOINTS.csgo.leagues, type: "league" },
  { key: "csgo_series", endpoint: PANDASCORE_ENDPOINTS.csgo.series, type: "series" },
  { key: "csgo_tournaments", endpoint: PANDASCORE_ENDPOINTS.csgo.upcomingTournaments, type: "tournament" },
];
