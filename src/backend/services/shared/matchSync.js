// ------------------------------------------------------------------------------------------
// Sincroniza partidas PandaScore: o agendamento persiste todos os resultados em uma
// transação; a importação manual do histórico persiste cada página separadamente.
// ------------------------------------------------------------------------------------------




import { getDatabase } from "../../db/database.js";
import { mapMatch } from "./scoreMapper.js";
import { createCatalogUpserts } from "./catalogUpserts.js";
import { recordPandaScoreError } from "../../integrations/pandascore/errorLog.js";

export const PAGE_SIZE = 100;
export const FULL_HISTORY_SORT = "-begin_at,id";
const PAST_MATCH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const pastLocks = new WeakMap();

function isOlder(incoming, existing) {
  return incoming && existing && Date.parse(incoming) < Date.parse(existing);
}
// Busca partidas de um estado, aplicando a janela de 30 dias somente no modo agendado.
async function fetchMatches(client, db, now, state, config, videogame, {
  fullHistory, recentWindow, matchIds, onPage, signal, startPage = 1,
} = {}) {
  const matches = [];
  let page = startPage;
  const pastCutoff =
    state === "past" && !fullHistory && !recentWindow && !matchIds
      ? now().getTime() - PAST_MATCH_RETENTION_MS
      : null;

  while (true) {
    let response;
    try {
      response = await client.get(config.endpoint, {
        params: {
          page,
          per_page: PAGE_SIZE,
          ...(state === "past" ? { sort: fullHistory || recentWindow || matchIds ? FULL_HISTORY_SORT : "-begin_at" } : {}),
          ...(matchIds ? { "filter[id]": matchIds.join(",") } : {}),
        },
        ...(signal ? { signal } : {}),
      });
    } catch (error) {
      if (!signal?.aborted) {
        recordPandaScoreError(db, error, {
          endpoint: config.endpoint,
          page,
          now,
        });
      }
      throw error;
    }
    if (signal?.aborted) {
      const error = new Error("Synchronization interrupted.");
      error.name = "AbortError";
      throw error;
    }

    if (!response || !Array.isArray(response.data)) {
      const stateLabel =
        state === "running" ? "running-matches" : `${state}-matches`;
      const error = new TypeError(
        `PandaScore returned an invalid ${stateLabel} response.`,
      );
      recordPandaScoreError(db, error, {
        endpoint: config.endpoint,
        page,
        category: "invalid_response",
        now,
      });
      throw error;
    }

    let mappedPage;
    try {
      mappedPage = response.data.map((match) => {
        const mapped = mapMatch(match, videogame);
        if (fullHistory || recentWindow || matchIds) {
          mapped.hasOpponents = Array.isArray(match.opponents);
          if (mapped.games) {
            mapped.games.forEach((game, index) => {
              game.hasResults = Array.isArray(match.games[index].results);
            });
          }
        }
        return mapped;
      });
    } catch (error) {
      recordPandaScoreError(db, error, {
        endpoint: config.endpoint,
        page,
        category: "invalid_response",
        now,
      });
      throw error;
    }

    let filteredPage =
      pastCutoff === null
        ? mappedPage
        : mappedPage.filter((match) => {
            const date = match.beginAt ?? match.endAt;
            const timestamp = Date.parse(date ?? "");
            return Number.isFinite(timestamp) && timestamp >= pastCutoff;
          });
    if (recentWindow) {
      filteredPage = filteredPage.filter((match, index) => {
        const timestamp = Date.parse(response.data[index].begin_at ?? "");
        return Number.isFinite(timestamp) && timestamp >= recentWindow.from && timestamp <= recentWindow.to;
      });
    }
    if (matchIds) {
      const selectedIds = new Set(matchIds);
      filteredPage = filteredPage.filter((match) => selectedIds.has(match.matchId));
    }
    const link = fullHistory || recentWindow || matchIds ? response.headers?.link : null;
    const hasNext = typeof link === "string" && /;\s*rel\s*=\s*"?next"?\s*(?:,|$)/i.test(link);
    const finalPage = typeof link === "string" ? !hasNext : response.data.length < PAGE_SIZE;
    if (onPage) {
      onPage(filteredPage, page, finalPage);
    } else {
      matches.push(...filteredPage);
    }

    if (
      pastCutoff !== null &&
      mappedPage.length > 0 &&
      filteredPage.length === 0
    ) {
      return matches;
    }
    if (recentWindow && state === "past" && response.data.length > 0) {
      const lastBegin = Date.parse(response.data[response.data.length - 1].begin_at ?? "");
      if (Number.isFinite(lastBegin) && lastBegin < recentWindow.from) return matches;
    }

    if (finalPage) {
      return matches;
    }

    page += 1;
  }
}

