'use client';

import { useRef, useEffect } from 'react';
import { useJarvisStore } from '@/store/jarvisStore';

interface AudioWaveProps {
  className?: string;
}

const BAR_COUNT = 24;

export default function AudioWave({ className = '' }: AudioWaveProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animFrameRef = useRef<number | null>(null);
  const { isRecording, micAmplitude } = useJarvisStore();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bars = Array.from({ length: BAR_COUNT }, (_, i) => ({
      height: 2,
      target: 2,
      phase: (i / BAR_COUNT) * Math.PI * 2,
    }));

    let time = 0;

    const draw = () => {
      animFrameRef.current = requestAnimationFrame(draw);
      const amp = useJarvisStore.getState().micAmplitude;
      const recording = useJarvisStore.getState().isRecording;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      time += 0.05;

      const w = canvas.width;
      const h = canvas.height;
      const barWidth = Math.floor(w / BAR_COUNT) - 1;
      const centerY = h / 2;

      for (let i = 0; i < BAR_COUNT; i++) {
        const bar = bars[i];

        if (recording) {
          // Reactive to mic amplitude with some randomness
          const noiseOffset = Math.sin(time * 3 + bar.phase) * 0.3;
          const waveHeight = amp * (h * 0.8) * (0.5 + noiseOffset + Math.random() * 0.3);
          bar.target = Math.max(2, waveHeight);
        } else {
          // Idle: gentle sine wave
          bar.target = 2 + Math.sin(time + bar.phase) * 3;
        }

        // Smooth interpolation
        bar.height += (bar.target - bar.height) * 0.3;

        const x = i * (barWidth + 1);
        const barH = bar.height;

        // Create gradient per bar
        const gradient = ctx.createLinearGradient(x, centerY - barH, x, centerY + barH);
        if (recording) {
          gradient.addColorStop(0, `rgba(0, 255, 255, ${0.3 + amp * 0.7})`);
          gradient.addColorStop(0.5, `rgba(0, 191, 255, ${0.6 + amp * 0.4})`);
          gradient.addColorStop(1, `rgba(0, 100, 200, ${0.3 + amp * 0.5})`);
        } else {
          gradient.addColorStop(0, 'rgba(0, 191, 255, 0.2)');
          gradient.addColorStop(0.5, 'rgba(0, 191, 255, 0.4)');
          gradient.addColorStop(1, 'rgba(0, 191, 255, 0.2)');
        }

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.roundRect
          ? ctx.roundRect(x, centerY - barH, barWidth, barH * 2, 2)
          : ctx.rect(x, centerY - barH, barWidth, barH * 2);
        ctx.fill();
      }
    };

    draw();

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <canvas
      ref={canvasRef}
      width={200}
      height={40}
      className={className}
      style={{ display: 'block' }}
    />
  );
}
