"""
JARVIS Brain — LangChain Agent + GPT-4o + Streaming
Uses create_openai_tools_agent + AgentExecutor with all 10 tools.
"""

import os
import logging
from typing import AsyncGenerator, List, Dict, Any, Optional

from langchain_openai import ChatOpenAI
try:
    from langchain.agents import create_openai_tools_agent, AgentExecutor
except ImportError:
    try:
        from langchain_classic.agents import create_openai_tools_agent, AgentExecutor
    except ImportError:
        # Fallback to generic agent creation if both fail
        from langchain.agents import AgentExecutor
        def create_openai_tools_agent(*args, **kwargs):
            raise ImportError("Could not find create_openai_tools_agent in langchain or langchain_classic")

from langchain_core.messages import HumanMessage, AIMessage, SystemMessage
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
try:
    from langchain.callbacks.streaming_stdout import StreamingStdOutCallbackHandler
except ImportError:
    from langchain_core.callbacks import StreamingStdOutCallbackHandler

from dotenv import load_dotenv

from agent.prompts import JARVIS_SYSTEM_PROMPT, get_time_of_day
from agent.memory import (
    get_conversation_history,
    save_message,
    clear_session,
)
from agent.tools import ALL_TOOLS

load_dotenv()

logger = logging.getLogger(__name__)

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
MODEL_NAME = os.getenv("OPENAI_MODEL", "gpt-4o")


def _build_prompt() -> ChatPromptTemplate:
    """Build the LangChain prompt template for JARVIS."""
    return ChatPromptTemplate.from_messages([
        SystemMessage(content=JARVIS_SYSTEM_PROMPT),
        MessagesPlaceholder(variable_name="chat_history"),
        ("human", "{input}"),
        MessagesPlaceholder(variable_name="agent_scratchpad"),
    ])


def _build_agent() -> AgentExecutor:
    """Build and return the JARVIS AgentExecutor."""
    if not OPENAI_API_KEY or OPENAI_API_KEY == "sk-...":
        raise ValueError(
            "OPENAI_API_KEY is not configured. "
            "Please add your key to the .env file."
        )

    llm = ChatOpenAI(
        model=MODEL_NAME,
        api_key=OPENAI_API_KEY,
        temperature=0.7,
        streaming=True,
    )

    prompt = _build_prompt()
    agent = create_openai_tools_agent(llm, ALL_TOOLS, prompt)
    executor = AgentExecutor(
        agent=agent,
        tools=ALL_TOOLS,
        verbose=True,
        return_intermediate_steps=True,
        max_iterations=5,
        handle_parsing_errors=True,
    )
    return executor


# Singleton agent instance
_agent_executor: Optional[AgentExecutor] = None


def get_agent() -> AgentExecutor:
    """Get or create the singleton AgentExecutor."""
    global _agent_executor
    if _agent_executor is None:
        try:
            _agent_executor = _build_agent()
            logger.info("JARVIS Agent initialized successfully.")
        except Exception as e:
            logger.error(f"Agent initialization failed: {e}")
            raise
    return _agent_executor


def _history_to_langchain(history: List[Dict[str, str]]) -> List:
    """Convert session history to LangChain message objects."""
    messages = []
    for msg in history:
        role = msg.get("role", "")
        content = msg.get("content", "")
        if role == "user":
            messages.append(HumanMessage(content=content))
        elif role == "assistant":
            messages.append(AIMessage(content=content))
    return messages


async def chat(
    user_input: str,
    session_id: str = "default",
    is_first_message: bool = False,
) -> str:
    """
    Process a user message and return JARVIS's full response.
    Handles conversation history from Redis.
    """
    try:
        agent = get_agent()

        # Load conversation history
        history = get_conversation_history(session_id)
        lc_history = _history_to_langchain(history)

        # Prepend first-message greeting instruction
        input_text = user_input
        if is_first_message and not history:
            tod = get_time_of_day()
            input_text = (
                f"{user_input}\n\n[SYSTEM: This is the first message of a new session. "
                f"Begin your response with: 'Good {tod}, Sir. All systems are online. "
                f"How may I assist you today?']"
            )

        # Run agent
        result = await agent.ainvoke({
            "input": input_text,
            "chat_history": lc_history,
        })

        response = result.get("output", "I'm experiencing a momentary systems hiccup, Sir.")

        # Save to memory
        save_message(session_id, "user", user_input)
        save_message(session_id, "assistant", response)

        return response

    except ValueError as e:
        error_str = str(e)
        if "OPENAI_API_KEY" in error_str:
            return (
                "⚠️ JARVIS needs an OpenAI API key to function. "
                "Please add OPENAI_API_KEY to your .env file, Sir."
            )
        raise
    except Exception as e:
        logger.error(f"Chat processing error: {e}")
        return (
            f"I've encountered an unexpected error in my neural networks, Sir. "
            f"Error: {str(e)[:100]}. Please try again."
        )


async def stream_chat(
    user_input: str,
    session_id: str = "default",
    is_first_message: bool = False,
) -> AsyncGenerator[str, None]:
    """
    Stream JARVIS's response token by token.
    Yields string chunks as they arrive from the LLM.
    """
    try:
        llm = ChatOpenAI(
            model=MODEL_NAME,
            api_key=OPENAI_API_KEY,
            temperature=0.7,
            streaming=True,
        )

        history = get_conversation_history(session_id)
        lc_history = _history_to_langchain(history)

        messages = [SystemMessage(content=JARVIS_SYSTEM_PROMPT)]
        messages.extend(lc_history)

        input_text = user_input
        if is_first_message and not history:
            tod = get_time_of_day()
            input_text = (
                f"{user_input}\n\n[Begin your response with: 'Good {tod}, Sir. "
                f"All systems are online. How may I assist you today?']"
            )

        messages.append(HumanMessage(content=input_text))

        full_response = ""
        async for chunk in llm.astream(messages):
            token = chunk.content
            if token:
                full_response += token
                yield token

        # Save after streaming completes
        save_message(session_id, "user", user_input)
        save_message(session_id, "assistant", full_response)

    except ValueError as e:
        error_msg = (
            "⚠️ JARVIS requires an OpenAI API key. "
            "Please configure OPENAI_API_KEY in your .env file, Sir."
        )
        yield error_msg
    except Exception as e:
        logger.error(f"Stream chat error: {e}")
        yield f"I've encountered an interference in my streaming circuits, Sir. Error: {str(e)[:100]}"


async def agent_chat(
    user_input: str,
    session_id: str = "default",
    is_first_message: bool = False,
) -> AsyncGenerator[str, None]:
    """
    Run the full agent (with tools) and stream the final response.
    Tool calls happen synchronously, then the final answer streams.
    """
    try:
        # Use agent for tool-capable response
        response = await chat(user_input, session_id, is_first_message)
        
        # Stream the response character by character for typewriter effect
        for char in response:
            yield char
            
    except Exception as e:
        logger.error(f"Agent chat error: {e}")
        yield f"Systems error, Sir. {str(e)[:100]}"


def reset_session(session_id: str) -> None:
    """Clear conversation history for a session."""
    clear_session(session_id)
    logger.info(f"Session {session_id} cleared.")
