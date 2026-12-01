// ------------------------------------------------------------------------------------------
// Cria a aplicação Express e registra o middleware JSON e as rotas locais.
// Exporta a instância sem abrir a porta nem iniciar tarefas
// periódicas, permitindo que o servidor a inicialize e que os testes façam requisições
// isoladas sem chamadas externas.
// ------------------------------------------------------------------------------------------




import express from "express";
import csgoCatalog from "./backend/routes/csgo/csgoCatalog.js";
import csgoLiveScores from "./backend/routes/csgo/csgoLiveScores.js";
import videogames from "./backend/routes/videogames.js";
import valorantCatalog from "./backend/routes/valorant/valorantCatalog.js";
import valorantLiveScores from "./backend/routes/valorant/valorantLiveScores.js";
import manualMatchSync from "./backend/routes/manualMatchSync.js";
import teamLogos from "./backend/routes/teamLogos.js";
import countryFlags from "./backend/routes/countryFlags.js";

// Cria a instância Express que será iniciada pelo servidor ou reutilizada nos testes.
const app = express();

// Registra o middleware JSON e as rotas locais.
app.use(express.json());
app.use("/videogames", videogames);
app.use("/api/match-syncs", manualMatchSync);
app.use("/api/team-logos", teamLogos);
app.use("/api/country-flags", countryFlags);
app.use("/api/csgo", csgoCatalog);
app.use("/api/csgo/live-scores", csgoLiveScores);
app.use("/api/valorant", valorantCatalog);
app.use("/api/valorant/live-scores", valorantLiveScores);

export default app;
