import { ESPORT_NAMES } from "./esportNames.js";

function MatchHeader({ match }) {
  const [teamA, teamB] = match.teams;
  const score = (team) => match.statusType === "upcoming" ? "—" : team.score ?? "—";
  const esportName = ESPORT_NAMES[match.esport] ?? match.esport;

  function renderTeam(team, side) {
    return (
      <div className={`match-header-team match-header-team-${side}`}>
        <span className="match-header-logo" aria-hidden="true">
          {team.imageUrl ? <img src={team.imageUrl} alt="" /> : team.abbreviation.slice(0, 2)}
        </span>
        <strong>{team.name}</strong>
      </div>
    );
  }

  return (
    <article className="match-header">
      <div className="match-header-meta">
        <span>{match.date || "Data a definir"}</span>
        <span className="match-header-competition">{match.competition}</span>
        <span className={`status-badge status-${match.statusType}`}>
          {match.statusType === "live" && <span className="live-dot" />}
          {match.status}
        </span>
      </div>
      <div className="match-header-contest">
        {renderTeam(teamA, "a")}
        <div className="match-header-score">
          <strong>{score(teamA)}</strong>
          <span> x </span>
          <strong>{score(teamB)}</strong>
        </div>
        {renderTeam(teamB, "b")}
      </div>
      {esportName && (
        <div className="match-header-esport" data-esport={match.esport}>
          {esportName}
        </div>
      )}
    </article>
  );
}

export default MatchHeader;
