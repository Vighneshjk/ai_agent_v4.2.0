'use client';

import { useRef, useCallback, useEffect } from 'react';
import axios from 'axios';
import { useJarvisStore } from '@/store/jarvisStore';

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000';

const SILENCE_THRESHOLD = 0.01;
const SILENCE_DURATION_MS = 2000; // 2 seconds of silence triggers stop

export function useVoice() {
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  const {
    isRecording,
    setRecording,
    setMicAmplitude,
    setInputValue,
    setOrbState,
  } = useJarvisStore();

  // ── Amplitude Analysis ────────────────────────────
  const analyzeAmplitude = useCallback(() => {
    if (!analyserRef.current) return;

    const bufferLength = analyserRef.current.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    analyserRef.current.getByteFrequencyData(dataArray);

    const average = dataArray.reduce((a, b) => a + b, 0) / bufferLength;
    const normalized = average / 255;
    setMicAmplitude(normalized);

    animFrameRef.current = requestAnimationFrame(analyzeAmplitude);
  }, [setMicAmplitude]);

  // ── Start Recording ───────────────────────────────
  const startRecording = useCallback(async () => {
    if (isRecording) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      streamRef.current = stream;

      // Set up Web Audio for amplitude analysis
      audioContextRef.current = new AudioContext();
      const source = audioContextRef.current.createMediaStreamSource(stream);
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 256;
      source.connect(analyserRef.current);

      // Set up MediaRecorder
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/mp4';

      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event: BlobEvent) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.start(100); // Collect data every 100ms
      setRecording(true);
      setOrbState('listening');

      // Start amplitude analysis animation
      analyzeAmplitude();

      console.log('[Voice] Recording started with MIME type:', mimeType);
    } catch (error: unknown) {
      if (error instanceof Error) {
        if (error.name === 'NotAllowedError') {
          console.error('[Voice] Microphone permission denied');
          alert('Microphone access denied. Please allow microphone access in your browser settings.');
        } else {
          console.error('[Voice] Failed to start recording:', error.message);
        }
      }
    }
  }, [isRecording, setRecording, setOrbState, analyzeAmplitude]);

  // ── Stop Recording ────────────────────────────────
  const stopRecording = useCallback((): Promise<Blob | null> => {
    return new Promise((resolve) => {
      if (!mediaRecorderRef.current || !isRecording) {
        resolve(null);
        return;
      }

      // Stop amplitude animation
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      setMicAmplitude(0);

      mediaRecorderRef.current.onstop = () => {
        const mimeType = mediaRecorderRef.current?.mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        audioChunksRef.current = [];

        // Clean up stream
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;

        // Close audio context
        audioContextRef.current?.close();
        audioContextRef.current = null;
        analyserRef.current = null;

        setRecording(false);
        resolve(audioBlob.size > 0 ? audioBlob : null);
      };

      mediaRecorderRef.current.stop();
    });
  }, [isRecording, setRecording, setMicAmplitude]);

  // ── Transcribe Audio ──────────────────────────────
  const transcribeAudio = useCallback(
    async (audioBlob: Blob, sessionId: string): Promise<string | null> => {
      try {
        const formData = new FormData();
        const extension = audioBlob.type.includes('mp4') ? 'mp4' : 'webm';
        formData.append('audio', audioBlob, `recording.${extension}`);
        formData.append('language', 'en');
        formData.append('session_id', sessionId);

        console.log(
          `[Voice] Sending audio for transcription: ${(audioBlob.size / 1024).toFixed(1)}KB`
        );

        const response = await axios.post(
          `${BACKEND_URL}/voice/transcribe`,
          formData,
          {
            headers: { 'Content-Type': 'multipart/form-data' },
            timeout: 30000,
          }
        );

        const transcription = response.data?.transcription;
        if (transcription) {
          console.log('[Voice] Transcribed:', transcription);
          setInputValue(transcription);
          return transcription;
        }
        return null;
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          console.error('[Voice] Transcription error:', error.response?.data || error.message);
        }
        return null;
      }
    },
    [setInputValue]
  );

  // ── Toggle Recording ──────────────────────────────
  const toggleRecording = useCallback(
    async (sessionId: string, onTranscribed?: (text: string) => void) => {
      if (isRecording) {
        const audioBlob = await stopRecording();
        if (audioBlob) {
          setOrbState('thinking');
          const text = await transcribeAudio(audioBlob, sessionId);
          if (text && onTranscribed) {
            onTranscribed(text);
          }
        }
      } else {
        await startRecording();
      }
    },
    [isRecording, startRecording, stopRecording, transcribeAudio, setOrbState]
  );

  // ── Play TTS Audio ────────────────────────────────
  const playTTSAudio = useCallback(
    async (text: string): Promise<void> => {
      try {
        const response = await axios.post(
          `${BACKEND_URL}/voice/speak`,
          { text, stream: false },
          {
            responseType: 'blob',
            timeout: 30000,
          }
        );

        if (response.status === 204) {
          console.log('[Voice] TTS not available (API key not configured)');
          return;
        }

        const audioBlob = new Blob([response.data], { type: 'audio/mpeg' });
        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);

        const { setPlayingAudio } = useJarvisStore.getState();
        setPlayingAudio(true);

        audio.onended = () => {
          setPlayingAudio(false);
          URL.revokeObjectURL(audioUrl);
        };

        audio.onerror = () => {
          setPlayingAudio(false);
          URL.revokeObjectURL(audioUrl);
        };

        await audio.play();
      } catch (error: unknown) {
        console.log('[Voice] TTS playback failed:', error);
        const { setPlayingAudio } = useJarvisStore.getState();
        setPlayingAudio(false);
      }
    },
    []
  );

  // ── Check Microphone Availability ─────────────────
  useEffect(() => {
    navigator.mediaDevices
      ?.getUserMedia({ audio: true })
      .then((stream) => {
        stream.getTracks().forEach((t) => t.stop());
        useJarvisStore.setState({ isMicAvailable: true });
      })
      .catch(() => {
        useJarvisStore.setState({ isMicAvailable: false });
      });
  }, []);

  // ── Cleanup ───────────────────────────────────────
  useEffect(() => {
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      audioContextRef.current?.close();
    };
  }, []);

  return {
    isRecording,
    toggleRecording,
    startRecording,
    stopRecording,
    transcribeAudio,
    playTTSAudio,
  };
}
