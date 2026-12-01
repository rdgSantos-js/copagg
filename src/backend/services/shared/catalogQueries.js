// ------------------------------------------------------------------------------------------
// Consulta a hierarquia competitiva, partidas e jogos persistidos no SQLite.
// ------------------------------------------------------------------------------------------




import { getDatabase } from "../../db/database.js";

function teamLogoSql(alias, variant) {
  const column = variant === "normal" ? "image_url" : "dark_mode_image_url";
  return `CASE WHEN NULLIF(TRIM(${alias}.${column}), '') IS NOT NULL
    OR EXISTS (SELECT 1 FROM team_logos logo WHERE logo.team_id = ${alias}.id AND logo.variant = '${variant}')
    THEN '/api/team-logos/' || ${alias}.id || '/${variant}' ELSE NULL END`;
}

const ENTITY_QUERIES = {
  leagues: {
    from:
      "leagues l LEFT JOIN videogames vg ON vg.id = l.videogame_id",
    select:
      "l.id, l.name, l.slug, l.url, l.image_url AS imageUrl, vg.id AS videogameId, vg.name AS videogameName, vg.slug AS videogameSlug",
    orderBy: "l.name, l.id",
    search: "(l.name LIKE ? OR l.slug LIKE ?)",
    idColumn: "l.id",
    videogameCondition: "l.videogame_id = (SELECT id FROM videogames WHERE slug = ?)",
    upcomingColumn: null,
    parentColumn: null,
  },
  series: {
    from: "series s LEFT JOIN leagues l ON l.id = s.league_id",
    select:
      "s.id, s.league_id AS leagueId, s.name, s.slug, s.begin_at AS beginAt, s.end_at AS endAt, s.full_name AS fullName, s.modified_at AS modifiedAt, s.season, s.winner_id AS winnerId, s.winner_type AS winnerType, s.year, l.name AS leagueName",
    orderBy: "s.begin_at DESC, s.id",
    search: "(s.name LIKE ? OR s.slug LIKE ?)",
    idColumn: "s.id",
    videogameCondition: "l.videogame_id = (SELECT id FROM videogames WHERE slug = ?)",
    upcomingColumn: null,
    parentColumn: "s.league_id",
  },
  tournaments: {
    from:
      "tournaments t LEFT JOIN series s ON s.id = t.series_id LEFT JOIN leagues l ON l.id = COALESCE(t.league_id, s.league_id)",
    select:
      "t.id, t.series_id AS seriesId, t.league_id AS leagueId, t.name, t.slug, t.tier, t.begin_at AS beginAt, t.end_at AS endAt, t.type, t.country, t.detailed_stats AS detailedStats, t.winner_id AS winnerId, t.winner_type AS winnerType, t.region, t.modified_at AS modifiedAt, t.prizepool, t.has_bracket AS hasBracket, t.live_supported AS liveSupported, s.name AS seriesName",
    orderBy: "t.begin_at, t.id",
    search: "(t.name LIKE ? OR t.slug LIKE ?)",
    idColumn: "t.id",
    videogameCondition: "l.videogame_id = (SELECT id FROM videogames WHERE slug = ?)",
    upcomingColumn: "t.begin_at",
    parentColumn: "t.series_id",
  },
  teams: {
    from: "teams t",
    select:
      `t.id, t.acronym, ${teamLogoSql("t", "dark")} AS darkModeImageUrl, ${teamLogoSql("t", "normal")} AS imageUrl, t.location, t.modified_at AS modifiedAt, t.name, t.slug`,
    orderBy: "t.name, t.id",
    search: "(t.name LIKE ? OR t.slug LIKE ? OR t.acronym LIKE ?)",
    idColumn: "t.id",
    slugColumn: "t.slug",
    videogameCondition: `EXISTS (
      SELECT 1
      FROM match_teams mt
      JOIN matches m ON m.id = mt.match_id
      WHERE mt.team_id = t.id
        AND m.videogame_id = (SELECT id FROM videogames WHERE slug = ?)
    )`,
    upcomingColumn: null,
    parentColumn: null,
  },
};

const ENTITY_DATE_COLUMNS = {
  leagues: {},
  series: {
    begin_at: "s.begin_at",
    end_at: "s.end_at",
  },
  tournaments: {
    begin_at: "t.begin_at",
    end_at: "t.end_at",
  },
  teams: {},
};

