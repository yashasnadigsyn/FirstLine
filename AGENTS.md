# FirstLine — Agent Instructions

> High-signal, repo-specific guidance. Generic advice omitted.

## Repo Structure

pnpm monorepo with 4 JS/TS workspace packages + a Python FastAPI backend.

| Package | Role | Framework |
|---|---|---|
| `backend/` | FastAPI + Socket.IO + DSPy agents | Python 3.13+, venv |
| `eatiron/` | StayNest customer storefront (legacy dir name) | Vite + React |
| `tms/` | Ticket Management desktop app | Tauri v2 + React |
| `firstline-chat-widget/` | Reusable chat widget library | Vite library |
| `shared/` | Shared types + Socket.IO constants | TS package |

> **Note**: The `eatiron/` directory is legacy-named. The app is **StayNest** (property rental/booking), not an e-commerce store. Models are `RoomType`, `Booking`, `Customer`, etc. The seed script drops old product/order tables if they exist.

## Package Manager

- **Use pnpm@9.0.0** (`packageManager` is pinned in root `package.json`).
- Workspaces defined in `pnpm-workspace.yaml`.
- Root shortcuts: `pnpm dev` (parallel), `pnpm -r build`, `pnpm -r lint`.

## Backend

### Running

1. **Postgres**: `docker-compose up -d` (pgvector image on port 5432).
2. **Migrations**: `cd backend && alembic upgrade head`
3. **Seed data**: `cd backend && .venv/bin/python -m seed.run_seed`
4. **Server**: `cd backend && .venv/bin/uvicorn app.main:asgi_app --reload --port 8000`

> **Critical**: The ASGI entrypoint is `app.main:asgi_app`, NOT `app.main:app`. The `asgi_app` is a `socketio.ASGIApp` wrapping both Socket.IO and FastAPI.

### Python Environment

- Uses a standard venv at `backend/.venv/` (not uv/poetry).
- Dependencies are in `backend/requirements.txt`.
- No `.python-version` file is present.

### Env & Secrets

- `backend/.env` contains live API keys. **Never commit `.env` or `.venv/`.**
- Two DB URLs are required:
  - `DATABASE_URL` — async (`postgresql+asyncpg://`)
  - `DATABASE_URL_SYNC` — sync (`postgresql://`)
- LLM keys:
  - `OPENROUTER_API_KEY` / `OPENROUTER_BASE_URL` — primary LLM routing.
  - `OPENAI_API_KEY` — used specifically for embeddings (falls back to `OPENROUTER_API_KEY` if unset).

### Testing

- Tests live in `backend/tests/` and are run with `pytest` from the `backend/` directory.
- **No `conftest.py`** exists; tests use `sys.path.insert` boilerplate. Several test files have `if __name__ == "__main__"` blocks and can be run directly as scripts.
- Most tests are **integration tests** that require DSPy configuration and a live LLM API key. They will fail offline or without `.env`.

### AI Architecture

- DSPy-powered hierarchical multi-agent system with 6 agents: Router, Catalog, DB (read-only), Policy, Resolution, Ticketing.
- `ResolutionAgent` internally delegates to `DBAgent` and `PolicyAgent`.
- `VisionAgent` (`backend/app/agents/vision.py`) handles photo analysis separately.
- RAG uses **pgvector** cosine-similarity search on the `knowledge_base` table.
- The orchestrator lives in `backend/app/agents/orchestrator.py`.
- LLM models are configured in `backend/app/agents/lm.py`.

## Frontend Packages

### `eatiron/`
- Dev server runs on `localhost:5173`.
- Vite proxies `/api`, `/uploads`, and `/socket.io` to `localhost:8000`.
- Imports `@firstline/chat-widget` and `@firstline/shared` as workspace dependencies.

### `tms/`
- Tauri v2 (not v1). Uses `tauri-plugin-notification` and `tauri-plugin-opener`.
- Dev server runs on `localhost:1420`; Tauri window opens automatically with `pnpm tauri dev`.
- Vite proxies `/api`, `/uploads`, and `/socket.io` to `localhost:8000`.
- Communicates with backend via REST + Socket.IO.
- **No `lint` script** in this package.

### `firstline-chat-widget/`
- Built as a Vite library (`vite-plugin-dts`).
- Exports a floating chat bubble + message list component.
- Socket.IO client connects to the FastAPI backend.

### `shared/`
- **Source of truth** for Socket.IO event names (`SocketEvents`, `ServerEvents`) and shared TypeScript interfaces.
- Any change to event names must happen here and stay in sync with the Python backend handlers in `backend/app/websocket/chat_handler.py` (where events are hardcoded strings).

## Important Conventions

- **Socket.IO event constants** in `shared/src/index.ts` are hardcoded as strings on both sides. Changing one requires changing `backend/app/websocket/chat_handler.py` too.
- **File uploads** go to `POST /api/upload` and are stored in `backend/uploads/` (local filesystem, not cloud). Served at `/uploads/<filename>`.
- **CORS** is pre-configured for `localhost:5173` (EatIron/StayNest) and `localhost:1420` (Tauri dev).
- **No CI workflows** are present yet. Build and test locally.

## Quick Verification

```bash
# 1. Database
docker-compose up -d
cd backend && alembic upgrade head && .venv/bin/python -m seed.run_seed

# 2. Backend
cd backend && .venv/bin/uvicorn app.main:asgi_app --reload --port 8000

# 3. All frontend packages (in another terminal)
pnpm dev
```
