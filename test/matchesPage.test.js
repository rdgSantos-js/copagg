import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { fetchHeadToHead, fetchMatchDetail, fetchMatchPage, fetchMatchRetrospective } from "../src/frontend/api/matches.js";

let server;
let MatchesPage;
let HorizontalMatchCard;
let MatchHeader;
let MatchStreams;
let HeadToHead;
let MatchRetrospective;
let Loader;
let PastMatchSync;

before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: "custom" });
  ({ default: MatchesPage } = await server.ssrLoadModule("/src/frontend/pages/MatchesPage.jsx"));
  ({ default: HorizontalMatchCard } = await server.ssrLoadModule("/src/frontend/components/match/HorizontalMatchCard.jsx"));
  ({ default: MatchHeader } = await server.ssrLoadModule("/src/frontend/components/match/MatchHeader.jsx"));
  ({ default: MatchStreams } = await server.ssrLoadModule("/src/frontend/components/match/MatchStreams.jsx"));
  ({ default: HeadToHead } = await server.ssrLoadModule("/src/frontend/components/match/HeadToHead.jsx"));
  ({ default: MatchRetrospective } = await server.ssrLoadModule("/src/frontend/components/match/MatchRetrospective.jsx"));
  ({ default: Loader } = await server.ssrLoadModule("/src/frontend/components/common/Loader.jsx"));
  ({ default: PastMatchSync } = await server.ssrLoadModule("/src/frontend/components/settings/PastMatchSync.jsx"));
});

after(async () => {
  if (server) await server.close();
});

test("settings offers the recent update alongside the existing history import", () => {
  const html = renderToStaticMarkup(React.createElement(PastMatchSync));
  assert.match(html, /Atualizar últimas 12 horas/);
  assert.match(html, /Atualizar partidas passadas/);
});

test("match header displays match information, teams, logos and scores", () => {
  const match = {
    date: "30/11/2026",
    time: "18:42",
    esport: "cs-go",
    competition: "BLAST Premier · Semifinal",
    status: "ENCERRADA",
    statusType: "complete",
    teams: [
      { name: "FURIA", abbreviation: "FUR", score: 0, imageUrl: "furia.png" },
      { name: "NAVI", abbreviation: "NAVI", score: 2, imageUrl: "navi.png" },
    ],
  };
  const html = renderToStaticMarkup(React.createElement(MatchHeader, { match }));

  assert.match(html, /30\/11\/2026/);
  assert.match(html, /30\/11\/2026 · 18:42/);
  assert.match(html, /BLAST Premier · Semifinal/);
  assert.match(html, /ENCERRADA/);
  assert.match(html, /src="furia.png"/);
  assert.match(html, /src="navi.png"/);
  assert.match(html, /FURIA/);
  assert.match(html, /NAVI/);
  assert.match(html, /<strong>0<\/strong><span> x <\/span><strong>2<\/strong>/);
  assert.match(html, /class="match-header-esport" data-esport="cs-go">Counter-Strike<\/div>/);
});

test("match header chooses dark logos for dark theme and normal logos otherwise", async () => {
  const detail = await fetchMatchDetail("cs-go-42", async () => ({
    ok: true,
    json: async () => makeMatch(42, {
      teams: [
        { name: "A", acronym: "AA", imageUrl: "/api/team-logos/1/normal", darkModeImageUrl: "/api/team-logos/1/dark" },
        { name: "B", acronym: "BB", imageUrl: "/api/team-logos/2/normal", darkModeImageUrl: null },
      ],
    }),
  }));
  assert.equal(detail.teams[0].darkModeImageUrl, "/api/team-logos/1/dark");
  assert.equal(detail.teams[1].darkModeImageUrl, null);
  const light = renderToStaticMarkup(React.createElement(MatchHeader, { match: detail, theme: "light" }));
  const dark = renderToStaticMarkup(React.createElement(MatchHeader, { match: detail, theme: "dark" }));
  assert.match(light, /src="\/api\/team-logos\/1\/normal"/);
  assert.doesNotMatch(light, /\/api\/team-logos\/1\/dark/);
  assert.match(dark, /src="\/api\/team-logos\/1\/dark"/);
  assert.doesNotMatch(dark, /\/api\/team-logos\/1\/normal/);
  assert.match(dark, /src="\/api\/team-logos\/2\/normal"/);
});

