// ------------------------------------------------------------------------------------------
// Monta a aplicação, coordena tema e jogos ativos e escolhe a página pela rota atual.
// ------------------------------------------------------------------------------------------

import { useCallback, useEffect, useRef, useState } from "react";
import Bracket from "./components/bracket/Bracket.jsx";
import BrandMark from "./components/common/BrandMark.jsx";
import EsportSelector from "./components/common/EsportSelector.jsx";
import HeaderCard from "./components/common/HeaderCard.jsx";
import Icon from "./components/common/Icon.jsx";
import PageFooter from "./components/common/PageFooter.jsx";
import MatchPage from "./pages/MatchPage.jsx";
import MatchesPage from "./pages/MatchesPage.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";
import SectionHeading from "./components/common/SectionHeading.jsx";
import ThemeToggle from "./components/common/ThemeToggle.jsx";
import UserMenu from "./components/common/UserMenu.jsx";
import ForumTopic from "./components/forum/ForumTopic.jsx";
import HeadToHead from "./components/match/HeadToHead.jsx";
import HorizontalMatchList from "./components/match/HorizontalMatchList.jsx";
import MatchCard from "./components/match/MatchCard.jsx";
import MatchColumn from "./components/match/MatchColumn.jsx";
import MatchHeader from "./components/match/MatchHeader.jsx";
import MatchRetrospective from "./components/match/MatchRetrospective.jsx";
import MatchStreams from "./components/match/MatchStreams.jsx";
import Standings from "./components/standings/Standings.jsx";
import SwissStage from "./components/standings/SwissStage.jsx";
import TeamGrid from "./components/team/TeamGrid.jsx";
import TeamRoster from "./components/team/TeamRoster.jsx";
import { fetchActiveVideogames } from "./api/videogames.js";
import {
  bracketPreview,
  columnMatches,
  featuredPlayer,
  featuredTeam,
  featuredTournament,
  headToHeadPreview,
  matchFilters,
  matchHeaderPreview,
  matchRetrospectivePreview,
  matchStreamsPreview,
  matches,
  navigation,
  palette,
  standingsPreview,
  swissStagePreview,
  forumTopicPreview,
  teamGridPreview,
  teamRosterPreview,
} from "./data/previewData.js";

// Recupera a preferência de tema salva ou indica que deve seguir o tema do sistema.
function readThemeMode() {
  const savedTheme = window.localStorage.getItem("copagg-theme");
  return savedTheme === "light" || savedTheme === "dark" ? savedTheme : "system";
}

