// ------------------------------------------------------------------------------------------
// Expõe consultas locais para equipes, competições, partidas e jogos.
// ------------------------------------------------------------------------------------------




import { Router } from "express";
import { getDatabase } from "../../db/database.js";
import {
  getEntity as getCatalogEntity,
  getGame,
  getHeadToHead,
  getMatchRetrospective,
  getMatch,
  listEntities,
  listGames,
  listMatchesFromDb,
  parseLocalDateOptions,
  parseLocalPagination,
} from "../../services/shared/catalogQueries.js";

const MATCH_STATES = ["upcoming", "running", "past"];

// Converte o ID de rota em inteiro positivo ou responde com erro de validação.
function parseId(request, response) {
  const id = Number(request.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    response.status(400).json({ error: "id must be a positive integer." });
    return null;
  }
  return id;
}

// Aceita IDs numéricos ou slugs válidos e responde com erro para identificadores inválidos.
function parseIdOrSlug(request, response, entityType) {
  const { id } = request.params;
  if (/^\d+$/.test(id)) {
    const numericId = Number(id);
    if (Number.isSafeInteger(numericId) && numericId > 0) {
      return numericId;
    }
  } else if (/^[a-z0-9_-]+$/.test(id)) {
    return id;
  }

  response.status(400).json({
    error: `${entityType} identifier must be a positive integer or a valid slug.`,
  });
  return null;
}

// Valida paginação e filtros de data para endpoints de coleção.
function getListOptions(request, response, resource) {
  const pagination = parseLocalPagination(request.query);
  if (!pagination) {
    response.status(400).json({
      error: "page must be positive and per_page must be between 1 and 100.",
    });
    return null;
  }

  const dateOptions = parseLocalDateOptions(request.query, resource);
  if (dateOptions.error) {
    response.status(400).json({ error: dateOptions.error });
    return null;
  }

  return { ...pagination, ...dateOptions };
}

// Responde com uma página de entidades persistidas localmente.
function listEntity(request, response, type, db, options = {}) {
  const listOptions = getListOptions(request, response, type);
  if (!listOptions) {
    return;
  }

  const search =
    typeof request.query.search === "string" ? request.query.search : "";
  const result = listEntities(
    type,
    {
      ...listOptions,
      search,
      ...options,
    },
    db,
  );
  response.json(result);
}

// Responde com uma entidade local ou 404 sem consultar a PandaScore.
function getEntity(request, response, type, db, videogameSlug) {
  const id = parseId(request, response);
  if (id === null) {
    return;
  }

  const entity = getCatalogEntity(type, id, db, videogameSlug);
  if (!entity) {
    response.status(404).json({ error: `${type} entity not found locally.` });
    return;
  }
  response.json(entity);
}

// Lista partidas locais filtradas pelo estado ou pela entidade competitiva.
function listMatches(request, response, state, parentType, parentId, db, videogameSlug) {
  const listOptions = getListOptions(request, response, "matches");
  if (!listOptions) {
    return;
  }
  response.json(
    listMatchesFromDb(
      {
        ...listOptions,
        state,
        parentType,
        parentId,
        videogameSlug,
      },
      db,
    ),
  );
}