// Sincroniza um estado de partidas e persiste sua hierarquia em uma transação.
async function executeSyncMatches({
  state = "running",
  client,
  db = getDatabase(),
  now = () => new Date(),
  syncConfig,
  hydrateCache,
  videogame,
  fullHistory = false,
  recentWindow,
  matchIds,
  onPage,
  signal,
  startPage = 1,
} = {}) {
  if (!client || typeof client.get !== "function") {
    throw new TypeError("A PandaScore-compatible HTTP client is required.");
  }
  const config = syncConfig?.[state];
  if (!config) {
    throw new TypeError("Match state must be upcoming, running, or past.");
  }
  if (typeof hydrateCache !== "function") {
    throw new TypeError("A score snapshot function is required.");
  }
  if (typeof videogame?.slug !== "string" || !videogame.slug) {
    throw new TypeError("A videogame is required to synchronize matches.");
  }
  if (fullHistory && state !== "past") {
    throw new TypeError("Full history is only available for past matches.");
  }
  if (recentWindow && (!Number.isFinite(recentWindow.from) || !Number.isFinite(recentWindow.to) ||
      recentWindow.from > recentWindow.to)) {
    throw new TypeError("Recent match window must contain valid ordered timestamps.");
  }
  if (matchIds && (state !== "past" || !Array.isArray(matchIds) || matchIds.length === 0 ||
      matchIds.some((id) => !Number.isSafeInteger(id) || id < 1))) {
    throw new TypeError("Match identifiers must be positive integers for a past match lookup.");
  }
  const preservePartial = Boolean(fullHistory || recentWindow || matchIds);
  if (!Number.isSafeInteger(startPage) || startPage < 1 || (!fullHistory && startPage !== 1)) {
    throw new TypeError("Start page must be a positive integer for full history.");
  }
  const startedAt = now().toISOString();

  const deactivateMatches = db.prepare(`
    UPDATE matches
    SET is_running = 0
    WHERE videogame_id = (SELECT id FROM videogames WHERE slug = ?)
      AND fetched_at <= ?
  `);
  const {
    videogame: upsertVideogame,
    getVideogame,
    league: upsertLeague,
    series: upsertSeries,
    tournament: upsertTournament,
  } = createCatalogUpserts(db);
  const upsertTeam = db.prepare(`
    INSERT INTO teams
      (id, name, slug, acronym, image_url, dark_mode_image_url, location,
       modified_at)
    VALUES
      (@id, @name, @slug, @acronym, @imageUrl, @darkModeImageUrl, @location,
       @modifiedAt)
    ON CONFLICT(id) DO UPDATE SET
      name = CASE WHEN excluded.name = 'Unknown team' THEN teams.name ELSE excluded.name END,
      slug = COALESCE(excluded.slug, teams.slug),
      acronym = COALESCE(excluded.acronym, teams.acronym),
      image_url = COALESCE(excluded.image_url, teams.image_url),
      dark_mode_image_url = COALESCE(
        excluded.dark_mode_image_url,
        teams.dark_mode_image_url
      ),
      location = COALESCE(excluded.location, teams.location),
      modified_at = COALESCE(excluded.modified_at, teams.modified_at)
  `);
  const upsertMatch = db.prepare(`
    INSERT INTO matches
      (id, tournament_id, league_id, series_id, videogame_id, slug, name,
       status, begin_at, expected_begin_at, end_at, scheduled_at,
       original_scheduled_at, detailed_stats, draw, forfeit, game_advantage,
       match_type, modified_at, number_of_games, rescheduled,
       videogame_title_id, videogame_title_name, videogame_title_slug,
       videogame_title_videogame_id, videogame_version_current,
       videogame_version_name, winner_id, winner_type, is_running, fetched_at)
    VALUES
      (@matchId, @tournamentId, @leagueId, @seriesId, @videogameId, @slug,
       @name, @status, @beginAt, @expectedBeginAt, @endAt, @scheduledAt,
       @originalScheduledAt, @detailedStats, @draw, @forfeit, @gameAdvantage,
       @matchType, @modifiedAt, @numberOfGames, @rescheduled,
       @videogameTitleId, @videogameTitleName, @videogameTitleSlug,
       @videogameTitleVideogameId, @videogameVersionCurrent,
       @videogameVersionName, @winnerId, @winnerType, @isRunning, @fetchedAt)
    ON CONFLICT(id) DO UPDATE SET
      tournament_id = COALESCE(excluded.tournament_id, matches.tournament_id),
      league_id = COALESCE(excluded.league_id, matches.league_id),
      series_id = COALESCE(excluded.series_id, matches.series_id),
      videogame_id = COALESCE(excluded.videogame_id, matches.videogame_id),
      slug = COALESCE(excluded.slug, matches.slug),
      name = COALESCE(excluded.name, matches.name),
      status = excluded.status,
      begin_at = COALESCE(excluded.begin_at, matches.begin_at),
      expected_begin_at = COALESCE(
        excluded.expected_begin_at,
        matches.expected_begin_at
      ),
      end_at = COALESCE(excluded.end_at, matches.end_at),
      scheduled_at = COALESCE(excluded.scheduled_at, matches.scheduled_at),
      original_scheduled_at = COALESCE(
        excluded.original_scheduled_at,
        matches.original_scheduled_at
      ),
      detailed_stats = COALESCE(excluded.detailed_stats, matches.detailed_stats),
      draw = COALESCE(excluded.draw, matches.draw),
      forfeit = COALESCE(excluded.forfeit, matches.forfeit),
      game_advantage = COALESCE(excluded.game_advantage, matches.game_advantage),
      match_type = COALESCE(excluded.match_type, matches.match_type),
      modified_at = COALESCE(excluded.modified_at, matches.modified_at),
      number_of_games = COALESCE(excluded.number_of_games, matches.number_of_games),
      rescheduled = COALESCE(excluded.rescheduled, matches.rescheduled),
      videogame_title_id = COALESCE(
        excluded.videogame_title_id,
        matches.videogame_title_id
      ),
      videogame_title_name = COALESCE(
        excluded.videogame_title_name,
        matches.videogame_title_name
      ),
      videogame_title_slug = COALESCE(
        excluded.videogame_title_slug,
        matches.videogame_title_slug
      ),
      videogame_title_videogame_id = COALESCE(
        excluded.videogame_title_videogame_id,
        matches.videogame_title_videogame_id
      ),
      videogame_version_current = COALESCE(
        excluded.videogame_version_current,
        matches.videogame_version_current
      ),
      videogame_version_name = COALESCE(
        excluded.videogame_version_name,
        matches.videogame_version_name
      ),
      winner_id = COALESCE(excluded.winner_id, matches.winner_id),
      winner_type = COALESCE(excluded.winner_type, matches.winner_type),
      is_running = CASE
        WHEN @updateRunningStatus = 1 THEN excluded.is_running
        ELSE matches.is_running
      END,
      fetched_at = excluded.fetched_at
  `);
  const deleteMatchTeams = db.prepare(
    "DELETE FROM match_teams WHERE match_id = ?",
  );
  const getMatchTeamIds = db.prepare("SELECT team_id AS id FROM match_teams WHERE match_id = ?");
  const deleteMatchTeam = db.prepare("DELETE FROM match_teams WHERE match_id = ? AND team_id = ?");
  const upsertMatchTeam = db.prepare(`
    INSERT INTO match_teams (match_id, team_id, opponent_type, score)
    VALUES (@matchId, @teamId, @opponentType, @score)
    ON CONFLICT(match_id, team_id) DO UPDATE SET
      opponent_type = COALESCE(excluded.opponent_type, match_teams.opponent_type),
      score = COALESCE(excluded.score, match_teams.score)
  `);
  const deleteMatchStreams = db.prepare(
    "DELETE FROM match_streams WHERE match_id = ?",
  );
  const upsertMatchStream = db.prepare(`
    INSERT INTO match_streams
      (match_id, position, embed_url, language, main, official, raw_url)
    VALUES
      (@matchId, @position, @embedUrl, @language, @main, @official, @rawUrl)
  `);
  const deleteGames = db.prepare("DELETE FROM games WHERE match_id = ?");
  const getGameIds = db.prepare("SELECT id FROM games WHERE match_id = ?");
  const deleteGame = db.prepare("DELETE FROM games WHERE match_id = ? AND id = ?");
  const deleteGameTeams = db.prepare("DELETE FROM game_teams WHERE game_id = ?");
  const upsertGame = db.prepare(`
    INSERT INTO games
      (id, match_id, position, status, begin_at, end_at, length,
       winner_id, winner_type)
    VALUES
      (@id, @matchId, @position, @status, @beginAt, @endAt, @length,
       @winnerId, @winnerType)
    ON CONFLICT(id) DO UPDATE SET
      match_id = excluded.match_id,
      position = CASE WHEN @preserveNulls = 1 THEN COALESCE(excluded.position, games.position) ELSE excluded.position END,
      status = CASE WHEN @preserveNulls = 1 THEN COALESCE(excluded.status, games.status) ELSE excluded.status END,
      begin_at = CASE WHEN @preserveNulls = 1 THEN COALESCE(excluded.begin_at, games.begin_at) ELSE excluded.begin_at END,
      end_at = CASE WHEN @preserveNulls = 1 THEN COALESCE(excluded.end_at, games.end_at) ELSE excluded.end_at END,
      length = CASE WHEN @preserveNulls = 1 THEN COALESCE(excluded.length, games.length) ELSE excluded.length END,
      winner_id = CASE WHEN @preserveNulls = 1 THEN COALESCE(excluded.winner_id, games.winner_id) ELSE excluded.winner_id END,
      winner_type = CASE WHEN @preserveNulls = 1 THEN COALESCE(excluded.winner_type, games.winner_type) ELSE excluded.winner_type END
  `);
  const upsertGameTeam = db.prepare(`
    INSERT INTO game_teams (game_id, team_id, score)
    VALUES (@gameId, @teamId, @score)
    ON CONFLICT(game_id, team_id) DO UPDATE SET score = excluded.score
  `);
  const upsertMetadata = db.prepare(`
    INSERT INTO sync_metadata (sync_key, last_success_at)
    VALUES (@syncKey, @fetchedAt)
    ON CONFLICT(sync_key) DO UPDATE SET
      last_success_at = excluded.last_success_at
  `);
  const getExistingMatch = db.prepare(
    "SELECT fetched_at AS fetchedAt, modified_at AS modifiedAt FROM matches WHERE id = ?",
  );
  const getSeriesVersion = db.prepare("SELECT modified_at AS modifiedAt FROM series WHERE id = ?");
  const getTournamentVersion = db.prepare("SELECT modified_at AS modifiedAt FROM tournaments WHERE id = ?");
  const getTeamVersion = db.prepare("SELECT modified_at AS modifiedAt FROM teams WHERE id = ?");
  const activeManualSync = db.prepare(`
    SELECT 1 FROM manual_match_syncs s
    JOIN manual_match_sync_games g ON g.sync_id = s.id
    WHERE s.status = 'running' AND g.slug = ? AND g.status IN ('pending', 'running')
  `);
  if (state === "past" && !preservePartial && activeManualSync.get(videogame.slug)) {
    throw new Error("Past match synchronization deferred while a manual import is running.");
  }

  // Persiste a hierarquia, participantes, jogos e metadados em uma transação.
  const persistMatches = db.transaction((records, fetchedAt, complete, page = null) => {
    if (state === "past" && !preservePartial && activeManualSync.get(videogame.slug)) {
      throw new Error("Past match synchronization deferred while a manual import is running.");
    }
    if (state === "running" && complete && !preservePartial) {
      deactivateMatches.run(videogame.slug, startedAt);
    }

    for (const match of records) {
      const existing = getExistingMatch.get(match.matchId);
      if (existing && (
        existing.fetchedAt > startedAt ||
        (preservePartial && isOlder(match.modifiedAt, existing.modifiedAt))
      )) {
        continue;
      }
      const matchVideogame = match.videogame?.slug
        ? match.videogame
        : match.league?.videogame ?? videogame;
      let videogameId = null;
      if (matchVideogame?.slug) {
        upsertVideogame.run({
          pandascoreId: match.videogame?.id ?? null,
          name: matchVideogame.name,
          slug: matchVideogame.slug,
        });
        videogameId = getVideogame.get(matchVideogame.slug)?.id ?? null;
      }

      if (match.league) {
        if (videogameId === null) {
          throw new Error("Could not resolve the persisted videogame.");
        }
        upsertLeague.run({
          ...match.league,
          videogameId,
        });
      }

      if (match.series && (!preservePartial ||
          !isOlder(match.series.modifiedAt, getSeriesVersion.get(match.series.id)?.modifiedAt))) {
        upsertSeries.run(match.series);
      }

      if (match.tournament && (!preservePartial ||
          !isOlder(match.tournament.modifiedAt, getTournamentVersion.get(match.tournament.id)?.modifiedAt))) {
        upsertTournament.run(match.tournament);
      }

      for (const team of match.teams) {
        if (!preservePartial || !isOlder(team.modifiedAt, getTeamVersion.get(team.id)?.modifiedAt)) {
          upsertTeam.run(team);
        }
      }
      if (
        match.winner &&
        !match.teams.some((team) => team.id === match.winner.id)
      ) {
        if (!preservePartial || !isOlder(match.winner.modifiedAt, getTeamVersion.get(match.winner.id)?.modifiedAt)) {
          upsertTeam.run(match.winner);
        }
      }

      upsertMatch.run({
        matchId: match.matchId,
        tournamentId: match.tournamentId,
        leagueId: match.leagueId,
        seriesId: match.seriesId,
        videogameId,
        slug: match.slug,
        name: match.name,
        status: match.status,
        beginAt: match.beginAt,
        expectedBeginAt: match.expectedBeginAt,
        endAt: match.endAt,
        scheduledAt: match.scheduledAt,
        originalScheduledAt: match.originalScheduledAt,
        detailedStats: match.detailedStats,
        draw: match.draw,
        forfeit: match.forfeit,
        gameAdvantage: match.gameAdvantage,
        matchType: match.matchType,
        modifiedAt: match.modifiedAt,
        numberOfGames: match.numberOfGames,
        rescheduled: match.rescheduled,
        videogameTitleId: match.videogameTitle?.id ?? null,
        videogameTitleName: match.videogameTitle?.name ?? null,
        videogameTitleSlug: match.videogameTitle?.slug ?? null,
        videogameTitleVideogameId:
          match.videogameTitle?.videogameId ?? null,
        videogameVersionCurrent: match.videogameVersion?.current ?? null,
        videogameVersionName: match.videogameVersion?.name ?? null,
        winnerId: match.winnerId,
        winnerType: match.winnerType,
        isRunning: state === "running" && match.status === "running" ? 1 : 0,
        updateRunningStatus: state === "running" || ["finished", "canceled"].includes(match.status) ? 1 : 0,
        fetchedAt,
      });

      if (match.streamsList !== null) {
        deleteMatchStreams.run(match.matchId);
        for (const stream of match.streamsList) {
          upsertMatchStream.run({
            matchId: match.matchId,
            ...stream,
          });
        }
      }

      if (!preservePartial || match.hasOpponents) {
        if (preservePartial) {
          const currentIds = new Set(match.teams.map((team) => team.id));
          for (const { id } of getMatchTeamIds.all(match.matchId)) {
            if (!currentIds.has(id)) deleteMatchTeam.run(match.matchId, id);
          }
        } else {
          deleteMatchTeams.run(match.matchId);
        }
        for (const team of match.teams) {
          upsertMatchTeam.run({
            matchId: match.matchId,
            teamId: team.id,
            opponentType: team.type,
            score: team.score,
          });
        }
      }

      if (match.games !== null) {
        if (preservePartial) {
          const currentIds = new Set(match.games.map((game) => game.id));
          for (const { id } of getGameIds.all(match.matchId)) {
            if (!currentIds.has(id)) deleteGame.run(match.matchId, id);
          }
        } else {
          deleteGames.run(match.matchId);
        }

        for (const game of match.games) {
          upsertGame.run({
            ...game,
            matchId: match.matchId,
            preserveNulls: Number(preservePartial),
          });
          if (preservePartial && game.hasResults) deleteGameTeams.run(game.id);

          for (const result of game.results) {
            if (!match.teams.some((team) => team.id === result.teamId)) {
              upsertTeam.run({
                id: result.teamId,
                name: "Unknown team",
                slug: null,
                acronym: null,
                imageUrl: null,
                darkModeImageUrl: null,
                location: null,
                modifiedAt: null,
              });
            }

            upsertGameTeam.run({
              gameId: game.id,
              teamId: result.teamId,
              score: result.score,
            });
          }
        }
      }
    }

    if (complete && !recentWindow && !matchIds) upsertMetadata.run({ syncKey: config.syncKey, fetchedAt });
    if (page !== null && onPage) onPage(records.length, page, complete);
  });

  if (preservePartial) {
    await fetchMatches(client, db, now, state, config, videogame, {
      fullHistory,
      recentWindow,
      matchIds,
      signal,
      startPage,
      onPage: (records, page, finalPage) => persistMatches(records, now().toISOString(), finalPage, page),
    });
  } else {
    const matches = await fetchMatches(client, db, now, state, config, videogame, { signal });
    persistMatches(matches, now().toISOString(), true);
  }

  return hydrateCache(db);
}

