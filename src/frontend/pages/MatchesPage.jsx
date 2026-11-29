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

function MatchesPage({ matches = [] }) {
  return (
    <div className="page-content">
      {MATCH_GROUPS.map((group) => {
        const groupMatches = matches.filter((match) => match.statusType === group.statusType);

        return (
          <section className="content-section" key={group.statusType}>
            <SectionHeading
              eyebrow={group.eyebrow}
              title={group.title}
              description={`${groupMatches.length} ${groupMatches.length === 1 ? "partida" : "partidas"}`}
            />
            {groupMatches.length > 0 ? (
              <HorizontalMatchList matches={groupMatches} />
            ) : (
              <p className="matches-empty">{group.empty}</p>
            )}
          </section>
        );
      })}
      <PageFooter />
    </div>
  );
}

export default MatchesPage;
