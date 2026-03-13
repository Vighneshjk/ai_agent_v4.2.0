"""
JARVIS FastAPI Application — Main Entry Point
Connects all routes, middleware, and services.
"""

import os
import logging
import asyncio
from contextlib import asynccontextmanager
from pathlib import Path

import uvicorn
from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
from dotenv import load_dotenv

# Load env before importing modules that depend on it
load_dotenv()

from api.chat import router as chat_router
from api.voice import router as voice_router
from agent.memory import get_memory_count

# ──────────────────────────────────────────────
# Logging Configuration
# ──────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("jarvis")

# ──────────────────────────────────────────────
# Environment
# ──────────────────────────────────────────────
BACKEND_PORT = int(os.getenv("BACKEND_PORT", "8000"))
CORS_ORIGINS_RAW = os.getenv("CORS_ORIGINS", "http://localhost:3000")
CORS_ORIGINS = [origin.strip() for origin in CORS_ORIGINS_RAW.split(",")]
CORS_ORIGINS.extend([
    "http://localhost:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3000",
])
CHROMA_PATH = os.getenv("CHROMA_PATH", "./jarvis_memory")


# ──────────────────────────────────────────────
# Lifespan — Startup & Shutdown
# ──────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Handle application startup and shutdown events."""
    logger.info("=" * 60)
    logger.info("  J.A.R.V.I.S — INITIALIZING SYSTEMS...")
    logger.info("=" * 60)

    # Ensure required directories exist
    Path(CHROMA_PATH).mkdir(parents=True, exist_ok=True)
    Path("/tmp").mkdir(parents=True, exist_ok=True) if os.name != "nt" else None

    # Pre-initialize memory system
    try:
        memory_count = get_memory_count()
        logger.info(f"  Memory Banks: {memory_count} stored facts")
    except Exception as e:
        logger.warning(f"  Memory system deferred: {e}")

    # Validate critical API keys
    keys_status = {
        "OpenAI": bool(os.getenv("OPENAI_API_KEY") and os.getenv("OPENAI_API_KEY") != "sk-..."),
        "ElevenLabs": bool(os.getenv("ELEVENLABS_API_KEY") and os.getenv("ELEVENLABS_API_KEY") != "..."),
        "Tavily": bool(os.getenv("TAVILY_API_KEY") and os.getenv("TAVILY_API_KEY") != "tvly-..."),
        "Weather": bool(os.getenv("OPENWEATHERMAP_API_KEY") and os.getenv("OPENWEATHERMAP_API_KEY") != "..."),
    }

    for service, available in keys_status.items():
        status = "✅ Online" if available else "⚠️  Key not configured"
        logger.info(f"  {service}: {status}")

    logger.info("=" * 60)
    logger.info(f"  Backend: http://localhost:{BACKEND_PORT}")
    logger.info(f"  API Docs: http://localhost:{BACKEND_PORT}/docs")
    logger.info("  All systems nominal. JARVIS is ready.")
    logger.info("=" * 60)

    yield  # Application runs here

    # Shutdown
    logger.info("JARVIS: Initiating shutdown sequence...")


# ──────────────────────────────────────────────
# FastAPI App Instance
# ──────────────────────────────────────────────
app = FastAPI(
    title="JARVIS AI Agent",
    description="Just A Rather Very Intelligent System — Iron Man's AI, reimagined.",
    version="4.2.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# ──────────────────────────────────────────────
# CORS Middleware
# ──────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, use CORS_ORIGINS
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ──────────────────────────────────────────────
# Request Logging Middleware
# ──────────────────────────────────────────────
@app.middleware("http")
async def log_requests(request: Request, call_next):
    """Log all incoming requests."""
    logger.info(f"→ {request.method} {request.url.path}")
    response = await call_next(request)
    logger.info(f"← {response.status_code} {request.url.path}")
    return response


# ──────────────────────────────────────────────
# Routers
# ──────────────────────────────────────────────
app.include_router(chat_router)
app.include_router(voice_router)

# Move WebSocket to root level for cleaner path
from api.chat import websocket_chat

@app.websocket("/ws/chat")
async def websocket_endpoint(websocket: WebSocket):
    """Root-level WebSocket endpoint for JARVIS chat streaming."""
    await websocket_chat(websocket)


# ──────────────────────────────────────────────
# Health & Status Endpoints
# ──────────────────────────────────────────────
@app.get("/", tags=["system"])
async def root():
    """JARVIS system status overview."""
    return {
        "name": "J.A.R.V.I.S",
        "version": "4.2.0",
        "status": "online",
        "message": "All systems are nominal.",
        "endpoints": {
            "chat": "/chat",
            "stream": "/chat/stream",
            "websocket": "/ws/chat",
            "transcribe": "/voice/transcribe",
            "speak": "/voice/speak",
            "docs": "/docs",
        },
    }


@app.get("/health", tags=["system"])
async def health_check():
    """Detailed health check for all JARVIS subsystems."""
    import platform
    import psutil

    try:
        memory_count = get_memory_count()
        memory_status = "online"
    except Exception:
        memory_count = 0
        memory_status = "offline"

    return {
        "status": "healthy",
        "version": "4.2.0",
        "system": {
            "os": platform.system(),
            "python": platform.python_version(),
            "cpu_percent": psutil.cpu_percent(),
            "ram_percent": psutil.virtual_memory().percent,
        },
        "services": {
            "api": "online",
            "memory_banks": memory_status,
            "stored_memories": memory_count,
            "openai_configured": bool(os.getenv("OPENAI_API_KEY") and os.getenv("OPENAI_API_KEY") != "sk-..."),
            "elevenlabs_configured": bool(os.getenv("ELEVENLABS_API_KEY") and os.getenv("ELEVENLABS_API_KEY") != "..."),
            "tavily_configured": bool(os.getenv("TAVILY_API_KEY") and os.getenv("TAVILY_API_KEY") != "tvly-..."),
        },
    }


# ──────────────────────────────────────────────
# Serve Audio Files
# ──────────────────────────────────────────────
import tempfile
TEMP_DIR = tempfile.gettempdir()
try:
    app.mount("/audio", StaticFiles(directory=TEMP_DIR), name="audio")
except Exception:
    pass  # Audio directory may not exist yet


# ──────────────────────────────────────────────
# Global Error Handler
# ──────────────────────────────────────────────
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Catch-all exception handler."""
    logger.error(f"Unhandled exception at {request.url}: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={
            "error": "internal_server_error",
            "message": f"A systems error occurred, Sir: {str(exc)[:100]}",
            "path": str(request.url),
        },
    )


# ──────────────────────────────────────────────
# Entry Point
# ──────────────────────────────────────────────
if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=BACKEND_PORT,
        reload=True,
        log_level="info",
        ws_ping_interval=20,
        ws_ping_timeout=60,
    )
