// ------------------------------------------------------------------------------------------
// Fornece dados demonstrativos usados para apresentar os componentes da interface.
// ------------------------------------------------------------------------------------------

export const matches = [
  {
    competition: "BLAST Premier · Semifinal",
    status: "AO VIVO",
    statusType: "live",
    date: "Hoje",
    time: "18:42",
    teams: [
      { name: "FURIA", abbreviation: "FUR", score: 11 },
      { name: "NAVI", abbreviation: "NAVI", score: 9 },
    ],
  },
  {
    competition: "IEM Katowice · Grupo A",
    status: "EM BREVE",
    statusType: "upcoming",
    date: "Hoje",
    time: "16:30",
    teams: [
      { name: "Team Vitality", abbreviation: "VIT", score: null },
      { name: "FaZe Clan", abbreviation: "FAZE", score: null },
    ],
  },
].map((match) => ({ ...match, esport: "cs-go" }));

export const columnMatches = [
  {
    competition: "BLAST Premier · Semifinal",
    status: "AO VIVO",
    statusType: "live",
    date: "Hoje",
    time: "18:42",
    teams: [
      { name: "FURIA", abbreviation: "FUR", score: 11 },
      { name: "NAVI", abbreviation: "NAVI", score: 9 },
    ],
  },
  {
    competition: "ESL Pro League · Grupo B",
    status: "AO VIVO",
    statusType: "live",
    date: "Hoje",
    time: "07:25",
    teams: [
      { name: "Team Spirit", abbreviation: "SPI", score: 7 },
      { name: "MOUZ", abbreviation: "MOUZ", score: 4 },
    ],
  },
  {
    competition: "IEM Katowice · Grupo A",
    status: "EM BREVE",
    statusType: "upcoming",
    date: "Hoje",
    time: "16:30",
    teams: [
      { name: "Team Vitality", abbreviation: "VIT", score: null },
      { name: "FaZe Clan", abbreviation: "FAZE", score: null },
    ],
  },
  {
    competition: "PGL Major · Quartas de final",
    status: "EM BREVE",
    statusType: "upcoming",
    date: "Hoje",
    time: "19:00",
    teams: [
      { name: "G2 Esports", abbreviation: "G2", score: null },
      { name: "Team Liquid", abbreviation: "LIQ", score: null },
    ],
  },
  {
    competition: "Thunderpick World Championship",
    status: "EM BREVE",
    statusType: "upcoming",
    date: "Amanhã",
    time: "14:00",
    teams: [
      { name: "The MongolZ", abbreviation: "MGL", score: null },
      { name: "paiN Gaming", abbreviation: "PAIN", score: null },
    ],
  },
  {
    competition: "CCT Global Finals · Final",
    status: "ENCERRADA",
    statusType: "complete",
    date: "Ontem",
    time: "21:45",
    teams: [
      { name: "Astralis", abbreviation: "AST", score: 2 },
      { name: "BIG", abbreviation: "BIG", score: 1 },
    ],
  },
  {
    competition: "EPL · Rodada 3",
    status: "ENCERRADA",
    statusType: "complete",
    date: "Ontem",
    time: "18:30",
    teams: [
      { name: "ENCE", abbreviation: "ENCE", score: 0 },
      { name: "Virtus.pro", abbreviation: "VP", score: 2 },
    ],
  }
].map((match) => ({ ...match, esport: "cs-go" }));

export const navigation = [
  { label: "Visão geral", route: "" },
  { label: "Partidas", route: "partidas" },
  { label: "Times" },
  { label: "Torneios" },
];

// Cria o objeto de equipe usado nos exemplos de cartões de partida.
const matchTeam = (name, abbreviation, score = null) => ({ name, abbreviation, score });

