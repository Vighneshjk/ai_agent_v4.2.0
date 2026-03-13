"""
JARVIS Chat API Routes
POST /chat — Full agent response
GET  /ws/chat — WebSocket for real-time token streaming
"""

import json
import logging
import uuid
from typing import Optional

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from agent.brain import chat, stream_chat, agent_chat, reset_session
from agent.memory import get_conversation_history

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/chat", tags=["chat"])


# ──────────────────────────────────────────────
# Pydantic Models
# ──────────────────────────────────────────────
class ChatRequest(BaseModel):
    message: str
    session_id: Optional[str] = "default"
    stream: Optional[bool] = False
    use_tools: Optional[bool] = True


class ChatResponse(BaseModel):
    response: str
    session_id: str
    message_id: str


class ResetRequest(BaseModel):
    session_id: str


# ──────────────────────────────────────────────
# Track first-message sessions
# ──────────────────────────────────────────────
_first_message_sessions: set = set()


def _is_first_message(session_id: str) -> bool:
    """Check if this is the first message in a session."""
    history = get_conversation_history(session_id)
    return len(history) == 0


# ──────────────────────────────────────────────
# POST /chat — Standard chat
# ──────────────────────────────────────────────
@router.post("", response_model=ChatResponse)
async def post_chat(request: ChatRequest):
    """Send a message to JARVIS and get a complete response."""
    if not request.message or not request.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty, Sir.")

    session_id = request.session_id or "default"
    message_id = str(uuid.uuid4())
    is_first = _is_first_message(session_id)

    try:
        response = await chat(
            user_input=request.message.strip(),
            session_id=session_id,
            is_first_message=is_first,
        )

        return ChatResponse(
            response=response,
            session_id=session_id,
            message_id=message_id,
        )
    except Exception as e:
        logger.error(f"Chat endpoint error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ──────────────────────────────────────────────
# POST /chat/stream — SSE Streaming
# ──────────────────────────────────────────────
@router.post("/stream")
async def post_chat_stream(request: ChatRequest):
    """Stream JARVIS's response as Server-Sent Events (SSE)."""
    if not request.message or not request.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    session_id = request.session_id or "default"
    is_first = _is_first_message(session_id)

    async def token_generator():
        yield "data: [START]\n\n"
        try:
            async for token in stream_chat(
                user_input=request.message.strip(),
                session_id=session_id,
                is_first_message=is_first,
            ):
                # SSE format: "data: <token>\n\n"
                # Escape newlines in token
                escaped = token.replace("\n", "\\n")
                yield f"data: {escaped}\n\n"
        except Exception as e:
            logger.error(f"Stream error: {e}")
            yield f"data: [ERROR: {str(e)[:100]}]\n\n"
        finally:
            yield "data: [DONE]\n\n"

    return StreamingResponse(
        token_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


# ──────────────────────────────────────────────
# WebSocket /ws/chat — Real-time streaming
# ──────────────────────────────────────────────
@router.websocket("/ws")
async def websocket_chat(websocket: WebSocket):
    """WebSocket endpoint for real-time bidirectional JARVIS communication."""
    await websocket.accept()
    session_id = f"ws_{str(uuid.uuid4())[:8]}"
    logger.info(f"WebSocket connection opened: {session_id}")

    try:
        # Send connection acknowledgment
        await websocket.send_json({
            "type": "connected",
            "session_id": session_id,
            "message": "JARVIS WebSocket online. Awaiting your command, Sir.",
        })

        while True:
            # Receive message
            raw_data = await websocket.receive_text()

            try:
                data = json.loads(raw_data)
                user_message = data.get("message", "").strip()
                req_session = data.get("session_id", session_id)
                use_agent = data.get("use_tools", True)
            except json.JSONDecodeError:
                user_message = raw_data.strip()
                req_session = session_id
                use_agent = True

            if not user_message:
                await websocket.send_json({"type": "error", "message": "Empty message received"})
                continue

            is_first = _is_first_message(req_session)
            message_id = str(uuid.uuid4())

            # Signal start of response
            await websocket.send_json({
                "type": "start",
                "message_id": message_id,
                "session_id": req_session,
            })

            # Stream response tokens
            full_response = ""
            try:
                if use_agent:
                    async for token in agent_chat(user_message, req_session, is_first):
                        full_response += token
                        await websocket.send_json({
                            "type": "token",
                            "token": token,
                            "message_id": message_id,
                        })
                else:
                    async for token in stream_chat(user_message, req_session, is_first):
                        full_response += token
                        await websocket.send_json({
                            "type": "token",
                            "token": token,
                            "message_id": message_id,
                        })
            except Exception as e:
                logger.error(f"WebSocket stream error: {e}")
                await websocket.send_json({
                    "type": "error",
                    "message": str(e)[:100],
                    "message_id": message_id,
                })

            # Signal end of response
            await websocket.send_json({
                "type": "done",
                "message_id": message_id,
                "full_response": full_response,
            })

    except WebSocketDisconnect:
        logger.info(f"WebSocket disconnected: {session_id}")
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        try:
            await websocket.send_json({"type": "error", "message": str(e)})
        except Exception:
            pass


# ──────────────────────────────────────────────
# POST /chat/reset — Clear session history
# ──────────────────────────────────────────────
@router.post("/reset")
async def reset_chat_session(request: ResetRequest):
    """Clear JARVIS's memory for a specific session."""
    reset_session(request.session_id)
    return {
        "status": "success",
        "message": f"Session {request.session_id} cleared. Starting fresh, Sir.",
    }


# ──────────────────────────────────────────────
# GET /chat/history — Retrieve conversation
# ──────────────────────────────────────────────
@router.get("/history/{session_id}")
async def get_history(session_id: str):
    """Get conversation history for a session."""
    history = get_conversation_history(session_id)
    return {
        "session_id": session_id,
        "message_count": len(history),
        "messages": history,
    }
