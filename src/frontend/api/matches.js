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
  return { name, abbreviation, score: team?.score ?? null };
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
