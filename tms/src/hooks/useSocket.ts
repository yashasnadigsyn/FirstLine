import { useEffect, useRef, useState, useCallback } from "react";
import { io, Socket } from "socket.io-client";
import { ServerEvents, SocketEvents } from "@firstline/shared";

const SOCKET_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export function useSocket() {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const socket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
      autoConnect: true,
    });

    socket.on("connect", () => setIsConnected(true));
    socket.on("disconnect", () => setIsConnected(false));

    socketRef.current = socket;

    return () => {
      socket.disconnect();
    };
  }, []);

  const on = useCallback(
    (event: keyof typeof ServerEvents, handler: (...args: unknown[]) => void) => {
      const eventName = ServerEvents[event];
      socketRef.current?.on(eventName, handler);
      return () => {
        socketRef.current?.off(eventName, handler);
      };
    },
    [],
  );

  const emit = useCallback(
    (event: keyof typeof SocketEvents, ...args: unknown[]) => {
      socketRef.current?.emit(SocketEvents[event], ...args);
    },
    [],
  );

  const joinTmsRoom = useCallback(() => {
    socketRef.current?.emit(SocketEvents.TMS_JOIN);
  }, []);

  return { isConnected, on, emit, joinTmsRoom, socket: socketRef.current };
}
