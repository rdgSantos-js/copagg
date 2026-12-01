// ------------------------------------------------------------------------------------------
// Carrega uma partida pelo identificador da URL e mostra seus detalhes.
// ------------------------------------------------------------------------------------------

import { useEffect, useState } from "react";
import HeadToHead from "../components/match/HeadToHead.jsx";
import MatchHeader from "../components/match/MatchHeader.jsx";
import MatchRetrospective from "../components/match/MatchRetrospective.jsx";
import MatchStreams from "../components/match/MatchStreams.jsx";
import { fetchHeadToHead, fetchMatchDetail, fetchMatchRetrospective } from "../api/matches.js";

// Exibe os detalhes e os históricos locais da partida selecionada.
function MatchPage({ matchId, theme }) {
  const [result, setResult] = useState({ id: null, match: null, error: false, loading: true });
  const [history, setHistory] = useState({ id: null, matches: null, error: false });
  const [retrospective, setRetrospective] = useState({ id: null, histories: null, error: false });

  useEffect(() => {
    const controller = new AbortController();
    setResult({ id: matchId, match: null, error: false, loading: true });

    fetchMatchDetail(matchId, globalThis.fetch, controller.signal)
      .then((match) => {
        if (!controller.signal.aborted) {
          setResult({ id: matchId, match, error: false, loading: false });
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Could not load match:", error);
        setResult({ id: matchId, match: null, error: true, loading: false });
      });

    return () => controller.abort();
  }, [matchId]);

  useEffect(() => {
    const controller = new AbortController();
    setRetrospective({ id: matchId, histories: null, error: false });
    fetchMatchRetrospective(matchId, globalThis.fetch, controller.signal)
      .then((histories) => {
        if (!controller.signal.aborted) setRetrospective({ id: matchId, histories, error: false });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Could not load retrospective:", error);
        setRetrospective({ id: matchId, histories: null, error: true });
      });
    return () => controller.abort();
  }, [matchId]);

  useEffect(() => {
    const controller = new AbortController();
    setHistory({ id: matchId, matches: null, error: false });
    fetchHeadToHead(matchId, globalThis.fetch, controller.signal)
      .then((matches) => {
        if (!controller.signal.aborted) setHistory({ id: matchId, matches, error: false });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Could not load head-to-head:", error);
        setHistory({ id: matchId, matches: null, error: true });
      });
    return () => controller.abort();
  }, [matchId]);

  const current = result.id === matchId
    ? result
    : { match: null, error: false, loading: true };

  return (
    <div className="page-content">
      {current.loading && <p role="status">Carregando partida...</p>}
      {current.error && <p role="alert">Não foi possível carregar esta partida.</p>}
      {current.match && (
        <>
          <MatchHeader match={current.match} theme={theme} />
          <div className="content-section">
            <MatchStreams key={matchId} streams={current.match.streams} />
          </div>
          <div className="content-section match-analysis">
            <div className="match-analysis-item">
              {history.id !== matchId || (!history.matches && !history.error)
                ? <p role="status">Carregando histórico de confrontos...</p>
                : history.error
                  ? <p role="alert">Não foi possível carregar o histórico de confrontos.</p>
                  : <HeadToHead teams={current.match.teams} matches={history.matches} />}
            </div>
            <div className="match-analysis-item">
              {retrospective.id !== matchId || (!retrospective.histories && !retrospective.error)
                ? <p role="status">Carregando retrospecto das equipes...</p>
                : retrospective.error
                  ? <p role="alert">Não foi possível carregar o retrospecto das equipes.</p>
                  : (
                    <MatchRetrospective
                      teams={current.match.teams}
                      histories={retrospective.histories}
                    />
                  )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default MatchPage;
