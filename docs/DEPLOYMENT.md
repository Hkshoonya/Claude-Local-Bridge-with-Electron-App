# Deploying Claude Personal API to the Cloud

This app runs on **Linux/Unix** (and Windows/macOS) and can be deployed directly to a cloud server. On a Linux/Unix VPS you can install, authenticate once on the server, and choose to use either **CLI** or **API** as the backend. Clients connect via **CLI** (script) or **API** (HTTP) to your deployed instance.

---

## Linux/Unix: Direct Install on Cloud → CLI or API

On a Linux/Unix VPS you can:

1. **Install directly** on the server (clone, `npm install`, run).
2. **Authenticate on the server** — for CLI mode, run `claude` interactively once to log in via OAuth; or use an API key for API mode.
3. **Choose your backend:**
   - **CLI mode** (`USE_CLAUDE_CLI=1`): Uses Claude Code CLI; no API key, OAuth only. Requires CLI installed and authenticated on the server.
   - **API mode** (`ANTHROPIC_API_KEY`): Uses Anthropic Messages API; works everywhere, including Docker/Render.

**Access from clients:** Use either the **CLI** (e.g. `scripts/call-remote-api.js`) or the **HTTP API** (curl, Chat UI, fetch) — both hit the same server.

---

## Backend Options: CLI or API

| Mode | Env | Works on | Auth |
|------|-----|----------|------|
| **Messages API** | `ANTHROPIC_API_KEY` | Any server (Docker, Render, VPS) | API key from console.anthropic.com |
| **Claude CLI** | `USE_CLAUDE_CLI=1` | Linux/Unix VPS with CLI installed | OAuth (authenticate once on server) |

- **Docker / Render / Railway:** Use `ANTHROPIC_API_KEY` (CLI not available in containers).
- **Linux/Unix VPS (bare metal):** Install directly, authenticate on the server, then choose **CLI** or **API** — both are supported.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  Cloud Server (Linux/Unix VPS, Render, Docker, etc.)        │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  server/api-server.js                                │   │
│  │  - CLI mode: spawns claude (OAuth, no API key)       │   │
│  │  - API mode: ANTHROPIC_API_KEY (Messages API)        │   │
│  │  - Optional SERVER_API_KEY for client auth           │   │
│  │  - Exposes POST /agent (NDJSON stream)               │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                              ▲
                              │ HTTPS
                              │
┌─────────────────────────────┴───────────────────────────────┐
│  Local Machine / Other Clients                               │
│  - Chat UI, scripts/call-remote-api.js, curl, etc.           │
└──────────────────────────────────────────────────────────────┘
```

---

## Prerequisites

- **API mode:** Anthropic API key from [console.anthropic.com](https://console.anthropic.com/)
- **CLI mode (Linux/Unix VPS only):** Claude Code CLI installed and authenticated
- **Hosting:** Render, Railway, Fly.io, or a Linux/Unix VPS

---

## Option 1: Deploy to Render.com

1. Fork or push this repo to GitHub.

2. Go to [render.com](https://render.com) → **New** → **Web Service**.

3. Connect your repo and set:
   - **Build Command:** `npm install`
   - **Start Command:** `node server/api-server.js`
   - **Instance Type:** Free or paid

4. Add environment variables:
   | Variable | Value | Required |
   |----------|-------|----------|
   | `ANTHROPIC_API_KEY` | Your API key from console.anthropic.com | Yes |
   | `SERVER_API_KEY` | A random secret (e.g. `openssl rand -hex 32`) | Recommended |

5. Deploy. Your API will be at `https://your-service-name.onrender.com`.

6. Test:
   ```bash
   curl -X POST -H "Content-Type: application/json" \
     -H "Authorization: Bearer YOUR_SERVER_API_KEY" \
     -d '{"prompt":"Say hello"}' \
     https://your-service-name.onrender.com/agent
   ```

---

## Option 2: Deploy with Docker

**Note:** Docker uses Messages API only (ANTHROPIC_API_KEY). CLI is not available in containers.

1. Build and run:
   ```bash
   docker build -t claude-personal-api .
   docker run -p 7331:7331 \
     -e ANTHROPIC_API_KEY=sk-ant-... \
     -e SERVER_API_KEY=your-secret \
     claude-personal-api
   ```

