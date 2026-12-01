// ------------------------------------------------------------------------------------------
// Configura as rotas do catálogo de Valorant usando o banco específico do jogo.
// ------------------------------------------------------------------------------------------

import { createCatalogRouter } from "../shared/catalog.js";
import { getValorantDatabase } from "../../services/valorant/valorantDatabase.js";

// Instancia as rotas compartilhadas do catálogo com a conexão de Valorant.
export function createValorantCatalogRouter(options = {}) {
  return createCatalogRouter({
    videogameSlug: "valorant",
    getDb: options.db ? () => options.db : getValorantDatabase,
  });
}

export default createValorantCatalogRouter();