const MATCH_DATE_COLUMNS = {
  begin_at: "m.begin_at",
  expected_begin_at: "m.expected_begin_at",
  end_at: "m.end_at",
};

const MATCH_SORT_COLUMNS = {
  ...MATCH_DATE_COLUMNS,
  effective_begin_at: "COALESCE(m.begin_at, m.expected_begin_at)",
};

const GAME_DATE_COLUMNS = {
  begin_at: "g.begin_at",
  end_at: "g.end_at",
};

const MATCH_COMPETITION_JOINS = `
  LEFT JOIN tournaments t ON t.id = m.tournament_id
  LEFT JOIN series s ON s.id = COALESCE(m.series_id, t.series_id)
  LEFT JOIN leagues l ON l.id = COALESCE(m.league_id, t.league_id, s.league_id)
`;

const MATCH_SELECT = `
  SELECT
    m.id AS matchId,
    m.tournament_id AS tournamentId,
    m.league_id AS matchLeagueId,
    m.series_id AS matchSeriesId,
    m.slug,
    m.name,
    m.status,
    m.begin_at AS beginAt,
    m.expected_begin_at AS expectedBeginAt,
    m.end_at AS endAt,
    m.scheduled_at AS scheduledAt,
    m.original_scheduled_at AS originalScheduledAt,
    m.detailed_stats AS detailedStats,
    m.draw,
    m.forfeit,
    m.game_advantage AS gameAdvantage,
    m.match_type AS matchType,
    m.modified_at AS modifiedAt,
    m.number_of_games AS numberOfGames,
    m.rescheduled,
    m.videogame_title_id AS videogameTitleId,
    m.videogame_title_name AS videogameTitleName,
    m.videogame_title_slug AS videogameTitleSlug,
    m.videogame_title_videogame_id AS videogameTitleVideogameId,
    m.videogame_version_current AS videogameVersionCurrent,
    m.videogame_version_name AS videogameVersionName,
    m.winner_id AS winnerId,
    m.winner_type AS winnerType,
    match_vg.id AS matchVideogameLocalId,
    match_vg.pandascore_id AS matchVideogameId,
    match_vg.name AS matchVideogameName,
    match_vg.slug AS matchVideogameSlug,
    winner_team.id AS winnerTeamId,
    winner_team.name AS winnerTeamName,
    winner_team.slug AS winnerTeamSlug,
    winner_team.acronym AS winnerTeamAcronym,
    ${teamLogoSql("winner_team", "normal")} AS winnerTeamImageUrl,
    ${teamLogoSql("winner_team", "dark")} AS winnerTeamDarkModeImageUrl,
    winner_team.location AS winnerTeamLocation,
    winner_team.modified_at AS winnerTeamModifiedAt,
    t.name AS tournamentName,
    t.slug AS tournamentSlug,
    t.tier AS tournamentTier,
    t.league_id AS tournamentLeagueId,
    t.type AS tournamentType,
    t.country AS tournamentCountry,
    t.detailed_stats AS tournamentDetailedStats,
    t.winner_id AS tournamentWinnerId,
    t.winner_type AS tournamentWinnerType,
    t.region AS tournamentRegion,
    t.modified_at AS tournamentModifiedAt,
    t.prizepool AS tournamentPrizepool,
    t.has_bracket AS tournamentHasBracket,
    t.live_supported AS tournamentLiveSupported,
    s.id AS seriesId,
    s.name AS seriesName,
    s.slug AS seriesSlug,
    s.full_name AS seriesFullName,
    s.modified_at AS seriesModifiedAt,
    s.season AS seriesSeason,
    s.winner_id AS seriesWinnerId,
    s.winner_type AS seriesWinnerType,
    s.year AS seriesYear,
    l.id AS leagueId,
    l.name AS leagueName,
    l.slug AS leagueSlug,
    l.url AS leagueUrl,
    l.image_url AS leagueImageUrl,
    vg.id AS videogameId,
    vg.name AS videogameName,
    vg.slug AS videogameSlug,
    team.id AS teamId,
    team.name AS teamName,
    team.slug AS teamSlug,
    team.acronym AS teamAcronym,
    ${teamLogoSql("team", "normal")} AS teamImageUrl,
    ${teamLogoSql("team", "dark")} AS teamDarkModeImageUrl,
    team.location AS teamLocation,
    team.modified_at AS teamModifiedAt,
    mt.opponent_type AS opponentType,
    mt.score AS teamScore
  FROM matches m
  LEFT JOIN videogames match_vg ON match_vg.id = m.videogame_id
  LEFT JOIN teams winner_team
    ON m.winner_type = 'Team' AND winner_team.id = m.winner_id
  ${MATCH_COMPETITION_JOINS}
  LEFT JOIN videogames vg ON vg.id = l.videogame_id
  LEFT JOIN match_teams mt ON mt.match_id = m.id
  LEFT JOIN teams team ON team.id = mt.team_id
`;

