'use client';

import { useCallback, useRef } from 'react';
import { useJarvisStore } from '@/store/jarvisStore';
import { useWebSocket } from './useWebSocket';
import { useVoice } from './useVoice';
import axios from 'axios';

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000';

export function useJarvis() {
  const {
    sessionId,
    isFirstMessage,
    addMessage,
    appendToMessage,
    updateMessage,
    setTyping,
    setOrbState,
    setStatus,
    setInputValue,
    setFirstMessage,
    messages,
    inputValue,
  } = useJarvisStore();

  const { sendMessage: wsSend, isConnected, isReady } = useWebSocket();
  const { toggleRecording, playTTSAudio, isRecording } = useVoice();
  const currentAssistantMessageIdRef = useRef<string | null>(null);

  // ── Send Message via WebSocket ────────────────────
  const sendMessage = useCallback(
    async (text?: string) => {
      const messageText = (text || inputValue).trim();
      if (!messageText) return;

      setInputValue('');

      // Add user message to chat
      addMessage({ role: 'user', content: messageText });

      // Add empty assistant message for streaming
      const assistantId = addMessage({
        role: 'assistant',
        content: '',
        isStreaming: true,
      });
      currentAssistantMessageIdRef.current = assistantId;

      setTyping(true);
      setOrbState('thinking');
      setStatus('thinking');

      const wasFirst = isFirstMessage;
      if (isFirstMessage) setFirstMessage(false);

      // Try WebSocket first
      if (isReady()) {
        const sent = wsSend(messageText, {
          onStart: () => {
            setTyping(false);
          },
          onToken: (token: string) => {
            appendToMessage(assistantId, token);
          },
          onDone: async (fullResponse: string) => {
            updateMessage(assistantId, { isStreaming: false });
            currentAssistantMessageIdRef.current = null;
            setOrbState('idle');
            setStatus('online');

            // Play TTS (non-blocking)
            if (fullResponse) {
              playTTSAudio(fullResponse).catch(console.error);
            }
          },
          useTools: true,
        });

        if (sent) return;
      }

      // Fallback: REST API with SSE streaming
      try {
        const response = await fetch(`${BACKEND_URL}/chat/stream`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: messageText,
            session_id: sessionId,
            stream: true,
            use_tools: true,
          }),
        });

        if (!response.ok || !response.body) {
          throw new Error(`HTTP ${response.status}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let fullText = '';
        setTyping(false);

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = line.slice(6);
              if (data === '[START]' || data === '[DONE]') continue;
              if (data.startsWith('[ERROR')) {
                updateMessage(assistantId, {
                  content: data,
                  isStreaming: false,
                });
                break;
              }
              const token = data.replace(/\\n/g, '\n');
              fullText += token;
              appendToMessage(assistantId, token);
            }
          }
        }

        updateMessage(assistantId, { isStreaming: false });
        setOrbState('idle');
        setStatus('online');

        if (fullText) {
          playTTSAudio(fullText).catch(console.error);
        }
      } catch (error) {
        console.error('[Jarvis] REST fallback error:', error);

        // Final fallback: plain POST
        try {
          const resp = await axios.post(`${BACKEND_URL}/chat`, {
            message: messageText,
            session_id: sessionId,
            use_tools: true,
          });
          const responseText = resp.data?.response || "I'm experiencing technical difficulties, Sir.";
          updateMessage(assistantId, {
            content: responseText,
            isStreaming: false,
          });
          setOrbState('idle');
          setStatus('online');
          playTTSAudio(responseText).catch(console.error);
        } catch (finalError) {
          updateMessage(assistantId, {
            content: "I'm unable to process your request at this time, Sir. Please check your connection.",
            isStreaming: false,
          });
          setOrbState('error');
          setStatus('error');
        }
      } finally {
        setTyping(false);
      }
    },
    [
      inputValue,
      sessionId,
      isFirstMessage,
      isReady,
      wsSend,
      addMessage,
      appendToMessage,
      updateMessage,
      setTyping,
      setOrbState,
      setStatus,
      setInputValue,
      setFirstMessage,
      playTTSAudio,
    ]
  );

  // ── Handle Voice Input ────────────────────────────
  const handleVoiceInput = useCallback(async () => {
    await toggleRecording(sessionId, async (transcribedText) => {
      if (transcribedText) {
        setInputValue(transcribedText);
        // Auto-submit transcribed text
        setTimeout(() => {
          sendMessage(transcribedText);
        }, 300);
      }
    });
  }, [sessionId, toggleRecording, sendMessage, setInputValue]);

  // ── Handle Key Press ──────────────────────────────
  const handleKeyPress = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    },
    [sendMessage]
  );

  // ── Reset Session ─────────────────────────────────
  const resetSession = useCallback(async () => {
    try {
      await axios.post(`${BACKEND_URL}/chat/reset`, {
        session_id: sessionId,
      });
      useJarvisStore.getState().clearMessages();
      setFirstMessage(true);
      console.log('[Jarvis] Session reset');
    } catch (error) {
      console.error('[Jarvis] Reset failed:', error);
    }
  }, [sessionId, setFirstMessage]);

  return {
    messages,
    inputValue,
    isConnected,
    isRecording,
    sessionId,
    sendMessage,
    handleVoiceInput,
    handleKeyPress,
    resetSession,
    setInputValue,
  };
}
