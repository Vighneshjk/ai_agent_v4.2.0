"""
JARVIS Memory System
- Redis: Short-term conversational memory (last 10 messages)
- ChromaDB: Long-term semantic memory (RAG)
- sentence-transformers: Embedding generation
"""

import os
import json
import uuid
import logging
from datetime import datetime
from typing import Optional, List, Dict, Any

import redis
from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)

# ──────────────────────────────────────────────
# Redis Configuration
# ──────────────────────────────────────────────
REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379")
CONVERSATION_WINDOW = 10  # Keep last 10 message pairs


def get_redis_client() -> Optional[redis.Redis]:
    """Create and return a Redis client connection."""
    try:
        client = redis.Redis.from_url(
            REDIS_URL,
            decode_responses=True,
            socket_connect_timeout=5,
            socket_timeout=5,
        )
        client.ping()
        logger.info("Redis connection established successfully.")
        return client
    except redis.ConnectionError as e:
        logger.warning(f"Redis unavailable: {e}. Falling back to in-memory storage.")
        return None
    except Exception as e:
        logger.error(f"Unexpected Redis error: {e}")
        return None


# Fallback in-memory storage when Redis is unavailable
_in_memory_store: Dict[str, List[Dict[str, Any]]] = {}


def save_message(session_id: str, role: str, content: str) -> None:
    """Save a message to Redis or in-memory store."""
    message = {
        "role": role,
        "content": content,
        "timestamp": datetime.utcnow().isoformat(),
    }

    client = get_redis_client()
    key = f"jarvis:session:{session_id}:messages"

    if client:
        try:
            client.rpush(key, json.dumps(message))
            # Keep only the last CONVERSATION_WINDOW * 2 messages (user + assistant pairs)
            total = client.llen(key)
            max_messages = CONVERSATION_WINDOW * 2
            if total > max_messages:
                client.ltrim(key, total - max_messages, -1)
            client.expire(key, 86400 * 7)  # 7-day TTL
        except Exception as e:
            logger.error(f"Redis save error: {e}")
    else:
        if session_id not in _in_memory_store:
            _in_memory_store[session_id] = []
        _in_memory_store[session_id].append(message)
        max_messages = CONVERSATION_WINDOW * 2
        if len(_in_memory_store[session_id]) > max_messages:
            _in_memory_store[session_id] = _in_memory_store[session_id][-max_messages:]


def get_conversation_history(session_id: str) -> List[Dict[str, str]]:
    """Retrieve conversation history for a session."""
    client = get_redis_client()
    key = f"jarvis:session:{session_id}:messages"

    if client:
        try:
            raw_messages = client.lrange(key, 0, -1)
            messages = [json.loads(m) for m in raw_messages]
            return [{"role": m["role"], "content": m["content"]} for m in messages]
        except Exception as e:
            logger.error(f"Redis get error: {e}")
            return []
    else:
        messages = _in_memory_store.get(session_id, [])
        return [{"role": m["role"], "content": m["content"]} for m in messages]


def clear_session(session_id: str) -> None:
    """Clear all messages for a session."""
    client = get_redis_client()
    key = f"jarvis:session:{session_id}:messages"

    if client:
        try:
            client.delete(key)
        except Exception as e:
            logger.error(f"Redis clear error: {e}")
    else:
        _in_memory_store.pop(session_id, None)


# ──────────────────────────────────────────────
# ChromaDB Configuration (Long-Term Memory)
# ──────────────────────────────────────────────
CHROMA_PATH = os.getenv("CHROMA_PATH", "./jarvis_memory")

_chroma_client = None
_chroma_collection = None
_embedding_model = None


def _get_embedding_model():
    """Lazy-load the sentence-transformers model."""
    global _embedding_model
    if _embedding_model is None:
        try:
            from sentence_transformers import SentenceTransformer
            _embedding_model = SentenceTransformer("all-MiniLM-L6-v2")
            logger.info("Embedding model loaded: all-MiniLM-L6-v2")
        except Exception as e:
            logger.error(f"Failed to load embedding model: {e}")
    return _embedding_model


def _get_chroma_collection():
    """Initialize and return ChromaDB collection."""
    global _chroma_client, _chroma_collection
    if _chroma_collection is not None:
        return _chroma_collection

    try:
        import chromadb
        from chromadb.config import Settings

        os.makedirs(CHROMA_PATH, exist_ok=True)
        _chroma_client = chromadb.PersistentClient(path=CHROMA_PATH)
        _chroma_collection = _chroma_client.get_or_create_collection(
            name="jarvis_memories",
            metadata={"hnsw:space": "cosine"},
        )
        logger.info(f"ChromaDB initialized at: {CHROMA_PATH}")
        return _chroma_collection
    except Exception as e:
        logger.error(f"ChromaDB initialization failed: {e}")
        return None


def store_memory(fact: str, metadata: Optional[Dict] = None) -> str:
    """Store a fact in ChromaDB with embeddings."""
    collection = _get_chroma_collection()
    model = _get_embedding_model()

    if collection is None or model is None:
        return "Memory storage unavailable at this time, Sir."

    try:
        embedding = model.encode(fact).tolist()
        doc_id = str(uuid.uuid4())
        meta = {
            "timestamp": datetime.utcnow().isoformat(),
            "source": "user_instruction",
        }
        if metadata:
            meta.update(metadata)

        collection.add(
            documents=[fact],
            embeddings=[embedding],
            ids=[doc_id],
            metadatas=[meta],
        )
        logger.info(f"Memory stored: {doc_id} — {fact[:50]}...")
        return doc_id
    except Exception as e:
        logger.error(f"Memory storage error: {e}")
        return None


def search_memory(query: str, top_k: int = 3) -> List[Dict[str, Any]]:
    """Perform semantic search on stored memories."""
    collection = _get_chroma_collection()
    model = _get_embedding_model()

    if collection is None or model is None:
        return []

    try:
        query_embedding = model.encode(query).tolist()
        results = collection.query(
            query_embeddings=[query_embedding],
            n_results=min(top_k, max(1, collection.count())),
            include=["documents", "metadatas", "distances"],
        )

        memories = []
        if results and results["documents"]:
            for i, doc in enumerate(results["documents"][0]):
                memories.append({
                    "content": doc,
                    "metadata": results["metadatas"][0][i] if results["metadatas"] else {},
                    "relevance_score": 1 - results["distances"][0][i] if results["distances"] else 0,
                })
        return memories
    except Exception as e:
        logger.error(f"Memory search error: {e}")
        return []


def get_memory_count() -> int:
    """Get the total number of memories stored."""
    collection = _get_chroma_collection()
    if collection is None:
        return 0
    try:
        return collection.count()
    except Exception:
        return 0
