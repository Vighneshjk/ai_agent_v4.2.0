# J.A.R.V.I.S — Just A Rather Very Intelligent System

> *"Good morning, Sir. All systems are online."*

A production-ready personal AI assistant inspired by Iron Man's JARVIS, built with GPT-4o, LangChain agents, voice I/O, and a stunning holographic HUD interface rendered with Three.js.

---

## 🎯 Features

| Category | Capability | Free Tier / Keyless |
|---|---|---|
| 🧠 **AI Brain** | GPT-4o (Brain) | OpenAI $5 Credit / Local (Ollama) |
| 🎤 **Voice Input** | Whisper API | OpenAI pay-as-you-go |
| 🔊 **Voice Output** | ElevenLabs TTS | **Free Tier** (10k chars/mo) |
| 🔍 **Web Search** | **DuckDuckGo** | **100% Free & Keyless** |
| 🌦️ **Weather** | **wttr.in** | **100% Free & Keyless** |
| 💾 **Memory** | Redis + ChromaDB | **Open Source (Free)** |
| ⚡ **Streaming** | WebSocket | **Free** |
| 🎮 **Wake Word** | Porcupine | **Free Tier** |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         BROWSER (Next.js 14)                    │
│  ┌──────────────┐  ┌─────────────┐  ┌──────────────────────┐   │
│  │  Three.js    │  │  Chat Panel  │  │  HUD Overlay         │   │
│  │  Orb + FX   │  │  (streaming) │  │  (brackets + scan)   │   │
│  └──────────────┘  └─────────────┘  └──────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              │ WebSocket / REST
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                       FASTAPI BACKEND                           │
│  ┌──────────────┐  ┌─────────────┐  ┌──────────────────────┐   │
│  │  LangChain   │  │  Voice API  │  │  Memory System       │   │
│  │  Agent+Tools │  │  STT + TTS  │  │  Redis + ChromaDB    │   │
│  └──────────────┘  └─────────────┘  └──────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              │
                   ┌──────────┴──────────┐
                   ▼                     ▼
            GPT-4o (OpenAI)       External APIs
            ElevenLabs TTS        (Search/Weather)
```

---

## 📁 Project Structure

```
jarvis/
├── backend/
│   ├── main.py                  # FastAPI app entry point
│   ├── agent/
│   │   ├── brain.py             # LangChain agent + GPT-4o
│   │   ├── tools.py             # 10 LangChain tools
│   │   ├── memory.py            # Redis + ChromaDB
│   │   └── prompts.py           # JARVIS personality
│   ├── voice/
│   │   ├── stt.py               # Whisper transcription
│   │   ├── tts.py               # ElevenLabs synthesis
│   │   └── wake.py              # Porcupine wake word
│   ├── api/
│   │   ├── chat.py              # Chat + WebSocket routes
│   │   └── voice.py             # Voice API routes
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.tsx
│   │   │   └── page.tsx
│   │   ├── components/
│   │   │   ├── JarvisOrb.tsx    # Three.js 3D orb
│   │   │   ├── HUDOverlay.tsx   # Iron Man HUD
│   │   │   ├── ChatPanel.tsx    # Message history
│   │   │   ├── InputBar.tsx     # Voice + text input
│   │   │   ├── StatusBar.tsx    # Top bar + clock
│   │   │   ├── BootSequence.tsx # Startup animation
│   │   │   └── AudioWave.tsx    # Mic waveform
│   │   ├── hooks/
│   │   │   ├── useJarvis.ts     # Main logic hook
│   │   │   ├── useVoice.ts      # Voice recording hook
│   │   │   └── useWebSocket.ts  # WS streaming hook
│   │   └── store/
│   │       └── jarvisStore.ts   # Zustand state
│   └── Dockerfile
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## 🚀 Quick Start

### Prerequisites

- Python 3.11+
- Node.js 20+
- Redis (or Docker)
- API Keys (see below)

### Step 1 — Clone & Setup Environment

```bash
# Navigate to the jarvis folder
cd jarvis

# Copy and fill in your API keys
cp .env.example .env
# Edit .env with your actual API keys
```

### Step 2 — Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv .venv

# Activate (Windows PowerShell)
.venv\Scripts\Activate.ps1

# Activate (Mac/Linux)
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Start JARVIS backend
python main.py
# Or with uvicorn directly:
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Backend will be live at: **http://localhost:8000**
API docs at: **http://localhost:8000/docs**

### Step 3 — Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

Frontend will be live at: **http://localhost:3000**

### Step 4 — Start Redis (required for memory)

```bash
# Using Docker (recommended)
docker run -d -p 6379:6379 redis:7-alpine

# Or install Redis locally:
# Windows: https://github.com/tporadowski/redis/releases
# Mac: brew install redis && brew services start redis
# Linux: sudo apt install redis-server && sudo systemctl start redis
```

---

## 🐳 Docker Deployment

```bash
# Build and start all services
docker-compose up --build

# Run in background
docker-compose up -d --build

# View logs
docker-compose logs -f backend

# Stop all services
docker-compose down

# Stop and remove volumes
docker-compose down -v
```

Services:
- **Frontend**: http://localhost:3000
- **Backend**: http://localhost:8000
- **Redis**: localhost:6379

