import { Router } from "express";
import { manualMatchSync } from "../services/shared/manualMatchSync.js";

export function createManualMatchSyncRouter(service = manualMatchSync) {
  const router = Router();

  router.get("/", (request, response) => {
    const page = Number(request.query.page ?? 1);
    const perPage = Number(request.query.per_page ?? 10);
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(perPage) || perPage < 1 || perPage > 100) {
      return response.status(400).json({ error: "Invalid pagination." });
    }
    return response.json(service.getRuns(page, perPage));
  });

  router.post("/", (request, response) => {
    const result = service.start(request.body?.kind ?? "history");
    if (result.error === "invalid_kind") {
      return response.status(400).json({ error: "Tipo de atualização inválido." });
    }
    if (result.error === "already_running") {
      return response.status(409).json({ error: "Já existe uma atualização em andamento." });
    }
    if (result.error === "no_supported_games") {
      return response.status(400).json({ error: "Nenhum jogo ativo possui integração de partidas." });
    }
    return response.status(202).json(result);
  });

  return router;
}

export default createManualMatchSyncRouter();
