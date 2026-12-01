import { ESPORT_NAMES } from "./esportNames.js";
import TeamLogo from "../team/TeamLogo.jsx";

function MatchHeader({ match, theme }) {
  console.log(match);
  const [teamA, teamB] = match.teams;
  const score = (team) => match.statusType === "upcoming" ? "—" : team.score ?? "—";
  const esportName = ESPORT_NAMES[match.esport] ?? match.esport;

  function renderTeam(team, side) {
    const normalLogo = <TeamLogo imageUrl={team.imageUrl} fallback={team.abbreviation.slice(0, 2)} />;
    return (
      <div className={`match-header-team match-header-team-${side}`}>
        <span className="match-header-logo" aria-hidden="true">
          {theme === "dark" && team.darkModeImageUrl
            ? <TeamLogo imageUrl={team.darkModeImageUrl} fallback={normalLogo} />
            : normalLogo}
        </span>
        <strong>{team.name}</strong>
      </div>
    );
  }

  return (
    <article className="match-header">
      <div className="match-header-meta">
        <span>
          {match.statusType === "live"
            ? "Agora"
            : `${match.date || "Data a definir"}${match.time ? ` · ${match.time}` : ""}`}
        </span>
        <span className="match-header-competition">{match.competition}</span>
        <span className={`status-badge status-${match.statusType}`}>
          {match.statusType === "live" && <span className="live-dot" />}
          {match.status}
        </span>
      </div>
      <div className={`match-header-contest${teamA.flagUrl ? " has-flag-a" : ""}${teamB.flagUrl ? " has-flag-b" : ""}`}>
        <span className="match-header-flag match-header-flag-a" aria-hidden="true">
          <TeamLogo imageUrl={teamA.flagUrl} fallback={null} />
        </span>
        {renderTeam(teamA, "a")}
        <div className="match-header-score">
          <strong>{score(teamA)}</strong>
          <span> x </span>
          <strong>{score(teamB)}</strong>
        </div>
        {renderTeam(teamB, "b")}
        <span className="match-header-flag match-header-flag-b" aria-hidden="true">
          <TeamLogo imageUrl={teamB.flagUrl} fallback={null} />
        </span>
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
