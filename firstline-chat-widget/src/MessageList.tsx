import { useEffect, useRef } from 'react';
import type { WidgetMessage } from './types';

interface MessageListProps {
  messages: WidgetMessage[];
  isAiTyping: boolean;
  streamingMessage: string | null;
  agentName: string | null;
  apiBaseUrl?: string;
}

function getAttachmentUrl(url: string, apiBaseUrl?: string): string {
  if (url.startsWith('http')) return url;
  const base = apiBaseUrl || '';
  return `${base}${url}`;
}

export default function MessageList({ messages, isAiTyping, streamingMessage, agentName, apiBaseUrl }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingMessage, isAiTyping]);

  const formatTime = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const getSenderLabel = (msg: WidgetMessage) => {
    if (msg.sender_type === 'customer') return 'You';
    if (msg.sender_type === 'owner') return msg.sender_name || 'Owner';
    if (msg.sender_type === 'system') return 'System';
    return msg.sender_name || 'FirstLine';
  };

  const getMessageClass = (senderType: string) => {
    switch (senderType) {
      case 'customer': return 'flw-message flw-message-customer';
      case 'owner': return 'flw-message flw-message-owner';
      case 'system': return 'flw-message flw-message-system';
      default: return 'flw-message flw-message-ai';
    }
  };

  return (
    <div className="flw-messages">
      {messages.length === 0 && !isAiTyping && (
        <div className="flw-welcome">
          <h4>Welcome to FirstLine</h4>
          <p>We're here to help! Ask about our rooms, bookings, or any other questions.</p>
        </div>
      )}

      {messages.map((msg) => (
        <div key={msg.id} className={getMessageClass(msg.sender_type)}>
          {msg.sender_type !== 'customer' && (
            <span className="flw-message-sender">{getSenderLabel(msg)}</span>
          )}
          <div className="flw-message-bubble">
            {msg.content_type === 'image' && msg.attachments?.map((att, i) => (
              <img key={i} src={getAttachmentUrl(att.url, apiBaseUrl)} alt={att.filename} className="flw-message-image" />
            ))}
            {msg.content}
          </div>
          <span className="flw-message-time">{formatTime(msg.created_at)}</span>
        </div>
      ))}

      {streamingMessage && (
        <div className="flw-message flw-message-ai">
          {agentName && <span className="flw-message-sender">{agentName}</span>}
          <div className="flw-message-bubble">{streamingMessage}</div>
        </div>
      )}

      {isAiTyping && !streamingMessage && (
        <div className="flw-typing">
          <div className="flw-typing-dot" />
          <div className="flw-typing-dot" />
          <div className="flw-typing-dot" />
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}