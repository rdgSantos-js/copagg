// ------------------------------------------------------------------------------------------
// Carrega e pagina partidas ao vivo, futuras e encerradas para os esports selecionados.
// ------------------------------------------------------------------------------------------

import { useEffect, useMemo, useState } from "react";
import SectionHeading from "../components/common/SectionHeading.jsx";
import PageFooter from "../components/common/PageFooter.jsx";
import Loader from "../components/common/Loader.jsx";
import HorizontalMatchList from "../components/match/HorizontalMatchList.jsx";
import { fetchMatchPage, MATCHES_PER_PAGE, supportedMatchGames } from "../api/matches.js";

const MATCH_GROUPS = [
  {
    statusType: "live",
    eyebrow: "AO VIVO",
    title: "Partidas em andamento",
    empty: "Nenhuma partida em andamento agora.",
    refreshMs: 30_000,
  },
  {
    statusType: "upcoming",
    eyebrow: "EM BREVE",
    title: "Próximas partidas",
    empty: "Nenhuma partida agendada.",
    refreshMs: 300_000,
  },
  {
    statusType: "complete",
    eyebrow: "ENCERRADAS",
    title: "Partidas finalizadas",
    empty: "Nenhuma partida finalizada.",
    refreshMs: 3_600_000,
  },
];

// Carrega e exibe partidas de um estado com atualização periódica e paginação.
function MatchGroup({ group, selectedEsports }) {
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const pageCount = Math.max(1, Math.ceil((result?.total ?? 0) / MATCHES_PER_PAGE));

  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    setError(false);
    setLoading(true);

    // Atualiza os dados do grupo e ignora resultados de requisições canceladas.
    async function load(showLoader) {
      if (pending) return;
      pending = true;
      try {
        const next = await fetchMatchPage(selectedEsports, group.statusType, page, globalThis.fetch, controller.signal);
        if (controller.signal.aborted) return;
        setResult(next);
        setError(false);
        if (next.page !== page) setPage(next.page);
      } catch (loadError) {
        if (controller.signal.aborted) return;
        console.error(`Could not load ${group.statusType} matches:`, loadError);
        if (showLoader) setResult(null);
        setError(true);
      } finally {
        pending = false;
        if (showLoader && !controller.signal.aborted) setLoading(false);
      }
    }

    load(true);
    const timer = setInterval(() => load(false), group.refreshMs);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [group, selectedEsports, page, revision]);

  return (
    <section className="content-section">
      <SectionHeading
        eyebrow={group.eyebrow}
        title={group.title}
        description={result ? `${result.total} ${result.total === 1 ? "partida" : "partidas"}` : undefined}
      />
      {error && (
        <div className="matches-load-error" role="alert">
          Não foi possível atualizar as partidas.
          <button type="button" className="button button-secondary" onClick={() => setRevision((value) => value + 1)}>
            Tentar novamente
          </button>
        </div>
      )}
      <Loader loading={loading && !error} label="Carregando partidas...">
        {result && (result.matches.length > 0 ? (
          <HorizontalMatchList matches={result.matches} />
        ) : !error && (
          <p className="matches-empty">{group.empty}</p>
        ))}
        {result && pageCount > 1 && (
          <nav className="matches-pagination" aria-label={`Paginação: ${group.title}`}>
            <button
              type="button"
              className="button button-secondary"
              disabled={loading || result.page === 1}
              onClick={() => {
                setError(false);
                setLoading(true);
                setPage(result.page - 1);
              }}
            >
              Anterior
            </button>
            <span aria-live="polite">Página {result.page} de {pageCount}</span>
            <button
              type="button"
              className="button button-secondary"
              disabled={loading || result.page === pageCount}
              onClick={() => {
                setError(false);
                setLoading(true);
                setPage(result.page + 1);
              }}
            >
              Próxima
            </button>
          </nav>
        )}
      </Loader>
    </section>
  );
}

// Organiza os grupos de partidas e limita as consultas aos jogos suportados.
function MatchesPage({ selectedEsports, esportsStatus }) {
  const selected = selectedEsports ?? [];
  const selectionKey = supportedMatchGames(selected).join(",");
  const supported = useMemo(() => selectionKey ? selectionKey.split(",") : [], [selectionKey]);

  if (esportsStatus === "loading") {
    return <div className="page-content"><p role="status">Carregando jogos...</p><PageFooter /></div>;
  }
  if (esportsStatus === "error") {
    return <div className="page-content"><p role="alert">Não foi possível carregar as partidas sem a lista de jogos.</p><PageFooter /></div>;
  }
  return (
    <div className="page-content">
      {selected.some((game) => !supported.includes(game)) && (
        <p className="matches-empty" role="status">Partidas disponíveis apenas para Counter-Strike e Valorant.</p>
      )}
      {MATCH_GROUPS.map((group) => (
        <MatchGroup
          key={`${group.statusType}-${selectionKey}`}
          group={group}
          selectedEsports={supported}
        />
      ))}
      <PageFooter />
    </div>
  );
}

export default MatchesPage;
