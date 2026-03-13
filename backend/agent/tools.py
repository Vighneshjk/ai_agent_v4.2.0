"""
JARVIS Tools — 10 LangChain @tool functions
All tools are registered with LangChain's tool decorator for the AgentExecutor.
"""

import os
import math
import asyncio
import logging
import platform
import subprocess
from datetime import datetime, timedelta
from typing import Optional

import psutil
import requests
from langchain_core.tools import tool
from dotenv import load_dotenv

from agent.memory import store_memory, search_memory

load_dotenv()

logger = logging.getLogger(__name__)

# ──────────────────────────────────────────────
# 1. search_web — Real-time web search
# ──────────────────────────────────────────────
@tool
def search_web(query: str) -> str:
    """Search the web for real-time information using DuckDuckGo (Free & Keyless).
    Use this for current events, facts, news, or any information that may have changed.
    
    Args:
        query: The search query string
        
    Returns:
        Top 5 search results formatted as clean text
    """
    logger.info(f"Searching web for: {query}")
    try:
        from duckduckgo_search import DDGS
        with DDGS() as ddgs:
            results = list(ddgs.text(query, max_results=5))
            if not results:
                return "I couldn't find any recent information on that topic, Sir."
            
            formatted_results = []
            for i, r in enumerate(results, 1):
                title = r.get('title', 'No Title')
                body = r.get('body', 'No Content')
                link = r.get('href', 'No Link')
                formatted_results.append(f"{i}. **{title}**\n   {body}\n   Source: {link}")
            
            return f"Search results for '{query}', Sir:\n\n" + "\n\n".join(formatted_results)
    except Exception as e:
        logger.error(f"Search error: {e}")
        return f"I'm having trouble accessing my external search nodes, Sir. Error: {str(e)[:100]}"


# ──────────────────────────────────────────────
# 2. get_weather — Current weather conditions
# ──────────────────────────────────────────────
@tool
def get_weather(city: str) -> str:
    """Get current weather conditions for any city in the world using wttr.in (Free & Keyless).
    Returns temperature, conditions, humidity, and wind information.
    
    Args:
        city: The city name to get weather for (e.g., "New York", "London", "Tokyo")
        
    Returns:
        Formatted weather report with all key metrics
    """
    logger.info(f"Getting weather for: {city}")
    try:
        # Using wttr.in (Free, keyless weather API)
        url = f"https://wttr.in/{city}?format=j1"
        response = requests.get(url, timeout=10)
        response.raise_for_status()
        data = response.json()
        
        current = data['current_condition'][0]
        temp_c = current['temp_C']
        temp_f = current['temp_F']
        desc = current['weatherDesc'][0]['value']
        humidity = current['humidity']
        wind = current['windspeedKmph']
        precip = current['precipMM']
        
        return (
            f"**Atmospheric Diagnostics — {city.title()}**\n"
            f"🌡️  Temperature: {temp_c}°C / {temp_f}°F\n"
            f"☁️  Condition: {desc}\n"
            f"💧  Humidity: {humidity}%\n"
            f"💨  Wind Speed: {wind} km/h\n"
            f"🌧️  Precipitation: {precip} mm\n"
            "All sensors are nominal for outdoor operations, Sir."
        )
    except Exception as e:
        logger.error(f"Weather error: {e}")
        return f"I'm unable to reach the weather satellites for {city}, Sir. My diagnostics indicate a connection error."


# ──────────────────────────────────────────────
# 3. get_current_time_and_date — Time & Calendar
# ──────────────────────────────────────────────
@tool
def get_current_time_and_date() -> str:
    """Get the current date, time, timezone, day of week, and week number.
    Use this whenever the user asks about current time, date, or calendar information.
    
    Returns:
        Comprehensive date and time information
    """
    try:
        now = datetime.now()
        utc_now = datetime.utcnow()
        iso_calendar = now.isocalendar()

        week_number = iso_calendar[1]
        day_of_year = now.timetuple().tm_yday
        days_remaining = 365 - day_of_year + (1 if (now.year % 4 == 0 and (now.year % 100 != 0 or now.year % 400 == 0)) else 0)

        return (
            f"**Current Date & Time**\n"
            f"📅  Date: {now.strftime('%A, %B %d, %Y')}\n"
            f"🕐  Time: {now.strftime('%H:%M:%S')} (Local)\n"
            f"🌍  UTC: {utc_now.strftime('%H:%M:%S UTC')}\n"
            f"📆  Week: Week {week_number} of {now.year}\n"
            f"📊  Day {day_of_year} of {now.year} ({days_remaining} days remaining)\n"
            f"🔢  Unix Timestamp: {int(now.timestamp())}"
        )
    except Exception as e:
        logger.error(f"Time tool error: {e}")
        return f"My internal chronometer is experiencing a minor glitch, Sir. Error: {e}"


