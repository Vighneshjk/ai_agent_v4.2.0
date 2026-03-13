"""
JARVIS Voice — Speech-to-Text using OpenAI Whisper API
Transcribes audio input (webm/mp4/wav) to text.
"""

import os
import io
import logging
import tempfile
from pathlib import Path

from dotenv import load_dotenv
import openai

load_dotenv()

logger = logging.getLogger(__name__)

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
WHISPER_MODEL = "whisper-1"


async def transcribe_audio(
    audio_bytes: bytes,
    filename: str = "audio.webm",
    language: str = "en",
) -> str:
    """
    Transcribe audio bytes to text using OpenAI Whisper API.
    
    Args:
        audio_bytes: Raw audio file bytes (webm, mp4, wav, etc.)
        filename: Original filename with extension (helps Whisper detect format)
        language: Language code hint (default: 'en' for English)
    
    Returns:
        Transcribed text string, or error message if failed
    """
    if not OPENAI_API_KEY or OPENAI_API_KEY == "sk-...":
        return "[ERROR: OPENAI_API_KEY not configured]"

    if not audio_bytes:
        return "[ERROR: No audio data received]"

    client = openai.AsyncOpenAI(api_key=OPENAI_API_KEY)

    # Create a file-like object from bytes for the API
    audio_file = io.BytesIO(audio_bytes)
    audio_file.name = filename  # Whisper uses filename extension for format detection

    try:
        logger.info(f"Transcribing audio: {len(audio_bytes)} bytes, format: {filename}")
        
        transcript = await client.audio.transcriptions.create(
            model=WHISPER_MODEL,
            file=(filename, audio_bytes),
            language=language,
            response_format="json",
        )

        transcribed_text = transcript.text.strip()
        logger.info(f"Transcription successful: '{transcribed_text[:50]}...'")
        return transcribed_text

    except openai.BadRequestError as e:
        logger.error(f"Whisper bad request: {e}")
        return f"[TRANSCRIPTION ERROR: Invalid audio format — {str(e)[:100]}]"
    except openai.AuthenticationError:
        logger.error("Whisper API authentication failed — check OPENAI_API_KEY")
        return "[TRANSCRIPTION ERROR: API key invalid]"
    except openai.RateLimitError:
        logger.warning("Whisper API rate limit reached")
        return "[TRANSCRIPTION ERROR: Rate limit exceeded — please wait a moment]"
    except Exception as e:
        logger.error(f"Whisper transcription error: {e}")
        return f"[TRANSCRIPTION ERROR: {str(e)[:100]}]"


async def transcribe_file(file_path: str) -> str:
    """
    Transcribe an audio file on disk using OpenAI Whisper.
    
    Args:
        file_path: Absolute path to audio file
        
    Returns:
        Transcribed text string
    """
    path = Path(file_path)
    if not path.exists():
        return f"[ERROR: File not found: {file_path}]"

    with open(path, "rb") as f:
        audio_bytes = f.read()

    return await transcribe_audio(audio_bytes, filename=path.name)
