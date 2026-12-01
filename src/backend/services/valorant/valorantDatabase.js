// ------------------------------------------------------------------------------------------
// Expõe a conexão SQLite compartilhada e importa dados do antigo banco de Valorant.
// ------------------------------------------------------------------------------------------

import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { getDatabase } from "../../db/database.js";

const legacyDatabasePath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../../../data/valorant.sqlite",
);
const migrationKey = "legacy_valorant_database_import_v1";
const imports = [
  {
    table: "leagues",
    where: "source.videogame_id = (SELECT id FROM legacy_valorant.videogames WHERE slug = 'valorant')",
    hasVideogameId: true,
    existingIsVideogame: "existing.videogame_id = (SELECT id FROM main.videogames WHERE slug = 'valorant')",
  },
  {
    table: "series",
    where: `source.league_id IN (
      SELECT id FROM legacy_valorant.leagues
      WHERE videogame_id = (SELECT id FROM legacy_valorant.videogames WHERE slug = 'valorant')
    ) OR source.id IN (
      SELECT series_id FROM legacy_valorant.tournaments
      WHERE league_id IN (
        SELECT id FROM legacy_valorant.leagues
        WHERE videogame_id = (SELECT id FROM legacy_valorant.videogames WHERE slug = 'valorant')
      )
    )`,
    existingIsVideogame: `EXISTS (
      SELECT 1 FROM main.leagues l
      WHERE l.id = existing.league_id
        AND l.videogame_id = (SELECT id FROM main.videogames WHERE slug = 'valorant')
    ) OR EXISTS (
      SELECT 1
      FROM main.tournaments t
      JOIN main.leagues l ON l.id = COALESCE(t.league_id, (
        SELECT s.league_id FROM main.series s WHERE s.id = t.series_id
      ))
      WHERE t.series_id = existing.id
        AND l.videogame_id = (SELECT id FROM main.videogames WHERE slug = 'valorant')
    )`,
  },
  {
    table: "tournaments",
    where: `source.league_id IN (
      SELECT id FROM legacy_valorant.leagues
      WHERE videogame_id = (SELECT id FROM legacy_valorant.videogames WHERE slug = 'valorant')
    ) OR source.series_id IN (
      SELECT id FROM legacy_valorant.series
      WHERE league_id IN (
        SELECT id FROM legacy_valorant.leagues
        WHERE videogame_id = (SELECT id FROM legacy_valorant.videogames WHERE slug = 'valorant')
      )
    )`,
    existingIsVideogame: `EXISTS (
      SELECT 1 FROM main.leagues l
      WHERE l.id = COALESCE(existing.league_id, (
        SELECT s.league_id FROM main.series s WHERE s.id = existing.series_id
      ))
        AND l.videogame_id = (SELECT id FROM main.videogames WHERE slug = 'valorant')
    )`,
  },
  {
    table: "teams",
    where: `source.id IN (
      SELECT mt.team_id FROM legacy_valorant.match_teams mt
      WHERE mt.match_id IN (
        SELECT id FROM legacy_valorant.matches
        WHERE videogame_id = (SELECT id FROM legacy_valorant.videogames WHERE slug = 'valorant')
      )
    ) OR source.id IN (
      SELECT winner_id FROM legacy_valorant.matches
      WHERE videogame_id = (SELECT id FROM legacy_valorant.videogames WHERE slug = 'valorant')
        AND winner_type = 'Team'
    )`,
  },
  {
    table: "matches",
    where: "source.videogame_id = (SELECT id FROM legacy_valorant.videogames WHERE slug = 'valorant')",
    hasVideogameId: true,
    existingIsVideogame: "existing.videogame_id = (SELECT id FROM main.videogames WHERE slug = 'valorant')",
  },
  {
    table: "match_teams",
    where: `source.match_id IN (
      SELECT id FROM legacy_valorant.matches
      WHERE videogame_id = (SELECT id FROM legacy_valorant.videogames WHERE slug = 'valorant')
    )`,
  },
  {
    table: "match_streams",
    where: `source.match_id IN (
      SELECT id FROM legacy_valorant.matches
      WHERE videogame_id = (SELECT id FROM legacy_valorant.videogames WHERE slug = 'valorant')
    )`,
  },
  {
    table: "games",
    where: `source.match_id IN (
      SELECT id FROM legacy_valorant.matches
      WHERE videogame_id = (SELECT id FROM legacy_valorant.videogames WHERE slug = 'valorant')
    )`,
    existingIsVideogame: `EXISTS (
      SELECT 1 FROM main.matches m
      WHERE m.id = existing.match_id
        AND m.videogame_id = (SELECT id FROM main.videogames WHERE slug = 'valorant')
    )`,
  },
  {
    table: "game_teams",
    where: `source.game_id IN (
      SELECT id FROM legacy_valorant.games
      WHERE match_id IN (
        SELECT id FROM legacy_valorant.matches
        WHERE videogame_id = (SELECT id FROM legacy_valorant.videogames WHERE slug = 'valorant')
      )
    )`,
  },
  {
    table: "sync_metadata",
    where: "substr(source.sync_key, 1, 9) = 'valorant_'",
  },
];