const GAME_SELECT = `
  SELECT
    g.id,
    g.match_id AS matchId,
    g.position,
    g.status,
    g.begin_at AS beginAt,
    g.end_at AS endAt,
    g.length,
    g.winner_id AS winnerId,
    g.winner_type AS winnerType,
    gt.team_id AS teamId,
    t.name AS teamName,
    gt.score
  FROM games g
  LEFT JOIN game_teams gt ON gt.game_id = g.id
  LEFT JOIN teams t ON t.id = gt.team_id
`;

// Converte colunas relacionais em objetos de entidade adequados para a API local.
function mapEntityRow(type, row) {
  if (type === "tournaments") {
    return {
      ...row,
      detailedStats:
        row.detailedStats === null ? null : Boolean(row.detailedStats),
      hasBracket: row.hasBracket === null ? null : Boolean(row.hasBracket),
      liveSupported:
        row.liveSupported === null ? null : Boolean(row.liveSupported),
    };
  }

  if (type !== "leagues") {
    return row;
  }

  const {
    videogameId,
    videogameName,
    videogameSlug,
    ...league
  } = row;
  return {
    ...league,
    videogame: videogameId
      ? { id: videogameId, name: videogameName, slug: videogameSlug }
      : null,
  };
}

// Valida a paginação local, mantendo os limites da documentação PandaScore.
export function parseLocalPagination(query) {
  const rawPage = query.page ?? query["page[number]"] ?? "1";
  const rawPerPage =
    query.per_page ?? query["page[size]"] ?? "50";
  const page = Number(rawPage);
  const perPage = Number(rawPerPage);

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(perPage) ||
    perPage < 1 ||
    perPage > 100
  ) {
    return null;
  }

  return { page, perPage, offset: (page - 1) * perPage };
}

// Valida filtros de intervalo e ordenação para campos de data-hora permitidos.
export function parseLocalDateOptions(query, resource) {
  const dateColumns = {
    ...ENTITY_DATE_COLUMNS,
    matches: MATCH_DATE_COLUMNS,
    games: GAME_DATE_COLUMNS,
  }[resource];
  if (!dateColumns) {
    throw new TypeError("Unsupported date-query resource.");
  }

  const dateRanges = {};
  for (const key of Object.keys(query)) {
    if (!key.startsWith("range[")) {
      continue;
    }

    const match = /^range\[([a-z_]+)\]$/.exec(key);
    if (!match || !Object.hasOwn(dateColumns, match[1])) {
      return { error: "Unsupported date range field." };
    }
    const value = query[key];
    if (typeof value !== "string") {
      return { error: "Each date range must contain two ISO 8601 timestamps." };
    }

    const bounds = value.split(",");
    if (
      bounds.length !== 2 ||
      bounds.some((bound) => !isIsoTimestamp(bound)) ||
      Date.parse(bounds[0]) > Date.parse(bounds[1])
    ) {
      return {
        error:
          "Each date range must contain valid, ordered ISO 8601 timestamps.",
      };
    }

    dateRanges[match[1]] = { from: bounds[0], to: bounds[1] };
  }

  let sort;
  if (query.sort !== undefined) {
    if (typeof query.sort !== "string") {
      return { error: "sort must name one supported date-time field." };
    }
    const match = /^(-?)([a-z_]+)$/.exec(query.sort);
    const sortColumns = resource === "matches" ? MATCH_SORT_COLUMNS : dateColumns;
    if (!match || !Object.hasOwn(sortColumns, match[2])) {
      return { error: "sort must name one supported date-time field." };
    }
    sort = {
      field: match[2],
      direction: match[1] ? "DESC" : "ASC",
    };
  }

  return { dateRanges, sort };
}