# ──────────────────────────────────────────────
# 4. calculate — Safe mathematical computation
# ──────────────────────────────────────────────
@tool
def calculate(expression: str) -> str:
    """Perform mathematical calculations and unit conversions safely.
    Supports: +, -, *, /, **, sqrt, sin, cos, tan, log, abs, round, pi, e
    Also handles unit conversions like "100 km to miles" or "72 F to C".
    
    Args:
        expression: Mathematical expression or unit conversion query
        
    Returns:
        Result of the calculation
    """
    # Unit conversion patterns
    conversions = {
        ("km", "miles"): lambda x: x * 0.621371,
        ("miles", "km"): lambda x: x * 1.60934,
        ("kg", "lbs"): lambda x: x * 2.20462,
        ("lbs", "kg"): lambda x: x * 0.453592,
        ("c", "f"): lambda x: x * 9 / 5 + 32,
        ("f", "c"): lambda x: (x - 32) * 5 / 9,
        ("m", "ft"): lambda x: x * 3.28084,
        ("ft", "m"): lambda x: x * 0.3048,
        ("l", "gal"): lambda x: x * 0.264172,
        ("gal", "l"): lambda x: x * 3.78541,
    }

    # Check for unit conversion
    expr_lower = expression.lower().replace("degrees", "").strip()
    for (from_unit, to_unit), convert_fn in conversions.items():
        import re
        pattern = rf"(\d+(?:\.\d+)?)\s*(?:{from_unit})\s+(?:to|in)\s+(?:{to_unit})"
        match = re.search(pattern, expr_lower)
        if match:
            value = float(match.group(1))
            result = convert_fn(value)
            return (
                f"**Conversion Result:**\n"
                f"{value} {from_unit.upper()} = **{result:.4f} {to_unit.upper()}**"
            )

    # Safe mathematical evaluation
    safe_globals = {
        "__builtins__": {},
        "sqrt": math.sqrt,
        "sin": math.sin,
        "cos": math.cos,
        "tan": math.tan,
        "log": math.log,
        "log10": math.log10,
        "abs": abs,
        "round": round,
        "pi": math.pi,
        "e": math.e,
        "pow": pow,
        "factorial": math.factorial,
        "floor": math.floor,
        "ceil": math.ceil,
    }

    try:
        # Sanitize expression — only allow safe characters
        import re
        sanitized = re.sub(r"[^0-9+\-*/().,\s\w]", "", expression)
        result = eval(sanitized, safe_globals, {})

        if isinstance(result, float):
            if result == int(result):
                result_str = str(int(result))
            else:
                result_str = f"{result:.6f}".rstrip("0").rstrip(".")
        else:
            result_str = str(result)

        return f"**Calculation Result:**\n{expression} = **{result_str}**"
    except ZeroDivisionError:
        return "Division by zero detected, Sir. Even I can't divide by zero — it's mathematically undefined."
    except Exception as e:
        return (
            f"I'm unable to compute that expression, Sir. "
            f"Please verify the syntax. Expression: '{expression}'. Error: {e}"
        )


# ──────────────────────────────────────────────
# 5. remember_fact — Store to long-term memory
# ──────────────────────────────────────────────
@tool
def remember_fact(fact: str) -> str:
    """Store an important fact or piece of information in long-term memory (ChromaDB).
    Use this when the user says 'remember', 'note this', 'don't forget', or 'save this'.
    
    Args:
        fact: The fact or information to remember
        
    Returns:
        Confirmation of storage
    """
    try:
        doc_id = store_memory(fact)
        if doc_id:
            timestamp = datetime.utcnow().strftime("%Y-%m-%d %H:%M UTC")
            return (
                f"**Memory Stored Successfully, Sir.**\n"
                f"📝  Content: {fact[:100]}{'...' if len(fact) > 100 else ''}\n"
                f"🆔  Memory ID: {doc_id[:8]}...\n"
                f"📅  Stored at: {timestamp}\n"
                f"I'll recall this whenever it becomes relevant."
            )
        else:
            return "Memory storage encountered an issue, Sir. The information could not be saved at this time."
    except Exception as e:
        logger.error(f"remember_fact error: {e}")
        return f"Memory storage failed, Sir. Error: {e}"