function getTableColumns(db, schema, table) {
  return db.pragma(`${schema}.table_info(${table})`).map(({ name }) => name);
}

function ensureNoIdCollision(db, { table, where, existingIsVideogame }) {
  const collision = db.prepare(`
    SELECT source.id
    FROM legacy_valorant.${table} source
    JOIN main.${table} existing ON existing.id = source.id
    WHERE (${where})
      AND COALESCE((${existingIsVideogame}), 0) = 0
    LIMIT 1
  `).get();
  if (collision) {
    throw new Error(
      `Cannot merge legacy Valorant data: ${table} id ${collision.id} already exists in the shared database.`,
    );
  }
}

function copyLegacyTable(db, { table, where, hasVideogameId = false }) {
  const targetColumns = new Set(getTableColumns(db, "main", table));
  const sourceColumns = getTableColumns(db, "legacy_valorant", table);
  const columns = sourceColumns.filter((column) => targetColumns.has(column));
  const selections = columns.map((column) => {
    if (column !== "videogame_id" || !hasVideogameId) {
      return `source.${column}`;
    }
    return `(
      SELECT target_game.id
      FROM legacy_valorant.videogames legacy_game
      JOIN main.videogames target_game ON target_game.slug = legacy_game.slug
      WHERE legacy_game.id = source.videogame_id
    ) AS videogame_id`;
  });

  db.exec(`
    INSERT OR IGNORE INTO main.${table} (${columns.join(", ")})
    SELECT ${selections.join(", ")}
    FROM legacy_valorant.${table} source
    WHERE ${where}
  `);
}

// Migra uma única vez o conteúdo antigo, mantendo o arquivo original como backup.
export function migrateLegacyValorantDatabase(db, sourcePath = legacyDatabasePath) {
  if (
    !existsSync(sourcePath) ||
    db.prepare("SELECT 1 FROM sync_metadata WHERE sync_key = ?").get(migrationKey)
  ) {
    return;
  }

  db.prepare("ATTACH DATABASE ? AS legacy_valorant").run(sourcePath);

  try {
    const importTransaction = db.transaction(() => {
      if (db.prepare("SELECT 1 FROM sync_metadata WHERE sync_key = ?").get(migrationKey)) return;
      const legacyVideogame = db.prepare(`
        SELECT pandascore_id AS pandascoreId, name, slug
        FROM legacy_valorant.videogames
        WHERE slug = 'valorant'
      `).get();

      if (legacyVideogame) {
        db.prepare(`
          INSERT INTO main.videogames (pandascore_id, name, slug)
          VALUES (@pandascoreId, @name, @slug)
          ON CONFLICT(slug) DO UPDATE SET
            pandascore_id = COALESCE(excluded.pandascore_id, videogames.pandascore_id),
            name = COALESCE(excluded.name, videogames.name)
        `).run(legacyVideogame);
      }

      for (const item of imports) {
        if (
          item.table !== "teams" &&
          item.table !== "sync_metadata" &&
          getTableColumns(db, "main", item.table).includes("id")
        ) {
          ensureNoIdCollision(db, item);
        }
        copyLegacyTable(db, item);
      }

      db.prepare(`
        INSERT INTO sync_metadata (sync_key, last_success_at)
        VALUES (?, ?)
      `).run(migrationKey, new Date().toISOString());
    });

    importTransaction.immediate();
  } finally {
    db.prepare("DETACH DATABASE legacy_valorant").run();
  }
}

let migrationChecked = false;

// Retorna a conexão única, migrando dados antigos na primeira chamada.
export function getValorantDatabase() {
  const db = getDatabase();
  if (!migrationChecked) {
    migrateLegacyValorantDatabase(db);
    migrationChecked = true;
  }
  return db;
}
