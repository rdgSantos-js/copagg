// ------------------------------------------------------------------------------------------
// Busca partidas por jogo e situação, valida as respostas e adapta os dados para a interface.
// ------------------------------------------------------------------------------------------

import { getAdapter } from "axios";

export const MATCHES_PER_PAGE = 10;

const GAME_ENDPOINTS = {
  "cs-go": "csgo",
  valorant: "valorant",
};

const GROUPS = {
  live: { state: "running", sort: "effective_begin_at" },
  upcoming: { state: "upcoming", sort: "effective_begin_at" },
  complete: { state: "past", sort: "-effective_begin_at" },
};

// Retorna somente os jogos com endpoints de partidas implementados no backend.
export function supportedMatchGames(selectedEsports) {
  return Object.keys(GAME_ENDPOINTS).filter((game) => selectedEsports.includes(game));
}

// Normaliza o nome, a sigla e o placar de uma equipe recebida da API.
function mapTeam(team) {
  const name = typeof team?.name === "string" && team.name.trim() ? team.name : "A definir";
  const abbreviation = typeof team?.acronym === "string" && team.acronym.trim()
    ? team.acronym
    : name.slice(0, 3);
  return { name, abbreviation, score: team?.score ?? null, imageUrl: team?.imageUrl ?? null };
}

// Formata a data da partida como hoje, ontem, amanhã ou uma data localizada.
function formatMatchDate(date) {
  const today = new Date();
  // Converte a data local para um número de dia comparável sem considerar horário.
  const calendarDay = (value) => Date.UTC(value.getFullYear(), value.getMonth(), value.getDate());
  const dayDifference = (calendarDay(date) - calendarDay(today)) / 86_400_000;
  if (dayDifference === -1) return "Ontem";
  if (dayDifference === 0) return "Hoje";
  if (dayDifference === 1) return "Amanhã";
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
}

// Converte uma partida do backend no modelo consumido pelos componentes visuais.
function mapMatch(match, game, statusType) {
  if (!match || !Number.isSafeInteger(match.matchId) || !Array.isArray(match.teams)) {
    throw new Error("The matches endpoint returned an invalid match.");
  }
  const date = new Date(match.beginAt ?? match.expectedBeginAt ?? "");
  const hasDate = Number.isFinite(date.getTime());
  const status = match.status === "canceled"
    ? "CANCELADA"
    : { live: "AO VIVO", upcoming: "EM BREVE", complete: "ENCERRADA" }[statusType];
  return {
    id: `${game}-${match.matchId}`,
    esport: game,
    statusType,
    status,
    competition: [match.league?.name, match.series?.fullName].filter(Boolean).join(" ") || "Competição não informada",
    tournament: match.tournament?.name || null,
    date: hasDate ? formatMatchDate(date) : "Data a definir",
    time: hasDate ? new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(date) : "",
    teams: [mapTeam(match.teams[0]), mapTeam(match.teams[1])],
  };
}

// Adapta as transmissões do catálogo ao seletor de players.
function mapMatchStreams(streams) {
  if (!Array.isArray(streams)) return [];

  return streams.flatMap((stream, index) => {
    if (!stream?.embedUrl) return [];
    let url;
    try {
      url = new URL(stream.embedUrl);
    } catch {
      console.warn("Invalid match stream URL:", stream.embedUrl);
      return [];
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      console.warn("Invalid match stream URL:", stream.embedUrl);
      return [];
    }

    const host = url.hostname.toLowerCase();
    const platform = host === "player.twitch.tv"
      ? "twitch"
      : host === "youtube.com" || host === "www.youtube.com" || host === "www.youtube-nocookie.com"
        ? "youtube"
        : host === "player.kick.com" ? "kick" : host;
    const channel = platform === "twitch"
      ? url.searchParams.get("channel")
      : platform === "kick" ? url.pathname.split("/").filter(Boolean)[0] : null;
    const language = typeof stream.language === "string" ? stream.language.trim() : "";
    const name = channel || (language ? `Transmissão · ${language.toUpperCase()}` : "Transmissão");

    return [{ id: index, name, platform, embedUrl: url.toString() }];
  });
}