test("match details map valid team locations to flags shown only in the header", async () => {
  const detail = await fetchMatchDetail("cs-go-42", async () => ({
    ok: true,
    json: async () => makeMatch(42, {
      teams: [
        { name: "A", location: " br " },
        { name: "B", location: "PL" },
      ],
    }),
  }));
  assert.deepEqual(detail.teams.map((team) => team.flagUrl), [
    "/api/country-flags/BR", "/api/country-flags/PL",
  ]);
  const header = renderToStaticMarkup(React.createElement(MatchHeader, { match: detail }));
  assert.match(header, /match-header-flag-a[^]*src="\/api\/country-flags\/BR"/);
  assert.match(header, /match-header-flag-b[^]*src="\/api\/country-flags\/PL"/);
  const card = renderToStaticMarkup(React.createElement(HorizontalMatchCard, { match: detail }));
  assert.doesNotMatch(card, /country-flags/);

  for (const location of [null, "", "Brazil", "../br", 12]) {
    const invalid = await fetchMatchDetail("valorant-42", async () => ({
      ok: true,
      json: async () => makeMatch(42, { teams: [{ name: "A", location }, { name: "B" }] }),
    }));
    assert.deepEqual(invalid.teams.map((team) => team.flagUrl), [null, null]);
    const html = renderToStaticMarkup(React.createElement(MatchHeader, { match: invalid }));
    assert.doesNotMatch(html, /country-flags|has-flag-/);
  }
});

test("match header hides upcoming scores and provides team and date fallbacks", () => {
  const match = {
    competition: "Liga · Final",
    status: "EM BREVE",
    statusType: "upcoming",
    teams: [
      { name: "Time A", abbreviation: "TA", score: 4 },
      { name: "Time B", abbreviation: "TB", score: null },
    ],
  };
  const html = renderToStaticMarkup(React.createElement(MatchHeader, { match }));

  assert.match(html, /Data a definir/);
  assert.match(html, /EM BREVE/);
  assert.match(html, />TA<\/span>/);
  assert.match(html, />TB<\/span>/);
  assert.match(html, /<strong>—<\/strong><span> x <\/span><strong>—<\/strong>/);
  assert.doesNotMatch(html, /match-header-esport/);
});

test("match header displays Agora instead of the date and time while a match is live", () => {
  const match = {
    date: "Hoje",
    time: "18:42",
    statusType: "live",
    teams: [
      { name: "Time A", abbreviation: "TA" },
      { name: "Time B", abbreviation: "TB" },
    ],
  };
  const html = renderToStaticMarkup(React.createElement(MatchHeader, { match }));

  assert.match(html, />Agora</);
  assert.doesNotMatch(html, /Hoje/);
  assert.doesNotMatch(html, /18:42/);
});

test("match header labels other esports", () => {
  const match = {
    statusType: "upcoming",
    teams: [
      { name: "Time A", abbreviation: "TA" },
      { name: "Time B", abbreviation: "TB" },
    ],
  };
  for (const [esport, label] of [["valorant", "Valorant"], ["outro", "outro"]]) {
    const html = renderToStaticMarkup(React.createElement(MatchHeader, { match: { ...match, esport } }));
    assert.match(html, new RegExp(`data-esport="${esport}">${label}</div>`));
  }
});

test("streams initially show only the selection buttons", () => {
  const html = renderToStaticMarkup(React.createElement(MatchStreams, { streams: [
    { id: "a", name: "Streamer A", platform: "twitch", embedUrl: "https://player.twitch.tv/?channel=streamera&autoplay=false" },
    { id: "b", name: "Streamer B", platform: "youtube", embedUrl: "https://www.youtube.com/embed/example" },
  ] }));
  assert.match(html, /<h2 class="eyebrow">TRANSMISSÕES<\/h2>/);
  assert.doesNotMatch(html, /match-streams-screen|<iframe/);
  assert.match(html, /aria-label="Twitch: Streamer A" aria-pressed="false"/);
  assert.match(html, /aria-label="YouTube: Streamer B" aria-pressed="false"/);
  assert.match(html, /data-platform="twitch"><svg/);
  assert.match(html, /data-platform="youtube"><svg/);
});

test("streams show an empty state without a player or selector", () => {
  const html = renderToStaticMarkup(React.createElement(MatchStreams));
  assert.match(html, /<h2 class="eyebrow">TRANSMISSÕES<\/h2>/);
  assert.match(html, /Nenhuma transmissão disponível/);
  assert.doesNotMatch(html, /<iframe|<button/);
});

