// ------------------------------------------------------------------------------------------
// Configura as rotas do catálogo de Counter-Strike usando o banco específico do jogo.
// ------------------------------------------------------------------------------------------

import { createCatalogRouter } from "../shared/catalog.js";
import { getCsgoDatabase } from "../../services/csgo/csgoDatabase.js";

// Instancia as rotas compartilhadas do catálogo com a conexão de Counter-Strike.
export function createCsgoCatalogRouter(options = {}) {
  return createCatalogRouter({
    videogameSlug: "cs-go",
    getDb: options.getDb ?? (options.db ? () => options.db : getCsgoDatabase),
  });
}

export default createCsgoCatalogRouter();