// Confere formato, validade do calendário e parseabilidade de um timestamp ISO 8601.
function isIsoTimestamp(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i.test(
      value,
    )
  ) {
    return false;
  }

  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const calendarDate = new Date(Date.UTC(year, month - 1, day));
  return (
    Number.isFinite(Date.parse(value)) &&
    calendarDate.getUTCFullYear() === year &&
    calendarDate.getUTCMonth() === month - 1 &&
    calendarDate.getUTCDate() === day
  );
}

// Acrescenta filtros de intervalo usando colunas permitidas e parâmetros SQL.
function appendDateConditions(conditions, values, dateRanges, columns) {
  for (const [field, { from, to }] of Object.entries(dateRanges)) {
    const column = columns[field];
    conditions.push(
      `julianday(${column}) >= julianday(?) AND julianday(${column}) <= julianday(?)`,
    );
    values.push(from, to);
  }
}

// Lista uma entidade do catálogo com pesquisa e paginação local.
export function listEntities(
  type,
  {
    page,
    perPage,
    offset,
    search = "",
    upcomingOnly = false,
    parentId,
    dateRanges = {},
    sort,
    videogameSlug,
  },
  db = getDatabase(),
) {
  const config = ENTITY_QUERIES[type];
  if (!config) {
    throw new TypeError("Unsupported catalog entity.");
  }

  const conditions = [];
  const values = [];
  if (search) {
    conditions.push(config.search);
    values.push(
      ...Array(config.search.match(/\?/g).length).fill(`%${search}%`),
    );
  }
  if (upcomingOnly) {
    if (!config.upcomingColumn) {
      throw new TypeError("Upcoming filtering is only available for tournaments.");
    }
    conditions.push(`${config.upcomingColumn} >= ?`);
    values.push(new Date().toISOString());
  }
  if (parentId !== undefined) {
    if (!config.parentColumn || !Number.isInteger(parentId)) {
      throw new TypeError("Unsupported parent filter for this catalog entity.");
    }
    conditions.push(`${config.parentColumn} = ?`);
    values.push(parentId);
  }
  if (videogameSlug) {
    conditions.push(config.videogameCondition);
    values.push(videogameSlug);
  }
  appendDateConditions(
    conditions,
    values,
    dateRanges,
    ENTITY_DATE_COLUMNS[type],
  );

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const orderBy = sort
    ? `julianday(${ENTITY_DATE_COLUMNS[type][sort.field]}) ${sort.direction}, ${config.idColumn}`
    : config.orderBy;
  const rows = db
    .prepare(
      `SELECT ${config.select}
       FROM ${config.from}
       ${where}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
    )
    .all(...values, perPage, offset)
    .map((row) => mapEntityRow(type, row));
  const total = db
    .prepare(
      `SELECT COUNT(*) AS count
       FROM ${config.from}
       ${where}`,
    )
    .get(...values).count;

  return {
    data: rows,
    pagination: { page, perPage, total },
  };
}

// Busca uma entidade pelo ID local e inclui seu pai direto quando disponível.
export function getEntity(type, id, db = getDatabase(), videogameSlug) {
  const config = ENTITY_QUERIES[type];
  if (!config) {
    throw new TypeError("Unsupported catalog entity.");
  }

  const lookupColumn =
    type === "teams" && typeof id === "string" && config.slugColumn
      ? config.slugColumn
      : config.idColumn;
  const gameCondition = videogameSlug ? `AND ${config.videogameCondition}` : "";
  const row = db.prepare(
    `SELECT ${config.select}
     FROM ${config.from}
     WHERE ${lookupColumn} = ? ${gameCondition}`,
  ).get(...(videogameSlug ? [id, videogameSlug] : [id]));
  return row ? mapEntityRow(type, row) : row;
}

// Monta partidas e equipes a partir das relações normalizadas do banco.
function groupMatchRows(rows) {
  const matches = new Map();

  for (const row of rows) {
    let match = matches.get(row.matchId);
    if (!match) {
      match = {
        matchId: row.matchId,
        tournamentId: row.tournamentId,
        leagueId: row.matchLeagueId ?? row.leagueId,
        seriesId: row.matchSeriesId ?? row.seriesId,
        slug: row.slug,
        name: row.name,
        status: row.status,
        beginAt: row.beginAt ?? row.expectedBeginAt,
        expectedBeginAt: row.expectedBeginAt,
        endAt: row.endAt,
        scheduledAt: row.scheduledAt,
        originalScheduledAt: row.originalScheduledAt,
        detailedStats:
          row.detailedStats === null ? null : Boolean(row.detailedStats),
        draw: row.draw === null ? null : Boolean(row.draw),
        forfeit: row.forfeit === null ? null : Boolean(row.forfeit),
        gameAdvantage: row.gameAdvantage,
        matchType: row.matchType,
        modifiedAt: row.modifiedAt,
        numberOfGames: row.numberOfGames,
        rescheduled:
          row.rescheduled === null ? null : Boolean(row.rescheduled),
        videogame: row.matchVideogameLocalId
          ? {
              id: row.matchVideogameId ?? row.matchVideogameLocalId,
              name: row.matchVideogameName,
              slug: row.matchVideogameSlug,
            }
          : null,
        videogameTitle:
          row.videogameTitleId !== null
            ? {
                id: row.videogameTitleId,
                name: row.videogameTitleName,
                slug: row.videogameTitleSlug,
                videogameId: row.videogameTitleVideogameId,
              }
            : null,
        videogameVersion:
          row.videogameVersionName !== null ||
          row.videogameVersionCurrent !== null
            ? {
                current:
                  row.videogameVersionCurrent === null
                    ? null
                    : Boolean(row.videogameVersionCurrent),
                name: row.videogameVersionName,
              }
            : null,
        winner:
          row.winnerTeamId !== null
            ? {
                id: row.winnerTeamId,
                name: row.winnerTeamName,
                slug: row.winnerTeamSlug,
                acronym: row.winnerTeamAcronym,
                imageUrl: row.winnerTeamImageUrl,
                darkModeImageUrl: row.winnerTeamDarkModeImageUrl,
                location: row.winnerTeamLocation,
                modifiedAt: row.winnerTeamModifiedAt,
              }
            : null,
        winnerId: row.winnerId,
        winnerType: row.winnerType,
        opponents: [],
        results: [],
        streamsList: [],
        league: row.leagueId
          ? {
              id: row.leagueId,
              name: row.leagueName,
              slug: row.leagueSlug,
              url: row.leagueUrl,
              imageUrl: row.leagueImageUrl,
              videogame: row.videogameId
                ? {
                    id: row.videogameId,
                    name: row.videogameName,
                    slug: row.videogameSlug,
                  }
                : null,
            }
          : null,
        series: row.seriesId
          ? {
              id: row.seriesId,
              name: row.seriesName,
              slug: row.seriesSlug,
              fullName: row.seriesFullName,
              modifiedAt: row.seriesModifiedAt,
              season: row.seriesSeason,
              winnerId: row.seriesWinnerId,
              winnerType: row.seriesWinnerType,
              year: row.seriesYear,
            }
          : null,
        tournament: row.tournamentId
          ? {
              id: row.tournamentId,
              name: row.tournamentName,
              slug: row.tournamentSlug,
              tier: row.tournamentTier,
              leagueId: row.tournamentLeagueId,
              type: row.tournamentType,
              country: row.tournamentCountry,
              detailedStats:
                row.tournamentDetailedStats === null
                  ? null
                  : Boolean(row.tournamentDetailedStats),
              winnerId: row.tournamentWinnerId,
              winnerType: row.tournamentWinnerType,
              region: row.tournamentRegion,
              modifiedAt: row.tournamentModifiedAt,
              prizepool: row.tournamentPrizepool,
              hasBracket:
                row.tournamentHasBracket === null
                  ? null
                  : Boolean(row.tournamentHasBracket),
              liveSupported:
                row.tournamentLiveSupported === null
                  ? null
                  : Boolean(row.tournamentLiveSupported),
            }
          : null,
        teams: [],
      };
      matches.set(row.matchId, match);
    }

    if (row.teamId !== null) {
      match.teams.push({
        id: row.teamId,
        name: row.teamName,
        slug: row.teamSlug,
        acronym: row.teamAcronym,
        imageUrl: row.teamImageUrl,
        darkModeImageUrl: row.teamDarkModeImageUrl,
        location: row.teamLocation,
        modifiedAt: row.teamModifiedAt,
        type: row.opponentType,
        score: row.teamScore,
      });
      match.opponents.push({
        type: row.opponentType,
        opponent: {
          id: row.teamId,
          name: row.teamName,
          slug: row.teamSlug,
          acronym: row.teamAcronym,
          imageUrl: row.teamImageUrl,
          darkModeImageUrl: row.teamDarkModeImageUrl,
          location: row.teamLocation,
          modifiedAt: row.teamModifiedAt,
        },
      });
      if (row.teamScore !== null) {
        match.results.push({ teamId: row.teamId, score: row.teamScore });
      }
    }
  }

  return [...matches.values()];
}

// Busca os streams das partidas em lote e os anexa aos objetos correspondentes.
function attachMatchStreams(matches, db) {
  if (matches.length === 0) {
    return matches;
  }

  const ids = matches.map(({ matchId }) => matchId);
  const placeholders = ids.map(() => "?").join(", ");
  const rows = db
    .prepare(`
      SELECT match_id AS matchId, position, embed_url AS embedUrl, language,
             main, official, raw_url AS rawUrl
      FROM match_streams
      WHERE match_id IN (${placeholders})
      ORDER BY match_id, position
    `)
    .all(...ids);
  const streams = new Map();
  for (const row of rows) {
    if (!streams.has(row.matchId)) {
      streams.set(row.matchId, []);
    }
    streams.get(row.matchId).push({
      embedUrl: row.embedUrl,
      language: row.language,
      main: row.main === null ? null : Boolean(row.main),
      official: row.official === null ? null : Boolean(row.official),
      rawUrl: row.rawUrl,
    });
  }

  for (const match of matches) {
    match.streamsList = streams.get(match.matchId) ?? [];
  }
  return matches;
}

// Agrupa linhas relacionais de partidas e inclui suas transmissões.
function mapMatchRows(rows, db) {
  return attachMatchStreams(groupMatchRows(rows), db);
}

// Carrega os detalhes completos das partidas mantendo a ordem dos IDs selecionados.
function getMatchesByIds(idRows, db, orderBy) {
  if (idRows.length === 0) {
    return [];
  }

  const placeholders = idRows.map(() => "?").join(", ");
  const rows = db
    .prepare(
      `${MATCH_SELECT}
       WHERE m.id IN (${placeholders})
       ORDER BY ${orderBy}, team.id`,
    )
    .all(...idRows.map((row) => row.id));

  return mapMatchRows(rows, db);
}

// Reconstrói todas as partidas em andamento sem limitar a paginação da API.
export function getRunningMatches(db = getDatabase(), videogameSlug) {
  const gameCondition = videogameSlug
    ? "AND m.videogame_id = (SELECT id FROM videogames WHERE slug = ?)"
    : "";
  const rows = db
    .prepare(`
      ${MATCH_SELECT}
      WHERE m.is_running = 1
      ${gameCondition}
      ORDER BY m.begin_at, m.id, team.id
    `)
    .all(...(videogameSlug ? [videogameSlug] : []));

  return mapMatchRows(rows, db);
}

// Lista partidas por estado ou por entidade pai, com paginação por partida.
export function listMatchesFromDb(
  {
    state,
    page,
    perPage,
    offset,
    parentType,
    parentId,
    dateRanges = {},
    sort,
    videogameSlug,
    now = new Date(),
  },
  db = getDatabase(),
) {
  const conditions = [];
  const values = [];
  const nowIso = now.toISOString();

  if (state === "running") {
    conditions.push("m.is_running = 1");
  } else if (state === "upcoming") {
    conditions.push("m.status IN ('not_started', 'upcoming')");
    conditions.push("m.begin_at >= ?");
    values.push(nowIso);
  } else if (state === "past") {
    conditions.push("m.status IN ('finished', 'canceled')");
    conditions.push("(COALESCE(m.end_at, m.begin_at) IS NULL OR COALESCE(m.end_at, m.begin_at) <= ?)");
    values.push(nowIso);
  }

  if (videogameSlug) {
    conditions.push("m.videogame_id = (SELECT id FROM videogames WHERE slug = ?)");
    values.push(videogameSlug);
  }

  if (parentType && Number.isInteger(parentId)) {
    const parentColumn = {
      league: "l.id",
      series: "s.id",
      tournament: "t.id",
    }[parentType];
    if (!parentColumn) {
      throw new TypeError("Unsupported match parent entity.");
    }
    conditions.push(`${parentColumn} = ?`);
    values.push(parentId);
  }
  appendDateConditions(conditions, values, dateRanges, MATCH_DATE_COLUMNS);

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const sortColumn = sort ? MATCH_SORT_COLUMNS[sort.field] : null;
  const orderBy = sort
    ? `${sort.field === "effective_begin_at" ? `julianday(${sortColumn}) IS NULL, ` : ""}julianday(${sortColumn}) ${sort.direction}, m.id`
    : "m.begin_at DESC, m.id";
  const idRows = db
    .prepare(
      `SELECT DISTINCT m.id
       FROM matches m
       ${MATCH_COMPETITION_JOINS}
       ${where}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
    )
    .all(...values, perPage, offset);
  const total = db
    .prepare(
      `SELECT COUNT(DISTINCT m.id) AS count
       FROM matches m
       ${MATCH_COMPETITION_JOINS}
       ${where}`,
    )
    .get(...values).count;

  return {
    data: getMatchesByIds(idRows, db, orderBy),
    pagination: { page, perPage, total },
  };
}

