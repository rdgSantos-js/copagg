import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { fetchActiveVideogames, fetchVideogames, updateVideogame } from "../src/frontend/api/videogames.js";
import { columnMatches, matches, matchesPagePreview } from "../src/frontend/data/previewData.js";

let server;
let EsportSelector;

before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: "custom" });
  ({ default: EsportSelector } = await server.ssrLoadModule("/src/frontend/components/common/EsportSelector.jsx"));
});

after(async () => {
  if (server) await server.close();
});

test("selects individual esports and all esports independently", () => {
  const options = [{ id: "cs2", label: "Counter-Strike 2" }, { id: "other", label: "Outro" }];
  let next;
  const selector = EsportSelector({ esports: options, selected: ["cs2"], onChange: (value) => { next = value; } });
  const [all, choices] = selector.props.children[1].props.children;
  assert.match(renderToStaticMarkup(React.createElement(EsportSelector, {
    esports: options, selected: ["cs2"], onChange: () => {},
  })), /Filtrar esports: Counter-Strike 2/);

  choices[1].props.children[0].props.onChange();
  assert.deepEqual(next, ["cs2", "other"]);
  choices[0].props.children[0].props.onChange();
  assert.deepEqual(next, []);
  all.props.children[0].props.onChange();
  assert.deepEqual(next, ["cs2", "other"]);

  const allSelector = EsportSelector({ esports: options, selected: ["cs2", "other"], onChange: (value) => { next = value; } });
  allSelector.props.children[1].props.children[0].props.children[0].props.onChange();
  assert.deepEqual(next, []);
});

test("all preview match lists identify an available esport", () => {
  const ids = new Set(["cs-go"]);
  for (const match of [...matches, ...columnMatches, ...matchesPagePreview.matches]) {
    assert.ok(ids.has(match.esport), match.competition);
  }
});

test("loads only active videogames and uses their slugs as filter IDs", async () => {
  const options = await fetchActiveVideogames(async (url) => {
    assert.equal(url, "/videogames");
    return {
      ok: true,
      json: async () => [
        { name: "Counter-Strike", slug: "cs-go", isActive: true },
        { name: "Valorant", slug: "valorant", isActive: false },
      ],
    };
  });

  assert.deepEqual(options, [{ id: "cs-go", label: "Counter-Strike" }]);
});

test("reports unsuccessful and malformed videogames responses", async () => {
  await assert.rejects(
    fetchActiveVideogames(async () => ({ ok: false, status: 503 })),
    /HTTP 503/,
  );
  await assert.rejects(
    fetchActiveVideogames(async () => ({ ok: true, json: async () => ({}) })),
    /invalid response/,
  );
});

test("loads all games and updates availability through the local API", async () => {
  const games = [
    { id: 1, name: "Counter-Strike", slug: "cs-go", isActive: true },
    { id: 2, name: "Valorant", slug: "valorant", isActive: false },
  ];
  assert.deepEqual(await fetchVideogames(async (url) => {
    assert.equal(url, "/videogames");
    return { ok: true, json: async () => games };
  }), games);

  const updated = await updateVideogame(2, true, async (url, options) => {
    assert.equal(url, "/videogames/2");
    assert.equal(options.method, "PUT");
    assert.equal(options.headers["Content-Type"], "application/json");
    assert.deepEqual(JSON.parse(options.body), { isActive: true });
    return { ok: true, json: async () => ({ ...games[1], isActive: true }) };
  });
  assert.equal(updated.isActive, true);
});

test("reports errors and invalid responses when managing games", async () => {
  await assert.rejects(fetchVideogames(async () => ({ ok: false, status: 503 })), /HTTP 503/);
  await assert.rejects(fetchVideogames(async () => ({ ok: true, json: async () => [{ id: 1 }] })), /invalid game/);
  await assert.rejects(updateVideogame(1, false, async () => ({ ok: false, status: 404 })), /HTTP 404/);
  await assert.rejects(updateVideogame(1, false, async () => ({
    ok: true,
    json: async () => ({ id: 1, name: "CS", slug: "cs-go", isActive: true }),
  })), /unexpected update/);
});

test("keeps focus inside when pressing option text without blocking the checkbox", () => {
  const selector = EsportSelector({ esports: [], selected: [], onChange: () => {} });
  const onPointerDown = selector.props.children[1].props.onPointerDown;
  let prevented = false;
  const preventDefault = () => { prevented = true; };

  onPointerDown({ target: { tagName: "SPAN", closest: () => ({}) }, preventDefault });
  assert.equal(prevented, true);

  prevented = false;
  onPointerDown({ target: { tagName: "INPUT", closest: () => ({}) }, preventDefault });
  assert.equal(prevented, false);

  onPointerDown({ target: { tagName: "DIV", closest: () => null }, preventDefault });
  assert.equal(prevented, false);
});

test("closes the game selector on escape", () => {
  const selector = EsportSelector({ esports: [], selected: [], onChange: () => {} });
  let focused = false;
  const target = { open: true, querySelector: () => ({ focus: () => { focused = true; } }) };
  selector.props.onKeyDown({ key: "Escape", currentTarget: target });
  assert.equal(target.open, false);
  assert.equal(focused, true);
});