test("head-to-head summarizes supplied results and displays the history", () => {
  const html = renderToStaticMarkup(React.createElement(HeadToHead, {
    teams: [{ name: "Time A", abbreviation: "TA", imageUrl: "a.png" }, { name: "Time B", abbreviation: "TB" }],
    matches: [
      { id: 1, competition: "Final", date: "01/12/2026", scores: [2, 0] },
      { id: 2, competition: "Grupo", date: "01/11/2026", scores: [0, 2] },
      { id: 3, competition: "Liga", date: "01/10/2026", scores: [1, 1] },
      { id: 4, competition: "Copa", date: "12/09/2026", scores: [2, 1] },
    ],
  }));
  assert.match(html, /src="a.png"/);
  assert.match(html, />TB<\/span>/);
  assert.match(html, /aria-label="Vitórias: Time A 2 a 1 Time B"><strong>2<\/strong><span> x <\/span><strong>1<\/strong>/);
  assert.doesNotMatch(html, /1 empate/);
  assert.match(html, /horizontal-match-score [^"]*"><strong>2<\/strong><span aria-hidden="true">–<\/span><strong>0<\/strong>/);
  assert.equal((html.match(/horizontal-match-item/g) ?? []).length, 4);
  assert.doesNotMatch(html, /horizontal-match-esport-mark|data-esport=/);
  assert.match(html, /Final/);
  assert.match(html, /1 Dez 2026/);
  assert.match(html, /1 Nov 2026/);
  assert.match(html, /12 Set 2026/);
  assert.doesNotMatch(html, /01 Dez 2026/);
});

test("head-to-head displays only the five most recent matches", () => {
  const matches = Array.from({ length: 7 }, (_, index) => ({
    id: index + 1,
    competition: `Competição ${index + 1}`,
    scores: [1, 0],
  }));
  const html = renderToStaticMarkup(React.createElement(HeadToHead, {
    teams: [{ name: "Time A", abbreviation: "TA" }, { name: "Time B", abbreviation: "TB" }],
    matches,
  }));

  assert.equal((html.match(/horizontal-match-item/g) ?? []).length, 5);
  assert.match(html, /Competição 1/);
  assert.match(html, /Competição 5/);
  assert.doesNotMatch(html, /Competição [67]/);
  assert.match(html, /Vitórias: Time A 7 a 0 Time B/);
});

test("head-to-head shows an empty history without inventing results", () => {
  const html = renderToStaticMarkup(React.createElement(HeadToHead, {
    teams: [{ name: "Time A", abbreviation: "TA" }, { name: "Time B", abbreviation: "TB" }],
  }));
  assert.match(html, /aria-label="Vitórias: Time A 0 a 0 Time B"><strong>0<\/strong><span> x <\/span><strong>0<\/strong>/);
  assert.doesNotMatch(html, /empate/);
  assert.match(html, /Essa é a primeira partida entre essas equipes/);
  assert.doesNotMatch(html, /Últimos confrontos/);
});

test("head-to-head rejects incomplete scores instead of counting a draw", () => {
  assert.throws(() => renderToStaticMarkup(React.createElement(HeadToHead, {
    teams: [{ name: "Time A", abbreviation: "TA" }, { name: "Time B", abbreviation: "TB" }],
    matches: [{ id: 1, scores: [null, 1] }],
  })), /Placar inválido/);
});

test("loads and maps head-to-head results from the match endpoint", async () => {
  const matches = await fetchHeadToHead("valorant-42", async (url) => {
    assert.equal(url, "/api/valorant/matches/42/head-to-head");
    return {
      ok: true,
      json: async () => ({ data: [{
        matchId: 7, beginAt: "2020-01-01T12:00:00Z",
        leagueName: "Liga", seriesFullName: "Final", scoreA: 0, scoreB: 2,
      }] }),
    };
  });
  assert.equal(matches[0].competition, "Liga Final");
  assert.deepEqual(matches[0].scores, [0, 2]);
  assert.equal(matches[0].id, 7);
  const html = renderToStaticMarkup(React.createElement(HeadToHead, {
    teams: [{ name: "Time A", abbreviation: "TA" }, { name: "Time B", abbreviation: "TB" }],
    matches,
  }));
  assert.match(html, /aria-label="Vitórias: Time A 0 a 1 Time B"/);
  assert.match(html, /1 Jan 2020/);
  assert.doesNotMatch(html, /empate/);
  assert.doesNotMatch(html, /horizontal-match-esport-mark/);
});

test("head-to-head dates are absolute even for recent matches and retain missing-date fallback", async () => {
  const now = new Date();
  const matches = await fetchHeadToHead("cs-go-42", async () => ({
    ok: true,
    json: async () => ({ data: [
      { matchId: 1, beginAt: now.toISOString(), scoreA: 1, scoreB: 0 },
      { matchId: 2, beginAt: null, scoreA: 0, scoreB: 1 },
    ] }),
  }));
  assert.equal(matches[0].date, new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric",
  }).format(now));
  const html = renderToStaticMarkup(React.createElement(HeadToHead, {
    teams: [{ name: "Time A", abbreviation: "TA" }, { name: "Time B", abbreviation: "TB" }],
    matches,
  }));
  assert.doesNotMatch(html, />Hoje/);
  assert.match(html, /Data a definir/);
});

