# Claude Local Bridge (Electron)

A desktop app that runs Claude locally behind a license-protected HTTP bridge. Supports **Windows, macOS, and Linux/Unix**.

**Two UI flows and two auth modes:**

- **Flow 1 (License-protected)**: Express bridge → Electron form UI
- **Flow 2 (Dev/Chat UI)**: Next.js chat UI → `claude-electron-agent` (embedded API, no license)

**Auth modes:**
- **Messages API** (default): Uses `ANTHROPIC_API_KEY` — get key from [Claude Console](https://console.anthropic.com/).
- **Claude CLI** (Conductor-style): Spawns the official `claude` CLI; uses your Claude Code OAuth — no API key needed. Set `USE_CLAUDE_CLI=1` and install the CLI.

---

## Flow 1: License-Protected Bridge + Simple Form UI

| Component | Port | Description |
|-----------|------|-------------|
| Bridge | 7331 | Express server, `/auth` (license) + `/agent` (streaming NDJSON) |
| Electron | — | Loads local `electron/index.html` with prompt form |

### Quick start

```bash
npm start
```

First run: bootstrap creates .env (if missing), runs license init (if needed), verifies backend. On later runs, setup is skipped. When you click **Run**, paste `license.json` and `license.sig.b64` from `~/.claude_local_bridge_license` (cached locally).

### Commands

| Command | Description |
|---------|-------------|
| `npm start` | Starts bridge (7331) and Electron window |
| `npm run bridge` | Bridge only |
| `npm run electron` | Electron only (bridge must be running separately) |
| `npm run init:license` | Create dev license bundle in `~/.claude_local_bridge_license` |
| `npm run clean:license` | Remove license files |

### Config

- `.env`: `BRIDGE_PORT=7331`, optional `LICENSE_DIR`
- Auth: either **`ANTHROPIC_API_KEY`** (Messages API) or **`USE_CLAUDE_CLI=1`** (spawn claude CLI, OAuth — no key)
- License dir: `~/.claude_local_bridge_license` or `LICENSE_DIR`

---

## Flow 2: Next.js Chat UI + Claude Electron Agent

| Component | Port | Description |
|-----------|------|-------------|
| Next.js UI | 3000 | Chat-style interface |
| Claude Electron Agent | 4000 | Electron app with embedded API, loads Next.js in window |

### Quick start

```bash
npm run start:chat
# or: node start.js
```

This starts the Next.js UI server and the `claude-electron-agent` Electron app. No license required.

**Auth:** Use either:
- `ANTHROPIC_API_KEY` in `.env` — Messages API (get key from [Claude Console](https://console.anthropic.com/))
- `USE_CLAUDE_CLI=1` — Conductor-style: spawns the official `claude` CLI (uses Claude Code OAuth, no API key). Requires claude CLI on PATH: `winget install Anthropic.ClaudeCode` or `brew install --cask claude-code`.

**First run:** Bootstrap runs automatically (steps 1–3: .env, backend check). On later runs, setup is skipped if everything works.

**Windows:** Run `Run Claude Agent.bat` or `npm run start:chat`. Verify CLI mode: `npm run verify:cli`.

---

## Cloud Deployment: Personal API Server

Deploy the API on a cloud server and call it from your local machine. **Linux/Unix**: you can install directly on cloud, authenticate on the server, and choose **CLI or API** as the backend. Clients use either the **CLI** (`scripts/call-remote-api.js`) or the **HTTP API** (curl, Chat UI).

| Command | Description |
|---------|-------------|
| `npm run server` | Start API server locally (port 7331) |

**Deploy to cloud (Render, Railway, Docker, Linux/Unix VPS):** See **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** for full steps.

- **Linux/Unix VPS:** Install directly on cloud, authenticate on the server (CLI: `claude` OAuth; API: `ANTHROPIC_API_KEY`). Choose **CLI** (`USE_CLAUDE_CLI=1`) or **API** — both supported.
- **Docker / Render:** API only (`ANTHROPIC_API_KEY`). CLI not available in containers.
- Optional `SERVER_API_KEY` for client auth.

---

## Project Structure

```
├── bridge/              # Flow 1: Express bridge (port 7331)
│   ├── bridge.js        # /health, POST /auth, POST /agent
│   ├── license.js       # Ed25519 license verification
│   └── state.json       # Clock rollback protection (in license dir)
├── electron/            # Flow 1: Simple form UI
│   ├── main.js
│   ├── preload.js
│   ├── renderer.js
│   └── index.html
├── claude-chat-ui/      # Flow 2: Next.js chat UI
├── claude-electron-agent/ # Flow 2: Electron + API (port 4000)
├── server/
│   ├── api-server.js    # Cloud API server (deploy to Render, Docker, etc.)
│   └── package.json
├── docs/
│   └── DEPLOYMENT.md    # Full deployment guide
├── scripts/
│   └── call-remote-api.js  # CLI client for remote API
├── tools/
│   ├── bootstrap.js     # First-run setup (env, license, backend)
│   ├── run_all.js       # Starts bridge + Electron (Flow 1)
│   ├── claude-cli-runner.js  # Conductor-style: spawn claude CLI (OAuth)
│   ├── init_license.js
│   ├── clean_license.js
│   └── paths.js
└── start.js             # Flow 2: Starts Next.js + claude-electron-agent
```

---

## License

Flow 1 uses an Ed25519-signed license bundle with expiry and clock rollback checks. See `bridge/license.js` for details.
