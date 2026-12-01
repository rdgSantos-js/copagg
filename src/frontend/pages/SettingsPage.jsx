// ------------------------------------------------------------------------------------------
// Permite consultar e ativar ou desativar os videogames disponíveis na aplicação.
// ------------------------------------------------------------------------------------------

import { useEffect, useRef, useState } from "react";
import { fetchVideogames, updateVideogame } from "../api/videogames.js";
import PageFooter from "../components/common/PageFooter.jsx";
import PastMatchSync from "../components/settings/PastMatchSync.jsx";

// Carrega a configuração dos jogos e oferece controles para alterar sua disponibilidade.
function SettingsPage({ onVideogamesChange }) {
  const [videogames, setVideogames] = useState([]);
  const videogamesRef = useRef([]);
  const [status, setStatus] = useState("loading");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [pending, setPending] = useState([]);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    fetchVideogames()
      .then((games) => {
        if (cancelled) return;
        videogamesRef.current = games;
        setVideogames(games);
        onVideogamesChange(games);
        setStatus("ready");
      })
      .catch((error) => {
        if (cancelled) return;
        console.error("Could not load videogames:", error);
        setStatus("error");
      });
    return () => { cancelled = true; };
  }, [loadAttempt, onVideogamesChange]);

  // Persiste a ativação do jogo e atualiza o estado ou registra o erro da operação.
  async function toggleVideogame(game) {
    setPending((current) => [...current, game.id]);
    setErrors((current) => ({ ...current, [game.id]: false }));
    try {
      const updated = await updateVideogame(game.id, !game.isActive);
      const next = videogamesRef.current.map((item) => item.id === updated.id ? updated : item);
      videogamesRef.current = next;
      setVideogames(next);
      onVideogamesChange(next, updated);
    } catch (error) {
      console.error("Could not update videogame:", error);
      setErrors((current) => ({ ...current, [game.id]: true }));
    } finally {
      setPending((current) => current.filter((id) => id !== game.id));
    }
  }

  return (
    <div className="page-content settings-page">
      <header className="settings-heading">
        <p className="eyebrow">PAINEL DE CONFIGURAÇÕES</p>
        <h1>Configurações</h1>
        <p>Gerencie os jogos disponíveis na plataforma.</p>
      </header>
      <section className="settings-card" aria-labelledby="videogames-heading">
        <div className="settings-card-heading">
          <div>
            <p className="eyebrow">GERENCIAMENTO</p>
            <h2 id="videogames-heading">Jogos disponíveis</h2>
            <p>Ative ou desative os jogos exibidos no seletor de esports.</p>
          </div>
        </div>
        {status === "loading" && <p className="settings-message" role="status">Carregando jogos...</p>}
        {status === "error" && (
          <div className="settings-message" role="alert">
            <p>Não foi possível carregar os jogos.</p>
            <button className="button button-secondary" type="button" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>
              Tentar novamente
            </button>
          </div>
        )}
        {status === "ready" && videogames.length === 0 && (
          <p className="settings-message">Nenhum jogo cadastrado.</p>
        )}
        {status === "ready" && videogames.length > 0 && (
          <ul className="settings-game-list">
            {videogames.map((game) => (
              <li className="settings-game" key={game.id}>
                <div className="settings-game-info">
                  <strong>{game.name}</strong>
                  <span>{pending.includes(game.id) ? "Salvando..." : game.isActive ? "Disponível" : "Desativado"}</span>
                  {errors[game.id] && <span className="settings-error" role="alert">Não foi possível salvar. Tente novamente.</span>}
                </div>
                <label className="settings-switch">
                  <input
                    type="checkbox"
                    role="switch"
                    aria-label={`Disponibilizar ${game.name}`}
                    checked={game.isActive}
                    disabled={pending.includes(game.id)}
                    onChange={() => toggleVideogame(game)}
                  />
                  <span className="settings-switch-track" aria-hidden="true" />
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>
      <PastMatchSync />
      <PageFooter />
    </div>
  );
}

export default SettingsPage;
