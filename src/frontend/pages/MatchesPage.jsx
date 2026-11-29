import { useEffect, useState } from "react";
import SectionHeading from "../components/common/SectionHeading.jsx";
import PageFooter from "../components/common/PageFooter.jsx";
import HorizontalMatchList from "../components/match/HorizontalMatchList.jsx";

const MATCH_GROUPS = [
  {
    statusType: "live",
    eyebrow: "AO VIVO",
    title: "Partidas em andamento",
    empty: "Nenhuma partida em andamento agora.",
  },
  {
    statusType: "upcoming",
    eyebrow: "EM BREVE",
    title: "Próximas partidas",
    empty: "Nenhuma partida agendada.",
  },
  {
    statusType: "complete",
    eyebrow: "ENCERRADAS",
    title: "Partidas finalizadas",
    empty: "Nenhuma partida finalizada.",
  },
];

const MATCHES_PER_PAGE = 10;

function MatchGroup({ group, matches }) {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(matches.length / MATCHES_PER_PAGE));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * MATCHES_PER_PAGE;

  useEffect(() => {
    setPage((previousPage) => Math.min(previousPage, pageCount));
  }, [pageCount]);

  return (
    <section className="content-section">
      <SectionHeading
        eyebrow={group.eyebrow}
        title={group.title}
        description={`${matches.length} ${matches.length === 1 ? "partida" : "partidas"}`}
      />
      {matches.length > 0 ? (
        <HorizontalMatchList matches={matches.slice(start, start + MATCHES_PER_PAGE)} />
      ) : (
        <p className="matches-empty">{group.empty}</p>
      )}
      {pageCount > 1 && (
        <nav className="matches-pagination" aria-label={`Paginação: ${group.title}`}>
          <button
            type="button"
            className="button button-secondary"
            disabled={currentPage === 1}
            onClick={() => setPage(currentPage - 1)}
          >
            Anterior
          </button>
          <span aria-live="polite">Página {currentPage} de {pageCount}</span>
          <button
            type="button"
            className="button button-secondary"
            disabled={currentPage === pageCount}
            onClick={() => setPage(currentPage + 1)}
          >
            Próxima
          </button>
        </nav>
      )}
    </section>
  );
}

function MatchesPage({ matches = [] }) {
  return (
    <div className="page-content">
      {MATCH_GROUPS.map((group) => (
        <MatchGroup
          key={group.statusType}
          group={group}
          matches={matches.filter((match) => match.statusType === group.statusType)}
        />
      ))}
      <PageFooter />
    </div>
  );
}

export default MatchesPage;
