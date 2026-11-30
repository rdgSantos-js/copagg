// ------------------------------------------------------------------------------------------
// Renderiza uma lista de partidas usando cartões horizontais.
// ------------------------------------------------------------------------------------------

import HorizontalMatchCard from "./HorizontalMatchCard.jsx";

// Renderiza cada partida como um item horizontal da lista.
function HorizontalMatchList({ matches }) {
  return (
    <div className="horizontal-match-list">
      {matches.map((match) => (
        <HorizontalMatchCard
          key={match.id ?? `${match.competition}-${match.teams[0].name}-${match.teams[1].name}`}
          match={match}
        />
      ))}
    </div>
  );
}

export default HorizontalMatchList;
