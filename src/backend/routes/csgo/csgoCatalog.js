import { createCatalogRouter } from "../shared/catalog.js";
import { getCsgoDatabase } from "../../services/csgo/csgoDatabase.js";

export function createCsgoCatalogRouter(options = {}) {
  return createCatalogRouter({
    getDb: options.getDb ?? (options.db ? () => options.db : getCsgoDatabase),
  });
}

export default createCsgoCatalogRouter();