export const matchesPagePreview = {
  matches: [
    { competition: "BLAST Premier · Semifinal", status: "AO VIVO", statusType: "live", date: "Hoje", time: "18:42", teams: [matchTeam("FURIA", "FUR", 11), matchTeam("NAVI", "NAVI", 9)] },
    { competition: "ESL Pro League · Grupo B", status: "AO VIVO", statusType: "live", date: "Hoje", time: "17:55", teams: [matchTeam("Team Spirit", "SPI", 7), matchTeam("MOUZ", "MOUZ", 4)] },
    { competition: "PGL Major · Oitavas de final", status: "AO VIVO", statusType: "live", date: "Hoje", time: "18:10", teams: [matchTeam("Team Vitality", "VIT", 5), matchTeam("G2 Esports", "G2", 8)] },
    { competition: "IEM Katowice · Grupo A", status: "EM BREVE", statusType: "upcoming", date: "Hoje", time: "20:30", teams: [matchTeam("FaZe Clan", "FAZE"), matchTeam("MIBR", "MIBR")] },
    { competition: "PGL Major · Quartas de final", status: "EM BREVE", statusType: "upcoming", date: "Hoje", time: "22:00", teams: [matchTeam("Team Liquid", "LIQ"), matchTeam("paiN Gaming", "PAIN")] },
    { competition: "Thunderpick World Championship", status: "EM BREVE", statusType: "upcoming", date: "Amanhã", time: "14:00", teams: [matchTeam("The MongolZ", "MGL"), matchTeam("Heroic", "HER")] },
    { competition: "BLAST Premier · Final", status: "EM BREVE", statusType: "upcoming", date: "Amanhã", time: "17:00", teams: [matchTeam("Imperial", "IMP"), matchTeam("Aurora", "AUR")] },
    { competition: "CCT Global Finals · Final", status: "ENCERRADA", statusType: "complete", date: "Ontem", time: "21:45", teams: [matchTeam("Astralis", "AST", 2), matchTeam("BIG", "BIG", 1)] },
    { competition: "EPL · Rodada 3", status: "ENCERRADA", statusType: "complete", date: "Ontem", time: "18:30", teams: [matchTeam("ENCE", "ENCE", 0), matchTeam("Virtus.pro", "VP", 2)] },
    { competition: "IEM Katowice · Grupo B", status: "ENCERRADA", statusType: "complete", date: "Ontem", time: "15:00", teams: [matchTeam("Falcons", "FAL", 2), matchTeam("MOUZ NXT", "NXT", 0)] },
    { competition: "ESL Pro League · Grupo A", status: "ENCERRADA", statusType: "complete", date: "27/11", time: "20:00", teams: [matchTeam("NAVI", "NAVI", 1), matchTeam("Heroic", "HER", 2)] },
  ].map((match) => ({ ...match, esport: "cs-go" })),
};

export const palette = [
  { hex: "#0e34a0", label: "Primária", className: "swatch-primary" },
  { hex: "#343434", label: "Grafite", className: "swatch-graphite" },
  { hex: "#dfdfdf", label: "Neutra", className: "swatch-neutral" },
  { hex: "#2f3061", label: "Índigo", className: "swatch-indigo" },
  { hex: "#add8e6", label: "Light blue", className: "swatch-lightblue" },
];

export const matchFilters = ["Todas", "Ao vivo", "Próximas"];