test("reports invalid or failed head-to-head responses", async () => {
  await assert.rejects(fetchHeadToHead("cs-go-42", async () => ({ ok: false, status: 500 })), /HTTP 500/);
  await assert.rejects(fetchHeadToHead("cs-go-42", async () => ({
    ok: true, json: async () => ({ data: [{ matchId: 1, scoreA: null, scoreB: 1 }] }),
  })), /invalid match/);
});

test("retrospective renders each team's wins, losses, draws and empty history", async () => {
  const histories = await fetchMatchRetrospective("cs-go-42", async (url) => {
    assert.equal(url, "/api/csgo/matches/42/retrospective");
    return { ok: true, json: async () => ({ data: [
      { teamId: 1, matches: [
        { matchId: 1, opponentName: "Time B", leagueName: "Liga", teamScore: 2, opponentScore: 0 },
        { matchId: 2, opponentName: "Time C", leagueName: "Copa", teamScore: 0, opponentScore: 2 },
        { matchId: 3, opponentName: "Time D", teamScore: 1, opponentScore: 1 },
      ] },
      { teamId: 2, matches: [] },
    ] }) };
  });
  const html = renderToStaticMarkup(React.createElement(MatchRetrospective, {
    teams: [{ name: "Time A", imageUrl: "a.png" }, { name: "Time B", abbreviation: "TB" }],
    histories,
  }));
  assert.match(html, /aria-label="Time A 2 a 0 Time B"/);
  assert.match(html, /class="match-retrospective match-retrospective-has-matches"/);
  assert.match(html, /class="match-retrospective-logo" aria-hidden="true"><img src="a.png" alt=""\/><\/span>Time A<\/h3>/);
  assert.match(html, /class="match-retrospective-logo" aria-hidden="true"><span>TB<\/span><\/span>Time B<\/h3>/);
  assert.match(html, /aria-label="Vitória">V/);
  assert.match(html, /aria-label="Derrota">D/);
  assert.match(html, /aria-label="Empate">E/);
  assert.match(html, /Copa/);
  assert.match(html, /Competição não informada/);
  assert.match(html, /Nenhuma partida anterior disponível/);
});

test("retrospective reports failed or malformed responses", async () => {
  await assert.rejects(fetchMatchRetrospective("cs-go-42", async () => ({ ok: false, status: 500 })), /HTTP 500/);
  await assert.rejects(fetchMatchRetrospective("cs-go-42", async () => ({
    ok: true, json: async () => ({ data: [
      { teamId: 1, matches: [{ matchId: 1, opponentName: "B", teamScore: null, opponentScore: 1 }] },
      { teamId: 2, matches: [] },
    ] }),
  })), /invalid match/);
});

test("retrospective shows at most ten matches per team", () => {
  const html = renderToStaticMarkup(React.createElement(MatchRetrospective, {
    teams: [{ name: "Time A" }, { name: "Time B" }],
    histories: [
      Array.from({ length: 11 }, (_, index) => ({
        id: index, opponent: `Adversário ${index}`, competition: "Liga", scores: [1, 0],
      })),
      [],
    ],
  }));
  assert.match(html, /ÚLTIMAS 10 PARTIDAS/);
  assert.equal((html.match(/class="match-retrospective-result match-retrospective-result-win"/g) ?? []).length, 10);
  assert.match(html, /Adversário 9/);
  assert.doesNotMatch(html, /Adversário 10/);
});

test("retrospective does not show a divider when both histories are empty", () => {
  const html = renderToStaticMarkup(React.createElement(MatchRetrospective, {
    teams: [{ name: "Time A" }, { name: "Time B" }],
    histories: [[], []],
  }));
  assert.doesNotMatch(html, /match-retrospective-has-matches/);
});

