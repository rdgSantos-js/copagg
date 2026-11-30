// ------------------------------------------------------------------------------------------
// Expõe rotas para consultar os jogos cadastrados e alterar se cada jogo está ativo.
// ------------------------------------------------------------------------------------------

import { Router } from "express";
import { getDatabase } from "../db/database.js";

// Cria endpoints de videogames usando o banco padrão ou uma conexão injetada.
export function createVideogamesRouter(options = {}) {
  const router = Router();
  const getDb = options.db ? () => options.db : () => getDatabase();

  router.get("/", (request, response) => {
    const videogames = getDb().prepare("SELECT * FROM videogames ORDER BY id").all();
    response.json(
      videogames.map((videogame) => ({
        ...videogame,
        isActive: Boolean(videogame.isActive),
      })),
    );
  });

  router.put("/:id", (request, response) => {
    const identifier = request.params.id;
    let field;
    let value;

    if (/^\d+$/.test(identifier)) {
      value = Number(identifier);
      if (!Number.isSafeInteger(value) || value < 1) {
        return response.status(400).json({ error: "id must be a positive integer or a valid slug." });
      }
      field = "id";
    } else if (/^[a-z0-9_-]+$/.test(identifier)) {
      field = "slug";
      value = identifier;
    } else {
      return response.status(400).json({ error: "id must be a positive integer or a valid slug." });
    }

    const body = request.body;
    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      Object.keys(body).length !== 1 ||
      typeof body.isActive !== "boolean"
    ) {
      return response.status(400).json({ error: "body must contain only a boolean isActive." });
    }

    const videogame = getDb()
      .prepare(`UPDATE videogames SET isActive = ? WHERE ${field} = ? RETURNING *`)
      .get(Number(body.isActive), value);

    if (!videogame) {
      return response.status(404).json({ error: "Videogame not found locally." });
    }

    return response.json({ ...videogame, isActive: Boolean(videogame.isActive) });
  });

  return router;
}

export default createVideogamesRouter();