export const teamRosterPreview = {
  players: [
    { id: "fallen", name: "FalleN", fullName: "Gabriel Toledo", countryCode: "BR", countryName: "Brasil", imageUrl: "https://us.furia.gg/images/teams/cs2/portraits/fallen.webp" },
    { id: "kscerato", name: "KSCERATO", fullName: "Kaike Cerato", countryCode: "BR", countryName: "Brasil", imageUrl: "https://us.furia.gg/images/teams/cs2/portraits/kscerato.webp" },
    { id: "molodoy", name: "molodoy", fullName: "Danil Golubenko", countryCode: "KZ", countryName: "Cazaquistão", imageUrl: "https://us.furia.gg/images/teams/cs2/portraits/molodoy.webp" },
    { id: "yekindar", name: "YEKINDAR", fullName: "Mareks Gaļinskis", countryCode: "LV", countryName: "Letônia", imageUrl: "https://us.furia.gg/images/teams/cs2/portraits/yekindar.webp" },
    { id: "yuurih", name: "yuurih", fullName: "Yuri Santos", countryCode: "BR", countryName: "Brasil", imageUrl: "https://us.furia.gg/images/teams/cs2/portraits/yuurih.webp" },
  ],
  staff: [
    { id: "sidde", name: "sidde", fullName: "Sid Macedo", role: "Treinador", countryCode: "BR", countryName: "Brasil", imageUrl: "https://us.furia.gg/images/teams/cs2/portraits/sidde.webp" },
    { id: "krizzen", name: "KrizzeN", fullName: "Aidyn Turlybekov", role: "Treinador assistente", countryCode: "KZ", countryName: "Cazaquistão", imageUrl: "https://us.furia.gg/images/teams/cs2/portraits/krizzen.webp" },
  ],
};

export const featuredTeam = {
  name: "FURIA",
  eyebrow: "FUR",
  subtitle: "Counter-Strike 2",
  imageUrl: "https://upload.wikimedia.org/wikipedia/pt/f/f9/Furia_Esports_logo.png?utm_source=pt.wikipedia.org&utm_campaign=index&utm_content=original",
  countryName: "Brasil",
  countryCode: "BR",
  socialLinks: [
    { platform: "instagram", label: "INSTAGRAM", url: "https://www.instagram.com/furia/" },
    { platform: "x", label: "X", url: "https://x.com/FURIA" },
    { platform: "youtube", label: "YOUTUBE", url: "https://www.youtube.com/@FURIA" },
    { platform: "twitch", label: "TWITCH", url: "https://www.twitch.tv/furiatv" },
  ],
};

