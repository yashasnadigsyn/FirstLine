import { useState, useEffect, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import ChatBubble from './ChatBubble';
import ChatWindow from './ChatWindow';
import { chatWidgetStyles } from './styles';
import { ServerEvents } from '@firstline/shared';
import type { ChatWidgetProps, WidgetMessage, WidgetSession } from './types';

export default function ChatWidget({
  apiBaseUrl = '',
  socketUrl,
  customerId = null,
  customerName = null,
}: ChatWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<WidgetMessage[]>([]);
  const [session, setSession] = useState<WidgetSession | null>(null);
  const [isAiTyping, setIsAiTyping] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState<string | null>(null);
  const [agentName, setAgentName] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stylesInjectedRef = useRef(false);
  const socketRef = useRef<Socket | null>(null);
  const streamBufferRef = useRef<string>('');

  useEffect(() => {
    if (!stylesInjectedRef.current) {
      const styleEl = document.createElement('style');
      styleEl.textContent = chatWidgetStyles;
      document.head.appendChild(styleEl);
      stylesInjectedRef.current = true;
    }
  }, []);

  const fetchApi = useCallback(async (path: string, options?: RequestInit) => {
    const baseUrl = apiBaseUrl || '';
    const res = await fetch(`${baseUrl}${path}`, {
      headers: { 'Content-Type': 'application/json', ...options?.headers },
      ...options,
    });
    if (!res.ok) {
      let body: any;
      try {
        body = await res.json();
      } catch {
        body = { detail: res.statusText };
      }
      const message = Array.isArray(body.detail)
        ? body.detail.map((d: any) => d.msg || JSON.stringify(d)).join(', ')
        : (body.detail || `Request failed: ${res.status}`);
      throw new Error(message);
    }
    return res.json();
  }, [apiBaseUrl]);

  const uploadFile = useCallback(async (file: File) => {
    const baseUrl = apiBaseUrl || '';
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${baseUrl}/api/upload`, { method: 'POST', body: formData });
    if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
    return res.json();
  }, [apiBaseUrl]);

  const handleOpen = useCallback(() => {
    setIsOpen(true);
  }, []);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    setIsConnected(false);
    setSession(null);
    setMessages([]);
    setStreamingMessage(null);
    setIsAiTyping(false);
    setAgentName(null);
    streamBufferRef.current = '';
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;

    const initChat = async () => {
      setError(null);

      try {
        const body: Record<string, unknown> = { channel: 'web' };
        if (customerId) body['customer_id'] = customerId;
        const sessionData = await fetchApi('/api/chat/sessions', {
          method: 'POST',
          body: JSON.stringify(body),
        });

        if (cancelled) return;
        setSession(sessionData);

        const existingMessages = await fetchApi(`/api/chat/sessions/${sessionData.id}`);
        if (cancelled) return;
        if (existingMessages.messages) {
          setMessages(existingMessages.messages);
        }

        const baseUrl = socketUrl || window.location.origin;
        console.log('[ChatWidget] Connecting socket to:', baseUrl);
        const socket = io(baseUrl, {
          path: '/socket.io',
          transports: ['polling', 'websocket'],
          reconnection: true,
          reconnectionAttempts: 10,
          reconnectionDelay: 1000,
        });

        socketRef.current = socket;

        socket.on('connect', () => {
          if (cancelled) return;
          console.log('[ChatWidget] Socket connected, sid:', socket.id);
          setIsConnected(true);
          socket.emit('chat:join', {
            session_id: sessionData.id,
            customer_id: customerId || null,
            customer_name: customerName || 'Customer',
          });
        });

        socket.on(ServerEvents.CHAT_JOINED, (data: { session_id: string; status: string }) => {
          console.log('[ChatWidget] Received chat:joined, session:', data.session_id, 'status:', data.status);
          if (data.session_id === sessionData.id) {
            setSession(prev => prev ? { ...prev, status: data.status } : prev);
          }
        });

        socket.on('disconnect', (reason) => {
          console.log('[ChatWidget] Socket disconnected:', reason);
          setIsConnected(false);
          setIsAiTyping(false);
          setStreamingMessage(null);
          streamBufferRef.current = '';
        });

        socket.on(ServerEvents.CHAT_RESPONSE, (data: { session_id: string; token: string }) => {
          if (data.session_id === sessionData.id) {
            streamBufferRef.current += data.token;
            setStreamingMessage(streamBufferRef.current);
          }
        });

        socket.on(ServerEvents.CHAT_RESPONSE_END, (data: { session_id: string; message: WidgetMessage; agent: string; intent: string; confidence: number }) => {
          console.log('[ChatWidget] Received chat:response_end, session:', data.session_id, 'expected:', sessionData.id);
          if (data.session_id === sessionData.id) {
            setStreamingMessage(null);
            streamBufferRef.current = '';
            setIsAiTyping(false);
            setMessages(prev => [...prev, data.message]);
          }
        });

        socket.on(ServerEvents.CHAT_AGENT_INFO, (data: { session_id: string; agent: string; intent: string; confidence: number }) => {
          console.log('[ChatWidget] Received chat:agent_info, agent:', data.agent);
          if (data.session_id === sessionData.id) {
            setAgentName(data.agent === 'router' ? 'FirstLine' : data.agent === 'catalog' ? 'Catalog Agent' : data.agent);
            setIsAiTyping(true);
          }
        });

        socket.on(ServerEvents.CHAT_SESSION_UPDATE, (data: { session_id: string; status?: string; current_agent?: string; is_ai_handled?: boolean }) => {
          if (data.session_id === sessionData.id) {
            setSession(prev => prev ? { ...prev, ...data } : prev);
          }
        });

        socket.on(ServerEvents.CHAT_REQUEST_PHOTO, (data: { session_id: string; message: string }) => {
          if (data.session_id === sessionData.id) {
            setMessages(prev => [...prev, {
              id: `photo-request-${Date.now()}`,
              session_id: sessionData.id,
              sender_type: 'ai',
              sender_name: 'FirstLine',
              content: data.message,
              content_type: 'text',
              created_at: new Date().toISOString(),
              is_internal: false,
            }]);
          }
        });

        socket.connect();
      } catch (err) {
        if (!cancelled) {
          setError('Failed to initialize chat. Please try again.');
        }
      }
    };

    initChat();

    return () => {
      cancelled = true;
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [isOpen]);

  const handleSendMessage = useCallback((content: string) => {
    if (!session || !content.trim() || !socketRef.current?.connected) return;

    const tempId = `temp-${Date.now()}`;
    const customerMsg: WidgetMessage = {
      id: tempId,
      session_id: session.id,
      sender_type: 'customer',
      sender_name: customerName || 'You',
      content,
      content_type: 'text',
      created_at: new Date().toISOString(),
      is_internal: false,
    };

    setMessages(prev => [...prev, customerMsg]);
    setIsAiTyping(true);
    streamBufferRef.current = '';
    setStreamingMessage(null);
    setAgentName(null);

    console.log('[ChatWidget] Sending message to session:', session.id, 'connected:', socketRef.current?.connected);
    socketRef.current.emit('chat:message', {
      session_id: session.id,
      content,
      content_type: 'text',
      customer_id: customerId || null,
      customer_name: customerName || 'Customer',
    });
  }, [session, customerId, customerName]);

  const handlePhotoUpload = useCallback(async (file: File) => {
    if (!session) return;

    try {
      const result = await uploadFile(file);

      const customerMsg: WidgetMessage = {
        id: `photo-${Date.now()}`,
        session_id: session.id,
        sender_type: 'customer',
        sender_name: customerName || 'You',
        content: `Sent a photo: ${file.name}`,
        content_type: 'image',
        attachments: [{ url: result.url, type: result.content_type, filename: result.filename }],
        created_at: new Date().toISOString(),
        is_internal: false,
      };

      setMessages(prev => [...prev, customerMsg]);

      socketRef.current?.emit('chat:photo', {
        session_id: session.id,
        file_url: result.url,
        filename: result.filename,
        content_type: result.content_type,
        customer_id: customerId || null,
        customer_name: customerName || 'Customer',
      });
    } catch (err) {
      setError('Failed to upload photo. Please try again.');
    }
  }, [session, customerId, customerName, uploadFile]);

  const handleTyping = useCallback((isTyping: boolean) => {
    if (session && socketRef.current?.connected) {
      socketRef.current.emit('chat:typing', {
        session_id: session.id,
        is_typing: isTyping,
      });
    }
  }, [session]);

  return (
    <div className="flw-root">
      {isOpen && (
        <ChatWindow
          messages={messages}
          isAiTyping={isAiTyping}
          streamingMessage={streamingMessage}
          agentName={agentName}
          onSendMessage={handleSendMessage}
          onPhotoUpload={handlePhotoUpload}
          onClose={handleClose}
          isConnected={isConnected}
          error={error}
          onTyping={handleTyping}
          apiBaseUrl={apiBaseUrl}
        />
      )}
      <ChatBubble isOpen={isOpen} onClick={handleOpen} />
    </div>
  );
}