test("retrospective reverses the second team's result and opponent order", () => {
  const html = renderToStaticMarkup(React.createElement(MatchRetrospective, {
    teams: [{ name: "Time A" }, { name: "Time B" }],
    histories: [
      [{ id: 1, opponent: "Primeiro", competition: "Liga A", scores: [2, 0] }],
      [{ id: 2, opponent: "Segundo", competition: "Liga B", scores: [1, 2] }],
    ],
  }));
  const rows = [...html.matchAll(/<li>(.*?)<\/li>/g)].map((match) => match[1]);
  assert.ok(rows[0].indexOf("Primeiro") < rows[0].indexOf("match-retrospective-score"));
  assert.ok(rows[0].indexOf("match-retrospective-score") < rows[0].indexOf("match-retrospective-result"));
  assert.ok(rows[1].indexOf("match-retrospective-result") < rows[1].indexOf("match-retrospective-score"));
  assert.ok(rows[1].indexOf("match-retrospective-score") < rows[1].indexOf("Segundo"));
  assert.match(rows[1], /aria-label="Time B 1 a 2 Segundo"/);
  assert.match(rows[1], /aria-label="Derrota">D/);
});

test("retrospective endpoint accepts ten matches and rejects more", async () => {
  const entries = Array.from({ length: 11 }, (_, index) => ({
    matchId: index + 1, opponentName: "Time B", teamScore: 1, opponentScore: 0,
  }));
  const response = (matches) => async () => ({
    ok: true, json: async () => ({ data: [{ teamId: 1, matches }, { teamId: 2, matches: [] }] }),
  });
  const histories = await fetchMatchRetrospective("cs-go-42", response(entries.slice(0, 10)));
  assert.equal(histories[0].length, 10);
  await assert.rejects(fetchMatchRetrospective("cs-go-42", response(entries)), /invalid response/);
});

function makeMatch(id, overrides = {}) {
  return {
    matchId: id,
    status: "not_started",
    beginAt: "2026-12-01T12:00:00Z",
    league: { name: "Liga" },
    teams: [{ name: `Time ${id}`, acronym: "TIM", score: null }],
    ...overrides,
  };
}

function makeFetch(sources, calls) {
  return async (url) => {
    const parsed = new URL(url, "http://localhost");
    const game = parsed.pathname.split("/")[2];
    const page = Number(parsed.searchParams.get("page"));
    const perPage = Number(parsed.searchParams.get("per_page"));
    calls.push({ game, page, perPage, state: parsed.pathname.split("/").at(-1), sort: parsed.searchParams.get("sort") });
    const data = sources[game] ?? [];
    return {
      ok: true,
      json: async () => ({
        data: data.slice((page - 1) * perPage, page * perPage),
        pagination: { page, perPage, total: data.length },
      }),
    };
  };
}

test("orders matches across games before paginating", async () => {
  const calls = [];
  const at = (minute) => new Date(Date.UTC(2026, 11, 1, 12, minute)).toISOString();
  const fetch = makeFetch({
    csgo: Array.from({ length: 13 }, (_, index) => makeMatch(index + 1, { beginAt: at(index * 2) })),
    valorant: Array.from({ length: 13 }, (_, index) => makeMatch(index + 1, { beginAt: at(index * 2 + 1) })),
  }, calls);
  const result = await fetchMatchPage(["cs-go", "valorant"], "upcoming", 2, fetch);

  assert.equal(result.total, 26);
  assert.equal(result.page, 2);
  assert.deepEqual(result.matches.map((match) => match.id), [
    "cs-go-6", "valorant-6", "cs-go-7", "valorant-7", "cs-go-8",
    "valorant-8", "cs-go-9", "valorant-9", "cs-go-10", "valorant-10",
  ]);
  assert.deepEqual(calls.map(({ game, page }) => [game, page]), [
    ["csgo", 1], ["valorant", 1],
  ]);
  assert.ok(calls.every(({ perPage, state, sort }) => perPage === 20 && state === "upcoming" && sort === "effective_begin_at"));
  assert.equal(result.matches[0].teams[1].name, "A definir");
  assert.equal(result.matches[0].competition, "Liga");
});

