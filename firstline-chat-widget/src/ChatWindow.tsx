import MessageList from './MessageList';
import MessageInput from './MessageInput';
import type { WidgetMessage } from './types';

interface ChatWindowProps {
  messages: WidgetMessage[];
  isAiTyping: boolean;
  streamingMessage: string | null;
  agentName: string | null;
  onSendMessage: (content: string) => void;
  onPhotoUpload: (file: File) => void;
  onClose: () => void;
  isConnected: boolean;
  error: string | null;
  onTyping: (isTyping: boolean) => void;
  apiBaseUrl?: string;
}

export default function ChatWindow({
  messages,
  isAiTyping,
  streamingMessage,
  agentName,
  onSendMessage,
  onPhotoUpload,
  onClose,
  isConnected,
  error,
  onTyping,
  apiBaseUrl,
}: ChatWindowProps) {
  return (
    <div className="flw-window">
      <div className="flw-header">
        <div className="flw-header-title">
          <h3>FirstLine</h3>
          <span className="flw-header-subtitle">
            {isConnected ? 'Online' : 'Connecting...'}
          </span>
        </div>
        <button className="flw-header-close" onClick={onClose} aria-label="Close chat">
          ✕
        </button>
      </div>

      {error && <div className="flw-error">{error}</div>}

      <MessageList
        messages={messages}
        isAiTyping={isAiTyping}
        streamingMessage={streamingMessage}
        agentName={agentName}
        apiBaseUrl={apiBaseUrl}
      />

      <MessageInput
        onSend={onSendMessage}
        onPhotoUpload={onPhotoUpload}
        disabled={!isConnected || isAiTyping}
        onTyping={onTyping}
      />
    </div>
  );
}