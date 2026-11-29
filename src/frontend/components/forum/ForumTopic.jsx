import ForumThread from "./ForumThread.jsx";

function ForumBranch({ thread, onLike, onReport, onReply }) {
  const replies = thread.replies ?? [];

  return (
    <li className="forum-node">
      <ForumThread thread={thread} onLike={onLike} onReport={onReport} onReply={onReply} />
      {replies.length > 0 && (
        <ol className="forum-replies">
          {replies.map((reply) => (
            <ForumBranch key={reply.number} thread={reply} onLike={onLike} onReport={onReport} onReply={onReply} />
          ))}
        </ol>
      )}
    </li>
  );
}

function ForumTopic({ topic, replies = [], onLike, onReport, onReply }) {
  return (
    <ol className="forum-topic">
      <ForumBranch thread={{ ...topic, replies }} onLike={onLike} onReport={onReport} onReply={onReply} />
    </ol>
  );
}

export default ForumTopic;
