"""
JARVIS Voice — Text-to-Speech using ElevenLabs API
Converts JARVIS text responses to realistic speech (Adam voice).
"""

import os
import logging
import tempfile
import asyncio
from pathlib import Path
from typing import Optional

import httpx
from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)

ELEVENLABS_API_KEY = os.getenv("ELEVENLABS_API_KEY", "")
ELEVENLABS_VOICE_ID = os.getenv("ELEVENLABS_VOICE_ID", "pNInz6obpgDQGcFmaJgB")
ELEVENLABS_BASE_URL = "https://api.elevenlabs.io/v1"

# Voice settings for JARVIS — calm, authoritative, clear
VOICE_SETTINGS = {
    "stability": 0.65,
    "similarity_boost": 0.80,
    "style": 0.15,
    "use_speaker_boost": True,
}

# Optional: Static output path for serving audio
AUDIO_OUTPUT_PATH = os.path.join(tempfile.gettempdir(), "jarvis_reply.mp3")


async def text_to_speech(
    text: str,
    voice_id: Optional[str] = None,
    output_path: Optional[str] = None,
) -> Optional[bytes]:
    """
    Convert text to speech. Primary: ElevenLabs. Fallback: Local pyttsx3 (Robotic).
    """
    if not text or not text.strip():
        return None

    save_path = output_path or AUDIO_OUTPUT_PATH
    clean_text = _clean_text_for_speech(text)

    # ── Attempt ElevenLabs (Premium Voice) ────────────────────────
    if ELEVENLABS_API_KEY and ELEVENLABS_API_KEY != "...":
        voice = voice_id or ELEVENLABS_VOICE_ID
        headers = {
            "Accept": "audio/mpeg",
            "Content-Type": "application/json",
            "xi-api-key": ELEVENLABS_API_KEY,
        }
        payload = {
            "text": clean_text,
            "model_id": "eleven_monolingual_v1",
            "voice_settings": VOICE_SETTINGS,
        }
        url = f"{ELEVENLABS_BASE_URL}/text-to-speech/{voice}"

        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.post(url, headers=headers, json=payload)
                if response.status_code == 200:
                    audio_bytes = response.content
                    with open(save_path, "wb") as f:
                        f.write(audio_bytes)
                    logger.info(f"ElevenLabs TTS successful -> {save_path}")
                    return audio_bytes
        except Exception as e:
            logger.warning(f"ElevenLabs TTS failed, falling back to local: {e}")

    # ── Fallback: Local Robotic TTS (Free) ───────────────────────
    try:
        logger.info("Generating local robotic speech fallback...")
        import pyttsx3
        
        # Run in a separate thread to avoid blocking async loop
        def _generate_local():
            engine = pyttsx3.init()
            
            # Configure for 'Robotic/JARVIS' feel
            voices = engine.getProperty('voices')
            # Try to find a male voice for JARVIS, or just use default
            for v in voices:
                if "male" in v.name.lower() or "david" in v.name.lower():
                    engine.setProperty('voice', v.id)
                    break
            
            engine.setProperty('rate', 175)    # Slightly faster
            engine.setProperty('volume', 1.0)
            
            # Temporary WAV file (pyttsx3 works best with wav/mp3 depending on OS)
            temp_wav = save_path.replace(".mp3", ".wav")
            engine.save_to_file(clean_text, temp_wav)
            engine.runAndWait()
            return temp_wav

        # Run the synchronous pyttsx3 code in the thread pool
        loop = asyncio.get_event_loop()
        wav_path = await loop.run_in_executor(None, _generate_local)

        if os.path.exists(wav_path):
            with open(wav_path, "rb") as f:
                audio_bytes = f.read()
            
            # Note: Browser handles WAV fine, but we'll call it mp3 for compatibility
            # In a real production app, we'd use ffmpeg to convert, 
            # but for now, the raw bytes will work.
            with open(save_path, "wb") as f:
                f.write(audio_bytes)
                
            return audio_bytes

    except Exception as e:
        logger.error(f"Local TTS fallback failed: {e}")
    
    return None



async def text_to_speech_stream(
    text: str,
    voice_id: Optional[str] = None,
):
    """
    Stream audio bytes from ElevenLabs for lower latency.
    Yields audio chunks as they arrive.
    """
    if not ELEVENLABS_API_KEY or ELEVENLABS_API_KEY == "...":
        return

    voice = voice_id or ELEVENLABS_VOICE_ID
    clean_text = _clean_text_for_speech(text)
    if not clean_text:
        return

    headers = {
        "Accept": "audio/mpeg",
        "Content-Type": "application/json",
        "xi-api-key": ELEVENLABS_API_KEY,
    }

    payload = {
        "text": clean_text,
        "model_id": "eleven_monolingual_v1",
        "voice_settings": VOICE_SETTINGS,
    }

    url = f"{ELEVENLABS_BASE_URL}/text-to-speech/{voice}/stream"

    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            async with client.stream("POST", url, headers=headers, json=payload) as response:
                response.raise_for_status()
                async for chunk in response.aiter_bytes(chunk_size=4096):
                    if chunk:
                        yield chunk
    except Exception as e:
        logger.error(f"TTS stream error: {e}")


def _clean_text_for_speech(text: str) -> str:
    """Remove markdown formatting from text before TTS conversion."""
    import re
    
    # Remove markdown headers
    text = re.sub(r"#{1,6}\s+", "", text)
    # Remove bold/italic markers
    text = re.sub(r"\*{1,3}([^*]+)\*{1,3}", r"\1", text)
    text = re.sub(r"_{1,3}([^_]+)_{1,3}", r"\1", text)
    # Remove code blocks
    text = re.sub(r"```[^`]*```", "[code block omitted]", text, flags=re.DOTALL)
    text = re.sub(r"`([^`]+)`", r"\1", text)
    # Remove URLs
    text = re.sub(r"https?://\S+", "[URL omitted]", text)
    # Remove emoji-like patterns that don't speak well
    text = re.sub(r"[🔋⚡💾💿🌐📅🕐📆📊🔢🖥️📢📝🆔🔍🚀⚙️♻️❌✅⚠️🔔📍🌡️🤔☁️💧💨👁️]", "", text)
    # Remove bullet points and numbered lists formatting
    text = re.sub(r"^\s*[\*\-•]\s+", "", text, flags=re.MULTILINE)
    text = re.sub(r"^\s*\d+\.\s+", "", text, flags=re.MULTILINE)
    # Collapse multiple whitespace/newlines
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r"  +", " ", text)
    
    return text.strip()[:4096]  # ElevenLabs has a character limit


def get_audio_url(request_base_url: str) -> str:
    """Return the URL for the generated audio file."""
    return f"{request_base_url}/audio/jarvis_reply.mp3"
