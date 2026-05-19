import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { SocketEvents } from '@firstline/shared';

interface UseSocketOptions {
  url?: string;
  onConnect?: () => void;
  onDisconnect?: () => void;
}

export function useSocket(options: UseSocketOptions = {}) {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  const connect = useCallback((serverUrl?: string) => {
    const baseUrl = serverUrl || options.url || window.location.origin;

    if (socketRef.current) {
      socketRef.current.disconnect();
    }

    const socket = io(baseUrl, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    socket.on('connect', () => {
      setIsConnected(true);
      options.onConnect?.();
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
      options.onDisconnect?.();
    });

    socketRef.current = socket;
    return socket;
  }, [options.url, options.onConnect, options.onDisconnect]);

  const disconnect = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
      setIsConnected(false);
    }
  }, []);

  const emit = useCallback((event: string, data: unknown) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit(event, data);
    }
  }, []);

  const on = useCallback((event: string, handler: (...args: unknown[]) => void) => {
    socketRef.current?.on(event, handler as never);
  }, []);

  const off = useCallback((event: string, handler?: (...args: unknown[]) => void) => {
    if (handler) {
      socketRef.current?.off(event, handler as never);
    } else {
      socketRef.current?.off(event);
    }
  }, []);

  const joinSession = useCallback((sessionId: string, customerId?: string | null, customerName?: string | null) => {
    emit(SocketEvents.CHAT_JOIN, {
      session_id: sessionId,
      customer_id: customerId || null,
      customer_name: customerName || 'Customer',
    });
  }, [emit]);

  const sendMessage = useCallback((sessionId: string, content: string, customerId?: string | null, customerName?: string | null) => {
    emit(SocketEvents.CHAT_MESSAGE, {
      session_id: sessionId,
      content,
      content_type: 'text',
      customer_id: customerId || null,
      customer_name: customerName || 'Customer',
    });
  }, [emit]);

  const sendTyping = useCallback((sessionId: string, isTyping: boolean) => {
    emit(SocketEvents.CHAT_TYPING, {
      session_id: sessionId,
      is_typing: isTyping,
    });
  }, [emit]);

  const sendPhoto = useCallback((sessionId: string, fileUrl: string, filename: string, contentType: string, customerId?: string | null, customerName?: string | null) => {
    emit(SocketEvents.CHAT_PHOTO, {
      session_id: sessionId,
      file_url: fileUrl,
      filename,
      content_type: contentType,
      customer_id: customerId || null,
      customer_name: customerName || 'Customer',
    });
  }, [emit]);

  useEffect(() => {
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, []);

  return {
    socket: socketRef.current,
    isConnected,
    connect,
    disconnect,
    emit,
    on,
    off,
    joinSession,
    sendMessage,
    sendTyping,
    sendPhoto,
  };
}