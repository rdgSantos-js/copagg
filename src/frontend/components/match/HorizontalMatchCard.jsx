// ------------------------------------------------------------------------------------------
// Apresenta em uma linha o status, as equipes, o placar e os dados da partida.
// ------------------------------------------------------------------------------------------

import { ESPORT_NAMES } from "./esportNames.js";

// Exibe um confronto em linha com horário, status, equipes e identificação do jogo.
function HorizontalMatchCard({ match }) {
  const [teamA, teamB] = match.teams;
  const scoreHidden = match.statusType === "upcoming";
  const esportName = ESPORT_NAMES[match.esport] ?? match.esport;
  // Prepara a sigla para uso seguro na classe CSS do emblema da equipe.
  const teamClass = (team) => team.abbreviation.toLowerCase().replace(/[^a-z0-9_-]/g, "") || "unknown";
  const matchTime = [match.date, match.time].filter(Boolean).join(" · ") || "Data a definir";

  return (
    <a
      className="match-card horizontal-match-item"
      href={match.id ? `#partida/${encodeURIComponent(match.id)}` : undefined}
    >
      <span className={`status-badge status-${match.statusType}`}>
        {match.statusType === "live" && <span className="live-dot" />}
        {match.statusType === "live" ? match.status : matchTime}
        {match.status === "CANCELADA" && " · CANCELADA"}
      </span>
      <div className="horizontal-match-teams">
        <div className="horizontal-match-team">
          <span
            className={`team-mark team-mark-${teamClass(teamA)}`}
            aria-hidden="true"
          >
            {teamA.abbreviation.slice(0, 1)}
          </span>
          <span className="horizontal-match-team-name">{teamA.name}</span>
        </div>
        <div
          className={`horizontal-match-score ${scoreHidden ? "horizontal-match-score-hidden" : ""}`}
          aria-hidden={scoreHidden || undefined}
        >
          <strong>{scoreHidden ? "—" : teamA.score ?? "—"}</strong>
          <span aria-hidden="true">–</span>
          <strong>{scoreHidden ? "—" : teamB.score ?? "—"}</strong>
        </div>
        <div className="horizontal-match-team">
          <span className="horizontal-match-team-name">{teamB.name}</span>
          <span
            className={`team-mark team-mark-${teamClass(teamB)}`}
            aria-hidden="true"
          >
            {teamB.abbreviation.slice(0, 1)}
          </span>
        </div>
      </div>
      <span className="horizontal-match-info">{match.competition}</span>
      {esportName && (
        <span
          className="horizontal-match-esport-mark"
          data-esport={match.esport}
          role="img"
          aria-label={`Esport: ${esportName}`}
          title={esportName}
        />
      )}
    </a>
  );
}

export default HorizontalMatchCard;
