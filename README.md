# CourseFlow

CourseFlow is an admissions and learning workspace. It helps a visitor choose a course, records a request for follow-up, and gives the admissions team a queue with a workflow history. Learners can also enroll in sample courses, take knowledge checks, and save lesson notes.

[Download the narrated assessment demo](https://github.com/Divya-bangde/courseflow/releases/download/v1.0.0/courseflow-demo.mp4) or follow the [walkthrough guide](docs/demo-guide.md).

## What to try

1. Open **AI assistant** and ask which course suits a beginner in web development. The assistant uses the actual catalog and can link to a matching course.
2. Open **Request guidance** and submit a fictional name, an `example.com` address, and a course interest. Copy the inquiry reference.
3. Open **Admissions admin** and sign in with the team access code. Open the inquiry, verify the **Inquiry captured** event, then move it from **New** to **Contacted** and check the new event. The demo owner shares reviewer access privately.
4. Open **Course library**, enroll in any sample course, and complete a lesson to see the learning dashboard update.

## Architecture

![CourseFlow architecture showing the browser, Node.js API, SQLite, and model provider](docs/courseflow-architecture.svg)

The browser sends JSON to the hosted Worker or local Node.js service. The API supplies the model with course metadata and up to seven recent chat messages and accepts structured text plus catalog IDs. Only real catalog IDs appear as course links. The model integration has no access to inquiry or admin records. Chat history stays in the current browser tab and is sent on subsequent questions, so visitors should keep personal information out of the chat. Ordinary model output may contain mistakes, and the course pages are the source of record.

Submitting an inquiry writes the lead and `lead.captured` event atomically with a database trigger. The `New` status puts it in the admissions queue immediately. The same request ID can be retried safely, returning the original reference without creating a second lead or event. Status updates verify the previous state and trigger `lead.status_changed`. The workflow logs submissions for the team to review and follow up manually.

## Run locally

Use Node.js 24 or later and [Ollama](https://docs.ollama.com/). There are no npm runtime dependencies. Ollama should be running when you use the assistant.

```powershell
ollama pull qwen3.5:4b
Copy-Item .env.example .env
npm start
```

Set `ADMIN_ACCESS_CODE` in `.env` to a strong random code before opening the admin view. Keep `.env` private. Open [localhost:4173](http://127.0.0.1:4173/). `npm run dev` restarts the server after source changes. To use a hosted model locally, set `AI_PROVIDER=openai`, `AI_MODEL=gpt-4.1-mini`, and `AI_API_KEY` in `.env`.

For Gemini, set `AI_PROVIDER=gemini`, `AI_MODEL=gemini-3.5-flash-lite`, and `GEMINI_API_KEY` in the server environment. CourseFlow requests `LOW` thinking and structured JSON for course recommendations. [Gemini thinking documentation](https://ai.google.dev/gemini-api/docs/thinking)

| Variable | Purpose |
| --- | --- |
| `ADMIN_ACCESS_CODE` | Shared team access code. Required in production with at least 16 characters. |
| `AI_PROVIDER` | `gemini`, `ollama`, or `openai`. |
| `AI_MODEL` | Optional model override. The defaults are `gemini-3.5-flash-lite`, `qwen3.5:4b`, and `gpt-4.1-mini`, respectively. |
| `GEMINI_API_KEY` | Server-side Gemini API key. |
| `AI_API_KEY` | Server-side OpenAI API key. |
| `AI_BASE_URL` | Optional trusted provider URL override. |
| `COURSEFLOW_DATA_DIR` | SQLite directory. Falls back to Railway’s volume mount path or `data/`. |
| `PORT` | HTTP port. The local default is `4173`. |

## Cloud hosting

The Sites deployment bundles the frontend and API as a hosted Worker, stores data in Cloudflare D1, and calls Gemini directly from the cloud. The `DB` binding and initial SQL migration are declared by `.openai/hosting.json` and prepared by `npm run build:sites`. Configure `NODE_ENV=production`, `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, and `ADMIN_ACCESS_CODE` in the host environment. Mark both credentials as secrets.

To preview the Worker and D1 locally, run `npx wrangler@4 d1 execute DB --local --file schema.sql`, then `npx wrangler@4 dev`. The zero D1 ID in `wrangler.jsonc` is for this local preview.

## Deploy to Railway

1. Create a Railway service from the GitHub repository. The included `Dockerfile` provides Node 24, and `railway.toml` configures `/healthz` as the readiness check.
2. Attach a persistent volume at `/app/data`. The app detects `RAILWAY_VOLUME_MOUNT_PATH` automatically. Keep this SQLite deployment at one replica. [Railway volume documentation](https://docs.railway.com/volumes)
3. In the Railway service variables, set `ADMIN_ACCESS_CODE`, `AI_PROVIDER=gemini`, and `GEMINI_API_KEY`. For a verified proxy that appends the connecting IP to `X-Forwarded-For`, set `TRUST_PROXY=1` to rate-limit per client. [Railway variables documentation](https://docs.railway.com/variables)
4. Generate a public HTTPS domain under **Networking**. Check `/healthz`, ask the assistant a real question, submit a fictional inquiry, and verify the admin event. [Railway deployment documentation](https://docs.railway.com/cli/up)

## Data and access

- Cloudflare D1 (hosted Sites) or SQLite (local and container) stores course progress, bookmarks, notes, inquiries, and workflow events. Public deployments isolate learning state with an opaque browser cookie. The local workspace keeps its original learner profile.
- Admin requests require a server-validated, expiring session cookie. Production cookies use HTTPS. Session tokens are stored as hashes. Sign-out invalidates the current session immediately.
- Public write endpoints validate requests. Chat, inquiry submission, and admin sign-in are rate-limited. Use fictional information on shared assessment deployments.
- For a container deployment, back up its persistent volume. The hosted Sites deployment uses a separate cloud database.

## Verify and navigate the source

```powershell
npm run check
npm test
```

| Path | Responsibility |
| --- | --- |
| `public/` | Browser views for learning, chat, inquiry capture, and admissions |
| `server.js`, `worker.js` | Local Node server and Cloudflare preview entry point |
| `api.js`, `storage.js` | Shared learning API and SQLite/D1 adapters |
| `admissions.js` | Lead validation, audit workflow, team sessions, and request limits |
| `assistant.js` | Catalog context, Gemini/Ollama/OpenAI provider calls, response validation |
| `schema.sql` | SQLite tables and indexes |
| `test/` | HTTP checks for idempotency, rollback, authorization, provider contract, and original learning features |
| [`docs/demo-guide.md`](docs/demo-guide.md) | Assessment walkthrough and talking points |
