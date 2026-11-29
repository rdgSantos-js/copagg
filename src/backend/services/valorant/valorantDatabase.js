import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createDatabase } from "../../db/database.js";

const databasePath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../../../data/valorant.sqlite",
);

let database;

export function getValorantDatabase() {
  if (!database || !database.open) {
    database = createDatabase(databasePath);
  }
  return database;
}