// Busca uma partida local pelo ID ou slug sem chamar a PandaScore.
export function getMatch(id, db = getDatabase(), videogameSlug) {
  const lookupColumn = typeof id === "string" ? "m.slug" : "m.id";
  const gameCondition = videogameSlug
    ? "AND m.videogame_id = (SELECT id FROM videogames WHERE slug = ?)"
    : "";
  const rows = db
    .prepare(`${MATCH_SELECT} WHERE ${lookupColumn} = ? ${gameCondition} ORDER BY team.id`)
    .all(...(videogameSlug ? [id, videogameSlug] : [id]));
  return attachMatchStreams(groupMatchRows(rows), db)[0];
}

function historyCutoff(match, now) {
  const matchDate = Date.parse(match.beginAt ?? match.expectedBeginAt ?? "");
  return new Date(Number.isFinite(matchDate) ? Math.min(matchDate, now.getTime()) : now.getTime()).toISOString();
}

// Consulta confrontos anteriores completos entre as equipes da partida no catálogo local.
export function getHeadToHead(match, db = getDatabase(), now = new Date()) {
  if (match.teams.length !== 2) return [];

  const [teamA, teamB] = match.teams;
  const cutoff = historyCutoff(match, now);
  return db.prepare(`
    SELECT m.id AS matchId, COALESCE(m.begin_at, m.expected_begin_at) AS beginAt,
           l.name AS leagueName, s.full_name AS seriesFullName,
           s.name AS seriesName, t.name AS tournamentName,
           a.score AS scoreA, b.score AS scoreB
    FROM matches m
    ${MATCH_COMPETITION_JOINS}
    JOIN match_teams a ON a.match_id = m.id AND a.team_id = ?
    JOIN match_teams b ON b.match_id = m.id AND b.team_id = ?
    WHERE m.id <> ? AND m.videogame_id = (SELECT videogame_id FROM matches WHERE id = ?)
      AND m.status = 'finished'
      AND typeof(a.score) = 'integer' AND a.score >= 0
      AND typeof(b.score) = 'integer' AND b.score >= 0
      AND (SELECT COUNT(*) FROM match_teams mt WHERE mt.match_id = m.id) = 2
      AND julianday(COALESCE(m.begin_at, m.expected_begin_at)) < julianday(?)
    ORDER BY julianday(COALESCE(m.begin_at, m.expected_begin_at)) DESC, m.id DESC
  `).all(teamA.id, teamB.id, match.matchId, match.matchId, cutoff);
}

