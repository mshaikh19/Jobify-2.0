import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

export function useNotificationSocket(token) {
  const socketRef = useRef(null);
  const [isConnected, setIsConnected] = useState(false);
  const [lastNotification, setLastNotification] = useState(null);

  const connect = useCallback(() => {
    if (socketRef.current?.connected) return;
    
    const newSocket = io(`${SOCKET_URL}/socket.io`, {
      transports: ['websocket', 'polling'],
      auth: { token },
      autoConnect: true,
    });

    newSocket.on('connect', () => {
      console.log('Notification socket connected');
      setIsConnected(true);
    });

    newSocket.on('disconnect', (reason) => {
      console.log('Notification socket disconnected:', reason);
      setIsConnected(false);
    });

    newSocket.on('notification', (data) => {
      console.log('Real-time notification received:', data);
      setLastNotification(data);
    });

    newSocket.on('connect_error', (err) => {
      console.error('Notification socket connection error:', err);
      setIsConnected(false);
    });

    socketRef.current = newSocket;
  }, [token]);

  const disconnect = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
      setIsConnected(false);
    }
  }, []);

  // Auto-connect when token changes
  useEffect(() => {
    if (token) {
      connect();
    } else {
      disconnect();
    }
    return () => disconnect();
  }, [token, connect, disconnect]);

  return { isConnected, lastNotification, connect, disconnect };
}