test("clamps the requested page after a source shrinks", async () => {
  const calls = [];
  const fetch = makeFetch({ csgo: Array.from({ length: 11 }, (_, index) => makeMatch(index + 1)) }, calls);
  const result = await fetchMatchPage(["cs-go"], "complete", 9, fetch);
  assert.equal(result.page, 2);
  assert.equal(result.total, 11);
  assert.equal(result.matches.length, 1);
  assert.equal(calls[0].state, "past");
  assert.equal(calls[0].sort, "-effective_begin_at");
});

test("loads enough source pages to order later combined pages", async () => {
  const calls = [];
  const at = (minute) => new Date(Date.UTC(2026, 11, 1, 12, minute)).toISOString();
  const fetch = makeFetch({
    csgo: Array.from({ length: 130 }, (_, index) => makeMatch(index + 1, { beginAt: at(index * 2) })),
    valorant: Array.from({ length: 130 }, (_, index) => makeMatch(index + 1, { beginAt: at(index * 2 + 1) })),
  }, calls);
  const result = await fetchMatchPage(["cs-go", "valorant"], "upcoming", 12, fetch);

  assert.deepEqual(result.matches.map((match) => match.id), [
    "cs-go-56", "valorant-56", "cs-go-57", "valorant-57", "cs-go-58",
    "valorant-58", "cs-go-59", "valorant-59", "cs-go-60", "valorant-60",
  ]);
  assert.deepEqual(calls.map(({ game, page }) => [game, page]), [
    ["csgo", 1], ["valorant", 1], ["csgo", 2], ["valorant", 2],
  ]);
  assert.ok(calls.every(({ perPage }) => perPage === 100));
});

test("orders completed matches newest first, with ties and missing dates", async () => {
  const fetch = makeFetch({
    csgo: [
      makeMatch(2, { beginAt: "2026-12-03T12:00:00Z" }),
      makeMatch(3, { beginAt: null, expectedBeginAt: "2026-12-01T12:00:00Z" }),
      makeMatch(5, { beginAt: null }),
    ],
    valorant: [
      makeMatch(1, { beginAt: "2026-12-03T12:00:00Z" }),
      makeMatch(4, { beginAt: "2026-12-02T12:00:00Z" }),
      makeMatch(6, { beginAt: null }),
    ],
  }, []);
  const result = await fetchMatchPage(["cs-go", "valorant"], "complete", 1, fetch);
  assert.deepEqual(result.matches.map((match) => match.id), [
    "valorant-1", "cs-go-2", "valorant-4", "cs-go-3", "cs-go-5", "valorant-6",
  ]);
});

test("maps missing teams, scores, dates and canceled matches", async () => {
  const fetch = makeFetch({ valorant: [makeMatch(42, {
    status: "canceled", teams: [], beginAt: null, expectedBeginAt: null, league: null,
  })] }, []);
  const result = await fetchMatchPage(["valorant"], "complete", 1, fetch);
  assert.equal(result.matches[0].status, "CANCELADA");
  assert.equal(result.matches[0].date, "Data a definir");
  assert.equal(result.matches[0].teams[0].name, "A definir");
  assert.equal(result.matches[0].teams[1].score, null);
});

test("formats nearby match dates by local calendar day", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date(2027, 0, 1, 23, 45).getTime() });
  const dates = [
    new Date(2026, 11, 31, 23, 30),
    new Date(2027, 0, 1, 0, 15),
    new Date(2027, 0, 2, 0, 15),
    new Date(2027, 0, 3, 12, 0),
  ];
  const fetch = makeFetch({
    csgo: dates.map((date, index) => makeMatch(index + 1, { beginAt: date.toISOString() })),
  }, []);
  const result = await fetchMatchPage(["cs-go"], "upcoming", 1, fetch);

  assert.deepEqual(result.matches.map((match) => match.date), [
    "Ontem", "Hoje", "Amanhã", "03/01/2027",
  ]);
  assert.equal(result.matches[2].time, "00:15");

  t.mock.timers.setTime(new Date(2026, 2, 8, 23, 45).getTime());
  const dstDates = [
    new Date(2026, 2, 7, 23, 30),
    new Date(2026, 2, 8, 0, 15),
    new Date(2026, 2, 9, 0, 15),
  ];
  const dstFetch = makeFetch({
    csgo: dstDates.map((date, index) => makeMatch(index + 1, { beginAt: date.toISOString() })),
  }, []);
  const dstResult = await fetchMatchPage(["cs-go"], "upcoming", 1, dstFetch);
  assert.deepEqual(dstResult.matches.map((match) => match.date), ["Ontem", "Hoje", "Amanhã"]);
});

