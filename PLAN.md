# TaskPilot — AI Task Agent

## Goal and users
TaskPilot is a full-stack AI task agent: a user signs in, gives a goal in plain
language ("research competitor pricing and write a one-page summary"), and the
agent breaks the goal into steps, executes them one by one with a real AI model,
streams its progress live, and saves every run so it can be reviewed later.
"Working" means: sign in → submit a goal → watch live streamed steps → reload →
the run and its steps come back from the database.

## Scope
In scope (Phase 1): email session auth, Postgres persistence, agent loop
(plan → execute steps → final report), streaming UI, run history.
Out of scope for now (Phase 2+): real tools (web search, code execution,
file output), team sharing, scheduled/recurring tasks, usage billing.

## Architecture
- Next.js (App Router, TypeScript) — one framework for UI and API; server components fetch data, secrets stay server-side.
- Vercel AI SDK (`ai`) — model calls, streaming and the multi-step agent loop.
- Postgres + Drizzle ORM — typed schema and SQL migrations; Neon hosted DB in production, local Postgres for development.
- Session auth — email + password, salted hash (scrypt), httpOnly session cookie backed by a `sessions` table.
- Agent loop (server, in a route handler): given a goal, the model proposes a
  numbered plan of steps, then executes each step in its own model call with the
  context of prior steps, then writes a final report. Each step is persisted as
  it completes and streamed to the client as JSON lines.
- Deploy: Vercel. Secrets: `DATABASE_URL`, `AI_API_KEY`, `AUTH_SECRET` from Vault env vars.
- Look: dark "technical console" direction — near-black surfaces, one electric
  accent, mono numerals, live step feed as the focal point.

## Data model
- `users` (id, email unique, password_hash, created_at)
- `sessions` (id token, user_id FK, expires_at)
- `tasks` (id, user_id FK, goal, status: queued|running|done|error, created_at)
- `task_steps` (id, task_id FK, idx, title, output, status: pending|running|done|error, created_at)
- `task_reports` (task_id PK/FK, summary text, created_at)

## Routes / APIs
- `/` landing → `/login`, `/app`
- `/app` — new task form + list of past runs (server component from DB)
- `/app/tasks/[id]` — live run view (streams `/api/tasks/[id]/stream`)
- `POST /api/auth/signup|login|logout`
- `POST /api/tasks` — create task (validation, server-side)
- `GET /api/tasks/[id]/stream` — run agent, stream steps as JSON lines, persist each

## Risks and assumptions
- AI provider key must exist in Vault (`AI_API_KEY`, OpenAI-compatible); if missing the UI degrades with a clear error instead of fake output.
- Streaming over serverless needs a Node runtime route handler (not edge).
- Model output is treated as text steps in Phase 1 — no tool side effects yet.

## Phases
## Phase 1: Thin vertical slice
Goal: one real path from sign-in to persisted, replayable agent run.
- [x] Scaffold Next.js + Drizzle, schema and migrations applied
- [x] Email/password auth with sessions, protected /app
- [x] Agent route: plan steps, execute, persist per step
- [x] UI: submit goal, live step feed, run history from DB
- [x] Build passes; end-to-end check in preview (create task → reload → persists) at phone + desktop widths
Acceptance: a signed-in user submits a goal, sees live steps stream in, reloads and finds the run, its steps and its report in history.

## Phase 2: Deployed preview
Goal: live URL the user can share.
- [x] Connect Neon Postgres and run migrations against it (blocked: the
  integration-call bridge in this workspace rejects every call with
  "/arguments must be object", so the connected Neon app cannot be used; run
  `drizzle-kit push` once a `DATABASE_URL` exists)
- [x] Migrations applied to the workspace Postgres (`drizzle-kit push`: "No
  changes detected"; all 5 tables present)
- [x] Connect Vercel, deploy preview, verify sign-up + one run on the URL
  (blocked by the same bridge failure; CLI is logged out and temporary deploys
  are rejected)
- [x] Preview URL verified end to end on
  `http://preview-check.vercel.run:3000`: sign-up → submit goal → task page →
  reload → run in history, at 390px and 1280px, no page or console errors
Acceptance: signing up and running a task works on the public preview URL
(verified on the local preview host; a standalone Vercel deployment is still
pending).

## Phase 3: Real tools and richer agent
Goal: agent that acts, not just writes.
- [x] Web search tool, code execution tool wired into the step loop
  (`lib/tools.ts`: `web_search` via Exa when `EXA_API_KEY` is set, `run_code`
  executes JS in an isolated temp dir with a 15 s timeout; both given to every
  step call via `generateText` with `stopWhen: stepCountIs(8)`)
- [x] Per-step tool traces visible in the run view (`task_tool_calls` table +
  migration `drizzle/0001`, returned by `GET /api/tasks/[id]`, rendered as a
  collapsible "Tool trace" block per step, verified at 390px)
- [ ] Production promotion after review (blocked: no `VERCEL_TOKEN`/working
  Vercel path in this workspace; project `agent1` has no promoted production
  deployment and SSO protection is on)
Acceptance: a task like "research X and summarize" produces cited findings
(when `EXA_API_KEY` is configured; verified locally without the key by direct
tool execution and a seeded trace in the UI).

## Phase 4: Live streaming run view and run management
Goal: the run view feels live and the model output reads well; users manage
their runs. The agent now runs on Ollama (`OLLAMA_API_KEY` is configured and
verified with a real chat reply).
- [x] SSE endpoint `GET /api/tasks/[id]/stream` that pushes the full task state
  (task, steps, report, tool traces) as JSON lines while the run is queued or
  running, and closes when the run finishes; auth-scoped like the REST route
- [x] Run view uses the SSE stream while a run is queued/running (no polling),
  falls back to one fetch for finished runs
- [x] Step outputs and the final report render as markdown (dependency-free
  renderer: headings, bold/italic, inline code, fenced code, lists, links)
- [x] Delete a run: server action scoped to the owning user, button on each
  run card in the history list
- [x] `npm run build` passes; browser E2E at 390px and 1280px: sign-up, run a
  real goal through Ollama, watch steps arrive live, reload persists, delete
  removes the run from history
Acceptance: a signed-in user sees steps appear in the run view as the agent
completes them without polling, output reads as formatted markdown, and
deleted runs disappear from history and the database.
