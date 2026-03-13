"""
JARVIS Voice API Routes
POST /voice/transcribe — Audio → Text (Whisper)
POST /voice/speak     — Text → Audio (ElevenLabs)
GET  /audio/*         — Serve generated audio files
"""

import os
import logging
import tempfile
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from fastapi.responses import FileResponse, StreamingResponse, Response
from pydantic import BaseModel

from voice.stt import transcribe_audio
from voice.tts import text_to_speech, text_to_speech_stream, AUDIO_OUTPUT_PATH

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/voice", tags=["voice"])

SUPPORTED_AUDIO_FORMATS = {
    "audio/webm", "audio/mp4", "audio/mpeg",
    "audio/wav", "audio/ogg", "audio/flac",
    "video/webm",  # Browser MediaRecorder outputs video/webm
}


# ──────────────────────────────────────────────
# POST /voice/transcribe — Speech-to-Text
# ──────────────────────────────────────────────
@router.post("/transcribe")
async def transcribe_voice(
    audio: UploadFile = File(..., description="Audio file recorded from browser"),
    language: str = Form(default="en"),
    session_id: str = Form(default="default"),
):
    """
    Transcribe audio file to text using OpenAI Whisper.
    Accepts webm, mp4, wav, ogg, flac audio files.
    Returns transcribed text for display and processing.
    """
    if not audio:
        raise HTTPException(status_code=400, detail="No audio file provided, Sir.")

    # Read audio bytes
    audio_bytes = await audio.read()

    if len(audio_bytes) < 100:
        raise HTTPException(
            status_code=400,
            detail="Audio file is too small. Please record at least 1 second of audio.",
        )

    if len(audio_bytes) > 25 * 1024 * 1024:  # 25MB limit
        raise HTTPException(
            status_code=413,
            detail="Audio file exceeds 25MB limit. Please record a shorter clip.",
        )

    filename = audio.filename or "recording.webm"
    logger.info(
        f"Transcription request — file: {filename}, "
        f"size: {len(audio_bytes)} bytes, "
        f"content_type: {audio.content_type}"
    )

    # Transcribe via Whisper
    transcription = await transcribe_audio(
        audio_bytes=audio_bytes,
        filename=filename,
        language=language,
    )

    if transcription.startswith("[ERROR"):
        raise HTTPException(status_code=500, detail=transcription)

    logger.info(f"Transcription result: '{transcription[:80]}...'")

    return {
        "transcription": transcription,
        "session_id": session_id,
        "filename": filename,
        "size_bytes": len(audio_bytes),
    }


# ──────────────────────────────────────────────
# POST /voice/speak — Text-to-Speech
# ──────────────────────────────────────────────
class SpeakRequest(BaseModel):
    text: str
    voice_id: Optional[str] = None
    stream: Optional[bool] = False


@router.post("/speak")
async def speak(request: SpeakRequest):
    """
    Convert text to JARVIS voice (ElevenLabs TTS).
    Returns an MP3 audio file directly if stream=False,
    or streams audio bytes if stream=True.
    """
    if not request.text or not request.text.strip():
        raise HTTPException(status_code=400, detail="No text provided for speech synthesis.")

    if len(request.text) > 5000:
        raise HTTPException(status_code=400, detail="Text too long. Maximum 5000 characters.")

    logger.info(f"TTS request — {len(request.text)} chars, stream={request.stream}")

    if request.stream:
        # Stream audio bytes
        async def audio_generator():
            async for chunk in text_to_speech_stream(request.text, request.voice_id):
                yield chunk

        return StreamingResponse(
            audio_generator(),
            media_type="audio/mpeg",
            headers={"Content-Disposition": "attachment; filename=jarvis_speech.mp3"},
        )
    else:
        # Return full audio file
        audio_bytes = await text_to_speech(request.text, request.voice_id)

        if audio_bytes is None:
            # TTS unavailable — return 204 so frontend knows to skip audio playback
            return Response(
                status_code=204,
                headers={"X-TTS-Status": "unavailable"},
            )

        return Response(
            content=audio_bytes,
            media_type="audio/mpeg",
            headers={
                "Content-Disposition": "attachment; filename=jarvis_reply.mp3",
                "Content-Length": str(len(audio_bytes)),
                "Cache-Control": "no-cache",
            },
        )


# ──────────────────────────────────────────────
# GET /audio/jarvis_reply.mp3 — Serve cached audio
# ──────────────────────────────────────────────
@router.get("/audio/jarvis_reply.mp3")
async def get_cached_audio():
    """Serve the most recently generated JARVIS audio response."""
    if not os.path.exists(AUDIO_OUTPUT_PATH):
        raise HTTPException(
            status_code=404,
            detail="No cached audio available. Generate a speech response first.",
        )

    return FileResponse(
        path=AUDIO_OUTPUT_PATH,
        media_type="audio/mpeg",
        filename="jarvis_reply.mp3",
        headers={"Cache-Control": "no-cache"},
    )


# ──────────────────────────────────────────────
# GET /voice/status — Voice system health check
# ──────────────────────────────────────────────
@router.get("/status")
async def voice_status():
    """Check voice system availability."""
    stt_available = bool(
        os.getenv("OPENAI_API_KEY") and
        os.getenv("OPENAI_API_KEY") != "sk-..."
    )
    tts_available = bool(
        os.getenv("ELEVENLABS_API_KEY") and
        os.getenv("ELEVENLABS_API_KEY") != "..."
    )

    return {
        "stt": {
            "available": stt_available,
            "model": "whisper-1",
            "provider": "OpenAI",
        },
        "tts": {
            "available": tts_available,
            "voice_id": os.getenv("ELEVENLABS_VOICE_ID", "pNInz6obpgDQGcFmaJgB"),
            "provider": "ElevenLabs",
        },
    }