test("reports endpoint failures and malformed responses", async () => {
  await assert.rejects(fetchMatchPage(["cs-go"], "live", 1, async () => ({
    ok: false, status: 503,
  })), /HTTP 503/);
  await assert.rejects(fetchMatchPage(["cs-go"], "live", 1, async () => ({
    ok: true, json: async () => ({ data: [], pagination: {} }),
  })), /invalid response/);
  await assert.rejects(fetchMatchPage(["cs-go"], "live", 1, makeFetch({ csgo: [{ matchId: 1 }] }, [])), /invalid match/);
});

test("loads a selected match by its game-qualified URL identifier", async () => {
  let requestUrl;
  const match = await fetchMatchDetail("cs-go-42", async (url) => {
    requestUrl = url;
    return {
      ok: true,
      json: async () => ({
        matchId: 42,
        status: "running",
        beginAt: "2026-11-30T12:00:00Z",
        league: { name: "Liga" },
        series: { fullName: "Final" },
        teams: [
          { name: "FURIA", acronym: "FUR", score: 2, imageUrl: "furia.png" },
          { name: "NAVI", acronym: "NAVI", score: 1, imageUrl: "navi.png" },
        ],
        streamsList: [
          { embedUrl: "https://player.twitch.tv/?channel=gaules", language: "pt" },
          { embedUrl: "https://www.youtube.com/embed/example", language: "en" },
          { embedUrl: "https://player.kick.com/cct_cs2", language: "en" },
          { embedUrl: null },
        ],
      }),
    };
  });

  assert.equal(requestUrl, "/api/csgo/matches/42");
  assert.equal(match.esport, "cs-go");
  assert.equal(match.statusType, "live");
  assert.equal(match.status, "AO VIVO");
  assert.equal(match.competition, "Liga Final");
  assert.equal(match.time, new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" })
    .format(new Date("2026-11-30T12:00:00Z")));
  assert.deepEqual(match.teams.map(({ name, score, imageUrl }) => ({ name, score, imageUrl })), [
    { name: "FURIA", score: 2, imageUrl: "furia.png" },
    { name: "NAVI", score: 1, imageUrl: "navi.png" },
  ]);
  assert.deepEqual(match.streams, [
    { id: 0, name: "gaules", platform: "twitch", embedUrl: "https://player.twitch.tv/?channel=gaules" },
    { id: 1, name: "Transmissão · EN", platform: "youtube", embedUrl: "https://www.youtube.com/embed/example" },
    { id: 2, name: "cct_cs2", platform: "kick", embedUrl: "https://player.kick.com/cct_cs2" },
  ]);
  const html = renderToStaticMarkup(React.createElement(MatchStreams, { streams: match.streams }));
  assert.match(html, /aria-label="Twitch: gaules"/);
  assert.match(html, /aria-label="YouTube: Transmissão · EN"/);
  assert.match(html, /aria-label="Kick: cct_cs2"/);
});

test("match details without streams show the empty state", async () => {
  const match = await fetchMatchDetail("valorant-42", async () => ({
    ok: true,
    json: async () => makeMatch(42, { teams: [{ name: "A" }, { name: "B" }] }),
  }));
  assert.deepEqual(match.streams, []);
  const html = renderToStaticMarkup(React.createElement(MatchStreams, { streams: match.streams }));
  assert.match(html, /Nenhuma transmissão disponível/);
});

test("rejects invalid match identifiers and reports detail endpoint failures", async () => {
  await assert.rejects(fetchMatchDetail("42", async () => {
    throw new Error("Unexpected request");
  }), /identifier is invalid/);
  await assert.rejects(fetchMatchDetail("valorant-42", async () => ({
    ok: false,
    status: 404,
  })), /HTTP 404/);
});

test("does not fetch unselected or unsupported games", async () => {
  const result = await fetchMatchPage(["dota-2"], "live", 1, () => {
    throw new Error("Unexpected request");
  });
  assert.deepEqual(result, { matches: [], total: 0, page: 1 });
});