// Coordena a navegação, os filtros de jogos e o estado visual das páginas.
function App() {
  const [themeMode, setThemeMode] = useState(readThemeMode);
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const [activeFilter, setActiveFilter] = useState("Todas");
  const [esports, setEsports] = useState([]);
  const [esportsStatus, setEsportsStatus] = useState("loading");
  const [selectedEsports, setSelectedEsports] = useState(null);
  const [route, setRoute] = useState(() => window.location.hash.replace("#", ""));
  const videogamesRevision = useRef(0);

  useEffect(() => {
    // Mantém a página selecionada sincronizada com mudanças no fragmento da URL.
    const updateRoute = () => setRoute(window.location.hash.replace("#", ""));
    window.addEventListener("hashchange", updateRoute);
    return () => window.removeEventListener("hashchange", updateRoute);
  }, []);
  const theme = themeMode === "system" ? (systemDark ? "dark" : "light") : themeMode;
  // Filtra os dados demonstrativos pelos esports marcados no seletor.
  const visibleMatches = (items) =>
    selectedEsports === null
      ? items
      : items.filter((match) => selectedEsports.includes(match.esport));
  const visibleColumnMatches = visibleMatches(columnMatches);

  useEffect(() => {
    let cancelled = false;
    const revision = videogamesRevision.current;

    fetchActiveVideogames()
      .then((activeVideogames) => {
        if (cancelled || revision !== videogamesRevision.current) return;
        setEsports(activeVideogames);
        setSelectedEsports(activeVideogames.map((esport) => esport.id));
        setEsportsStatus(activeVideogames.length > 0 ? "ready" : "empty");
      })
      .catch((error) => {
        if (cancelled || revision !== videogamesRevision.current) return;
        console.error("Could not load active videogames:", error);
        setEsportsStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Reflete alterações de disponibilidade dos jogos na seleção e no status da aplicação.
  const syncVideogames = useCallback((games, updated) => {
    videogamesRevision.current += 1;
    const active = games.filter((game) => game.isActive).map((game) => ({ id: game.slug, label: game.name }));
    setEsports(active);
    setSelectedEsports((selected) => {
      if (selected === null) return active.map((game) => game.id);
      const next = selected.filter((id) => active.some((game) => game.id === id));
      if (updated?.isActive && !next.includes(updated.slug)) next.push(updated.slug);
      return next;
    });
    setEsportsStatus(active.length ? "ready" : "empty");
  }, []);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-color-scheme: dark)");
    // Atualiza o tema efetivo quando a preferência do sistema operacional muda.
    const updateSystemTheme = (event) => setSystemDark(event.matches);
    preference.addEventListener("change", updateSystemTheme);
    return () => preference.removeEventListener("change", updateSystemTheme);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    if (themeMode === "system") {
      window.localStorage.removeItem("copagg-theme");
    } else {
      window.localStorage.setItem("copagg-theme", themeMode);
    }
  }, [theme, themeMode]);

  // Alterna para o tema oposto ao que está sendo exibido.
  function toggleTheme() {
    setThemeMode(theme === "dark" ? "light" : "dark");
  }

  return (
    <div className="app-shell">
      <main className="main-content">
        <header className="topbar">
          <div className="topbar-start">
            <BrandMark />
            <nav className="main-nav" aria-label="Navegação principal">
              {navigation.map((item, index) => {
                const isActive = item.route !== undefined && item.route === route;
                return (
                  <a
                    className={`nav-link ${isActive ? "nav-link-active" : ""}`}
                    href={item.route ? `#${item.route}` : "#"}
                    key={item.label}
                    aria-current={isActive ? "page" : undefined}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>
          </div>
          <div className="input-wrap topbar-search" role="search">
            <span className="search-icon" aria-hidden="true">⌕</span>
            <input type="search" placeholder="Buscar..." aria-label="Buscar" />
          </div>
          <div className="topbar-actions">
            {esportsStatus === "loading" && (
              <span className="esport-selector-status" role="status">Carregando jogos...</span>
            )}
            {esportsStatus === "error" && (
              <span className="esport-selector-status" role="alert">Não foi possível carregar os jogos.</span>
            )}
            {esportsStatus === "empty" && (
              <span className="esport-selector-status" role="status">Nenhum jogo ativo disponível.</span>
            )}
            {esportsStatus === "ready" && (
              <EsportSelector esports={esports} selected={selectedEsports} onChange={setSelectedEsports} />
            )}
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
            <UserMenu route={route} />
            <span className="preview-label">PREVIEW</span>
          </div>
        </header>
        {route === "configuracoes" ? (
          <SettingsPage onVideogamesChange={syncVideogames} />
        ) : route === "partidas" ? (
          <MatchesPage selectedEsports={selectedEsports} esportsStatus={esportsStatus} />
        ) : route.startsWith("partida/") ? (
          <MatchPage matchId={route.slice("partida/".length)} theme={theme} />
        ) : (
        <div className="page-content">
          <section className="welcome-panel">
            <div className="welcome-copy">
              <span className="welcome-tag">
                <span className="welcome-tag-dot" />
                SISTEMA VISUAL · VERSÃO 01
              </span>
              <h1>O jogo começa <span>por aqui.</span></h1>
              <p>
                Uma prévia dos componentes e da linguagem visual que vão dar vida
                ao Copa.gg.
              </p>
            </div>
            <div className="welcome-art" aria-hidden="true">
              <div className="art-ring art-ring-one" />
              <div className="art-ring art-ring-two" />
              <div className="art-core">C</div>
              <span className="art-spark art-spark-one">+</span>
              <span className="art-spark art-spark-two">+</span>
            </div>
          </section>

          <section className="content-section">
            <SectionHeading
              eyebrow="01 — PALETA"
              title="Cores que entram em jogo"
              description="Uma base forte e versátil, pensada para funcionar nos dois temas."
            />
            <div className="palette-grid">
              {palette.map((color) => (
                <div className="palette-item" key={color.hex}>
                  <div className={`color-swatch ${color.className}`} />
                  <div className="palette-meta">
                    <span>{color.label}</span>
                    <code>{color.hex}</code>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="content-section">
            <SectionHeading
              eyebrow="02 — ELEMENTOS"
              title="Peças fundamentais"
              description="Ações, estados e superfícies que mantêm a interface consistente."
            />
            <div className="component-grid">
              <article className="showcase-card buttons-showcase">
                <div className="showcase-title">
                  <div>
                    <h3>Botões</h3>
                    <p>Hierarquia clara para cada ação.</p>
                  </div>
                  <span className="component-index">A1</span>
                </div>
                <div className="button-examples">
                  <button className="button button-primary" type="button">
                    Ação principal <Icon name="arrow" />
                  </button>
                  <button className="button button-secondary" type="button">
                    Secundário
                  </button>
                  <button className="button button-quiet" type="button">
                    Discreto
                  </button>
                </div>
                <div className="showcase-divider" />
                <div className="field-example">
                  <label htmlFor="search-preview">Campo de busca</label>
                  <div className="input-wrap">
                    <span className="search-icon" aria-hidden="true">⌕</span>
                    <input
                      id="search-preview"
                      type="search"
                      placeholder="Buscar time ou torneio"
                    />
                    <kbd>⌘ K</kbd>
                  </div>
                </div>
              </article>

              <article className="showcase-card status-showcase">
                <div className="showcase-title">
                  <div>
                    <h3>Estados</h3>
                    <p>Informação visível de primeira.</p>
                  </div>
                  <span className="component-index">A2</span>
                </div>
                <div className="status-examples">
                  <span className="status-badge status-live"><span className="live-dot" /> AO VIVO</span>
                  <span className="status-badge status-upcoming">EM BREVE</span>
                  <span className="status-badge status-complete">ENCERRADA</span>
                  <span className="status-badge status-neutral">MELHOR DE 3</span>
                </div>
                <div className="showcase-divider" />
                <div className="mini-stat">
                  <span className="mini-stat-icon">↗</span>
                  <span>
                    <strong>Ao vivo agora</strong>
                    <small>Partidas em andamento</small>
                  </span>
                  <b>08</b>
                </div>
              </article>
            </div>
          </section>

          <section className="content-section matches-section">
            <SectionHeading
              eyebrow="03 — CARTÕES"
              title="Partidas em destaque"
              description="Um exemplo de como placares e agenda podem aparecer."
              action={
                <button className="text-button" type="button">
                  Ver todas <Icon name="arrow" />
                </button>
              }
            />
            <div className="filter-row" role="group" aria-label="Filtrar partidas">
              {matchFilters.map((filter) => (
                <button
                  className={`filter-chip ${activeFilter === filter ? "filter-chip-active" : ""}`}
                  key={filter}
                  onClick={() => setActiveFilter(filter)}
                  type="button"
                  aria-pressed={activeFilter === filter}
                >
                  {filter === "Ao vivo" && <span className="filter-live-dot" />}
                  {filter}
                </button>
              ))}
            </div>
            {visibleMatches(matches).length === 0 ? (
              <p className="matches-empty">Nenhuma partida para os esports selecionados.</p>
            ) : (
              <div className="match-grid">
                {visibleMatches(matches)
                .filter((match) => {
                  if (activeFilter === "Ao vivo") return match.statusType === "live";
                  if (activeFilter === "Próximas") return match.statusType === "upcoming";
                  return true;
                })
                .map((match) => <MatchCard key={match.competition} match={match} />)}
              </div>
            )}
          </section>

          <section className="content-section two-column-section">
            <div className="two-column-item">
              <SectionHeading
                eyebrow="04 — COLUNA"
                title="Jogos empilhados"
                description="Oito partidas demonstrativas em uma única coluna."
              />
              {visibleColumnMatches.length > 0 ? (
                <MatchColumn matches={visibleColumnMatches} />
              ) : (
                <p className="matches-empty">Nenhuma partida para os esports selecionados.</p>
              )}
            </div>

            <div className="two-column-item">
              <SectionHeading
                eyebrow="05 — CABEÇALHO"
                title="Cabeçalho para times, campeonatos e jogadores"
                description="Identidade, apresentação, infos e redes sociais em um só componente."
              />
              <div className="header-card-list">
                <HeaderCard {...featuredTeam} />
                <HeaderCard {...featuredTournament} />
                <HeaderCard {...featuredPlayer} />
              </div>
            </div>
          </section>

          <section className="content-section">
            <SectionHeading
              eyebrow="06 — ELENCO"
              title="Time: jogadores e staff"
              description="Exemplo ilustrativo de jogadores e staff da FURIA de Counter-Strike 2."
            />
            <TeamRoster {...teamRosterPreview} />
          </section>

          <section className="content-section">
            <SectionHeading
              eyebrow="06b — TIMES"
              title="Times do campeonato"
              description="Passe o mouse sobre um time para ver os jogadores."
            />
            <TeamGrid {...teamGridPreview} />
          </section>

          <section className="content-section">
            <SectionHeading
              eyebrow="07 — LISTA HORIZONTAL"
              title="Placar em linha"
              description="Status, times, placar e contexto em cada linha da lista."
            />
            {visibleColumnMatches.length > 0 ? (
              <HorizontalMatchList matches={visibleColumnMatches} />
            ) : (
              <p className="matches-empty">Nenhuma partida para os esports selecionados.</p>
            )}
          </section>

          <section className="content-section">
            <SectionHeading
              eyebrow="08 — MATA-MATA"
              title="Chaveamento Upper e Lower"
              description="Fases eliminatórias com upper bracket, lower bracket e grande final."
            />
            <Bracket {...bracketPreview} />
          </section>

          <section className="content-section">
            <SectionHeading
              eyebrow="09 — FASE SUÍÇA"
              title="Rodadas e classificação"
              description="Confrontos por rodada e campanha de cada equipe."
            />
            <SwissStage {...swissStagePreview} />
          </section>

          <section className="content-section">
            <SectionHeading
              eyebrow="10 — CLASSIFICAÇÃO"
              title="Classificação de equipes"
              description="Jogos disputados, vitórias, derrotas e demais dados."
            />
            <div className="standings-preview" role="region" aria-label="Classificação de equipes" tabIndex={0}>
              <Standings {...standingsPreview} />
            </div>
          </section>

          <section className="content-section">
            <SectionHeading
              eyebrow="11 — INFORMAÇÕES DE PARTIDA"
              title="Cabeçalho de partida"
              description="Data, campeonato, fase, status e placar do confronto."
            />
            <MatchHeader match={matchHeaderPreview} theme={theme} />
          </section>

          <div className="content-section match-analysis">
            <section className="match-analysis-item">
              <SectionHeading
                eyebrow="12 — HEAD-TO-HEAD"
                title="Histórico entre equipes"
                description="Vitórias, empates e confrontos anteriores com dados ilustrativos."
              />
              <HeadToHead {...headToHeadPreview} />
            </section>
            <section className="match-analysis-item">
              <SectionHeading
                eyebrow="13 — RETROSPECTO"
                title="Últimas partidas"
                description="Resultados recentes de cada equipe com dados ilustrativos."
              />
              <MatchRetrospective {...matchRetrospectivePreview} />
            </section>
          </div>

          <section className="content-section">
            <SectionHeading
              eyebrow="14 — STREAMS"
              title="Transmissões da partida"
              description="Escolha uma transmissão. Os canais abaixo são exemplos ilustrativos."
            />
            <MatchStreams streams={matchStreamsPreview} />
          </section>

          <section className="content-section">
            <SectionHeading
              eyebrow="15 — FÓRUM"
              title="Thread de fórum"
              description="Usuário, avaliação, texto, ações e data de publicação."
            />
            <ForumTopic {...forumTopicPreview} />
          </section>

          <PageFooter />
        </div>
        )}
      </main>
    </div>
  );
}

export default App;