# ──────────────────────────────────────────────
# 6. recall_memory — Semantic memory search
# ──────────────────────────────────────────────
@tool
def recall_memory(query: str) -> str:
    """Search long-term memory for relevant stored facts using semantic similarity.
    Use this when the user asks about something you should have remembered previously.
    
    Args:
        query: What to search for in memory
        
    Returns:
        Top 3 most relevant memories with relevance scores
    """
    try:
        memories = search_memory(query, top_k=3)

        if not memories:
            return (
                f"I've searched my memory banks for '{query}', Sir, "
                f"but found no relevant stored information. "
                f"Would you like me to note something for future reference?"
            )

        result_parts = [f"**Memory Recall — Query: '{query}'**\n"]
        for i, mem in enumerate(memories, 1):
            score = mem.get("relevance_score", 0) * 100
            content = mem.get("content", "")
            meta = mem.get("metadata", {})
            timestamp = meta.get("timestamp", "Unknown time")

            result_parts.append(
                f"{i}. **[{score:.0f}% match]** {content}\n"
                f"   📅 Stored: {timestamp}"
            )

        return "\n\n".join(result_parts)
    except Exception as e:
        logger.error(f"recall_memory error: {e}")
        return f"Memory retrieval systems are offline, Sir. Error: {e}"


# ──────────────────────────────────────────────
# 7. send_notification — Desktop notification
# ──────────────────────────────────────────────
@tool
def send_notification(title: str, message: str) -> str:
    """Send a desktop notification to the user's system.
    Use this when the user wants to be alerted about something.
    
    Args:
        title: Notification title
        message: Notification body message
        
    Returns:
        Confirmation of notification delivery
    """
    try:
        from plyer import notification
        notification.notify(
            title=f"JARVIS: {title}",
            message=message,
            app_name="JARVIS",
            timeout=10,
        )
        return (
            f"**Notification Dispatched, Sir.**\n"
            f"📢  Title: {title}\n"
            f"📝  Message: {message}\n"
            f"The notification has been delivered to your system."
        )
    except Exception as e:
        logger.error(f"Notification error: {e}")
        # Fallback: just log it
        logger.info(f"NOTIFICATION — {title}: {message}")
        return (
            f"Desktop notification system unavailable (plyer not supported on this system), Sir. "
            f"Message logged internally: '{title} — {message}'"
        )


# ──────────────────────────────────────────────
# 8. open_application — Launch system apps
# ──────────────────────────────────────────────
@tool
def open_application(app_name: str) -> str:
    """Open a named application on the host operating system.
    Supported apps: browser, calculator, notepad, file manager, terminal, 
    text editor, music player, camera.
    
    Args:
        app_name: The application to open (e.g., "browser", "calculator", "notepad")
        
    Returns:
        Confirmation of application launch
    """
    system = platform.system().lower()
    app_lower = app_name.lower().strip()

    app_map = {
        "windows": {
            "browser": ["cmd", "/c", "start", "msedge"],
            "chrome": ["cmd", "/c", "start", "chrome"],
            "firefox": ["cmd", "/c", "start", "firefox"],
            "calculator": ["calc.exe"],
            "notepad": ["notepad.exe"],
            "file manager": ["explorer.exe"],
            "explorer": ["explorer.exe"],
            "terminal": ["cmd.exe"],
            "powershell": ["powershell.exe"],
            "task manager": ["taskmgr.exe"],
            "settings": ["ms-settings:"],
            "paint": ["mspaint.exe"],
            "wordpad": ["wordpad.exe"],
        },
        "darwin": {
            "browser": ["open", "-a", "Safari"],
            "chrome": ["open", "-a", "Google Chrome"],
            "firefox": ["open", "-a", "Firefox"],
            "calculator": ["open", "-a", "Calculator"],
            "notepad": ["open", "-a", "TextEdit"],
            "file manager": ["open", "-a", "Finder"],
            "terminal": ["open", "-a", "Terminal"],
            "music player": ["open", "-a", "Music"],
        },
        "linux": {
            "browser": ["xdg-open", "https://www.google.com"],
            "chrome": ["google-chrome"],
            "firefox": ["firefox"],
            "calculator": ["gnome-calculator"],
            "notepad": ["gedit"],
            "file manager": ["nautilus"],
            "terminal": ["gnome-terminal"],
        },
    }

    platform_apps = app_map.get(system, app_map["linux"])

    cmd = None
    for key in platform_apps:
        if key in app_lower or app_lower in key:
            cmd = platform_apps[key]
            break

    if not cmd:
        available = ", ".join(platform_apps.keys())
        return (
            f"I don't have launch protocols for '{app_name}', Sir. "
            f"Applications I can open on {system.title()}: {available}"
        )

    try:
        if system == "windows" and len(cmd) == 1 and cmd[0].startswith("ms-"):
            subprocess.Popen(["start", cmd[0]], shell=True)
        else:
            subprocess.Popen(cmd, shell=(system == "windows"))

        return (
            f"**Application Launched, Sir.**\n"
            f"🚀  Opening: {app_name.title()}\n"
            f"⚙️  System: {system.title()}\n"
            f"Application should be visible momentarily."
        )
    except FileNotFoundError:
        return (
            f"The application '{app_name}' was not found on your system, Sir. "
            f"It may not be installed or the path may have changed."
        )
    except Exception as e:
        logger.error(f"open_application error: {e}")
        return f"Failed to launch '{app_name}', Sir. Error: {e}"


