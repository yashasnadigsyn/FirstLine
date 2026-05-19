interface ChatBubbleProps {
  isOpen: boolean;
  onClick: () => void;
  unreadCount?: number;
}

export default function ChatBubble({ isOpen, onClick, unreadCount = 0 }: ChatBubbleProps) {
  if (isOpen) return null;

  return (
    <button className="flw-bubble" onClick={onClick} aria-label="Open chat">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
      {unreadCount > 0 && (
        <span className="flw-bubble-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
      )}
    </button>
  );
}