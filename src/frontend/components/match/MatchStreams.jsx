import { useState } from "react";

const PLATFORM_NAMES = {
  twitch: "Twitch",
  youtube: "YouTube",
  kick: "Kick",
};

function PlatformIcon({ platform }) {
  if (platform === "twitch") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 2h18v13l-5 5h-4l-3 3H7v-3H3V5L4 2Zm2 2v13h4v3l3-3h4l3-3V4H6Zm5 3h2v6h-2V7Zm5 0h2v6h-2V7Z" />
      </svg>
    );
  }
  if (platform === "youtube") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M21.6 7.2a2.8 2.8 0 0 0-2-2C17.9 4.7 12 4.7 12 4.7s-5.9 0-7.6.5a2.8 2.8 0 0 0-2 2A29 29 0 0 0 2 12a29 29 0 0 0 .4 4.8 2.8 2.8 0 0 0 2 2c1.7.5 7.6.5 7.6.5s5.9 0 7.6-.5a2.8 2.8 0 0 0 2-2A29 29 0 0 0 22 12a29 29 0 0 0-.4-4.8ZM10 15.3V8.7l5.7 3.3-5.7 3.3Z" />
      </svg>
    );
  }
  return <span aria-hidden="true">{platform.slice(0, 1).toUpperCase()}</span>;
}

function MatchStreams({ streams = [] }) {
  const [selectedId, setSelectedId] = useState(null);
  const selected = streams.find((stream) => stream.id === selectedId);
  let embedUrl;

  if (selected) {
    const url = new URL(selected.embedUrl);
    if (selected.platform === "twitch" && typeof window !== "undefined") {
      url.searchParams.set("parent", window.location.hostname);
    }
    embedUrl = url.toString();
  }

  return (
    <section className="match-streams" aria-label="Transmissões da partida">
      {!selected && <h2 className="eyebrow">TRANSMISSÕES</h2>}
      {selected && (
        <div
          className={`match-streams-screen${selected.platform === "twitch" ? " match-streams-screen-twitch" : ""}`}
          role={selected.platform === "twitch" ? "region" : undefined}
          aria-label={selected.platform === "twitch" ? "Player da Twitch" : undefined}
          tabIndex={selected.platform === "twitch" ? 0 : undefined}
        >
          <iframe
            src={embedUrl}
            title={`Transmissão de ${selected.name} na ${PLATFORM_NAMES[selected.platform] ?? selected.platform}`}
            loading="lazy"
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
          />
        </div>
      )}
      {streams.length === 0 && (
        <p className="match-streams-empty">Nenhuma transmissão disponível para esta partida.</p>
      )}
      {selected?.platform === "twitch" && (
        <p className="match-streams-scroll-hint">Em telas pequenas, deslize para ver o player completo.</p>
      )}
      {streams.length > 0 && (
        <div className="match-streams-list" role="group" aria-label="Selecionar transmissão">
          {streams.map((stream) => {
            const platformName = PLATFORM_NAMES[stream.platform] ?? stream.platform;
            return (
              <button
                className={`match-stream-button${selected?.id === stream.id ? " match-stream-button-active" : ""}`}
                type="button"
                key={stream.id}
                aria-label={`${platformName}: ${stream.name}`}
                aria-pressed={selected?.id === stream.id}
                onClick={() => setSelectedId(stream.id)}
              >
                <span className="match-stream-platform" data-platform={stream.platform}>
                  <PlatformIcon platform={stream.platform} />
                </span>
                {stream.name}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default MatchStreams;
