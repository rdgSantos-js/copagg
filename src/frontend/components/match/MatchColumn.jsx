// ------------------------------------------------------------------------------------------
// Organiza vários cartões compactos de partidas em uma coluna.
// ------------------------------------------------------------------------------------------

import SmallMatchCard from "./SmallMatchCard.jsx";

// Organiza os cartões compactos recebidos em uma lista vertical.
function MatchColumn({ matches }) {
  return (
    <div className="match-column">
      {matches.map((match) => (
        <SmallMatchCard key={match.competition} match={match} />
      ))}
    </div>
  );
}

export default MatchColumn;