export async function syncMatches(options = {}) {
  const db = options.db ?? getDatabase();
  if ((options.state ?? "running") !== "past" || !options.videogame?.slug) {
    return executeSyncMatches({ ...options, db });
  }

  let locks = pastLocks.get(db);
  if (!locks) {
    locks = new Map();
    pastLocks.set(db, locks);
  }
  const slug = options.videogame.slug;
  const previous = locks.get(slug);
  let release;
  const current = new Promise((resolve) => { release = resolve; });
  locks.set(slug, current);
  try {
    if (previous) await previous;
    if (options.signal?.aborted) {
      const error = new Error("Synchronization interrupted.");
      error.name = "AbortError";
      throw error;
    }
    return await executeSyncMatches({ ...options, db });
  } finally {
    release();
    if (locks.get(slug) === current) locks.delete(slug);
  }
}

// Confirma no endpoint de partidas passadas as que desapareceram da lista ao vivo.
export async function reconcileMissingLiveMatches({ db, videogameSlug, sync }) {
  const pending = db.prepare(`
    SELECT m.id FROM matches m
    JOIN videogames vg ON vg.id = m.videogame_id
    WHERE vg.slug = ? AND m.status = 'running' AND m.is_running = 0
    ORDER BY m.id
  `).all(videogameSlug);
  for (let index = 0; index < pending.length; index += PAGE_SIZE) {
    await sync(pending.slice(index, index + PAGE_SIZE).map(({ id }) => id));
  }
}