2. Or use Docker Compose — create `docker-compose.yml`:
   ```yaml
   services:
     api:
       build: .
       ports:
         - "7331:7331"
       environment:
         - ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}
         - SERVER_API_KEY=${SERVER_API_KEY}
       restart: unless-stopped
   ```

3. Run: `docker-compose up -d`

---

## Option 3: Deploy on Linux/Unix VPS (Ubuntu/Debian)

On a Linux/Unix VPS you can use **either** CLI or API mode.

### Step 1: Install Node.js 20+

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
```

### Step 2: Choose backend — CLI or API

**Option A: Claude CLI (OAuth)**

1. Install Claude Code CLI:
   ```bash
   curl -fsSL https://claude.ai/install.sh | bash
   # or: npm install -g @anthropic-ai/claude-code
   ```

2. Authenticate once (interactive):
   ```bash
   claude
   # Follow prompts to log in (browser or code). Then exit.
   ```

3. Create `.env` with:
   ```bash
   USE_CLAUDE_CLI=1
   SERVER_API_KEY=$(openssl rand -hex 32)
   PORT=7331
   HOST=0.0.0.0
   ```

**Option B: Messages API (API key)**

Create `.env` with:
```bash
ANTHROPIC_API_KEY=sk-ant-your-key-here
SERVER_API_KEY=$(openssl rand -hex 32)
PORT=7331
HOST=0.0.0.0
```

### Step 3: Clone, install, run

```bash
git clone <your-repo-url> claude-api && cd claude-api
npm install
```

### Step 4: Run with PM2

```bash
npm install -g pm2
pm2 start server/api-server.js --name claude-api
pm2 save && pm2 startup
```

### Step 5: HTTPS

Put Nginx (or Caddy) in front and reverse proxy to port 7331.

---

## Using from Your Local Machine: CLI or API

Once deployed, you can access the cloud instance with either:

| Option | Use case |
|--------|----------|
| **CLI** | `scripts/call-remote-api.js` — quick prompts from the terminal |
| **API** | Chat UI, curl, fetch — any HTTP client |

Both hit the same server and work with either backend (CLI or Messages API).

---

### 1. Chat UI (Next.js)

Set environment variables before starting the chat UI:

```bash
# .env.local in claude-chat-ui/ or in the shell
NEXT_PUBLIC_AGENT_API_URL=https://your-app.onrender.com
NEXT_PUBLIC_AGENT_API_KEY=your-server-api-key   # if you set SERVER_API_KEY
```

Then run:
```bash
cd claude-chat-ui
npm run dev
```

The chat UI will call your cloud API instead of localhost.

### 2. Command-line script

```bash
export CLOUDE_API_URL=https://your-app.onrender.com
export CLOUDE_API_KEY=your-server-api-key   # if required
node scripts/call-remote-api.js "Summarize this in one sentence: ..."
```

### 3. curl

```bash
curl -X POST -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_SERVER_API_KEY" \
  -d '{"prompt":"Hello!"}' \
  https://your-app.onrender.com/agent
```

### 4. From code (Node.js / fetch)

```javascript
const res = await fetch("https://your-app.onrender.com/agent", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Authorization": "Bearer YOUR_SERVER_API_KEY",
  },
  body: JSON.stringify({ prompt: "Hello!" }),
});
const reader = res.body.getReader();
// Read NDJSON stream...
```

---

## API Reference

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Returns `{ ok: true, mode: "cloud", backend: "cli"|"api" }` |
| `/agent` | GET | Returns usage instructions |
| `/agent` | POST | Streams NDJSON: `{ type: "text", text }`, `{ type: "done" }`, `{ type: "error", error }` |

**Request body:**
```json
{ "prompt": "Your message", "model": "claude-3-5-sonnet-20241022" }
```

---

## Security Recommendations

1. **Always set `SERVER_API_KEY`** in production so only you (or your clients with the key) can call the API.
2. Use HTTPS — Render, Railway, and Fly.io provide it by default.
3. Rotate `ANTHROPIC_API_KEY` and `SERVER_API_KEY` periodically.
4. Do not commit `.env` or API keys to git.

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| 401 Invalid API key | Set `SERVER_API_KEY` on the server and pass `Authorization: Bearer <key>` from the client |
| 503 / Backend not ready | Ensure `ANTHROPIC_API_KEY` is set and valid on the server |
| CORS errors | The server enables CORS. If using a custom domain, verify `Access-Control-Allow-Origin` |
| Free tier sleeps | On Render free tier, the first request may be slow (cold start) |
