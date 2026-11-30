// ------------------------------------------------------------------------------------------
// Reúne a identificação de Valorant e os endpoints usados para sincronizar seus dados.
// ------------------------------------------------------------------------------------------

import { PANDASCORE_ENDPOINTS } from "../../integrations/pandascore/endpoints.js";

export const VALORANT_VIDEOGAME = { name: "Valorant", slug: "valorant" };

export const VALORANT_MATCH_CONFIG = {
  running: { endpoint: PANDASCORE_ENDPOINTS.valorant.runningMatches, syncKey: "valorant_running" },
  upcoming: { endpoint: PANDASCORE_ENDPOINTS.valorant.upcomingMatches, syncKey: "valorant_upcoming" },
  past: { endpoint: PANDASCORE_ENDPOINTS.valorant.pastMatches, syncKey: "valorant_past" },
};

export const VALORANT_CATALOGS = [
  { key: "valorant_leagues", endpoint: PANDASCORE_ENDPOINTS.valorant.leagues, type: "league" },
  { key: "valorant_series", endpoint: PANDASCORE_ENDPOINTS.valorant.series, type: "series" },
  { key: "valorant_tournaments", endpoint: PANDASCORE_ENDPOINTS.valorant.upcomingTournaments, type: "tournament" },
];
