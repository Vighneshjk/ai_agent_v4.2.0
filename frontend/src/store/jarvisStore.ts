import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';

// ─────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────
export type OrbState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error';
export type StatusType = 'online' | 'thinking' | 'listening' | 'speaking' | 'error' | 'offline';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  isStreaming?: boolean;
  audioUrl?: string;
}

export interface JarvisState {
  // Session
  sessionId: string;
  isBooted: boolean;
  isFirstMessage: boolean;

  // UI State
  orbState: OrbState;
  status: StatusType;
  statusText: string;

  // Chat
  messages: Message[];
  isTyping: boolean;
  inputValue: string;

  // Voice
  isRecording: boolean;
  isPlayingAudio: boolean;
  micAmplitude: number;
  isMicAvailable: boolean;

  // WebSocket
  isConnected: boolean;
  connectionAttempts: number;

  // Actions
  setBooted: (booted: boolean) => void;
  setOrbState: (state: OrbState) => void;
  setStatus: (status: StatusType, text?: string) => void;
  addMessage: (message: Omit<Message, 'id' | 'timestamp'>) => string;
  updateMessage: (id: string, updates: Partial<Message>) => void;
  appendToMessage: (id: string, token: string) => void;
  setTyping: (typing: boolean) => void;
  setInputValue: (value: string) => void;
  setRecording: (recording: boolean) => void;
  setPlayingAudio: (playing: boolean) => void;
  setMicAmplitude: (amplitude: number) => void;
  setConnected: (connected: boolean) => void;
  incrementConnectionAttempts: () => void;
  resetConnectionAttempts: () => void;
  clearMessages: () => void;
  setFirstMessage: (isFirst: boolean) => void;
}

// ─────────────────────────────────────────────────
// Generate unique IDs
// ─────────────────────────────────────────────────
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

function generateSessionId(): string {
  return `session-${generateId()}`;
}

// ─────────────────────────────────────────────────
// Zustand Store
// ─────────────────────────────────────────────────
export const useJarvisStore = create<JarvisState>()(
  immer((set) => ({
    // Initial state
    sessionId: generateSessionId(),
    isBooted: false,
    isFirstMessage: true,

    orbState: 'idle',
    status: 'offline',
    statusText: 'Initializing...',

    messages: [],
    isTyping: false,
    inputValue: '',

    isRecording: false,
    isPlayingAudio: false,
    micAmplitude: 0,
    isMicAvailable: false,

    isConnected: false,
    connectionAttempts: 0,

    // ─── Actions ───────────────────────────────────

    setBooted: (booted) =>
      set((state) => {
        state.isBooted = booted;
        if (booted) {
          state.status = 'online';
          state.statusText = 'All Systems Online';
          state.orbState = 'idle';
        }
      }),

    setOrbState: (orbState) =>
      set((state) => {
        state.orbState = orbState;
      }),

    setStatus: (status, text) =>
      set((state) => {
        state.status = status;
        if (text) {
          state.statusText = text;
        } else {
          const defaults: Record<StatusType, string> = {
            online: 'All Systems Online',
            thinking: 'Processing...',
            listening: 'Listening...',
            speaking: 'Speaking...',
            error: 'Error Detected',
            offline: 'Offline',
          };
          state.statusText = defaults[status];
        }
      }),

    addMessage: (message) => {
      const id = generateId();
      set((state) => {
        state.messages.push({
          ...message,
          id,
          timestamp: new Date(),
        });
      });
      return id;
    },

    updateMessage: (id, updates) =>
      set((state) => {
        const idx = state.messages.findIndex((m) => m.id === id);
        if (idx !== -1) {
          Object.assign(state.messages[idx], updates);
        }
      }),

    appendToMessage: (id, token) =>
      set((state) => {
        const idx = state.messages.findIndex((m) => m.id === id);
        if (idx !== -1) {
          state.messages[idx].content += token;
        }
      }),

    setTyping: (typing) =>
      set((state) => {
        state.isTyping = typing;
      }),

    setInputValue: (value) =>
      set((state) => {
        state.inputValue = value;
      }),

    setRecording: (recording) =>
      set((state) => {
        state.isRecording = recording;
        if (recording) {
          state.orbState = 'listening';
          state.status = 'listening';
          state.statusText = 'Listening...';
        } else if (state.orbState === 'listening') {
          state.orbState = 'thinking';
          state.status = 'thinking';
          state.statusText = 'Processing...';
        }
      }),

    setPlayingAudio: (playing) =>
      set((state) => {
        state.isPlayingAudio = playing;
        if (playing) {
          state.orbState = 'speaking';
          state.status = 'speaking';
          state.statusText = 'Speaking...';
        } else {
          state.orbState = 'idle';
          state.status = 'online';
          state.statusText = 'All Systems Online';
        }
      }),

    setMicAmplitude: (amplitude) =>
      set((state) => {
        state.micAmplitude = amplitude;
      }),

    setConnected: (connected) =>
      set((state) => {
        state.isConnected = connected;
        if (connected) {
          state.status = 'online';
          state.statusText = 'All Systems Online';
        }
      }),

    incrementConnectionAttempts: () =>
      set((state) => {
        state.connectionAttempts += 1;
      }),

    resetConnectionAttempts: () =>
      set((state) => {
        state.connectionAttempts = 0;
      }),

    clearMessages: () =>
      set((state) => {
        state.messages = [];
        state.isFirstMessage = true;
      }),

    setFirstMessage: (isFirst) =>
      set((state) => {
        state.isFirstMessage = isFirst;
      }),
  }))
);