// Busca até dez resultados anteriores disponíveis para cada equipe, mais recentes primeiro.
export function getMatchRetrospective(match, db = getDatabase(), now = new Date()) {
  const cutoff = historyCutoff(match, now);
  const query = db.prepare(`
    SELECT m.id AS matchId, opponent.name AS opponentName,
           l.name AS leagueName, s.full_name AS seriesFullName,
           s.name AS seriesName, t.name AS tournamentName,
           own.score AS teamScore, other.score AS opponentScore
    FROM matches m
    ${MATCH_COMPETITION_JOINS}
    JOIN match_teams own ON own.match_id = m.id AND own.team_id = ?
    JOIN match_teams other ON other.match_id = m.id AND other.team_id <> own.team_id
    JOIN teams opponent ON opponent.id = other.team_id
    WHERE m.id <> ? AND m.videogame_id = (SELECT videogame_id FROM matches WHERE id = ?)
      AND m.status = 'finished'
      AND typeof(own.score) = 'integer' AND own.score >= 0
      AND typeof(other.score) = 'integer' AND other.score >= 0
      AND (SELECT COUNT(*) FROM match_teams mt WHERE mt.match_id = m.id) = 2
      AND julianday(COALESCE(m.begin_at, m.expected_begin_at)) < julianday(?)
    ORDER BY julianday(COALESCE(m.begin_at, m.expected_begin_at)) DESC, m.id DESC
    LIMIT 10
  `);
  return match.teams.map((team) => ({
    teamId: team.id,
    matches: query.all(team.id, match.matchId, match.matchId, cutoff),
  }));
}

