import { createCatalogRouter } from "../shared/catalog.js";
import { getValorantDatabase } from "../../services/valorant/valorantDatabase.js";

export function createValorantCatalogRouter(options = {}) {
  return createCatalogRouter({
    getDb: options.db ? () => options.db : getValorantDatabase,
  });
}

export default createValorantCatalogRouter();
