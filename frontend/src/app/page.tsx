'use client';

import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { RotateCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import HUDOverlay from '@/components/HUDOverlay';
import StatusBar from '@/components/StatusBar';
import ChatPanel from '@/components/ChatPanel';
import InputBar from '@/components/InputBar';
import BootSequence from '@/components/BootSequence';
import { useJarvisStore } from '@/store/jarvisStore';
import { useJarvis } from '@/hooks/useJarvis';

// Lazy-load Three.js orb (client-only, avoids SSR issues)
const JarvisOrb = dynamic(() => import('@/components/JarvisOrb'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center w-full h-full">
      <div className="w-40 h-40 rounded-full border border-blue-400 opacity-20 animate-pulse" />
    </div>
  ),
});

export default function Home() {
  const [bootComplete, setBootComplete] = useState(false);
  const { isBooted, setBooted } = useJarvisStore();
  const { resetSession } = useJarvis();

  const handleBootComplete = () => {
    setBootComplete(true);
    setBooted(true);
  };

  return (
    <main
      className="relative min-h-screen overflow-hidden"
      style={{ background: 'rgba(0, 5, 15, 0.97)' }}
    >
      {/* Boot sequence */}
      <AnimatePresence>
        {!bootComplete && (
          <BootSequence onComplete={handleBootComplete} />
        )}
      </AnimatePresence>

      {/* Main HUD */}
      {bootComplete && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8 }}
          className="relative min-h-screen"
        >
          {/* HUD Background Overlay */}
          <HUDOverlay />

          {/* Status Bar */}
          <StatusBar />

          {/* Main content layout */}
          <div className="relative z-10 flex min-h-screen pt-16 pb-24 px-6">
            {/* Left — Info panel */}
            <motion.div
              initial={{ x: -60, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.3, duration: 0.6 }}
              className="flex flex-col gap-4 w-56 flex-shrink-0 pt-8"
            >
              {/* System stats */}
              <div
                className="rounded-xl p-4"
                style={{
                  background: 'rgba(0, 20, 40, 0.6)',
                  backdropFilter: 'blur(16px)',
                  border: '1px solid rgba(0, 191, 255, 0.2)',
                }}
              >
                <p className="font-mono text-xs tracking-widest mb-3" style={{ color: 'rgba(0,191,255,0.6)' }}>
                  SYSTEM STATUS
                </p>
                {[
                  { label: 'NEURAL CORE', value: '100%', ok: true },
                  { label: 'VOICE SYN', value: 'READY', ok: true },
                  { label: 'MEMORY', value: 'LOADED', ok: true },
                  { label: 'UPLINK', value: 'SECURE', ok: true },
                ].map((item) => (
                  <div key={item.label} className="flex justify-between items-center mb-2">
                    <span className="font-mono text-xs" style={{ color: 'rgba(0,191,255,0.4)' }}>
                      {item.label}
                    </span>
                    <span
                      className="font-mono text-xs font-bold"
                      style={{ color: item.ok ? '#00ff88' : '#ff4444' }}
                    >
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>

              {/* Quick commands */}
              <div
                className="rounded-xl p-4"
                style={{
                  background: 'rgba(0, 20, 40, 0.6)',
                  backdropFilter: 'blur(16px)',
                  border: '1px solid rgba(0, 191, 255, 0.2)',
                }}
              >
                <p className="font-mono text-xs tracking-widest mb-3" style={{ color: 'rgba(0,191,255,0.6)' }}>
                  QUICK COMMANDS
                </p>
                {[
                  'Weather report',
                  'System status',
                  'Current time',
                  'Search the web',
                  'Set a timer',
                ].map((cmd) => (
                  <button
                    key={cmd}
                    onClick={() => useJarvisStore.setState({ inputValue: cmd })}
                    className="w-full text-left font-mono text-xs py-1.5 px-2 rounded mb-1 transition-all hover:bg-blue-900/30"
                    style={{ color: 'rgba(0,191,255,0.6)', fontSize: '10px' }}
                  >
                    › {cmd}
                  </button>
                ))}
              </div>

              {/* Reset session button */}
              <button
                onClick={resetSession}
                className="flex items-center gap-2 px-3 py-2 rounded-lg transition-all hover:bg-blue-900/20"
                style={{
                  border: '1px solid rgba(0,191,255,0.2)',
                  color: 'rgba(0,191,255,0.5)',
                  fontSize: '11px',
                }}
                title="Reset conversation"
              >
                <RotateCcw size={12} />
                <span className="font-mono text-xs tracking-wider">RESET SESSION</span>
              </button>
            </motion.div>

            {/* Center — JARVIS Orb */}
            <motion.div
              initial={{ opacity: 0, scale: 0.3 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2, duration: 0.8, type: 'spring', bounce: 0.3 }}
              className="flex-1 flex items-center justify-center"
            >
              <div style={{ width: '420px', height: '420px' }}>
                <JarvisOrb />
              </div>
            </motion.div>

            {/* Right — Chat Panel */}
            <motion.div
              initial={{ x: 60, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.3, duration: 0.6 }}
              className="flex flex-col items-end justify-center flex-shrink-0 pt-4"
            >
              <ChatPanel />
            </motion.div>
          </div>

          {/* Input Bar — fixed at bottom */}
          <motion.div
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.5, duration: 0.5 }}
            className="fixed bottom-8 left-0 right-0 flex justify-center z-50"
          >
            <InputBar />
          </motion.div>
        </motion.div>
      )}
    </main>
  );
}
