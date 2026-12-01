import { useEffect, useRef, useState } from "react";

const labels = {
  running: "Em andamento",
  pending: "Aguardando",
  success: "Concluída",
  partial: "Parcial",
  failed: "Falhou",
  interrupted: "Interrompida",
  unsupported: "Sem integração",
};

function ConfirmDialog({ kind, onCancel, onConfirm, pending }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
  }, []);

  return (
    <dialog ref={ref} className="settings-sync-dialog" aria-labelledby="sync-confirm-title"
      onCancel={(event) => { event.preventDefault(); if (!pending) onCancel(); }}>
      <h2 id="sync-confirm-title">{kind === "recent" ? "Atualizar últimas 12 horas?" : "Atualizar partidas passadas?"}</h2>
      {kind === "recent" ? (
        <p>Serão atualizadas as partidas que começaram nas 12 horas anteriores, entre partidas passadas, ao vivo e próximas, dos jogos ativos com integração. A operação pode consumir várias requisições.</p>
      ) : (
        <p>Serão consultadas as partidas passadas disponíveis dos jogos ativos com integração. A operação pode consumir muitas requisições e levar algum tempo. Partidas ao vivo e futuras não serão consultadas.</p>
      )}
      <p>As consultas desta importação aguardam pelo menos quatro segundos entre o fim de uma requisição e o início da próxima. Outros processos também podem consumir a cota da PandaScore.</p>
      {kind === "history" && <p>Uma importação incompleta será retomada ao confirmar novamente, reconsultando até três páginas anteriores. Jogos concluídos começam pela página 1. A sobreposição reduz, mas não elimina, o risco de lacunas quando os dados mudam.</p>}
      <div className="settings-sync-actions">
        <button type="button" className="button button-secondary" onClick={onCancel} disabled={pending} autoFocus>Cancelar</button>
        <button type="button" className="button button-primary" onClick={onConfirm} disabled={pending}>
          {pending ? "Iniciando..." : "Confirmar atualização"}
        </button>
      </div>
    </dialog>
  );
}

function PastMatchSync() {
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [confirming, setConfirming] = useState(null);
  const [pending, setPending] = useState(false);
  const buttonRef = useRef(null);
  const recentButtonRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = false;
    async function load() {
      if (active) return;
      active = true;
      try {
        const response = await fetch(`/api/match-syncs?page=${page}&per_page=10`, { signal: controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        if (!Array.isArray(data?.data) || typeof data?.active !== "boolean" || !Number.isSafeInteger(data?.pagination?.total) ||
            data.data.some((run) => !Array.isArray(run.games))) {
          throw new Error("Invalid synchronization log.");
        }
        if (!controller.signal.aborted) {
          setResult(data);
          setError("");
        }
      } catch (loadError) {
        if (!controller.signal.aborted) {
          console.error("Could not load synchronization log:", loadError);
          setError("Não foi possível carregar o log de atualizações.");
        }
      } finally {
        active = false;
      }
    }
    load();
    const timer = setInterval(load, 5000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [page, revision]);

  function closeDialog() {
    const ref = confirming === "recent" ? recentButtonRef : buttonRef;
    setConfirming(null);
    setTimeout(() => ref.current?.focus(), 0);
  }

  async function start() {
    setPending(true);
    setActionError("");
    try {
      const response = await fetch("/api/match-syncs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: confirming }),
      });
      if (!response.ok) {
        const body = await response.json();
        throw new Error(body.error || `HTTP ${response.status}`);
      }
      closeDialog();
      setPage(1);
      setRevision((value) => value + 1);
    } catch (startError) {
      console.error("Could not start synchronization:", startError);
      setActionError(startError.message || "Não foi possível iniciar a atualização.");
      closeDialog();
      setRevision((value) => value + 1);
    } finally {
      setPending(false);
    }
  }

  const running = result?.active;
  const totalPages = Math.max(1, Math.ceil((result?.pagination.total ?? 0) / 10));

  return (
    <section className="settings-card settings-sync" aria-labelledby="sync-heading">
      <div className="settings-card-heading">
        <p className="eyebrow">PANDASCORE</p>
        <h2 id="sync-heading">Atualização de partidas</h2>
        <p>Atualize as partidas disponíveis dos jogos ativos com integração.</p>
      </div>
      <div className="settings-sync-content">
        <div className="settings-sync-actions">
          <button ref={recentButtonRef} type="button" className="button button-primary" disabled={!result || running || pending} onClick={() => setConfirming("recent")}>
            {running ? "Atualização em andamento..." : "Atualizar últimas 12 horas"}
          </button>
          <button ref={buttonRef} type="button" className="button button-secondary" disabled={!result || running || pending} onClick={() => setConfirming("history")}>
            {running ? "Atualização em andamento..." : "Atualizar partidas passadas"}
          </button>
        </div>
        {error && <p className="settings-sync-error" role="alert">{error}</p>}
        {actionError && <p className="settings-sync-error" role="alert">{actionError}</p>}
        <h3>Log de atualizações</h3>
        {!result && !error && <p role="status">Carregando log...</p>}
        {result && result.data.length === 0 && <p>Nenhuma atualização registrada.</p>}
        {result && result.data.length > 0 && (
          <ul className="settings-sync-list" aria-live="polite">
            {result.data.map((run) => (
              <li key={run.id}>
                <strong>{run.kind === "recent" ? "Últimas 12 horas" : "Partidas passadas"} · {labels[run.status] ?? run.status}</strong>
                <span>Início: {new Date(run.startedAt).toLocaleString("pt-BR")}{run.finishedAt ? ` · Fim: ${new Date(run.finishedAt).toLocaleString("pt-BR")}` : ""}</span>
                <ul>
                  {run.games.map((game) => (
                    <li key={game.slug}>{game.name}: {labels[game.status] ?? game.status} · {game.matches} partidas processadas · {game.pages} páginas nesta execução{run.kind !== "recent" && game.startPage != null ? ` · Página inicial: ${game.startPage}` : ""}{run.kind !== "recent" && game.lastPage != null ? ` · Última página salva: ${game.lastPage}` : ""}{game.error ? ` · ${game.error}` : ""}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
        {result && totalPages > 1 && (
          <nav className="settings-sync-actions" aria-label="Paginação do log de atualizações">
            <button type="button" className="button button-secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button>
            <span>Página {page} de {totalPages}</span>
            <button type="button" className="button button-secondary" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Próxima</button>
          </nav>
        )}
      </div>
      {confirming && <ConfirmDialog kind={confirming} onCancel={closeDialog} onConfirm={start} pending={pending} />}
    </section>
  );
}

export default PastMatchSync;
