import CountryFlag from "../common/CountryFlag.jsx";

function TeamGrid({ teams = [] }) {
  return (
    <ul className="team-grid">
      {teams.map((team) => (
        <li className="team-grid-item" key={team.id} tabIndex={0}>
          <div className="team-grid-front">
            <div className="team-grid-logo" aria-hidden="true">
              {team.imageUrl ? (
                <img src={team.imageUrl} alt="" />
              ) : (
                <span>{team.name.slice(0, 2).toUpperCase()}</span>
              )}
            </div>
            <div className="team-grid-name">
              <strong>{team.name}</strong>
              <CountryFlag countryCode={team.countryCode} countryName={team.countryName} />
            </div>
          </div>
          <ul className="team-grid-roster" aria-label={`Jogadores de ${team.name}`}>
            {team.players.map((player) => (
              <li key={player.id}>
                <span>{player.name}</span>
                <CountryFlag countryCode={player.countryCode} countryName={player.countryName} />
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

export default TeamGrid;