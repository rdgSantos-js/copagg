// ------------------------------------------------------------------------------------------
// Cria e reutiliza a conexão SQLite do banco de dados específico de Valorant.
// ------------------------------------------------------------------------------------------

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createDatabase } from "../../db/database.js";

const databasePath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../../../data/valorant.sqlite",
);

let database;

// Abre ou reutiliza a conexão persistente do banco exclusivo de Valorant.
export function getValorantDatabase() {
  if (!database || !database.open) {
    database = createDatabase(databasePath);
  }
  return database;
}