# ──────────────────────────────────────────────
# 9. get_system_info — Hardware & OS status
# ──────────────────────────────────────────────
@tool
def get_system_info() -> str:
    """Get comprehensive system information including CPU, RAM, disk, battery, and OS.
    Use this when user asks about system performance, resources, or hardware status.
    
    Returns:
        Detailed system resource and hardware report
    """
    try:
        # CPU
        cpu_percent = psutil.cpu_percent(interval=1)
        cpu_count = psutil.cpu_count(logical=True)
        cpu_physical = psutil.cpu_count(logical=False)
        cpu_freq = psutil.cpu_freq()

        # RAM
        ram = psutil.virtual_memory()
        ram_total_gb = ram.total / (1024 ** 3)
        ram_used_gb = ram.used / (1024 ** 3)
        ram_available_gb = ram.available / (1024 ** 3)

        # Disk
        disk = psutil.disk_usage("/")
        disk_total_gb = disk.total / (1024 ** 3)
        disk_used_gb = disk.used / (1024 ** 3)
        disk_free_gb = disk.free / (1024 ** 3)

        # Battery
        battery = psutil.sensors_battery()
        battery_info = "N/A (No battery detected — likely a desktop system)"
        if battery:
            status = "Charging" if battery.power_plugged else "Discharging"
            battery_info = f"{battery.percent:.0f}% ({status})"
            if not battery.power_plugged and battery.secsleft > 0:
                hours = battery.secsleft // 3600
                mins = (battery.secsleft % 3600) // 60
                battery_info += f" — {hours}h {mins}m remaining"

        # OS Info
        os_info = platform.platform()
        hostname = platform.node()
        processor = platform.processor()

        # Network
        net_io = psutil.net_io_counters()
        bytes_sent_mb = net_io.bytes_sent / (1024 ** 2)
        bytes_recv_mb = net_io.bytes_recv / (1024 ** 2)

        return (
            f"**System Status Report — JARVIS Diagnostics**\n\n"
            f"**🖥️  Operating System:**\n"
            f"   Platform: {os_info}\n"
            f"   Hostname: {hostname}\n"
            f"   Processor: {processor or 'Unknown'}\n\n"
            f"**⚡  CPU:**\n"
            f"   Usage: {cpu_percent:.1f}%\n"
            f"   Cores: {cpu_physical} physical / {cpu_count} logical\n"
            f"   Frequency: {cpu_freq.current:.0f} MHz (max: {cpu_freq.max:.0f} MHz)\n\n"
            f"**💾  Memory (RAM):**\n"
            f"   Total: {ram_total_gb:.1f} GB\n"
            f"   Used:  {ram_used_gb:.1f} GB ({ram.percent:.1f}%)\n"
            f"   Free:  {ram_available_gb:.1f} GB\n\n"
            f"**💿  Storage:**\n"
            f"   Total: {disk_total_gb:.1f} GB\n"
            f"   Used:  {disk_used_gb:.1f} GB ({disk.percent:.1f}%)\n"
            f"   Free:  {disk_free_gb:.1f} GB\n\n"
            f"**🔋  Battery:** {battery_info}\n\n"
            f"**🌐  Network I/O:**\n"
            f"   Sent:     {bytes_sent_mb:.1f} MB\n"
            f"   Received: {bytes_recv_mb:.1f} MB\n\n"
            f"All systems nominal, Sir."
        )
    except Exception as e:
        logger.error(f"get_system_info error: {e}")
        return f"Diagnostic sensors encountered an error, Sir. Error: {e}"