test("shows loading and game-list errors instead of empty match groups", () => {
  const loading = renderToStaticMarkup(React.createElement(MatchesPage, { esportsStatus: "loading" }));
  assert.match(loading, /Carregando jogos/);
  assert.doesNotMatch(loading, /Nenhuma partida/);
  const error = renderToStaticMarkup(React.createElement(MatchesPage, { esportsStatus: "error" }));
  assert.match(error, /Não foi possível carregar as partidas/);
  const unsupported = renderToStaticMarkup(React.createElement(MatchesPage, {
    esportsStatus: "ready", selectedEsports: ["dota-2"],
  }));
  assert.match(unsupported, /apenas para Counter-Strike e Valorant/);
  assert.match(unsupported, /class="loader-overlay" role="status" aria-label="Carregando partidas/);
});

test("loader overlays its content only while loading", () => {
  const html = renderToStaticMarkup(React.createElement(Loader, {
    loading: true, label: "Carregando dados...",
  }, React.createElement("p", null, "Conteúdo")));
  assert.match(html, /aria-busy="true"/);
  assert.match(html, / inert=""/);
  assert.match(html, /role="status" aria-label="Carregando dados\.\.\."/);
  assert.match(html, /aria-hidden="true"/);
  assert.match(html, /<p>Conteúdo<\/p>/);
  const ready = renderToStaticMarkup(React.createElement(Loader, { loading: false }, "Conteúdo"));
  assert.match(ready, /aria-busy="false"/);
  assert.doesNotMatch(ready, / inert=""/);
  assert.doesNotMatch(ready, /loader-overlay/);
});

test("hides scores for upcoming matches but shows them for live and completed matches", () => {
  const match = {
    status: "EM BREVE",
    statusType: "upcoming",
    teams: [
      { name: "Time A", abbreviation: "A", score: 0 },
      { name: "Time B", abbreviation: "B", score: 2 },
    ],
  };
  const upcoming = renderToStaticMarkup(React.createElement(HorizontalMatchCard, { match }));
  assert.match(upcoming, /horizontal-match-score-hidden" aria-hidden="true"/);
  assert.doesNotMatch(upcoming, /<strong>(0|2)<\/strong>/);

  for (const statusType of ["live", "complete"]) {
    const html = renderToStaticMarkup(React.createElement(HorizontalMatchCard, {
      match: { ...match, statusType },
    }));
    assert.doesNotMatch(html, /horizontal-match-score-hidden/);
    assert.match(html, /<strong>0<\/strong>/);
    assert.match(html, /<strong>2<\/strong>/);
  }
});

test("marks the esport on horizontal match cards", () => {
  const match = {
    id: "cs-go-42",
    status: "EM BREVE",
    statusType: "upcoming",
    teams: [
      { name: "Time A", abbreviation: "A", score: null },
      { name: "Time B", abbreviation: "B", score: null },
    ],
  };
  for (const [esport, name] of [["cs-go", "Counter-Strike"], ["valorant", "Valorant"], ["outro", "outro"]]) {
    const html = renderToStaticMarkup(React.createElement(HorizontalMatchCard, {
      match: { ...match, esport },
    }));
    assert.match(html, new RegExp(`data-esport="${esport}" role="img" aria-label="Esport: ${name}" title="${name}"`));
  }
  const html = renderToStaticMarkup(React.createElement(HorizontalMatchCard, { match }));

  assert.match(html, /href="#partida\/cs-go-42"/);
  assert.doesNotMatch(html, /horizontal-match-esport-mark/);
});

test("shows the date in place of non-live status and keeps the competition on the right", () => {
  const match = {
    status: "EM BREVE",
    statusType: "upcoming",
    competition: "Campeonato",
    date: "Amanhã",
    time: "15:00",
    teams: [
      { name: "Time A", abbreviation: "A", score: null },
      { name: "Time B", abbreviation: "B", score: null },
    ],
  };
  for (const statusType of ["upcoming", "complete"]) {
    const html = renderToStaticMarkup(React.createElement(HorizontalMatchCard, {
      match: { ...match, statusType },
    }));
    assert.match(html, /class="status-badge status-(?:upcoming|complete)">Amanhã · 15:00<\/span>/);
    assert.match(html, /class="horizontal-match-info">Campeonato<\/span>/);
    assert.doesNotMatch(html, />EM BREVE</);
  }
  const live = renderToStaticMarkup(React.createElement(HorizontalMatchCard, {
    match: { ...match, status: "AO VIVO", statusType: "live" },
  }));
  assert.match(live, /AO VIVO<\/span>/);
  assert.match(live, /class="horizontal-match-info">Campeonato<\/span>/);
  assert.doesNotMatch(live, /Amanhã · 15:00/);
  const canceled = renderToStaticMarkup(React.createElement(HorizontalMatchCard, {
    match: { ...match, status: "CANCELADA", statusType: "complete", date: null, time: null },
  }));
  assert.match(canceled, /Data a definir · CANCELADA/);
});
