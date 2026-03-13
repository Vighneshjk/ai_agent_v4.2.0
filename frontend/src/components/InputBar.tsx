'use client';

import { useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Mic, MicOff } from 'lucide-react';
import { useJarvisStore } from '@/store/jarvisStore';
import { useJarvis } from '@/hooks/useJarvis';
import AudioWave from './AudioWave';

export default function InputBar() {
  const inputRef = useRef<HTMLInputElement>(null);
  const { inputValue, isRecording, isMicAvailable } = useJarvisStore();
  const { sendMessage, handleVoiceInput, handleKeyPress, setInputValue } = useJarvis();

  const handleSend = () => {
    if (!inputValue.trim() || isRecording) return;
    sendMessage();
    inputRef.current?.focus();
  };

  const handleMicClick = () => {
    handleVoiceInput();
  };

  return (
    <div className="relative flex items-center justify-center">
      {/* Input pill container */}
      <motion.div
        className="relative flex items-center"
        style={{
          width: '600px',
          background: 'rgba(0, 15, 30, 0.80)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          border: isRecording
            ? '1px solid rgba(0, 255, 255, 0.6)'
            : '1px solid rgba(0, 191, 255, 0.3)',
          borderRadius: '999px',
          padding: '8px',
          boxShadow: isRecording
            ? '0 0 20px rgba(0,255,255,0.2), 0 0 40px rgba(0,255,255,0.1)'
            : '0 0 20px rgba(0,191,255,0.1)',
          transition: 'border-color 0.3s, box-shadow 0.3s',
        }}
        animate={{
          boxShadow: isRecording
            ? [
                '0 0 20px rgba(0,255,255,0.2)',
                '0 0 35px rgba(0,255,255,0.35)',
                '0 0 20px rgba(0,255,255,0.2)',
              ]
            : '0 0 20px rgba(0,191,255,0.1)',
        }}
        transition={{ duration: 1.5, repeat: isRecording ? Infinity : 0 }}
      >
        {/* Mic button */}
        <motion.button
          onClick={handleMicClick}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.93 }}
          className="flex items-center justify-center flex-shrink-0 rounded-full"
          style={{
            width: '40px',
            height: '40px',
            background: isRecording
              ? 'rgba(255, 50, 50, 0.25)'
              : 'rgba(0, 191, 255, 0.1)',
            border: isRecording
              ? '1px solid rgba(255, 50, 50, 0.6)'
              : '1px solid rgba(0, 191, 255, 0.25)',
            marginLeft: '4px',
            cursor: isMicAvailable ? 'pointer' : 'not-allowed',
            opacity: isMicAvailable ? 1 : 0.4,
          }}
          disabled={!isMicAvailable}
          title={isMicAvailable ? (isRecording ? 'Stop Recording' : 'Start Recording') : 'Microphone not available'}
        >
          <AnimatePresence mode="wait">
            {isRecording ? (
              <motion.div
                key="mic-off"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
              >
                <MicOff size={16} color="#ff4444" />
              </motion.div>
            ) : (
              <motion.div
                key="mic-on"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
              >
                <Mic size={16} color="#00BFFF" />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.button>

        {/* Audio waveform when recording */}
        <AnimatePresence>
          {isRecording && (
            <motion.div
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: 'auto' }}
              exit={{ opacity: 0, width: 0 }}
              className="overflow-hidden ml-2"
            >
              <AudioWave />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Text input */}
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyPress}
          placeholder={isRecording ? 'Listening...' : 'Speak or type a command, Sir...'}
          disabled={isRecording}
          className="flex-1 bg-transparent outline-none font-mono text-sm mx-3"
          style={{
            color: isRecording ? '#00ffff' : 'rgba(200, 230, 255, 0.9)',
            caretColor: '#00BFFF',
          }}
        />

        {/* Character count (subtle) */}
        {inputValue.length > 0 && (
          <span
            className="font-mono text-xs mr-2 flex-shrink-0"
            style={{ color: 'rgba(0,191,255,0.3)' }}
          >
            {inputValue.length}
          </span>
        )}

        {/* Send button */}
        <motion.button
          onClick={handleSend}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.93 }}
          disabled={!inputValue.trim() || isRecording}
          className="flex items-center justify-center flex-shrink-0 rounded-full"
          style={{
            width: '40px',
            height: '40px',
            background:
              inputValue.trim() && !isRecording
                ? 'linear-gradient(135deg, #0066cc, #00BFFF)'
                : 'rgba(0,191,255,0.08)',
            border: '1px solid rgba(0,191,255,0.3)',
            marginRight: '4px',
            cursor: inputValue.trim() && !isRecording ? 'pointer' : 'not-allowed',
            opacity: inputValue.trim() && !isRecording ? 1 : 0.4,
            boxShadow:
              inputValue.trim()
                ? '0 0 12px rgba(0,191,255,0.3)'
                : 'none',
            transition: 'all 0.2s',
          }}
          title="Send message"
        >
          <Send size={15} color="white" />
        </motion.button>
      </motion.div>

      {/* Keyboard shortcut hint */}
      <div
        className="absolute -bottom-6 left-1/2 -translate-x-1/2 font-mono text-xs"
        style={{ color: 'rgba(0,191,255,0.25)', whiteSpace: 'nowrap' }}
      >
        PRESS ENTER TO SEND · CLICK MIC TO SPEAK
      </div>
    </div>
  );
}