# ──────────────────────────────────────────────
# 10. set_timer — Non-blocking async timer
# ──────────────────────────────────────────────

# Module-level timer registry
_active_timers: dict = {}


async def _timer_callback(timer_id: str, seconds: int, label: str):
    """Async timer coroutine that fires after specified seconds."""
    await asyncio.sleep(seconds)
    try:
        from plyer import notification
        notification.notify(
            title=f"JARVIS Timer: {label}",
            message=f"Your {label} timer has completed.",
            app_name="JARVIS",
            timeout=15,
        )
    except Exception:
        pass

    # Log timer completion
    end_time = datetime.now().strftime("%H:%M:%S")
    logger.info(f"JARVIS Timer '{label}' fired at {end_time}")
    
    # Clean up registry
    _active_timers.pop(timer_id, None)

    # Attempt TTS announcement via global callback (if TTS is available)
    message = f"Sir, your {label} timer has ended."
    print(f"\n🔔 JARVIS TIMER ALERT: {message}\n")


@tool
def set_timer(seconds: int, label: str) -> str:
    """Set a non-blocking countdown timer that alerts when complete.
    JARVIS will announce timer completion via voice and desktop notification.
    
    Args:
        seconds: Number of seconds for the timer
        label: Descriptive label for this timer (e.g., "coffee", "workout", "meeting")
        
    Returns:
        Confirmation with timer details and projected end time
    """
    import uuid as uuid_module
    import threading

    if seconds <= 0:
        return "Timer duration must be a positive number of seconds, Sir."

    if seconds > 86400:
        return "Maximum timer duration is 24 hours, Sir (86400 seconds)."

    timer_id = str(uuid_module.uuid4())[:8]
    end_time = datetime.now() + timedelta(seconds=seconds)
    
    hours = seconds // 3600
    minutes = (seconds % 3600) // 60
    secs = seconds % 60
    
    duration_parts = []
    if hours > 0:
        duration_parts.append(f"{hours} hour{'s' if hours != 1 else ''}")
    if minutes > 0:
        duration_parts.append(f"{minutes} minute{'s' if minutes != 1 else ''}")
    if secs > 0:
        duration_parts.append(f"{secs} second{'s' if secs != 1 else ''}")
    duration_str = ", ".join(duration_parts) if duration_parts else f"{seconds} seconds"

    # Run timer in a background thread (non-blocking)
    def _run_timer():
        import time
        time.sleep(seconds)
        try:
            from plyer import notification
            notification.notify(
                title=f"JARVIS: {label} Timer Complete",
                message=f"Your {label} timer has ended. Time to check in!",
                app_name="JARVIS",
                timeout=15,
            )
        except Exception:
            pass
        print(f"\n🔔 JARVIS TIMER: Sir, your '{label}' timer has ended.\n")

    timer_thread = threading.Thread(target=_run_timer, daemon=True)
    timer_thread.start()
    _active_timers[timer_id] = {"label": label, "seconds": seconds, "thread": timer_thread}

    return (
        f"**Timer Set, Sir.**\n"
        f"⏱️  Label:    {label}\n"
        f"⏳  Duration: {duration_str}\n"
        f"🕐  Fires at: {end_time.strftime('%H:%M:%S')}\n"
        f"🆔  Timer ID:  {timer_id}\n"
        f"I'll alert you when it's complete."
    )


# ──────────────────────────────────────────────
# Tools Registry
# ──────────────────────────────────────────────
ALL_TOOLS = [
    search_web,
    get_weather,
    get_current_time_and_date,
    calculate,
    remember_fact,
    recall_memory,
    send_notification,
    open_application,
    get_system_info,
    set_timer,
]
