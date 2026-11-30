// ------------------------------------------------------------------------------------------
// Sincroniza os videogames e catálogos de competição da PandaScore para o SQLite.
// ------------------------------------------------------------------------------------------




import { getDatabase } from "../../db/database.js";
import {
  mapLeague,
  mapSeries,
  mapTournament,
  mapPandaScoreVideogame,
} from "./scoreMapper.js";
import { createCatalogUpserts } from "./catalogUpserts.js";
import { recordPandaScoreError } from "../../integrations/pandascore/errorLog.js";

const PAGE_SIZE = 100;

// Persiste primeiro o videogame associado à liga e então grava a liga com sua chave local.
function persistLeague(league, upserts) {
  upserts.videogame.run({
    ...league.videogame,
    pandascoreId: null,
  });
  const videogame = upserts.getVideogame.get(league.videogame.slug);
  if (!videogame) {
    throw new Error("Could not resolve the persisted videogame.");
  }

  upserts.league.run({
    id: league.id,
    name: league.name,
    slug: league.slug,
    url: league.url,
    imageUrl: league.imageUrl,
    videogameId: videogame.id,
  });
}

// Persiste uma entidade e seus pais antes de inserir suas chaves estrangeiras.
function persistCatalogRecord(record, type, upserts, videogame) {
  if (type === "videogame") {
    const videogame = mapPandaScoreVideogame(record);
    if (!videogame) {
      throw new TypeError("PandaScore returned an invalid videogame.");
    }

    upserts.videogame.run(videogame);
    return;
  }

  if (type === "league") {
    const league = mapLeague(record, videogame);
    if (!league) {
      throw new TypeError("PandaScore returned a league without a valid id.");
    }

    persistLeague(league, upserts);

    for (const rawSeries of Array.isArray(record.series) ? record.series : []) {
      const series = mapSeries(rawSeries, { leagueId: league.id });
      upserts.series.run(series);
    }
    return;
  }

  if (type === "series") {
    const rawLeague = record.league;
    const leagueId = record.league_id ?? rawLeague?.id ?? null;
    const league = mapLeague(
      rawLeague ?? (Number.isInteger(leagueId) ? { id: leagueId } : null),
      videogame,
    );
    if (league) {
      persistLeague(league, upserts);
    }

    const series = mapSeries(record, { leagueId });
    upserts.series.run(series);
    return;
  }

  const rawSeries = record.serie;
  const rawLeague = record.league ?? rawSeries?.league;
  const seriesId =
    rawSeries?.id ?? record.serie_id ?? record.series_id ?? null;
  const leagueId =
    rawLeague?.id ?? rawSeries?.league_id ?? record.league_id ?? null;
  const league = mapLeague(
    rawLeague ?? (Number.isInteger(leagueId) ? { id: leagueId } : null),
    videogame,
  );
  if (league) {
    persistLeague(league, upserts);
  }

  if (Number.isInteger(seriesId)) {
    const series = mapSeries(rawSeries, { id: seriesId, leagueId });
    upserts.series.run(series);
  }

  const tournament = mapTournament(record, { seriesId, leagueId });
  upserts.tournament.run(tournament);
}

// Sincroniza um catálogo paginado e atualiza seus dados após buscar todas as páginas.
async function syncCatalog(client, db, catalog, now, videogame) {
  const upserts = createCatalogUpserts(db);
  const records = [];
  let page = 1;

  while (true) {
    let response;
    try {
      response = await client.get(catalog.endpoint, {
        params: {
          page,
          per_page: PAGE_SIZE,
        },
      });
    } catch (error) {
      recordPandaScoreError(db, error, {
        endpoint: catalog.endpoint,
        page,
        now,
      });
      throw error;
    }

    if (!response || !Array.isArray(response.data)) {
      const error = new TypeError("PandaScore returned an invalid catalog response.");
      recordPandaScoreError(db, error, {
        endpoint: catalog.endpoint,
        page,
        category: "invalid_response",
        now,
      });
      throw error;
    }

    records.push({ page, records: response.data });
    if (response.data.length < PAGE_SIZE) {
      break;
    }

    page += 1;
  }

  const fetchedAt = now().toISOString();
  const upsertMetadata = db.prepare(`
    INSERT INTO sync_metadata (sync_key, last_success_at)
    VALUES (@syncKey, @fetchedAt)
    ON CONFLICT(sync_key) DO UPDATE SET
      last_success_at = excluded.last_success_at
  `);
  let currentPage;
  try {
    db.transaction(() => {
      for (const batch of records) {
        currentPage = batch.page;
        for (const record of batch.records) {
          persistCatalogRecord(record, catalog.type, upserts, videogame);
        }
      }
      currentPage = undefined;
      upsertMetadata.run({ syncKey: catalog.key, fetchedAt });
    })();
  } catch (error) {
    recordPandaScoreError(db, error, {
      endpoint: catalog.endpoint,
      page: currentPage,
      category: currentPage === undefined ? undefined : "invalid_response",
      now,
    });
    throw error;
  }

  return {
    catalog: catalog.type,
    total: records.reduce((sum, batch) => sum + batch.records.length, 0),
  };
}

// Atualiza os catálogos de ligas, séries e torneios disponíveis no plano Free.
export async function syncCatalogs({
  client,
  db = getDatabase(),
  now = () => new Date(),
  catalogs,
  videogame,
} = {}) {
  if (!client || typeof client.get !== "function") {
    throw new TypeError("A PandaScore-compatible HTTP client is required.");
  }
  if (!Array.isArray(catalogs)) {
    throw new TypeError("A catalog configuration is required.");
  }

  const results = [];
  for (const catalog of catalogs) {
    results.push(await syncCatalog(client, db, catalog, now, videogame));
  }
  return results;
}
