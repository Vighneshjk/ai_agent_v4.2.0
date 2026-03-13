'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useJarvisStore, Message } from '@/store/jarvisStore';

// ── Typewriter Hook ────────────────────────────────
function useTypewriter(text: string, isStreaming: boolean, speed = 25) {
  const [displayed, setDisplayed] = useState('');
  const prevTextRef = useRef('');

  useEffect(() => {
    if (isStreaming) {
      // During streaming, just show whatever we have
      setDisplayed(text);
      prevTextRef.current = text;
      return;
    }

    // For static messages (history), animate from empty
    if (text === prevTextRef.current) return;
    const newChars = text.slice(prevTextRef.current.length);
    if (!newChars) return;

    let i = 0;
    const interval = setInterval(() => {
      if (i < newChars.length) {
        setDisplayed(prevTextRef.current + newChars.slice(0, i + 1));
        i++;
      } else {
        clearInterval(interval);
        prevTextRef.current = text;
      }
    }, speed);

    return () => clearInterval(interval);
  }, [text, isStreaming, speed]);

  return isStreaming ? text : displayed;
}

// ── Typing Indicator ──────────────────────────────
function TypingIndicator() {
  return (
    <div className="flex items-center gap-1 px-3 py-2">
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          className="w-1.5 h-1.5 rounded-full bg-blue-400"
          animate={{ opacity: [0.3, 1, 0.3], y: [0, -4, 0] }}
          transition={{
            duration: 0.8,
            repeat: Infinity,
            delay: i * 0.15,
          }}
        />
      ))}
    </div>
  );
}

// ── Single Message ────────────────────────────────
function MessageBubble({ message }: { message: Message }) {
  const isUser = message.role === 'user';

  // Format time
  const time = new Date(message.timestamp).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  // Format message content with basic markdown
  const formatContent = (text: string) => {
    // Bold
    text = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    // Inline code
    text = text.replace(/`([^`]+)`/g, '<code class="bg-blue-900/30 px-1 rounded text-cyan-300">$1</code>');
    // Convert newlines
    text = text.replace(/\n/g, '<br>');
    return text;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3 }}
      className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-3`}
    >
      {/* JARVIS avatar */}
      {!isUser && (
        <div
          className="w-7 h-7 rounded-full flex items-center justify-center mr-2 flex-shrink-0 mt-1"
          style={{
            background: 'radial-gradient(circle, #00bfff, #003366)',
            border: '1px solid rgba(0,191,255,0.4)',
            boxShadow: '0 0 8px rgba(0,191,255,0.3)',
          }}
        >
          <span className="text-white font-bold text-xs">J</span>
        </div>
      )}

      <div
        className="max-w-[85%] rounded-2xl px-3.5 py-2.5"
        style={{
          background: isUser
            ? 'rgba(0,191,255,0.12)'
            : 'rgba(255,255,255,0.04)',
          border: isUser
            ? '1px solid rgba(0,191,255,0.35)'
            : '1px solid rgba(255,255,255,0.08)',
          borderRadius: isUser
            ? '18px 18px 4px 18px'
            : '18px 18px 18px 4px',
        }}
      >
        {/* Content */}
        {message.isStreaming && !message.content ? (
          <TypingIndicator />
        ) : (
          <p
            className="text-sm leading-relaxed"
            style={{
              color: isUser ? 'rgba(220,240,255,0.95)' : 'rgba(200,230,255,0.9)',
            }}
            dangerouslySetInnerHTML={{ __html: formatContent(message.content) }}
          />
        )}

        {/* Timestamp */}
        <p
          className="font-mono mt-1"
          style={{
            fontSize: '10px',
            color: 'rgba(0,191,255,0.35)',
            textAlign: isUser ? 'right' : 'left',
          }}
        >
          {time}
          {isUser ? ' · YOU' : ' · JARVIS'}
        </p>
      </div>

      {/* User avatar */}
      {isUser && (
        <div
          className="w-7 h-7 rounded-full flex items-center justify-center ml-2 flex-shrink-0 mt-1"
          style={{
            background: 'rgba(0,191,255,0.2)',
            border: '1px solid rgba(0,191,255,0.3)',
          }}
        >
          <span style={{ color: '#00bfff', fontSize: '11px', fontWeight: 700 }}>SIR</span>
        </div>
      )}
    </motion.div>
  );
}

// ── Chat Panel ────────────────────────────────────
export default function ChatPanel() {
  const { messages, isTyping } = useJarvisStore();
  const bottomRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  return (
    <div
      className="flex flex-col"
      style={{
        width: '380px',
        height: '70vh',
        background: 'rgba(0, 20, 40, 0.70)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid rgba(0, 191, 255, 0.25)',
        borderRadius: '16px',
        overflow: 'hidden',
      }}
    >
      {/* Panel header */}
      <div
        className="flex items-center justify-between px-4 py-3 flex-shrink-0"
        style={{
          borderBottom: '1px solid rgba(0,191,255,0.15)',
          background: 'rgba(0,20,40,0.5)',
        }}
      >
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-cyan-400" style={{ boxShadow: '0 0 6px #00ffff' }} />
          <span className="font-mono text-xs tracking-widest" style={{ color: '#00BFFF' }}>
            COMMUNICATIONS LOG
          </span>
        </div>
        <span className="font-mono text-xs" style={{ color: 'rgba(0,191,255,0.4)' }}>
          {messages.length} MSG{messages.length !== 1 ? 'S' : ''}
        </span>
      </div>

      {/* Messages area */}
      <div
        ref={panelRef}
        className="flex-1 overflow-y-auto px-3 py-3"
        style={{
          scrollbarWidth: 'thin',
          scrollbarColor: 'rgba(0,191,255,0.2) transparent',
        }}
      >
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-3 opacity-30">
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center"
              style={{
                background: 'radial-gradient(circle, rgba(0,191,255,0.2), transparent)',
                border: '1px solid rgba(0,191,255,0.3)',
              }}
            >
              <span style={{ color: '#00BFFF', fontSize: 20 }}>J</span>
            </div>
            <p className="font-mono text-xs text-center" style={{ color: '#00BFFF' }}>
              AWAITING YOUR COMMAND, SIR
            </p>
          </div>
        )}

        <AnimatePresence initial={false}>
          {messages.map((message) => (
            <MessageBubble key={message.id} message={message} />
          ))}
        </AnimatePresence>

        <div ref={bottomRef} />
      </div>
    </div>
  );
}