// Agrupa linhas de mapas e equipes em objetos de jogo com seus resultados.
function groupGameRows(rows) {
  const grouped = new Map();

  for (const row of rows) {
    let game = grouped.get(row.id);
    if (!game) {
      game = {
        id: row.id,
        matchId: row.matchId,
        position: row.position,
        status: row.status,
        beginAt: row.beginAt,
        endAt: row.endAt,
        length: row.length,
        winnerId: row.winnerId,
        winnerType: row.winnerType,
        teams: [],
      };
      grouped.set(row.id, game);
    }

    if (row.teamId !== null) {
      game.teams.push({
        id: row.teamId,
        name: row.teamName,
        score: row.score,
      });
    }
  }

  return [...grouped.values()];
}

// Lista jogos/mapas de uma partida, incluindo os placares das equipes.
export function listGames(
  matchId,
  { page, perPage, offset, dateRanges = {}, sort },
  db = getDatabase(),
) {
  const conditions = ["g.match_id = ?"];
  const values = [matchId];
  appendDateConditions(conditions, values, dateRanges, GAME_DATE_COLUMNS);
  const where = conditions.join(" AND ");
  const orderBy = sort
    ? `julianday(${GAME_DATE_COLUMNS[sort.field]}) ${sort.direction}, g.id`
    : "g.position, g.id";
  const ids = db
    .prepare(
      `SELECT id
       FROM games g
       WHERE ${where}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
    )
    .all(...values, perPage, offset);
  const total = db
    .prepare(`SELECT COUNT(*) AS count FROM games g WHERE ${where}`)
    .get(...values).count;
  if (ids.length === 0) {
    return { data: [], pagination: { page, perPage, total } };
  }

  const placeholders = ids.map(() => "?").join(", ");
  const games = db
    .prepare(
      `${GAME_SELECT}
       WHERE g.id IN (${placeholders})
       ORDER BY ${orderBy}, gt.team_id`,
    )
    .all(...ids.map((row) => row.id));

  return {
    data: groupGameRows(games),
    pagination: { page, perPage, total },
  };
}

// Busca um jogo/mapa local, sem fazer uma chamada direta ao endpoint Historical.
export function getGame(id, db = getDatabase(), videogameSlug) {
  const gameCondition = videogameSlug
    ? `AND EXISTS (
        SELECT 1
        FROM matches m
        WHERE m.id = g.match_id
          AND m.videogame_id = (SELECT id FROM videogames WHERE slug = ?)
      )`
    : "";
  const rows = db
    .prepare(
      `${GAME_SELECT}
       WHERE g.id = ?
       ${gameCondition}
       ORDER BY gt.team_id`,
    )
    .all(...(videogameSlug ? [id, videogameSlug] : [id]));
  return groupGameRows(rows)[0];
}