---

## 🔑 API Keys — How to Get Them

### 1. OpenAI API Key (Required)
- Visit: https://platform.openai.com/api-keys
- Create a new API key
- Ensure GPT-4o access is enabled on your account
- Add to `.env`: `OPENAI_API_KEY=sk-...`

### 2. ElevenLabs API Key (Voice Output)
- Visit: https://elevenlabs.io/
- Sign up for a free account
- Go to Profile → API Keys
- Copy your API key
- Add to `.env`: `ELEVENLABS_API_KEY=...`
- Default voice is "Adam" (ID: `pNInz6obpgDQGcFmaJgB`)
- To change voice: go to ElevenLabs → Voice Library → copy Voice ID

### 3. Tavily API Key (Web Search)
- Visit: https://tavily.com/
- Sign up for a free account (1,000 free searches/month)
- Copy your API key from the dashboard
- Add to `.env`: `TAVILY_API_KEY=tvly-...`

### 4. OpenWeatherMap API Key (Weather)
- Visit: https://openweathermap.org/api
- Create a free account
- Go to API Keys tab in your profile
- Copy the default key (or create a new one)
- Add to `.env`: `OPENWEATHERMAP_API_KEY=...`

### 5. Picovoice Access Key (Wake Word — Optional)
- Visit: https://console.picovoice.ai/
- Create a free account (no credit card required)
- Copy your Access Key from the console
- Add to `.env`: `PICOVOICE_ACCESS_KEY=...`
- Skip if you don't need always-on wake word detection

---

## 🛠️ Available JARVIS Tools

| Tool | Description | Example |
|------|-------------|---------|
| `search_web` | Real-time web search | "Search for latest AI news" |
| `get_weather` | Weather conditions | "What's the weather in Tokyo?" |
| `get_current_time_and_date` | Date/time info | "What day is it?" |
| `calculate` | Math + conversions | "What's 15% of 847?" |
| `remember_fact` | Store to memory | "Remember I prefer dark mode" |
| `recall_memory` | Search memories | "What do you know about me?" |
| `send_notification` | Desktop alert | "Notify me in 10 minutes" |
| `open_application` | Launch apps | "Open the browser" |
| `get_system_info` | System diagnostics | "Show me system status" |
| `set_timer` | Countdown timer | "Set a 5 minute timer" |

---

## 🌐 API Endpoints

```
POST   /chat                    — Full chat response
POST   /chat/stream             — SSE streaming chat
WS     /ws/chat                 — WebSocket streaming
POST   /chat/reset              — Clear session
GET    /chat/history/{id}       — Conversation history
POST   /voice/transcribe        — Audio → Text (Whisper)
POST   /voice/speak             — Text → Audio (ElevenLabs)
GET    /voice/status            — Voice system status
GET    /health                  — System health check
GET    /docs                    — Swagger API docs
```

---

## ☁️ Deploy to Railway

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# Initialize project
railway init

# Add environment variables
railway variables set OPENAI_API_KEY=sk-...
# (repeat for all .env variables)

# Deploy
railway up
```

---

## ☁️ Deploy to VPS with Docker

```bash
# SSH into your VPS
ssh user@your-vps-ip

# Clone the project
git clone <your-repo-url>
cd jarvis

# Create .env file
cp .env.example .env
nano .env  # fill in your API keys

# Deploy
docker-compose up -d --build

# Set up Nginx reverse proxy (optional)
# Point port 80 → 3000 for frontend
# Point port 80/api → 8000 for backend
```

---

## 🎨 UI Customization

### Orb Colors
Edit `JarvisOrb.tsx` — `ORB_CONFIGS`:
```typescript
idle: { orbColor: 0x0077cc, ... }       // Blue
listening: { orbColor: 0x00ffff, ... }   // Cyan
thinking: { orbColor: 0xffb300, ... }    // Amber
speaking: { orbColor: 0x00bfff, ... }    // Electric blue
```

### HUD Colors
Edit `globals.css`:
```css
--jarvis-blue: #00BFFF;  /* Change to any color */
```

---

## 📋 Troubleshooting

| Problem | Solution |
|---------|----------|
| Backend won't start | Check `OPENAI_API_KEY` in `.env` |
| No voice output | Check `ELEVENLABS_API_KEY`, ensure credits available |
| Redis connection error | Start Redis: `docker run -d -p 6379:6379 redis:7-alpine` |
| PyAudio install fails | Install PortAudio: `sudo apt install portaudio19-dev` (Linux) |
| WebSocket disconnects | Check firewall, ensure port 8000 is accessible |
| Mic not working | Grant browser microphone permissions |
| Wake word not detected | Check `PICOVOICE_ACCESS_KEY` |

---

## 🔒 Security Notes

- **Never commit `.env`** — it's in `.gitignore`
- API keys are loaded via `python-dotenv`, never hardcoded
- CORS is configured — update `CORS_ORIGINS` for production
- The wake word listener runs locally — no audio sent to cloud
- Redis session data expires after 7 days automatically

---

## 📜 License

MIT License — Build your own Tony Stark experience.

---

*"The truth is... I am Iron Man."* 🫀

**Built with ❤️ using Next.js 14, FastAPI, LangChain, and Three.js**
