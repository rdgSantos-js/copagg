import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import express from "express";
import { createDatabase } from "../src/backend/db/database.js";
import { createVideogamesRouter } from "../src/backend/routes/videogames.js";

test("GET /videogames returns all local videogames as JSON", async (t) => {
  const db = createDatabase(":memory:");
  db.prepare("DELETE FROM videogames").run();
  const app = express();
  app.use("/videogames", createVideogamesRouter({ db }));
  const server = app.listen(0);
  await once(server, "listening");
  t.after(async () => {
    server.close();
    await once(server, "close");
    db.close();
  });

  const url = `http://127.0.0.1:${server.address().port}/videogames`;
  const empty = await fetch(url);
  assert.equal(empty.status, 200);
  assert.match(empty.headers.get("content-type"), /application\/json/);
  assert.deepEqual(await empty.json(), []);

  db.prepare(
    "INSERT INTO videogames (id, pandascore_id, name, slug, isActive) VALUES (?, ?, ?, ?, ?)",
  ).run(1, 3, "Counter-Strike", "cs-go", 1);
  db.prepare(
    "INSERT INTO videogames (id, pandascore_id, name, slug, isActive) VALUES (?, ?, ?, ?, ?)",
  ).run(2, null, "Dota 2", "dota-2", 0);

  const response = await fetch(url);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), [
    { id: 1, pandascore_id: 3, name: "Counter-Strike", slug: "cs-go", isActive: true },
    { id: 2, pandascore_id: null, name: "Dota 2", slug: "dota-2", isActive: false },
  ]);
});

test("PUT /videogames/:id updates only isActive by ID or slug", async (t) => {
  const db = createDatabase(":memory:");
  db.prepare("DELETE FROM videogames").run();
  db.prepare(
    "INSERT INTO videogames (id, pandascore_id, name, slug, isActive) VALUES (?, ?, ?, ?, ?)",
  ).run(1, 3, "Counter-Strike", "cs-go", 0);
  const app = express();
  app.use(express.json());
  app.use("/videogames", createVideogamesRouter({ db }));
  const server = app.listen(0);
  await once(server, "listening");
  t.after(async () => {
    server.close();
    await once(server, "close");
    db.close();
  });

  const url = `http://127.0.0.1:${server.address().port}/videogames`;
  const update = (id, body) => fetch(`${url}/${id}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

  const activated = await update("1", { isActive: true });
  assert.equal(activated.status, 200);
  assert.deepEqual(await activated.json(), {
    id: 1, pandascore_id: 3, name: "Counter-Strike", slug: "cs-go", isActive: true,
  });
  assert.equal((await (await fetch(url)).json())[0].isActive, true);
  const deactivated = await update("cs-go", { isActive: false });
  assert.equal(deactivated.status, 200);
  assert.equal((await deactivated.json()).isActive, false);
  assert.equal((await (await fetch(url)).json())[0].isActive, false);

  for (const body of [{}, { isActive: 1 }, { isActive: "true" }, { isActive: true, name: "Changed" }, []]) {
    const response = await update("1", body);
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /isActive/);
  }
  for (const id of ["0", "9007199254740992", "invalid.slug"]) {
    const response = await update(id, { isActive: true });
    assert.equal(response.status, 400);
  }
  for (const id of ["999", "not-found"]) {
    const response = await update(id, { isActive: true });
    assert.equal(response.status, 404);
  }
  assert.equal(db.prepare("SELECT isActive FROM videogames WHERE id = 1").get().isActive, 0);
});
