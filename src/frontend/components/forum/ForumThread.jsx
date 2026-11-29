import { useState } from "react";
import CountryFlag from "../common/CountryFlag.jsx";

const MAX_RATING = 5;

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

function ForumThread({ thread, onLike, onReport, onReply }) {
  const [liked, setLiked] = useState(false);
  const [reported, setReported] = useState(false);
  const { number, title, text, publishedAt, user, likes = 0 } = thread;

  function handleLike() {
    setLiked((current) => !current);
    onLike?.(thread);
  }

  function handleReport() {
    setReported(true);
    onReport?.(thread);
  }

  return (
    <article className="forum-thread">
      <header className="forum-header">
        {title ? (
          <h3 className="forum-title">{title}</h3>
        ) : (
          <span className="forum-number">#{number}</span>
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
