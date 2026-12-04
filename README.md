# CourseFlow

CourseFlow is an **admissions and learning workspace** built with Node.js, Web-standard APIs, and SQLite / Cloudflare D1. Its React landing page introduces the course catalog and links to the learning workspace. Prospective learners can explore courses, chat with a catalog-grounded AI assistant, and submit guidance inquiries. Admissions teams can manage follow-up in a protected queue with an automatic workflow audit log.

[Download the narrated assessment demo](https://github.com/Divya-bangde/courseflow/releases/download/v1.0.0/courseflow-demo.mp4) or follow the [walkthrough guide](docs/demo-guide.md).

## Key Features

- **Learning Workspace (`public/app.js`, `courses.js`)**
  - Browse seven courses and 21 lessons across Design, Development, Data, and AI. The library covers design, web development, data analytics, Python, SQL, Git and GitHub, and practical AI workflows.
  - Enroll in courses, bookmark saved courses, complete interactive knowledge-check quizzes, save per-lesson notes (up to 4,000 characters), and track progress on a 7-day study activity dashboard.
  - Quiz answers are stripped from `/api/bootstrap` and validated server-side via `/api/answer`.
- **AI Course Assistant (`assistant.js`)**
  - Supports **Google Gemini** (`gemini-3.5-flash-lite` with `LOW` thinking level and structured JSON output), local **Ollama** (`qwen3.5:4b`), and **OpenAI** (`gpt-4.1-mini`).
  - Grounds responses strictly in the course catalog and up to 7 recent chat turns; validates returned course IDs so only real catalog courses render as links.
  - Has no access to lead inquiries or admin records.
- **Idempotent Lead Capture (`admissions.js`)**
  - Captures inquiries from the guidance form, AI assistant, or course detail pages (`guidance`, `assistant`, `course` channels).
  - Uses client-generated UUID `requestId` values so network retries safely return the original reference (`200`) instead of creating duplicate leads (`201` on first insert, `409` on mismatched details).
- **Admissions Admin Dashboard (`public/admissions.js`, `admissions.js`)**
  - Protected by `ADMIN_ACCESS_CODE` (constant-time SHA-256 verification) and DB-backed hashed session tokens (`admin_sessions`, 4-hour TTL, `__Host-cf_admin` cookie in production).
  - Search by name, email, or reference ID; filter by status (`new`, `contacted`, `closed`); paginate queue results; and transition lead statuses with optimistic concurrency checks.
  - Database triggers (`capture_lead_event`, `change_lead_event`) automatically write immutable `lead.captured` and `lead.status_changed` records to `workflow_events`.
- **Dual Runtime Support (`server.js`, `worker.js`, `storage.js`)**
  - Runs locally or in Docker/Railway on Node.js 24+ using `node:sqlite`, or on Cloudflare Workers + D1 using the same shared `api.js` and `admissions.js` core.

## What to Try

1. Open **AI assistant** and ask which course suits a beginner in web development. The assistant uses the live catalog and links only to matching courses.
2. Open **Request guidance** and submit a fictional name, an `example.com` email address, and a course interest. Copy the inquiry reference.
3. Open **Admissions admin** and sign in with the team access code. Inspect the inquiry, verify the **Inquiry captured** event, then transition it from **New** to **Contacted** and inspect the new **Status updated** event.
4. Open **Course library**, enroll in a course, pass a lesson quiz, and save a note to see the learning dashboard update.
5. Open **Sign in** and choose **Student** to create an account or **Admin** to open the admissions queue. Student accounts save learning progress across devices. Guest progress is stored separately for the original browser.

## Architecture

![CourseFlow architecture showing the browser, Worker or Node.js API, D1 or SQLite, and model provider](docs/courseflow-architecture.svg)

The frontend (`public/`) communicates over JSON with a Web-standard API layer (`api.js`), which runs behind either:

- `server.js` — Node.js `http` server backed by `node:sqlite` (`sqliteStorage` in `storage.js`)
- `worker.js` / `scripts/prepare-sites.mjs` — Cloudflare Worker backed by D1 (`d1Storage` in `storage.js`)

### API Endpoints

| Method & Path | Purpose |
| --- | --- |
| `GET /healthz` | Readiness check verifying database connectivity (`SELECT 1 FROM leads LIMIT 1`) |
| `GET /api/bootstrap` | Returns sanitized course catalog plus learner enrollments, bookmarks, completions, and notes |
| `POST /api/enrollment` | Enrolls the current learner profile in a course |
| `POST /api/bookmark` | Saves or removes a course bookmark |
| `POST /api/answer` | Evaluates a lesson quiz option and records completion on a correct answer |
| `POST /api/note` | Creates, updates, or deletes a lesson note |
| `POST /api/student/register` | Creates and signs in a student account |
| `POST /api/student/session` and `/api/student/logout` | Signs a student in or revokes their session |
| `POST /api/assistant` | Sends up to 7 alternating chat turns to the configured LLM provider (rate-limited) |
| `POST /api/leads` | Validates and idempotently records a guidance inquiry (rate-limited) |
| `POST /api/admin/session` | Authenticates an admissions admin and sets an expiring `HttpOnly` session cookie |
| `POST /api/admin/logout` | Revokes the active admin session token in the database and clears the cookie |
| `GET /api/admin/leads` | Lists paginated, searchable, status-filtered leads, status counts, and recent workflow events |
| `POST /api/admin/status` | Transitions lead status (`new` ↔ `contacted` / `closed`) with conflict detection |

### Database Schema (`schema.sql`)

- Learner state: `learner_enrollment`, `learner_bookmark`, `learner_completion`, `learner_note`
- Admissions workflow: `leads`, `workflow_events` (populated automatically by `capture_lead_event` and `change_lead_event` triggers)
- Security & throttling: `admin_sessions` (SHA-256 hashed tokens) and `request_limits` (DB-backed sliding/fixed window counters)

## Run Locally

Requires **Node.js 24 or later** and optionally [Ollama](https://docs.ollama.com/) for local AI chat.

```powershell
ollama pull qwen3.5:4b
Copy-Item .env.example .env
npm ci
npm start
```

Set `ADMIN_ACCESS_CODE` in `.env` before signing in to **Admissions admin** (keep `.env` private). Open [the local landing page](http://127.0.0.1:4173/) or [the dashboard](http://127.0.0.1:4173/learn.html#dashboard). Use `npm run dev` to restart on server source changes. Run `npm run build:landing` to rebuild the React and Tailwind assets after editing `landing/` or `components/ui/`.

- **OpenAI**: set `AI_PROVIDER=openai`, `AI_MODEL=gpt-4.1-mini`, and `AI_API_KEY` in `.env`.
- **Gemini**: set `AI_PROVIDER=gemini`, `AI_MODEL=gemini-3.5-flash-lite`, and `GEMINI_API_KEY` in `.env`. CourseFlow configures `thinkingLevel: "LOW"` and `responseSchema` for structured JSON recommendations ([Gemini thinking docs](https://ai.google.dev/gemini-api/docs/thinking)).

### Environment Variables

| Variable | Purpose |
| --- | --- |
| `ADMIN_ACCESS_CODE` | Shared team access code. Required in production with at least 16 characters. |
| `STUDENT_PASSWORD_PEPPER` | Stable server-only secret used in student password hashing. Required for student sign-in on hosted deployments. |
| `AI_PROVIDER` | `gemini`, `ollama`, or `openai` (defaults to `ollama` outside production). |
| `AI_MODEL` | Optional model override. Defaults: `gemini-3.5-flash-lite`, `qwen3.5:4b`, `gpt-4.1-mini`. |
| `GEMINI_API_KEY` | Server-side Gemini API key. |
| `AI_API_KEY` | Server-side OpenAI API key (also accepted as Gemini fallback). |
| `AI_BASE_URL` | Optional provider base URL override. |
| `COURSEFLOW_DATA_DIR` | SQLite directory. Falls back to `RAILWAY_VOLUME_MOUNT_PATH` or `data/`. |
| `COURSEFLOW_HOST` | Bind host override (defaults to `0.0.0.0` in production, `127.0.0.1` locally). |
| `PORT` | HTTP port. Local default is `4173`. |
| `TRUST_PROXY` | Set to `1` (`X-Forwarded-For`) or `cloudflare` (`CF-Connecting-IP`) when behind a trusted proxy. |

## Cloud Hosting (Cloudflare Workers & D1)

The Sites build (`npm run build:sites`) bundles the static assets and API into `dist/server/index.js` and emits the D1 migrations configured via `.openai/hosting.json`. Set `NODE_ENV=production` and `AI_PROVIDER=gemini`, and configure `GEMINI_API_KEY`, `ADMIN_ACCESS_CODE`, and `STUDENT_PASSWORD_PEPPER` as environment secrets.

To preview the Worker and local D1 database with Wrangler:

```powershell
npx wrangler@4 d1 execute DB --local --file schema.sql
npx wrangler@4 d1 execute DB --local --file migrations/0001_students.sql
npm run build:landing
npx wrangler@4 dev
```

## Deploy the Frontend to Vercel

Import this repository into Vercel using the **Other** framework preset, or run `npx vercel@latest deploy --prod` from the project root. The checked-in `vercel.json` serves `public/` and forwards `/api/*` and `/healthz` to the existing cloud Worker. Gemini credentials, the admin code, and data stay with the Worker and D1. Both addresses share the admissions queue. Learner cookies are scoped to the address each visitor uses. [Vercel rewrite documentation](https://vercel.com/docs/routing/rewrites)

## Deploy to Railway

1. Create a Railway service from this repository. `Dockerfile` targets `node:24-bookworm-slim` and `railway.toml` configures `/healthz` as the health check.
2. Attach a persistent volume at `/app/data` (`RAILWAY_VOLUME_MOUNT_PATH` is detected automatically) and keep the SQLite deployment at one replica ([Railway volumes docs](https://docs.railway.com/volumes)).
3. Set `ADMIN_ACCESS_CODE`, `STUDENT_PASSWORD_PEPPER`, `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, and `TRUST_PROXY=1` in Railway variables ([Railway variables docs](https://docs.railway.com/variables)).
4. Generate a public HTTPS domain, verify `/healthz`, test the AI assistant, submit a fictional inquiry, and confirm the workflow event in **Admissions admin**.

## Security & Access Controls

- **CSP & Headers**: Sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `Cache-Control: no-store` on API responses, and a strict `Content-Security-Policy` in both `api.js` and `public/_headers`.
- **CSRF & Input Validation**: Rejects `sec-fetch-site: cross-site`, enforces `application/json`, bounds request bodies to 16 KB, and validates all payloads server-side.
- **Sessions & Rate Limiting**: Stores SHA-256 hashes of admin tokens in `admin_sessions`, isolates public learner progress with an opaque `cf_learner` cookie (`HttpOnly; SameSite=Strict`), and persists per-client/global rate limits in `request_limits`.

## Verification & Project Structure

Run syntax checks and the automated integration test suite (which verifies idempotency, SQLite trigger rollback on failure, OpenAI/Gemini provider contracts, admin auth/status transitions, and learner quiz/note flows):

```powershell
npm run check
npm test
```

| Path | Responsibility |
| --- | --- |
| `public/` | Browser SPA (`index.html`, `styles.css`, `app.js`, `admissions.js`, `_headers`, `favicon.png`) |
| `server.js` | Local/container Node.js HTTP entry point with `node:sqlite` initialization |
| `worker.js` | Cloudflare Worker entry point with D1 and static asset bindings |
| `api.js` | Shared Web-standard router, security headers, and learner workspace API |
| `admissions.js` | Lead validation, idempotent capture, workflow dashboard API, auth, and DB rate limits |
| `assistant.js` | Course catalog prompt grounding and Gemini/Ollama/OpenAI provider integration |
| `storage.js` | Unified async database adapter for `node:sqlite` (`sqliteStorage`) and D1 (`d1Storage`) |
| `courses.js` | Built-in course catalog, lesson content, and knowledge-check quizzes |
| `schema.sql` | SQLite/D1 tables, indexes, and `workflow_events` triggers |
| `scripts/prepare-sites.mjs` | Bundles Worker + embedded assets and generates Drizzle SQL migration files |
| `test/courseflow.test.js` | End-to-end HTTP integration tests using `node:test` |
| `Dockerfile`, `railway.toml`, `wrangler.jsonc` | Container and cloud deployment configurations |
| [`docs/demo-guide.md`](docs/demo-guide.md) | Assessment walkthrough script and talking points |
