import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { fetchMatchPage } from "../src/frontend/api/matches.js";

let server;
let MatchesPage;
let HorizontalMatchCard;
let MatchHeader;
let MatchStreams;
let Loader;

before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: "custom" });
  ({ default: MatchesPage } = await server.ssrLoadModule("/src/frontend/pages/MatchesPage.jsx"));
  ({ default: HorizontalMatchCard } = await server.ssrLoadModule("/src/frontend/components/match/HorizontalMatchCard.jsx"));
  ({ default: MatchHeader } = await server.ssrLoadModule("/src/frontend/components/match/MatchHeader.jsx"));
  ({ default: MatchStreams } = await server.ssrLoadModule("/src/frontend/components/match/MatchStreams.jsx"));
  ({ default: Loader } = await server.ssrLoadModule("/src/frontend/components/common/Loader.jsx"));
});

after(async () => {
  if (server) await server.close();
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
  assert.doesNotMatch(html, /18:42/);
  assert.match(html, /BLAST Premier · Semifinal/);
  assert.match(html, /ENCERRADA/);
  assert.match(html, /src="furia.png"/);
  assert.match(html, /src="navi.png"/);
  assert.match(html, /FURIA/);
  assert.match(html, /NAVI/);
  assert.match(html, /<strong>0<\/strong><span> x <\/span><strong>2<\/strong>/);
  assert.match(html, /class="match-header-esport" data-esport="cs-go">Counter-Strike<\/div>/);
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
  assert.doesNotMatch(html, /match-streams-screen|<iframe/);
  assert.match(html, /aria-label="Twitch: Streamer A" aria-pressed="false"/);
  assert.match(html, /aria-label="YouTube: Streamer B" aria-pressed="false"/);
  assert.match(html, /data-platform="twitch"><svg/);
  assert.match(html, /data-platform="youtube"><svg/);
});

test("streams show an empty state without a player or selector", () => {
  const html = renderToStaticMarkup(React.createElement(MatchStreams));
  assert.match(html, /Nenhuma transmissão disponível/);
  assert.doesNotMatch(html, /<iframe|<button/);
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
