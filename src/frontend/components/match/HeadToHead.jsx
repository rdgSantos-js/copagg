import HorizontalMatchCard from "./HorizontalMatchCard.jsx";
import TeamLogo from "../team/TeamLogo.jsx";

function formatHistoryDate(value) {
  const parts = typeof value === "string" && /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!parts) return value;

  const [, day, month, year] = parts;
  const isoDate = `${year}-${month}-${day}`;
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== isoDate) {
    console.warn("Invalid head-to-head date:", value);
    return value;
  }
  const formatted = new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).formatToParts(date);
  return formatted.filter((part) => ["day", "month", "year"].includes(part.type))
    .map((part) => part.type === "month"
      ? part.value.slice(0, 1).toLocaleUpperCase("pt-BR") + part.value.slice(1, 3)
      : part.value).join(" ");
}

function HeadToHead({ teams, matches = [] }) {
  const [teamA, teamB] = teams;
  const recentMatches = matches.slice(0, 5);
  const results = matches.reduce((totals, match) => {
    if (!Array.isArray(match.scores) || match.scores.length !== 2 ||
        !match.scores.every((score) => Number.isSafeInteger(score) && score >= 0)) {
      throw new Error("Placar inválido no histórico de confrontos.");
    }
    if (match.scores[0] > match.scores[1]) totals.teamA += 1;
    else if (match.scores[0] < match.scores[1]) totals.teamB += 1;
    return totals;
  }, { teamA: 0, teamB: 0 });

  function renderTeam(team) {
    return (
      <div className="head-to-head-team">
        <span className="head-to-head-logo" aria-hidden="true">
          <TeamLogo imageUrl={team.imageUrl} fallback={<span>{team.abbreviation.slice(0, 2)}</span>} />
        </span>
        <strong title={team.name}>{team.name}</strong>
      </div>
    );
  }

  return (
    <section className="head-to-head" aria-label="Histórico de confrontos">
      <h2 className="eyebrow" style={{ textAlign: "center" }}>HEAD-TO-HEAD</h2>
      <div className="head-to-head-summary">
        {renderTeam(teamA)}
        <div className="head-to-head-total">
          <div className="match-header-score" aria-label={`Vitórias: ${teamA.name} ${results.teamA} a ${results.teamB} ${teamB.name}`}>
            <strong>{results.teamA}</strong><span> x </span><strong>{results.teamB}</strong>
          </div>
        </div>
        {renderTeam(teamB)}
      </div>
      {matches.length > 0 ? (
        <div className="head-to-head-history">
          <h6 style={{ textAlign: "center" }}>ÚLTIMOS 5 CONFRONTOS</h6>
          <div className="horizontal-match-list">
            {recentMatches.map((match) => (
              <HorizontalMatchCard
                key={match.id}
                match={{
                  date: formatHistoryDate(match.date),
                  time: match.time,
                  competition: match.competition,
                  statusType: "complete",
                  teams: [
                    { ...teamA, score: match.scores[0] },
                    { ...teamB, score: match.scores[1] },
                  ],
                }}
              />
            ))}
          </div>
        </div>
      ) : (
        <p className="head-to-head-empty" style={{ textAlign: "center" }}>Essa é a primeira partida entre essas equipes.</p>
      )}
    </section>
  );
}

export default HeadToHead;