export const matchHeaderPreview = {
  esport: "cs-go",
  competition: "BLAST Premier · Semifinal",
  status: "AO VIVO",
  statusType: "live",
  date: "30/11/2026",
  time: "18:42",
  teams: [
    { name: "FURIA", abbreviation: "FUR", score: 11, imageUrl: featuredTeam.imageUrl },
    { name: "NAVI", abbreviation: "NAVI", score: 9, imageUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/NAVI-Logo.svg" },
  ],
};

export const headToHeadPreview = {
  teams: matchHeaderPreview.teams,
  matches: [
    { id: "h2h-1", competition: "BLAST Premier · Semifinal", date: "25/11/2026", scores: [2, 1] },
    { id: "h2h-2", competition: "IEM · Fase de grupos", date: "14/10/2026", scores: [0, 2] },
    { id: "h2h-3", competition: "ESL Pro League · Quartas de final", date: "20/09/2026", scores: [2, 0] },
    { id: "h2h-4", competition: "PGL Major · Fase de grupos", date: "12/08/2026", scores: [1, 2] },
    { id: "h2h-5", competition: "Torneio classificatório", date: "03/07/2026", scores: [1, 1] },
  ],
};

export const matchRetrospectivePreview = {
  teams: matchHeaderPreview.teams,
  histories: [
    [
      { id: "a1", opponent: "NAVI", competition: "BLAST Premier", scores: [2, 1] },
      { id: "a2", opponent: "Team Spirit", competition: "ESL Pro League", scores: [0, 2] },
      { id: "a3", opponent: "MOUZ", competition: "IEM", scores: [2, 0] },
      { id: "a4", opponent: "G2 Esports", competition: "PGL Major", scores: [1, 1] },
      { id: "a5", opponent: "Team Liquid", competition: "Torneio classificatório", scores: [2, 1] },
      { id: "a6", opponent: "FaZe Clan", competition: "IEM", scores: [1, 2] },
      { id: "a7", opponent: "Vitality", competition: "ESL Pro League", scores: [2, 0] },
      { id: "a8", opponent: "paiN Gaming", competition: "PGL Major", scores: [2, 1] },
      { id: "a9", opponent: "MIBR", competition: "BLAST Premier", scores: [0, 2] },
      { id: "a10", opponent: "Astralis", competition: "IEM", scores: [2, 0] },
    ],
    [
      { id: "b1", opponent: "FURIA", competition: "BLAST Premier", scores: [1, 2] },
      { id: "b2", opponent: "Vitality", competition: "ESL Pro League", scores: [2, 0] },
      { id: "b3", opponent: "FaZe Clan", competition: "IEM", scores: [2, 1] },
      { id: "b4", opponent: "MOUZ", competition: "PGL Major", scores: [0, 2] },
      { id: "b5", opponent: "G2 Esports", competition: "Torneio classificatório", scores: [2, 0] },
      { id: "b6", opponent: "Team Spirit", competition: "IEM", scores: [1, 2] },
      { id: "b7", opponent: "Team Liquid", competition: "ESL Pro League", scores: [2, 1] },
      { id: "b8", opponent: "Astralis", competition: "PGL Major", scores: [2, 0] },
      { id: "b9", opponent: "Vitality", competition: "BLAST Premier", scores: [1, 1] },
      { id: "b10", opponent: "FaZe Clan", competition: "IEM", scores: [0, 2] },
    ],
  ],
};

export const matchStreamsPreview = [
  { id: "gaules", name: "Gaules", platform: "twitch", embedUrl: "https://player.twitch.tv/?channel=gaules&autoplay=false" },
  { id: "furia", name: "FURIA", platform: "twitch", embedUrl: "https://player.twitch.tv/?channel=furiatv&autoplay=false" },
];

export const featuredTournament = {
  name: "IEM Kraków 2026",
  subtitle: "Counter-Strike 2",
  date: "8 Jan 2026 - 10 Jan 2026",
  prizePool: "US$ 1.000.000",
  status: "AO VIVO",
  statusType: "live",
  imageUrl: "https://intelextrememasters.com/wp-content/uploads/2022/03/IEM-Logo-on-Black_Horizontal_RGB.png",
  //imageFallback: "IEM",
  countryCode: "PL",
  countryName: "Cracóvia, Polônia",
};

export const featuredPlayer = {
  name: "KSCERATO",
  eyebrow: "FURIA",
  subtitle: "Kaike Cerato",
  //imageFallback: "K",
  imageUrl: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQMEb0DCe1IdcLM8fXpFa5LT26rKVqdm6cPS-e_ECLfKQw-GDyGTKNsr_g&s=10",
  countryName: "Brasil",
  countryCode: "BR",
  socialLinks: [
    { platform: "instagram", label: "INSTAGRAM", url: "https://www.instagram.com/kscerato/" },
  ]
};

// Cria uma equipe de exemplo com placar e estado de vitória para as chaves.
const bracketTeam = (name, abbreviation, score = null, winner = false) => ({
  name,
  abbreviation,
  score,
  winner,
});

export const bracketPreview = {
  upper: [
    {
      title: "Quartas",
      matches: [
        { id: "u1", teams: [bracketTeam("FURIA", "FUR", 2, true), bracketTeam("MIBR", "MIBR", 0)] },
        { id: "u2", teams: [bracketTeam("NAVI", "NAVI", 2, true), bracketTeam("G2", "G2", 1)] },
        { id: "u3", teams: [bracketTeam("Vitality", "VIT", 2, true), bracketTeam("FaZe", "FAZE", 1)] },
        { id: "u4", teams: [bracketTeam("Spirit", "SPI", 2, true), bracketTeam("Liquid", "TL", 0)] },
      ],
    },
    {
      title: "Semifinais",
      matches: [
        { id: "u5", teams: [bracketTeam("FURIA", "FUR", 2, true), bracketTeam("NAVI", "NAVI", 1)] },
        { id: "u6", live: true, teams: [bracketTeam("Vitality", "VIT", 1), bracketTeam("Spirit", "SPI", 1)] },
      ],
    },
    {
      title: "Final do Upper",
      matches: [{ id: "u7", teams: [bracketTeam("FURIA", "FUR"), null] }],
    },
  ],
  lower: [
    {
      title: "Rodada 1",
      matches: [
        { id: "l1", teams: [bracketTeam("MIBR", "MIBR", 0), bracketTeam("G2", "G2", 2, true)] },
        { id: "l2", teams: [bracketTeam("FaZe", "FAZE", 2, true), bracketTeam("Liquid", "TL", 1)] },
      ],
    },
    {
      title: "Rodada 2",
      matches: [
        { id: "l3", teams: [bracketTeam("G2", "G2", 0), bracketTeam("NAVI", "NAVI", 2, true)] },
        { id: "l4", teams: [bracketTeam("FaZe", "FAZE"), null] },
      ],
    },
    {
      title: "Final do Lower",
      matches: [{ id: "l5", teams: [null, null] }],
    },
  ],
  grandFinal: { id: "gf", teams: [null, null] },
};

export const swissStagePreview = {
  // Saldos de rounds ilustrativos; a pontuação do exemplo usa 3 pontos por vitória.
  standings: [
    { team: { id: "fur", name: "FURIA", abbreviation: "FUR" }, wins: 2, losses: 0, mapsWon: 2, mapsLost: 0, mapsBalance: 2, played: 2, roundsBalance: 12, points: 6 },
    { team: { id: "vit", name: "Vitality", abbreviation: "VIT" }, wins: 2, losses: 0, mapsWon: 2, mapsLost: 0, mapsBalance: 2, played: 2, roundsBalance: 8, points: 6 },
    { team: { id: "navi", name: "NAVI", abbreviation: "NAVI" }, wins: 1, losses: 1, mapsWon: 1, mapsLost: 1, mapsBalance: 0, played: 2, roundsBalance: 3, points: 3 },
    { team: { id: "spi", name: "Spirit", abbreviation: "SPI" }, wins: 1, losses: 1, mapsWon: 1, mapsLost: 1, mapsBalance: 0, played: 2, roundsBalance: 2, points: 3 },
    { team: { id: "g2", name: "G2", abbreviation: "G2" }, wins: 1, losses: 1, mapsWon: 1, mapsLost: 1, mapsBalance: 0, played: 2, roundsBalance: -1, points: 3 },
    { team: { id: "faze", name: "FaZe", abbreviation: "FAZE" }, wins: 1, losses: 1, mapsWon: 1, mapsLost: 1, mapsBalance: 0, played: 2, roundsBalance: -4, points: 3 },
    { team: { id: "mibr", name: "MIBR", abbreviation: "MIBR" }, wins: 0, losses: 2, mapsWon: 0, mapsLost: 2, mapsBalance: -2, played: 2, roundsBalance: -12, points: 0 },
    { team: { id: "liquid", name: "Liquid", abbreviation: "TL" }, wins: 0, losses: 2, mapsWon: 0, mapsLost: 2, mapsBalance: -2, played: 2, roundsBalance: -8, points: 0 },
  ],
  rounds: [
    {
      id: "round-1",
      title: "Rodada 1",
      matches: [
        { id: "s1-1", teams: [bracketTeam("FURIA", "FUR", 1, true), bracketTeam("MIBR", "MIBR", 0)] },
        { id: "s1-2", teams: [bracketTeam("NAVI", "NAVI", 1, true), bracketTeam("G2", "G2", 0)] },
        { id: "s1-3", teams: [bracketTeam("Vitality", "VIT", 1, true), bracketTeam("FaZe", "FAZE", 0)] },
        { id: "s1-4", teams: [bracketTeam("Spirit", "SPI", 1, true), bracketTeam("Liquid", "TL", 0)] },
      ],
    },
    {
      id: "round-2",
      title: "Rodada 2",
      matches: [
        { id: "s2-1", label: "1–0", teams: [bracketTeam("FURIA", "FUR", 1, true), bracketTeam("NAVI", "NAVI", 0)] },
        { id: "s2-2", label: "1–0", teams: [bracketTeam("Vitality", "VIT", 1, true), bracketTeam("Spirit", "SPI", 0)] },
        { id: "s2-3", label: "0–1", teams: [bracketTeam("G2", "G2", 1, true), bracketTeam("MIBR", "MIBR", 0)] },
        { id: "s2-4", label: "0–1", teams: [bracketTeam("FaZe", "FAZE", 1, true), bracketTeam("Liquid", "TL", 0)] },
      ],
    },
    {
      id: "round-3",
      title: "Rodada 3",
      matches: [
        { id: "s3-1", label: "2–0", teams: [bracketTeam("FURIA", "FUR"), bracketTeam("Vitality", "VIT")] },
        { id: "s3-2", label: "1–1", teams: [bracketTeam("NAVI", "NAVI"), bracketTeam("FaZe", "FAZE")] },
        { id: "s3-3", label: "1–1", teams: [bracketTeam("Spirit", "SPI"), bracketTeam("G2", "G2")] },
        { id: "s3-4", label: "0–2", teams: [bracketTeam("MIBR", "MIBR"), bracketTeam("Liquid", "TL")] },
      ],
    },
  ],
};

export const standingsPreview = {
  columns: [
    { key: "played", label: "J", title: "Jogos disputados" },
    { key: "wins", label: "V", title: "Vitórias" },
    { key: "draws", label: "E", title: "Empates" },
    { key: "losses", label: "D", title: "Derrotas" },
    { key: "mapsPlayed", label: "MJ", title: "Mapas jogados" },
    { key: "mapsWon", label: "MG", title: "Mapas ganhos" },
    { key: "mapsLost", label: "MP", title: "Mapas perdidos" },
    { key: "mapsBalance", label: "SM", title: "Saldo de mapas" },
    { key: "roundsBalance", label: "SR", title: "Saldo de rounds" },
    { key: "points", label: "Pontos", title: "Pontos", bold: true },
  ],
  standings: swissStagePreview.standings.map((entry) => ({
    ...entry,
    draws: 0,
    mapsPlayed: entry.mapsWon + entry.mapsLost,
  })),
};

const teamSeeds = [
  ["FURIA", "BR", "Brasil", ["FalleN", "KSCERATO", "yuurih", "molodoy", "YEKINDAR"], "BR,BR,BR,KZ,LV"],
  ["Vitality", "FR", "França", ["apEX", "ZywOo", "flameZ", "mezii", "ropz"], "FR,FR,IL,GB,EE"],
  ["NAVI", "UA", "Ucrânia", ["b1t", "iM", "w0nderful", "Aleksib", "jL"], "UA,RO,UA,FI,LT"],
  ["FaZe", "EU", "Europa", ["karrigan", "rain", "frozen", "broky", "Twistzz"], "DK,NO,SK,LV,CA"],
  ["MOUZ", "DE", "Alemanha", ["Brollan", "torzsi", "xertioN", "Jimpphat", "Spinx"], "SE,HU,IL,FI,CZ"],
  ["Spirit", "RU", "Rússia", ["donk", "sh1ro", "chopper", "magixx", "zont1x"], "RU,RU,RU,RU,UA"],
  ["G2", "EU", "Europa", ["NiKo", "m0NESY", "huNter-", "HeavyGod", "MATYS"], "BA,RU,BA,IL,GB"],
  ["Falcons", "SA", "Arábia Saudita", ["NiKo", "kyxsan", "TeSeS", "degster", "NertZ"], "BA,RS,DK,RU,IL"],
  ["The MongolZ", "MN", "Mongólia", ["Techno4K", "bLitz", "910", "Senzu", "mzinho"], "MN,MN,MN,MN,MN"],
  ["Aurora", "TR", "Turquia", ["MAJ3R", "XANTARES", "woxic", "Wicadia", "jottAAA"], "TR,TR,TR,UA,IT"],
  ["MIBR", "BR", "Brasil", ["exit", "brnz4n", "insani", "Lucaozy", "saffee"], "BR,BR,BR,BR,BR"],
  ["paiN", "BR", "Brasil", ["biguzera", "nqz", "dgt", "snow", "PKL"], "BR,BR,BR,BR,BR"],
  ["Liquid", "US", "Estados Unidos", ["NAF", "ultimate", "Twistzz", "siuhy", "NertZ"], "CA,PL,CA,PL,IL"],
  ["Heroic", "DK", "Dinamarca", ["cadiaN", "stavn", "jabbi", "sjuush", "Chr1zN"], "DK,DK,DK,DK,DK"],
  ["Astralis", "DK", "Dinamarca", ["Staehr", "jabbi", "HooXi", "Magisk", "device"], "DK,DK,DK,DK,DK"],
  ["Imperial", "BR", "Brasil", ["boltz", "VINI", "noway", "decenty", "try"], "BR,BR,BR,BR,BR"],
];

export const teamGridPreview = {
  teams: teamSeeds.map(([name, countryCode, countryName, nicks, codes]) => {
    const id = name.toLowerCase().replace(/[^a-z0-9]/g, "");
    const playerCodes = codes.split(",");
    return {
      id,
      name,
      countryCode,
      countryName,
      players: nicks.map((nick, index) => ({
        id: `${id}-${index}`,
        name: nick,
        countryCode: playerCodes[index],
      })),
    };
  }),
};

export const forumTopicPreview = {
  topic: {
    title: "Quem leva a final do Major?",
    text: "Pelo que vimos na fase suíça, acho que a FURIA tem grandes chances. O que vocês acham?",
    publishedAt: "2026-11-28T14:10:00-03:00",
    likes: 27,
    user: { name: "Rodrigo", countryCode: "BR", countryName: "Brasil", rating: 4 },
  },
  replies: [
    {
      number: 2,
      text: "VAMO FURIAAAAAAAAA",
      publishedAt: "2026-11-28T14:32:00-03:00",
      likes: 12,
      user: { name: "iMissHer", countryCode: "BR", countryName: "Brasil", rating: 4.5 },
      replies: [
        {
          number: 4,
          text: "A FURIA vem bem, mas o mata-mata é outra história. Vai depender do mapa que sobrar no veto.",
          publishedAt: "2026-11-28T15:05:00-03:00",
          likes: 15,
          user: { name: "Lucas", countryCode: "BR", countryName: "Brasil", rating: 5 },
          replies: [
            {
              number: 6,
              text: "Concordo, Mirage e Inferno são os mapas deles. Se o veto for bom, é favorita sim.",
              publishedAt: "2026-11-28T15:40:00-03:00",
              likes: 3,
              user: { name: "iMissHer", countryCode: "BR", countryName: "Brasil", rating: 4.5 },
            },
          ],
        },
      ],
    },
    {
      number: 3,
      text: "Vitality ainda é favorita pra mim. O ZywOo está num nível absurdo e eles têm o melhor jogo coletivo do circuito.",
      publishedAt: "2026-11-28T14:47:00-03:00",
      likes: 8,
      user: { name: "Camille", countryCode: "FR", countryName: "França", rating: 3.5 },
      replies: [
        {
          number: 5,
          text: "Não subestimem a Spirit. Com o donk em forma, qualquer série vira uma moeda no ar.",
          publishedAt: "2026-11-28T15:21:00-03:00",
          likes: 5,
          user: { name: "Dmitri", countryCode: "RU", countryName: "Rússia", rating: 2.5 },
        },
      ],
    },
  ],
};
