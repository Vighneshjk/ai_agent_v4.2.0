"""
JARVIS Wake Word Detection — Picovoice Porcupine
Listens continuously for the "jarvis" wake word using pyaudio.
Triggers voice recording mode when detected.
"""

import os
import logging
import threading
import time
from typing import Optional, Callable

from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)

PICOVOICE_ACCESS_KEY = os.getenv("PICOVOICE_ACCESS_KEY", "")
WAKE_WORD = "jarvis"


class WakeWordDetector:
    """
    Background thread-based wake word detector using Pvporcupine.
    Calls on_wake_word() callback when "jarvis" is detected.
    """

    def __init__(
        self,
        on_wake_word: Optional[Callable] = None,
        sensitivity: float = 0.5,
    ):
        self.on_wake_word = on_wake_word or self._default_wake_callback
        self.sensitivity = sensitivity
        self._running = False
        self._thread: Optional[threading.Thread] = None
        self._porcupine = None
        self._audio_stream = None
        self._pyaudio = None

    def _default_wake_callback(self):
        """Default callback when wake word is detected."""
        logger.info("🎙️ Wake word 'JARVIS' detected!")
        print("\n🎙️  JARVIS: Wake word detected — listening...\n")

    def start(self) -> bool:
        """
        Start the wake word detector in a background thread.
        Returns True if started successfully, False otherwise.
        """
        if not PICOVOICE_ACCESS_KEY or PICOVOICE_ACCESS_KEY == "...":
            logger.warning(
                "PICOVOICE_ACCESS_KEY not configured. Wake word detection disabled. "
                "Get your free key at: https://console.picovoice.ai/"
            )
            return False

        try:
            import pvporcupine
            import pyaudio

            self._porcupine = pvporcupine.create(
                access_key=PICOVOICE_ACCESS_KEY,
                keywords=[WAKE_WORD],
                sensitivities=[self.sensitivity],
            )

            self._pyaudio = pyaudio.PyAudio()
            self._audio_stream = self._pyaudio.open(
                rate=self._porcupine.sample_rate,
                channels=1,
                format=pyaudio.paInt16,
                input=True,
                frames_per_buffer=self._porcupine.frame_length,
            )

            self._running = True
            self._thread = threading.Thread(
                target=self._detection_loop,
                daemon=True,
                name="JARVISWakeWordThread",
            )
            self._thread.start()
            logger.info(f"Wake word detector started. Listening for '{WAKE_WORD}'...")
            return True

        except ImportError as e:
            logger.warning(
                f"Wake word dependencies not installed: {e}. "
                "Run: pip install pvporcupine pyaudio"
            )
            return False
        except Exception as e:
            logger.error(f"Wake word detector failed to start: {e}")
            self._cleanup()
            return False

    def stop(self):
        """Stop the wake word detector and clean up resources."""
        self._running = False
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=3.0)
        self._cleanup()
        logger.info("Wake word detector stopped.")

    def _cleanup(self):
        """Release audio resources."""
        if self._audio_stream:
            try:
                self._audio_stream.stop_stream()
                self._audio_stream.close()
            except Exception:
                pass
            self._audio_stream = None

        if self._pyaudio:
            try:
                self._pyaudio.terminate()
            except Exception:
                pass
            self._pyaudio = None

        if self._porcupine:
            try:
                self._porcupine.delete()
            except Exception:
                pass
            self._porcupine = None

    def _detection_loop(self):
        """Main detection loop — runs in background thread."""
        logger.info(f"Wake word detection loop running for: {WAKE_WORD}")

        while self._running:
            try:
                pcm = self._audio_stream.read(
                    self._porcupine.frame_length,
                    exception_on_overflow=False,
                )
                pcm = list(int.from_bytes(pcm[i:i+2], byteorder="little", signed=True)
                           for i in range(0, len(pcm), 2))

                keyword_index = self._porcupine.process(pcm)
                if keyword_index >= 0:
                    logger.info(f"Wake word detected! Keyword index: {keyword_index}")
                    try:
                        self.on_wake_word()
                    except Exception as e:
                        logger.error(f"Wake callback error: {e}")
                    # Brief pause after detection to avoid double triggers
                    time.sleep(1.0)

            except IOError as e:
                if self._running:
                    logger.warning(f"Audio read error: {e}")
                time.sleep(0.1)
            except Exception as e:
                if self._running:
                    logger.error(f"Detection loop error: {e}")
                break

        logger.info("Wake word detection loop ended.")


# Global wake word detector instance
_detector: Optional[WakeWordDetector] = None


def start_wake_word_detection(on_wake: Optional[Callable] = None) -> bool:
    """Start global wake word detection."""
    global _detector
    if _detector and _detector._running:
        return True

    _detector = WakeWordDetector(on_wake_word=on_wake)
    return _detector.start()


def stop_wake_word_detection():
    """Stop global wake word detection."""
    global _detector
    if _detector:
        _detector.stop()
        _detector = None
