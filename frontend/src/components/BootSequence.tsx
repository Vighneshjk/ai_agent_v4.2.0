'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface BootSequenceProps {
  onComplete: () => void;
}

const BOOT_MESSAGES = [
  'INITIALIZING NEURAL NETWORKS...',
  'LOADING KNOWLEDGE DATABASES...',
  'CALIBRATING VOICE SYSTEMS...',
  'ESTABLISHING SECURE UPLINK...',
  'RUNNING DIAGNOSTICS...',
  'ALL SYSTEMS NOMINAL.',
];

export default function BootSequence({ onComplete }: BootSequenceProps) {
  const [phase, setPhase] = useState<'intro' | 'loading' | 'online' | 'done'>('intro');
  const [progress, setProgress] = useState(0);
  const [currentMessage, setCurrentMessage] = useState(0);
  const [displayText, setDisplayText] = useState('');
  const [systemsOnline, setSystemsOnline] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Typewriter effect for header text
  useEffect(() => {
    const header = 'INITIALIZING J.A.R.V.I.S...';
    let idx = 0;
    const type = () => {
      if (idx <= header.length) {
        setDisplayText(header.slice(0, idx));
        idx++;
        timerRef.current = setTimeout(type, 60);
      } else {
        // Start loading phase
        setTimeout(() => setPhase('loading'), 300);
      }
    };
    timerRef.current = setTimeout(type, 300);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, []);

  // Progress bar + message cycling
  useEffect(() => {
    if (phase !== 'loading') return;

    const messageInterval = 280;
    let msgIdx = 0;

    const interval = setInterval(() => {
      setProgress((prev) => {
        const next = prev + (100 / (BOOT_MESSAGES.length * 1.5));
        return Math.min(next, 100);
      });
      setCurrentMessage(msgIdx);
      msgIdx++;

      if (msgIdx >= BOOT_MESSAGES.length) {
        clearInterval(interval);
        setTimeout(() => {
          setSystemsOnline(true);
          setPhase('online');
          setTimeout(() => {
            setPhase('done');
            setTimeout(onComplete, 600);
          }, 800);
        }, 400);
      }
    }, messageInterval);

    return () => clearInterval(interval);
  }, [phase, onComplete]);

  if (phase === 'done') return null;

  return (
    <AnimatePresence>
      <motion.div
        key="boot"
        initial={{ opacity: 1 }}
        animate={{ opacity: phase === 'online' ? 1 : 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.6 }}
        className="fixed inset-0 flex flex-col items-center justify-center"
        style={{
          background: 'rgba(0, 5, 15, 1)',
          zIndex: 1000,
        }}
      >
        {/* Main boot text */}
        <motion.div
          className="text-center mb-12"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <h1
            className="font-mono font-bold text-3xl md:text-5xl tracking-[0.4em] mb-2"
            style={{ color: '#00BFFF' }}
          >
            {displayText}
            <span className="animate-pulse">|</span>
          </h1>
          <p
            className="font-mono text-sm tracking-widest"
            style={{ color: 'rgba(0, 191, 255, 0.4)' }}
          >
            VERSION 4.2.0 — SECURE CHANNEL ESTABLISHED
          </p>
        </motion.div>

        {/* Progress section */}
        {phase === 'loading' && (
          <motion.div
            className="w-full max-w-md px-8"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {/* Current message */}
            <div
              className="font-mono text-xs tracking-widest mb-3 h-4"
              style={{ color: 'rgba(0, 191, 255, 0.7)' }}
            >
              {BOOT_MESSAGES[currentMessage]}
            </div>

            {/* Progress bar container */}
            <div
              className="relative h-1 rounded-full overflow-hidden mb-2"
              style={{ background: 'rgba(0, 191, 255, 0.15)' }}
            >
              <motion.div
                className="absolute inset-y-0 left-0 rounded-full"
                style={{
                  background: 'linear-gradient(90deg, #0066ff, #00BFFF, #ffffff)',
                  boxShadow: '0 0 12px #00BFFF',
                }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>

            {/* Progress percent */}
            <div className="flex justify-between">
              <span
                className="font-mono text-xs"
                style={{ color: 'rgba(0, 191, 255, 0.4)' }}
              >
                LOADING...
              </span>
              <span
                className="font-mono text-xs"
                style={{ color: 'rgba(0, 191, 255, 0.7)' }}
              >
                {Math.round(progress)}%
              </span>
            </div>
          </motion.div>
        )}

        {/* SYSTEMS ONLINE flash */}
        {systemsOnline && (
          <motion.div
            className="absolute"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: [0, 1, 1, 0], scale: [0.5, 1, 1, 1.1] }}
            transition={{ duration: 0.8, times: [0, 0.2, 0.7, 1] }}
          >
            <p
              className="font-mono font-bold text-4xl tracking-[0.5em]"
              style={{
                color: '#00ff88',
                textShadow: '0 0 30px #00ff88, 0 0 60px #00ff88',
              }}
            >
              SYSTEMS ONLINE
            </p>
          </motion.div>
        )}

        {/* Corner decorations */}
        <div className="fixed top-4 left-4">
          <div className="w-8 h-8 border-t-2 border-l-2 border-blue-400 opacity-40" />
        </div>
        <div className="fixed top-4 right-4">
          <div className="w-8 h-8 border-t-2 border-r-2 border-blue-400 opacity-40" />
        </div>
        <div className="fixed bottom-4 left-4">
          <div className="w-8 h-8 border-b-2 border-l-2 border-blue-400 opacity-40" />
        </div>
        <div className="fixed bottom-4 right-4">
          <div className="w-8 h-8 border-b-2 border-r-2 border-blue-400 opacity-40" />
        </div>

        {/* Decorative data lines */}
        <div className="fixed left-8 top-1/2 -translate-y-1/2 flex flex-col gap-1 opacity-20">
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className="h-px bg-blue-400"
              style={{ width: `${15 + Math.sin(i) * 10}px` }}
            />
          ))}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