// Converte o detalhe do catálogo local no modelo apresentado pela página da partida.
function mapMatchDetail(match, game) {
  if (!match || !Number.isSafeInteger(match.matchId) || !Array.isArray(match.teams) || match.teams.length < 2) {
    throw new Error("The match endpoint returned an invalid match.");
  }

  const statusType = match.status === "running"
    ? "live"
    : ["not_started", "upcoming"].includes(match.status) ? "upcoming" : "complete";
  const date = new Date(match.beginAt ?? match.expectedBeginAt ?? "");
  const hasDate = Number.isFinite(date.getTime());

  return {
    esport: game,
    statusType,
    status: match.status === "canceled"
      ? "CANCELADA"
      : { live: "AO VIVO", upcoming: "EM BREVE", complete: "ENCERRADA" }[statusType],
    competition: [
      match.league?.name,
      match.series?.fullName ?? match.series?.name ?? match.tournament?.name,
    ].filter(Boolean).join(" ") || "Competição não informada",
    date: hasDate ? formatMatchDate(date) : "Data a definir",
    time: hasDate ? new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(date) : "",
    teams: match.teams.slice(0, 2).map((team) => {
      const location = typeof team?.location === "string" ? team.location.trim() : "";
      const flagUrl = /^[a-z]{2}$/i.test(location) ? `/api/country-flags/${location.toUpperCase()}` : null;
      return { ...mapTeam(team), darkModeImageUrl: team?.darkModeImageUrl ?? null, flagUrl };
    }),
    streams: mapMatchStreams(match.streamsList),
  };
}

function parseMatchIdentifier(id) {
  const identifier = /^(cs-go|valorant)-([1-9]\d*)$/.exec(id);
  if (!identifier) {
    throw new Error("The match identifier is invalid.");
  }
  return identifier.slice(1);
}

// Busca uma partida usando o identificador composto exibido nas listas.
export async function fetchMatchDetail(id, fetchImplementation = globalThis.fetch, signal) {
  const [game, matchId] = parseMatchIdentifier(id);
  const response = await fetchImplementation(
    `/api/${GAME_ENDPOINTS[game]}/matches/${matchId}`,
    { signal },
  );
  if (!response.ok) {
    throw new Error(`Could not load match ${id} (HTTP ${response.status}).`);
  }
  return mapMatchDetail(await response.json(), game);
}

// Busca o histórico local das equipes na mesma ordem do detalhe da partida.
export async function fetchHeadToHead(id, fetchImplementation = globalThis.fetch, signal) {
  const [game, matchId] = parseMatchIdentifier(id);
  const response = await fetchImplementation(
    `/api/${GAME_ENDPOINTS[game]}/matches/${matchId}/head-to-head`,
    { signal },
  );
  if (!response.ok) {
    throw new Error(`Could not load head-to-head for ${id} (HTTP ${response.status}).`);
  }
  const result = await response.json();
  if (!Array.isArray(result?.data)) {
    throw new Error("The head-to-head endpoint returned an invalid response.");
  }
  return result.data.map((match) => {
    if (!Number.isSafeInteger(match?.matchId) ||
        ![match.scoreA, match.scoreB].every((score) => Number.isSafeInteger(score) && score >= 0)) {
      throw new Error("The head-to-head endpoint returned an invalid match.");
    }
    const date = new Date(match.beginAt ?? "");
    const hasDate = Number.isFinite(date.getTime());
    return {
      id: match.matchId,
      competition: [match.leagueName, match.seriesFullName ?? match.seriesName ?? match.tournamentName]
        .filter(Boolean).join(" ") || "Competição não informada",
      date: hasDate ? new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(date) : "Data a definir",
      time: hasDate ? new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(date) : "",
      scores: [match.scoreA, match.scoreB],
    };
  });
}

// Busca os últimos resultados locais de cada equipe na ordem do detalhe da partida.
export async function fetchMatchRetrospective(id, fetchImplementation = globalThis.fetch, signal) {
  const [game, matchId] = parseMatchIdentifier(id);
  const response = await fetchImplementation(
    `/api/${GAME_ENDPOINTS[game]}/matches/${matchId}/retrospective`,
    { signal },
  );
  if (!response.ok) {
    throw new Error(`Could not load retrospective for ${id} (HTTP ${response.status}).`);
  }
  const result = await response.json();
  if (!Array.isArray(result?.data) || result.data.length !== 2 ||
      result.data.some((team) => !Number.isSafeInteger(team?.teamId) ||
        !Array.isArray(team.matches) || team.matches.length > 10) ||
      result.data[0].teamId === result.data[1].teamId) {
    throw new Error("The retrospective endpoint returned an invalid response.");
  }
  return result.data.map((team) => team.matches.map((match) => {
    if (!Number.isSafeInteger(match?.matchId) || typeof match.opponentName !== "string" ||
        !match.opponentName.trim() ||
        ![match.teamScore, match.opponentScore].every((score) => Number.isSafeInteger(score) && score >= 0)) {
      throw new Error("The retrospective endpoint returned an invalid match.");
    }
    return {
      id: match.matchId,
      opponent: match.opponentName,
      competition: [match.leagueName, match.seriesFullName ?? match.seriesName ?? match.tournamentName]
        .filter(Boolean).join(" ") || "Competição não informada",
      scores: [match.teamScore, match.opponentScore],
    };
  }));
}

