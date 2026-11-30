// ------------------------------------------------------------------------------------------
// Exibe uma publicação do fórum com autor, avaliação e ações de interação.
// ------------------------------------------------------------------------------------------

import { useState } from "react";
import CountryFlag from "../common/CountryFlag.jsx";

const MAX_RATING = 5;

// Converte a avaliação em estrelas preenchidas e fornece um rótulo acessível.
function StarRating({ rating }) {
  const value = Math.min(MAX_RATING, Math.max(0, Number(rating) || 0));
  const label = `Avaliação ${value.toLocaleString("pt-BR")} de ${MAX_RATING} estrelas`;

  return (
    <span className="forum-rating" role="img" aria-label={label}>
      {Array.from({ length: MAX_RATING }, (_, index) => {
        const fill = Math.min(1, Math.max(0, value - index));
        return (
          <span className="forum-star" key={index} aria-hidden="true" style={{ "--fill": `${fill * 100}%` }}>
            ★
          </span>
        );
      })}
    </span>
  );
}

// Renderiza o conteúdo de uma publicação e controla suas ações locais.
function ForumThread({ thread, onLike, onReport, onReply, onToggleCollapse, isCollapsed, hasReplies }) {
  const [liked, setLiked] = useState(false);
  const [reported, setReported] = useState(false);
  const { number, title, text, publishedAt, user, likes = 0 } = thread;

  // Alterna a curtida local e notifica o componente consumidor.
  function handleLike() {
    setLiked((current) => !current);
    onLike?.(thread);
  }

  // Marca a publicação como denunciada e notifica o componente consumidor.
  function handleReport() {
    setReported(true);
    onReport?.(thread);
  }

  // Alterna o colapso das respostas filhas.
  function handleToggleCollapse() {
    onToggleCollapse?.(number);
  }

  return (
    <article className="forum-thread">
      <header className="forum-header">
        {title ? (
          <h3 className="forum-title">{title}</h3>
        ) : (
          <button
            className={`forum-number-button ${isCollapsed ? "collapsed" : ""}`}
            type="button"
            onClick={handleToggleCollapse}
            title={hasReplies ? (isCollapsed ? "Expandir respostas" : "Colapsar respostas") : "Sem respostas"}
            disabled={!hasReplies}
          >
            #{number} {hasReplies && <span className="collapse-indicator">{isCollapsed ? "▶" : "▼"}</span>}
          </button>
        )}
        <div className="forum-author-info">
          <div className="forum-author-name">
            <CountryFlag countryCode={user.countryCode} countryName={user.countryName} />
            <strong>{user.name}</strong>
          </div>
          <span className="forum-number">|</span>
          <StarRating rating={user.rating} />
        </div>
      </header>

      <div className="forum-body">
        <p className="forum-text">{text}</p>
        <footer className="forum-footer">
          <time dateTime={publishedAt}>
            {new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(
              new Date(publishedAt),
            )}
          </time>
          <div className="forum-actions">
            <button className="forum-button forum-button-reply" type="button" onClick={() => onReply?.(thread)}>
              ↩ Responder
            </button>
            <button
              className={`forum-button ${liked ? "forum-button-active" : ""}`}
              type="button"
              onClick={handleLike}
              aria-pressed={liked}
            >
              ♥ Curtir <span>{likes + (liked ? 1 : 0)}</span>
            </button>
            <button
              className="forum-button forum-button-report"
              type="button"
              onClick={handleReport}
              disabled={reported}
            >
              ⚑ {reported ? "Denunciado" : "Denunciar"}
            </button>
          </div>
        </footer>
      </div>
    </article>
  );
}

export default ForumThread;
