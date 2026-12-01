import TeamLogo from "../team/TeamLogo.jsx";

function MatchRetrospective({ teams, histories, description }) {
  return (
    <section
      className={`match-retrospective${histories.some((matches) => matches.length > 0) ? " match-retrospective-has-matches" : ""}`}
      aria-label="Retrospecto das equipes"
    >
      <h2 className="eyebrow" style={{ textAlign: "center" }}>ÚLTIMAS 10 PARTIDAS</h2>
      {description && <p className="match-retrospective-source">{description}</p>}
      {teams.map((team, index) => (
        <div className={`match-retrospective-team${index === 1 ? " match-retrospective-team-reversed" : ""}`} key={index}>
          <h3>
            <span className="match-retrospective-logo" aria-hidden="true">
              <TeamLogo imageUrl={team.imageUrl} fallback={<span>{(team.abbreviation || team.name).slice(0, 2)}</span>} />
            </span>
            {team.name}
          </h3>
          {histories[index].length === 0 ? (
            <p className="match-retrospective-empty">Nenhuma partida anterior disponível.</p>
          ) : (
            <ul>
              {histories[index].slice(0, 10).map((match) => {
                const result = match.scores[0] > match.scores[1]
                  ? { label: "V", name: "Vitória", type: "win" }
                  : match.scores[0] < match.scores[1]
                    ? { label: "D", name: "Derrota", type: "loss" }
                    : { label: "E", name: "Empate", type: "draw" };
                const info = (
                  <span className="match-retrospective-info">
                    <strong>{match.opponent}</strong>
                    <span>{match.competition}</span>
                  </span>
                );
                const score = (
                  <span className="match-retrospective-score" aria-label={`${team.name} ${match.scores[0]} a ${match.scores[1]} ${match.opponent}`}>
                    {match.scores[0]} <span aria-hidden="true">–</span> {match.scores[1]}
                  </span>
                );
                const badge = (
                  <span className={`match-retrospective-result match-retrospective-result-${result.type}`} aria-label={result.name}>
                    {result.label}
                  </span>
                );
                return (
                  <li key={match.id}>
                    {index === 1 ? <>{badge}{score}{info}</> : <>{info}{score}{badge}</>}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ))}
    </section>
  );
}

export default MatchRetrospective;