// Busca e valida uma página de partidas para um jogo e grupo de status.
async function fetchSourcePage(game, group, page, perPage, fetchImplementation, signal) {
  const params = new URLSearchParams({
    page: String(page),
    per_page: String(perPage),
    sort: GROUPS[group].sort,
  });
  const response = await fetchImplementation(
    `/api/${GAME_ENDPOINTS[game]}/matches/${GROUPS[group].state}?${params}`,
    { signal },
  );
  if (!response.ok) {
    throw new Error(`Could not load ${game} ${group} matches (HTTP ${response.status}).`);
  }
  const result = await response.json();
  if (
    !Array.isArray(result?.data) ||
    result.data.length > perPage ||
    result.pagination?.page !== page ||
    result.pagination?.perPage !== perPage ||
    !Number.isSafeInteger(result.pagination?.total) ||
    result.pagination.total < 0
  ) {
    throw new Error(`The ${game} matches endpoint returned an invalid response.`);
  }
  return result;
}

// Combina os jogos selecionados, ordena as partidas e devolve a página solicitada.
export async function fetchMatchPage(selectedEsports, group, requestedPage, fetchImplementation = globalThis.fetch, signal) {
  const games = supportedMatchGames(selectedEsports);
  const perPage = games.length > 1 ? Math.min(100, requestedPage * MATCHES_PER_PAGE) : MATCHES_PER_PAGE;
  const firstPages = await Promise.all(
    games.map((game) => fetchSourcePage(game, group, 1, perPage, fetchImplementation, signal)),
  );
  const total = firstPages.reduce((sum, result) => sum + result.pagination.total, 0);
  const page = Math.min(requestedPage, Math.max(1, Math.ceil(total / MATCHES_PER_PAGE)));
  const start = (page - 1) * MATCHES_PER_PAGE;
  const end = start + MATCHES_PER_PAGE;
  if (games.length === 0) return { matches: [], total, page };
  if (games.length === 1) {
    const source = page === 1
      ? firstPages[0]
      : await fetchSourcePage(games[0], group, page, perPage, fetchImplementation, signal);
    return { matches: source.data.map((match) => mapMatch(match, games[0], group)), total, page };
  }

  const requests = games.flatMap((game, index) => {
    const pageCount = Math.ceil(Math.min(end, firstPages[index].pagination.total) / perPage);
    return Array.from({ length: Math.max(0, pageCount - 1) }, (_, offset) =>
      fetchSourcePage(game, group, offset + 2, perPage, fetchImplementation, signal)
        .then((result) => ({ game, data: result.data })),
    );
  });
  const sources = [
    ...firstPages.map((result, index) => ({ game: games[index], data: result.data })),
    ...await Promise.all(requests),
  ];
  const direction = group === "complete" ? -1 : 1;
  const ordered = sources.flatMap(({ game, data }) => data.map((match) => ({ game, match })));
  ordered.sort((first, second) => {
    const firstDate = Date.parse(first.match.beginAt ?? first.match.expectedBeginAt ?? "");
    const secondDate = Date.parse(second.match.beginAt ?? second.match.expectedBeginAt ?? "");
    if (!Number.isFinite(firstDate) || !Number.isFinite(secondDate)) {
      if (Number.isFinite(firstDate)) return -1;
      if (Number.isFinite(secondDate)) return 1;
    } else if (firstDate !== secondDate) {
      return (firstDate - secondDate) * direction;
    }
    return first.match.matchId - second.match.matchId || games.indexOf(first.game) - games.indexOf(second.game);
  });

  return {
    matches: ordered.slice(start, end).map(({ game, match }) => mapMatch(match, game, group)),
    total,
    page,
  };
}
