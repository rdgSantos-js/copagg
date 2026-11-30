// ------------------------------------------------------------------------------------------
// Adapta as respostas da PandaScore para associar registros ao videogame e à liga corretos.
// ------------------------------------------------------------------------------------------

// Garante que o videogame retornado corresponda ao jogo configurado para esta integração.
function normalizeVideogame(game, videogame) {
  if (game?.slug && game.slug !== videogame.slug) {
    throw new TypeError(`PandaScore returned a videogame other than ${videogame.name}.`);
  }
  return { ...game, name: game?.name ?? videogame.name, slug: videogame.slug };
}

// Normaliza o ID e os dados de videogame de uma liga quando estão disponíveis.
function normalizeLeague(league, id, videogame) {
  const leagueId = league?.id ?? id;
  if (!Number.isInteger(leagueId)) return league;
  return {
    ...league,
    id: leagueId,
    videogame: normalizeVideogame(league?.videogame, videogame),
  };
}

// Prepara cada registro da API com liga e videogame normalizados antes do mapeamento.
function prepareRecord(record, endpoint, videogame, leagueEndpoint) {
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    throw new TypeError(`PandaScore returned an invalid ${videogame.name} record.`);
  }
  if (endpoint === leagueEndpoint) {
    return { ...record, videogame: normalizeVideogame(record.videogame, videogame) };
  }

  const series = record.serie ?? record.tournament?.serie;
  const league = record.league ?? series?.league ?? record.tournament?.league;
  const leagueId =
    league?.id ?? record.league_id ?? series?.league_id ?? record.tournament?.league_id;
  return {
    ...record,
    league: normalizeLeague(league, leagueId, videogame),
    ...(endpoint.includes("/matches/")
      ? { videogame: normalizeVideogame(record.videogame, videogame) }
      : {}),
  };
}

// Adapta um cliente HTTP para normalizar os registros recebidos da PandaScore.
export function createGameClient(client, videogame, leagueEndpoint) {
  if (!client || typeof client.get !== "function") {
    throw new TypeError("A PandaScore-compatible HTTP client is required.");
  }
  return {
    async get(endpoint, options) {
      const response = await client.get(endpoint, options);
      if (!response || !Array.isArray(response.data)) return response;
      return {
        ...response,
        data: response.data.map((record) =>
          prepareRecord(record, endpoint, videogame, leagueEndpoint),
        ),
      };
    },
  };
}
