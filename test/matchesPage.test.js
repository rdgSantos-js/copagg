import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { matchesPagePreview } from "../src/frontend/data/previewData.js";

let server;
let MatchesPage;

before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: "custom" });
  ({ default: MatchesPage } = await server.ssrLoadModule("/src/frontend/pages/MatchesPage.jsx"));
});

after(async () => {
  if (server) await server.close();
});

test("paginates each group while retaining its total count", () => {
  const extraMatches = ["upcoming", "complete"].flatMap((statusType) => {
    const example = matchesPagePreview.matches.find((match) => match.statusType === statusType);
    return Array.from({ length: 7 }, (_, index) => ({
      ...example,
      competition: `${statusType}-${index}`,
      date: `${statusType}-${index}`,
    }));
  });
  const html = renderToStaticMarkup(React.createElement(MatchesPage, {
    matches: [...matchesPagePreview.matches, ...extraMatches],
  }));

  assert.match(html, /3 partidas/);
  assert.equal((html.match(/11 partidas/g) || []).length, 2);
  assert.equal((html.match(/Página 1 de 2/g) || []).length, 2);
  assert.equal((html.match(/class="match-card horizontal-match-item"/g) || []).length, 23);
  assert.match(html, /upcoming-5/);
  assert.match(html, /complete-5/);
  assert.doesNotMatch(html, /upcoming-6/);
  assert.doesNotMatch(html, /complete-6/);
  assert.match(html, /aria-label="Paginação: Próximas partidas"/);
  assert.match(html, /aria-label="Paginação: Partidas finalizadas"/);
});

test("does not show pagination for exactly ten matches", () => {
  const example = matchesPagePreview.matches[0];
  const matches = Array.from({ length: 10 }, (_, index) => ({
    ...example,
    competition: `Partida ${index}`,
  }));
  const html = renderToStaticMarkup(React.createElement(MatchesPage, { matches }));

  assert.match(html, /10 partidas/);
  assert.equal((html.match(/class="match-card horizontal-match-item"/g) || []).length, 10);
  assert.doesNotMatch(html, /class="matches-pagination"/);
});

test("shows empty groups without pagination", () => {
  const html = renderToStaticMarkup(React.createElement(MatchesPage));

  assert.match(html, /Nenhuma partida em andamento agora/);
  assert.match(html, /Nenhuma partida agendada/);
  assert.match(html, /Nenhuma partida finalizada/);
  assert.doesNotMatch(html, /class="matches-pagination"/);
});
