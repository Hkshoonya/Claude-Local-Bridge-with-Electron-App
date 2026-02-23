<p align="center">
  <img src="https://img.shields.io/badge/Claude-Anthropic-green?style=for-the-badge" alt="Claude" />
  <img src="https://img.shields.io/badge/Electron-47848F?style=for-the-badge&logo=electron&logoColor=white" alt="Electron" />
  <img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-blue?style=for-the-badge" alt="Platform" />
</p>

<h1 align="center">Claude Local Bridge (Electron)</h1>
<p align="center">
  <strong>Run Claude locally as a desktop app with a license-protected HTTP bridge — or deploy to the cloud as your personal API.</strong>
</p>

<p align="center">
  Supports two UI flows, two auth modes, and cloud deployment with CLI or API access.
</p>

---

## Description

**Claude Local Bridge** is a desktop application that brings [Claude](https://claude.ai) to your machine behind a local HTTP bridge. Use it with a **license-protected** form UI, a **chat-style** Next.js interface, or deploy it to a **cloud server** and access it via CLI or HTTP API — all with your choice of **Messages API** (API key) or **Claude CLI** (OAuth).

| Capability | Description |
|------------|-------------|
| **Desktop** | Electron app for Windows, macOS, and Linux/Unix |
| **License protection** | Flow 1 uses Ed25519-signed licenses with expiry checks |
| **Two auth modes** | Messages API (API key) or Claude CLI (OAuth) |
| **Cloud deployment** | Deploy to Render, Docker, or Linux/Unix VPS |
| **CLI + API** | Access via terminal script or HTTP (curl, Chat UI) |

---

## Features

- **Flow 1 (License-protected)** — Express bridge + Electron form UI; paste license to unlock
- **Flow 2 (Dev/Chat)** — Next.js chat UI + Claude Electron Agent; no license required
- **Messages API** — Use `ANTHROPIC_API_KEY` from [Claude Console](https://console.anthropic.com/)
- **Claude CLI** — Use `USE_CLAUDE_CLI=1`; spawns official `claude` CLI with OAuth (no API key)
- **Cloud API** — Deploy `server/api-server.js` to expose Claude as a personal API
- **Linux/Unix VPS** — Install on cloud, authenticate on server, choose CLI or API backend

---

## Architecture

### Flow 1: License-Protected Bridge + Electron Form UI

```
┌──────────────────────────────────────────────────────────────────────────┐
│                          YOUR MACHINE (Desktop)                           │
│                                                                          │
│  ┌─────────────┐      HTTP (localhost:7331)      ┌─────────────────────┐ │
│  │   Electron  │ ◄──────────────────────────────►│   Express Bridge    │ │
│  │  Form UI    │    /auth (license)              │   Port 7331         │ │
│  │             │    /agent (NDJSON stream)       │   Ed25519 license   │ │
│  └─────────────┘                                 └──────────┬──────────┘ │
│                                                             │            │
│                                                             ▼            │
│                                              ┌──────────────────────────┐│
│                                              │  Backend (pick one)      ││
│                                              │  • Messages API (key)    ││
│                                              │  • Claude CLI (OAuth)    ││
│                                              └──────────────────────────┘│
└──────────────────────────────────────────────────────────────────────────┘
```

### Flow 2: Next.js Chat UI + Claude Electron Agent

```
┌──────────────────────────────────────────────────────────────────────────┐
│                          YOUR MACHINE (Desktop)                           │
│                                                                          │
│  ┌──────────────────┐      HTTP :3000       ┌─────────────────────────┐  │
│  │  Next.js         │ ◄────────────────────►│  Claude Electron Agent  │  │
│  │  Chat UI         │   loads in window     │  Port 4000 (internal)   │  │
│  │  (React)         │                       │  Embedded API           │  │
│  └──────────────────┘                       └────────────┬────────────┘  │
│                                                           │              │
│                                                           ▼              │
│                                            ┌────────────────────────────┐│
│                                            │  Backend (pick one)        ││
│                                            │  • Messages API (key)      ││
│                                            │  • Claude CLI (OAuth)      ││
│                                            └────────────────────────────┘│
└──────────────────────────────────────────────────────────────────────────┘
```

### Cloud Deployment: Personal API Server

```
┌─────────────────────────────────────────────────────────────────────────┐
│  Cloud Server (Linux/Unix VPS, Render, Docker)                          │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │  server/api-server.js                                              │  │
│  │  • CLI mode: spawns claude (OAuth, no API key)                     │  │
│  │  • API mode: ANTHROPIC_API_KEY (Messages API)                      │  │
│  │  • Optional SERVER_API_KEY for client auth                         │  │
│  │  • Exposes POST /agent (NDJSON stream)                             │  │
│  └───────────────────────────────────────────────────────────────────┘  │
└───────────────────────────────────────┬─────────────────────────────────┘
                                        │ HTTPS
                                        ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  Local Machine / Clients                                                 │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐ │
│  │  Chat UI    │  │  call-      │  │  curl       │  │  fetch / code   │ │
│  │  (Next.js)  │  │  remote-    │  │             │  │                 │ │
│  │             │  │  api.js     │  │             │  │                 │ │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────────┘ │
│       API              CLI            API               API             │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Quick Start

### Flow 1 — License-protected bridge + Electron

```bash
npm start
```

First run: bootstrap creates `.env`, runs license init if needed, verifies backend. When you click **Run**, paste `license.json` and `license.sig.b64` from `~/.claude_local_bridge_license`.

### Flow 2 — Chat UI (no license)

```bash
npm run start:chat
# or: node start.js
```

Starts Next.js UI and the Claude Electron Agent. Bootstrap runs automatically on first run.

**Windows:** Use `Run Claude Agent.bat` or `npm run start:chat`. Verify CLI mode: `npm run verify:cli`.

---

## Commands

| Command | Description |
|---------|-------------|
| `npm start` | Flow 1: Starts bridge (7331) + Electron window |
| `npm run start:chat` | Flow 2: Starts Next.js UI + Claude Electron Agent |
| `npm run bridge` | Bridge only (port 7331) |
| `npm run electron` | Electron only (bridge must run separately) |
| `npm run server` | Cloud API server (port 7331) — deploy to cloud |
| `npm run init:license` | Create dev license in `~/.claude_local_bridge_license` |
| `npm run clean:license` | Remove license files |
| `npm run verify:cli` | Verify Claude CLI mode works |

---

## Configuration

| Variable | Description |
|----------|-------------|
| `ANTHROPIC_API_KEY` | Messages API — get from [Claude Console](https://console.anthropic.com/) |
| `USE_CLAUDE_CLI` | Set to `1` to use Claude CLI (OAuth, no API key) |
| `BRIDGE_PORT` | Bridge port (default `7331`) |
| `SERVER_API_KEY` | Optional — required for cloud API client auth |
| `LICENSE_DIR` | License directory (default `~/.claude_local_bridge_license`) |

---

## Cloud Deployment

Deploy the API on Render, Docker, or a Linux/Unix VPS. **Linux/Unix**: install directly on cloud, authenticate on the server, and choose **CLI or API** as the backend. Clients use either the **CLI** (`scripts/call-remote-api.js`) or the **HTTP API**.

| Platform | Backend | Notes |
|----------|---------|-------|
| Linux/Unix VPS | CLI or API | Install CLI, auth once, or use `ANTHROPIC_API_KEY` |
| Docker / Render | API only | `ANTHROPIC_API_KEY` required; CLI not in containers |

📖 **Full guide:** [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)

---

## Project Structure

```
├── bridge/                 # Flow 1: Express bridge (port 7331)
│   ├── bridge.js           # /health, POST /auth, POST /agent
│   ├── license.js          # Ed25519 license verification
│   └── state.json          # Clock rollback protection
├── electron/               # Flow 1: Simple form UI
│   ├── main.js, preload.js, renderer.js
│   └── index.html
├── claude-chat-ui/         # Flow 2: Next.js chat UI
├── claude-electron-agent/  # Flow 2: Electron + API (port 4000)
├── server/
│   ├── api-server.js       # Cloud API server
│   └── package.json
├── docs/
│   └── DEPLOYMENT.md       # Cloud deployment guide
├── scripts/
│   └── call-remote-api.js  # CLI client for remote API
├── tools/
│   ├── bootstrap.js        # First-run setup
│   ├── claude-cli-runner.js
│   ├── init_license.js, clean_license.js
│   └── paths.js
└── start.js                # Flow 2 entry
```

---

## License

Flow 1 uses an Ed25519-signed license bundle with expiry and clock rollback checks. See `bridge/license.js` for details.
