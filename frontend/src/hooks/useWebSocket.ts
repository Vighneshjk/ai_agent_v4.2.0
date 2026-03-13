'use client';

import { useEffect, useRef, useCallback } from 'react';
import { useJarvisStore } from '@/store/jarvisStore';

const WS_URL =
  process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8000';

type WSMessage =
  | { type: 'connected'; session_id: string; message: string }
  | { type: 'start'; message_id: string; session_id: string }
  | { type: 'token'; token: string; message_id: string }
  | { type: 'done'; message_id: string; full_response: string }
  | { type: 'error'; message: string; message_id?: string };

export function useWebSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<NodeJS.Timeout | null>(null);
  const currentMessageIdRef = useRef<string | null>(null);
  const onTokenCallbackRef = useRef<((token: string) => void) | null>(null);
  const onDoneCallbackRef = useRef<((fullResponse: string) => void) | null>(null);
  const onStartCallbackRef = useRef<((messageId: string) => void) | null>(null);

  const {
    sessionId,
    isConnected,
    connectionAttempts,
    setConnected,
    incrementConnectionAttempts,
    resetConnectionAttempts,
    setStatus,
  } = useJarvisStore();

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;
    if (connectionAttempts >= 5) {
      setStatus('error', 'Connection failed after 5 attempts');
      return;
    }

    console.log(`[WebSocket] Connecting to ${WS_URL}/ws/chat...`);

    try {
      const ws = new WebSocket(`${WS_URL}/ws/chat`);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('[WebSocket] Connected.');
        setConnected(true);
        resetConnectionAttempts();
      };

      ws.onmessage = (event: MessageEvent) => {
        try {
          const data: WSMessage = JSON.parse(event.data);

          switch (data.type) {
            case 'connected':
              console.log('[WebSocket] Handshake complete:', data.message);
              break;

            case 'start':
              currentMessageIdRef.current = data.message_id;
              onStartCallbackRef.current?.(data.message_id);
              break;

            case 'token':
              if (onTokenCallbackRef.current) {
                onTokenCallbackRef.current(data.token);
              }
              break;

            case 'done':
              currentMessageIdRef.current = null;
              onDoneCallbackRef.current?.(data.full_response);
              break;

            case 'error':
              console.error('[WebSocket] Error from server:', data.message);
              break;
          }
        } catch (err) {
          console.error('[WebSocket] Failed to parse message:', err);
        }
      };

      ws.onerror = (error) => {
        console.error('[WebSocket] Error:', error);
        setStatus('error', 'Connection error');
      };

      ws.onclose = (event) => {
        console.log(`[WebSocket] Closed: code=${event.code}, reason=${event.reason}`);
        setConnected(false);
        wsRef.current = null;

        // Auto-reconnect with exponential backoff
        if (event.code !== 1000) {
          incrementConnectionAttempts();
          const delay = Math.min(1000 * Math.pow(2, connectionAttempts), 30000);
          console.log(`[WebSocket] Reconnecting in ${delay}ms...`);
          reconnectTimerRef.current = setTimeout(connect, delay);
        }
      };
    } catch (err) {
      console.error('[WebSocket] Failed to create connection:', err);
      setStatus('error', 'Failed to connect');
    }
  }, [connectionAttempts, setConnected, resetConnectionAttempts, incrementConnectionAttempts, setStatus]);

  const disconnect = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
    }
    if (wsRef.current) {
      wsRef.current.close(1000, 'Client disconnecting');
      wsRef.current = null;
    }
    setConnected(false);
  }, [setConnected]);

  const sendMessage = useCallback(
    (
      message: string,
      options?: {
        onStart?: (messageId: string) => void;
        onToken?: (token: string) => void;
        onDone?: (fullResponse: string) => void;
        useTools?: boolean;
      }
    ): boolean => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        console.warn('[WebSocket] Not connected. Attempting reconnect...');
        connect();
        return false;
      }

      // Register callbacks
      onStartCallbackRef.current = options?.onStart || null;
      onTokenCallbackRef.current = options?.onToken || null;
      onDoneCallbackRef.current = options?.onDone || null;

      const payload = JSON.stringify({
        message,
        session_id: sessionId,
        use_tools: options?.useTools ?? true,
      });

      wsRef.current.send(payload);
      return true;
    },
    [sessionId, connect]
  );

  const isWebSocketReady = useCallback(() => {
    return wsRef.current?.readyState === WebSocket.OPEN;
  }, []);

  // Connect on mount
  useEffect(() => {
    connect();
    return () => {
      disconnect();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    isConnected,
    sendMessage,
    connect,
    disconnect,
    isReady: isWebSocketReady,
  };
}
