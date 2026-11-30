import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

let server;
let UserMenu;
let App;

before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: "custom" });
  ({ default: UserMenu } = await server.ssrLoadModule("/src/frontend/components/common/UserMenu.jsx"));
  ({ default: App } = await server.ssrLoadModule("/src/frontend/App.jsx"));
});

after(async () => {
  if (server) await server.close();
});

test("shows the existing controls and explains that logout is unavailable", () => {
  const markup = renderToStaticMarkup(React.createElement(UserMenu, {
    route: "configuracoes",
  }));
  assert.match(markup, /<summary class="avatar" aria-label="Perfil de usuário"><svg[^>]*>.*?<\/svg><\/summary>/);
  assert.match(markup, /Perfil de demonstração/);
  assert.match(markup, /class="settings-link user-menu-profile" type="button" disabled="">.*Perfil <small>Indisponível nesta prévia<\/small>/);
  assert.doesNotMatch(markup, /theme-toggle/);
  assert.match(markup, /href="#configuracoes" aria-current="page"/);
  assert.match(markup, /disabled="">Sair/);
  assert.match(markup, /Indisponível nesta prévia/);
});

test("does not toggle on hover and closes on escape or blur", () => {
  const menu = UserMenu({ route: "" });
  assert.equal(menu.props.onPointerEnter, undefined);
  assert.equal(menu.props.onPointerLeave, undefined);
  const target = { open: true, contains: (element) => element === "inside" };
  menu.props.onBlur({ currentTarget: target, relatedTarget: "inside" });
  assert.equal(target.open, true);
  menu.props.onBlur({ currentTarget: target, relatedTarget: null });
  assert.equal(target.open, false);
  let focused = false;
  target.open = true;
  target.querySelector = () => ({ focus: () => { focused = true; } });
  menu.props.onKeyDown({ key: "Escape", currentTarget: target });
  assert.equal(target.open, false);
  assert.equal(focused, true);
});

test("renders the theme toggle in the topbar outside the user menu", () => {
  const previousWindow = globalThis.window;
  globalThis.window = {
    localStorage: { getItem: () => "dark" },
    matchMedia: () => ({ matches: true }),
    location: { hash: "#configuracoes" },
  };
  try {
    const markup = renderToStaticMarkup(React.createElement(App));
    const topbar = markup.match(/<header class="topbar">.*?<\/header>/)?.[0];
    assert.ok(topbar);
    assert.match(topbar, /class="theme-toggle"[^>]*aria-label="Ativar modo diurno"[^>]*><svg.*?<\/svg><\/button>.*class="user-menu"/);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});
