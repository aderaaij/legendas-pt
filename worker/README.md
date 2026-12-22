# Legendas-PT Worker (data plane)

A persistent process that does **all** scraping and LLM extraction for the app,
off Vercel. The Next.js app (control plane) only enqueues jobs and reads results;
the worker claims jobs from Supabase and runs them to completion.

```
Vercel (UI · enqueue) ──> Supabase (jobs + results) <── Worker (scrape + extract + persist)
```

The worker is **outbound-only** — it connects to Supabase, the streaming
sources (RTP Play, RTVE Play), and the LLM provider, and exposes no inbound ports. It can run anywhere with outbound network
(a local box, a container) with no tunnels or public IP.

## Pieces

- `index.ts` — orchestrator: poll loop, claim, cancellation, graceful shutdown.
- `process-series-import.ts` — runs one series-import job (`job_type =
  'rtp_series'`, a name that predates RTVE; `plan.source` is `rtp` or `rtve`,
  absent = `rtp`), writing per-episode progress to the job row.
- `process-manual-upload.ts` — runs one `manual_upload` job (embedded file,
  `plan.language` = `pt` | `es`).
- `process-essentials-backfill.ts` — runs one `essentials_backfill` job:
  (re)generates essentials for a list of episodes from their stored subtitle.
- `process-phrase-review.ts` — runs one `phrase_review` job: the translation
  review for a list of extractions from their stored subtitle.
- `process-phrase-levels.ts` — runs one `phrase_levels` job: gives the phrases
  of a list of extractions a CEFR level where they have none.
- `env.ts` / `bootstrap.ts` — env loading + validation (bootstrap runs first).

It reuses the shared, framework-free libraries under `src/lib/*`:
`@/lib/extractor` (subtitle → phrases, the pure core; prompted per target
language), `@/lib/sources` (the RTP + RTVE scrapers behind one `SeriesSource`
interface), `@/lib/db/extractions` (`persistExtraction`), and
`@/lib/series-import/process-episode` (the per-episode pipeline). The `@/*` alias is resolved by `tsx` from
`tsconfig.json` — no separate build step.

## Run locally

```bash
cp .env.worker.example .env.worker   # then fill it in
chmod 600 .env.worker
npm run worker                       # or: npm run worker:watch
```

`npm run worker` loads `.env.worker` from the repo root (via `bootstrap.ts`).

## Run with Docker (ardencore)

```bash
cp .env.worker.example .env.worker && chmod 600 .env.worker   # fill it in
docker compose up -d --build
docker compose logs -f worker
```

Compose injects the env from `.env.worker`; the container has no `.env.worker`
file, so `bootstrap.ts` skips the file load and reads the environment directly.

## Environment

See `.env.worker.example`. The worker needs `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_ANON_KEY` (only because a shared lib builds the public
client at import), `SUPABASE_SECRET_KEY` (its real credential — service role,
bypasses RLS), and at least one LLM key (`OPENAI_API_KEY` by default).

## Behaviour & scope (Phase 1)

- Handles `rtp_series` (RTP or RTVE series import), `manual_upload`,
  `essentials_backfill`, `phrase_review` and `phrase_levels` jobs, one job at a time per worker
  (single internal concurrency). It only claims job types it knows, so an older
  worker leaves newer job types queued for an updated one.
- After each successful extraction it also picks the episode's **essentials**
  (a second, smaller LLM pass; non-fatal — a failure is recorded on the
  episode's state and the `essentials_backfill` job is the retry path).
- Then it runs the **translation review** (`@/lib/phrase-review`): Claude
  Sonnet 5.5 checks the phrase translations against the episode and stores
  suggestions as `pending` for an admin to accept or reject on the episode edit
  page. Also non-fatal; the `phrase_review` job is the on-request, retry and
  backfill path. Needs `ANTHROPIC_API_KEY`.
- Last, it gives each phrase a **CEFR level** (`@/lib/phrase-levels`, cheap model,
  `LEVELS_LLM_PROVIDER`/`_MODEL`). Also non-fatal; the `phrase_levels` job is the
  retry and backfill path.
- Claims `queued` jobs with an **atomic claim** (`UPDATE ... WHERE status =
  'queued'`), so running **multiple workers is safe** — each job goes to exactly
  one worker, no double-processing. (One worker is plenty for this workload; the
  value is surviving overlap, e.g. the Docker worker plus a local `npm run
  worker`.)
- **Reclaims orphaned `running` jobs**: while processing, a worker bumps the
  job's `updated_at` every `WORKER_HEARTBEAT_MS`; a `running` job idle longer
  than `WORKER_STALE_MS` is treated as abandoned (its worker died) and reclaimed
  atomically. So "kill the worker mid-job → restart → it resumes" holds, and a
  live worker's job is never stolen. Resuming is safe (terminal units skipped,
  persistence dedups).
- **Retries** a transiently-failing unit (`error`/`extraction_failed`) up to
  `WORKER_MAX_RETRIES` with exponential backoff + jitter, then accepts the
  failure and moves on (the job still completes).
- Honors cancellation (`status = 'cancelled'`) and graceful shutdown
  (SIGTERM/SIGINT) between units; an interrupted job stays resumable.

Tuning (all optional, see `.env.worker.example`): `WORKER_POLL_INTERVAL_MS`,
`WORKER_HEARTBEAT_MS`, `WORKER_STALE_MS`, `WORKER_MAX_RETRIES`,
`WORKER_RETRY_BASE_MS`.

Not yet (later phases): a bounded per-worker concurrency pool + rate limiting,
a "worker online" status row for the UI, and Supabase Realtime progress.
