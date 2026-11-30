// ------------------------------------------------------------------------------------------
// Apresenta um tópico do fórum e suas respostas em formato de conversa encadeada.
// ------------------------------------------------------------------------------------------

import { useState } from "react";
import ForumThread from "./ForumThread.jsx";

// Renderiza recursivamente uma publicação e suas respostas encadeadas.
function ForumBranch({ thread, onLike, onReport, onReply, collapsedThreads, onToggleCollapse }) {
  const replies = thread.replies ?? [];
  const isCollapsed = collapsedThreads.has(thread.number);

  return (
    <li className="forum-node">
      <ForumThread
        thread={thread}
        onLike={onLike}
        onReport={onReport}
        onReply={onReply}
        onToggleCollapse={onToggleCollapse}
        isCollapsed={isCollapsed}
        hasReplies={replies.length > 0}
      />
      {replies.length > 0 && !isCollapsed && (
        <ol className="forum-replies">
          {replies.map((reply) => (
            <ForumBranch
              key={reply.number}
              thread={reply}
              onLike={onLike}
              onReport={onReport}
              onReply={onReply}
              collapsedThreads={collapsedThreads}
              onToggleCollapse={onToggleCollapse}
            />
          ))}
        </ol>
      )}
    </li>
  );
}

// Cria a raiz da conversa e encaminha as ações para todas as respostas.
function ForumTopic({ topic, replies = [], onLike, onReport, onReply }) {
  const [collapsedThreads, setCollapsedThreads] = useState(new Set());

  function handleToggleCollapse(threadNumber) {
    setCollapsedThreads((current) => {
      const updated = new Set(current);
      if (updated.has(threadNumber)) {
        updated.delete(threadNumber);
      } else {
        updated.add(threadNumber);
      }
      return updated;
    });
  }

  return (
    <ol className="forum-topic">
      <ForumBranch
        thread={{ ...topic, replies }}
        onLike={onLike}
        onReport={onReport}
        onReply={onReply}
        collapsedThreads={collapsedThreads}
        onToggleCollapse={handleToggleCollapse}
      />
    </ol>
  );
}

export default ForumTopic;
