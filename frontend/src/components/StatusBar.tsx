'use client';

import { useEffect, useState } from 'react';
import { useJarvisStore, StatusType } from '@/store/jarvisStore';

function StatusDot({ status }: { status: StatusType }) {
  const colors: Record<StatusType, string> = {
    online: '#00ff88',
    thinking: '#ffb300',
    listening: '#00ffff',
    speaking: '#00bfff',
    error: '#ff2244',
    offline: '#666',
  };

  return (
    <div className="relative flex items-center gap-2">
      <div
        className="w-2 h-2 rounded-full status-pulse"
        style={{ backgroundColor: colors[status] }}
      />
      <div
        className="absolute w-2 h-2 rounded-full animate-ping"
        style={{ backgroundColor: colors[status], opacity: 0.4 }}
      />
    </div>
  );
}

export default function StatusBar() {
  const [time, setTime] = useState('');
  const { status, statusText, isConnected } = useJarvisStore();

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTime(
        now.toLocaleTimeString('en-US', {
          hour12: false,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div
      className="fixed top-0 left-0 right-0 flex items-center justify-between px-8 py-3 z-40"
      style={{
        background: 'linear-gradient(180deg, rgba(0,5,15,0.95) 0%, transparent 100%)',
        borderBottom: '1px solid rgba(0,191,255,0.1)',
      }}
    >
      {/* Left — JARVIS brandmark */}
      <div className="flex items-center gap-3">
        <div
          className="font-mono font-bold tracking-widest text-sm"
          style={{ color: '#00BFFF', letterSpacing: '0.3em' }}
        >
          J.A.R.V.I.S
        </div>
        <div
          className="font-mono text-xs opacity-40"
          style={{ color: '#00BFFF' }}
        >
          v4.2.0
        </div>
        <div className="w-px h-4 bg-blue-800 opacity-50 mx-1" />
        <div
          className="font-mono text-xs opacity-60"
          style={{ color: '#00BFFF' }}
        >
          NEURAL CORE ONLINE
        </div>
      </div>

      {/* Center — Live clock */}
      <div className="flex flex-col items-center">
        <div
          className="font-mono font-bold text-lg tracking-widest"
          style={{ color: '#00BFFF', fontVariantNumeric: 'tabular-nums' }}
        >
          {time}
        </div>
        <div
          className="font-mono text-xs opacity-40 tracking-wider"
          style={{ color: '#00BFFF' }}
        >
          {new Date().toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          }).toUpperCase()}
        </div>
      </div>

      {/* Right — Status indicator */}
      <div className="flex items-center gap-3">
        <div
          className="font-mono text-xs tracking-widest uppercase"
          style={{ color: '#00BFFF', opacity: 0.8 }}
        >
          {statusText}
        </div>
        <StatusDot status={status} />
        <div className="w-px h-4 bg-blue-800 opacity-50 mx-1" />
        <div
          className={`font-mono text-xs uppercase ${isConnected ? 'text-green-400' : 'text-red-400'}`}
          style={{ opacity: 0.7 }}
        >
          {isConnected ? 'CONNECTED' : 'OFFLINE'}
        </div>
      </div>
    </div>
  );
}