// Cria as rotas com a conexão padrão ou uma conexão isolada para testes.
export function createCatalogRouter(options = {}) {
  const router = Router();
  const getDb = options.getDb ?? (options.db ? () => options.db : () => getDatabase());
  const videogameSlug = options.videogameSlug;
  const listScopedEntity = (request, response, type, db, entityOptions = {}) =>
    listEntity(request, response, type, db, { ...entityOptions, videogameSlug });
  const getScopedEntity = (type, id, db) =>
    getCatalogEntity(type, id, db, videogameSlug);
  const listScopedMatches = (request, response, state, parentType, parentId, db) =>
    listMatches(request, response, state, parentType, parentId, db, videogameSlug);

  router.get("/teams", (request, response) =>
    listScopedEntity(request, response, "teams", getDb()),
  );
  router.get("/teams/:id", (request, response) => {
    const id = parseIdOrSlug(request, response, "team");
    if (id === null) {
      return;
    }

    const team = getScopedEntity("teams", id, getDb());
    if (!team) {
      response.status(404).json({ error: "Team not found locally." });
      return;
    }
    response.json(team);
  });

  // Lista as ligas sincronizadas e permite localizar uma liga por ID.
  router.get("/leagues", (request, response) =>
    listScopedEntity(request, response, "leagues", getDb()),
  );
  router.get("/leagues/:id/series", (request, response) => {
    const id = parseId(request, response);
    if (id === null) {
      return;
    }
    if (!getScopedEntity("leagues", id, getDb())) {
      response.status(404).json({ error: "League not found locally." });
      return;
    }
    listScopedEntity(request, response, "series", getDb(), { parentId: id });
  });
  router.get("/leagues/:id/matches", (request, response) => {
    const id = parseId(request, response);
    if (id === null) {
      return;
    }
    if (!getScopedEntity("leagues", id, getDb())) {
      response.status(404).json({ error: "League not found locally." });
      return;
    }
    listScopedMatches(request, response, undefined, "league", id, getDb());
  });
  router.get("/leagues/:id", (request, response) =>
    getEntity(request, response, "leagues", getDb(), videogameSlug),
  );

  // Lista as séries sincronizadas, suas ligas e torneios associados.
  router.get("/series", (request, response) =>
    listScopedEntity(request, response, "series", getDb()),
  );
  router.get("/series/:id/tournaments", (request, response) => {
    const id = parseId(request, response);
    if (id === null) {
      return;
    }
    if (!getScopedEntity("series", id, getDb())) {
      response.status(404).json({ error: "Series not found locally." });
      return;
    }
    listScopedEntity(request, response, "tournaments", getDb(), { parentId: id });
  });
  router.get("/series/:id/matches", (request, response) => {
    const id = parseId(request, response);
    if (id === null) {
      return;
    }
    if (!getScopedEntity("series", id, getDb())) {
      response.status(404).json({ error: "Series not found locally." });
      return;
    }
    listScopedMatches(request, response, undefined, "series", id, getDb());
  });
  router.get("/series/:id", (request, response) =>
    getEntity(request, response, "series", getDb(), videogameSlug),
  );

  // Lista torneios conhecidos e expõe o recorte de torneios futuros.
  router.get("/tournaments", (request, response) =>
    listScopedEntity(request, response, "tournaments", getDb()),
  );
  router.get("/tournaments/upcoming", (request, response) =>
    listScopedEntity(request, response, "tournaments", getDb(), { upcomingOnly: true }),
  );
  router.get("/tournaments/:id/matches", (request, response) => {
    const id = parseId(request, response);
    if (id === null) {
      return;
    }
    if (!getScopedEntity("tournaments", id, getDb())) {
      response.status(404).json({ error: "Tournament not found locally." });
      return;
    }
    listScopedMatches(request, response, undefined, "tournament", id, getDb());
  });
  router.get("/tournaments/:id", (request, response) =>
    getEntity(request, response, "tournaments", getDb(), videogameSlug),
  );

  // Disponibiliza listas locais de partidas nos estados públicos da PandaScore.
  router.get("/matches", (request, response) => {
    const state =
      typeof request.query.state === "string" ? request.query.state : undefined;
    if (state && !MATCH_STATES.includes(state)) {
      response.status(400).json({
        error: "state must be upcoming, running, or past.",
      });
      return;
    }
    listScopedMatches(request, response, state, undefined, undefined, getDb());
  });
  for (const state of MATCH_STATES) {
    router.get(`/matches/${state}`, (request, response) =>
      listScopedMatches(request, response, state, undefined, undefined, getDb()),
    );
  }

  // Devolve jogos/mapas da partida somente quando vierem em dados já sincronizados.
  router.get("/matches/:id/head-to-head", (request, response) => {
    const id = parseId(request, response);
    if (id === null) return;
    const db = getDb();
    const match = getMatch(id, db, videogameSlug);
    if (!match) {
      response.status(404).json({ error: "Match not found locally." });
      return;
    }
    response.json({ data: getHeadToHead(match, db) });
  });

  router.get("/matches/:id/retrospective", (request, response) => {
    const id = parseId(request, response);
    if (id === null) return;
    const db = getDb();
    const match = getMatch(id, db, videogameSlug);
    if (!match) {
      response.status(404).json({ error: "Match not found locally." });
      return;
    }
    response.json({ data: getMatchRetrospective(match, db) });
  });

  router.get("/matches/:id/games", (request, response) => {
    const id = parseId(request, response);
    if (id === null) {
      return;
    }
    if (!getMatch(id, getDb(), videogameSlug)) {
      response.status(404).json({ error: "Match not found locally." });
      return;
    }
    const listOptions = getListOptions(request, response, "games");
    if (!listOptions) {
      return;
    }
    response.json(listGames(id, listOptions, getDb()));
  });
  router.get("/matches/:id", (request, response) => {
    const id = parseIdOrSlug(request, response, "match");
    if (id === null) {
      return;
    }
    const match = getMatch(id, getDb(), videogameSlug);
    if (!match) {
      response.status(404).json({ error: "Match not found locally." });
      return;
    }
    response.json(match);
  });

  // Busca um jogo/mapa presente no SQLite, sem chamar endpoints Historical.
  router.get("/games/:id", (request, response) => {
    const id = parseId(request, response);
    if (id === null) {
      return;
    }
    const game = getGame(id, getDb(), videogameSlug);
    if (!game) {
      response.status(404).json({ error: "Game not found locally." });
      return;
    }
    response.json(game);
  });

  return router;
}

