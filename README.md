# CENA (legendas-pt)

A web app for learning **European Portuguese and Spanish (Spain)** from TV. It
takes the subtitles of a series, uses an LLM to pick out useful phrases and
translate them to English, and turns each episode into something you can browse,
study and export.

- A library of shows per language, with the phrases of every episode
- **Essentials**: the 20–30 expressions you need to follow an episode, as a short drill
- Spaced repetition (FSRS) in both directions, with saved progress when signed in
- Favourites and Anki export
- Admin tools: import a series from RTP Play or RTVE Play, upload `.vtt`/`.srt`
  files, edit phrases, and review suggested translation fixes

## Architecture

```
Vercel (Next.js)  ──enqueue jobs──▶  Supabase  ◀──claim + process──  Worker
  UI · auth · reads                  Postgres · Auth · Realtime       scrape + LLM + save
```

- **App** (`src/app`): Next.js App Router, React and Tailwind CSS. It reads from
  Supabase and enqueues jobs; it does no LLM work and holds no LLM keys. Pages
  live under a hidden `[lang]` segment that `src/proxy.ts` fills from a cookie.
- **Worker** (`worker/`): a long-running Node process that claims jobs and does
  all scraping and LLM calls. It opens no ports.
- **Shared code** (`src/lib`): data access, scrapers, the extraction pipeline and
  scheduling, used by both.

[CLAUDE.md](CLAUDE.md) describes the architecture and conventions in detail.

## Setup

You need Node.js 22 or newer and a Supabase project (see
[Database](#database)).

```bash
npm ci
```

Create `.env.local` for the app:

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=   # publishable/anon key
SUPABASE_SECRET_KEY=             # service role, server-only; needed for admin jobs
NEXT_PUBLIC_TVDB_API_KEY=        # optional, show metadata
```

Then start it on http://localhost:3001:

```bash
npm run dev
```

To make an account an admin, set its `role` in `user_profiles`; see "Admin
Setup" in [CLAUDE.md](CLAUDE.md).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server on port 3001 |
| `npm run build` / `npm start` | Production build (prerenders from the database) / serve it |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generate the route types, then run `tsc` |
| `npm test` | Unit tests: `*.test.ts` in `src/` and `worker/`, on `node:test` |
| `npm run worker` | Run the worker (`worker:watch` reloads on changes) |

CI runs lint, typecheck and tests on every pull request and on `main`.

## Database

Migrations are idempotent SQL files in `database/`, applied by hand:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/<file>.sql
```

[CLAUDE.md](CLAUDE.md) lists the ones the app requires. When a change includes a
migration, deploy in this order: migration, worker, app.

The repository has no script that creates the original tables (`shows`,
`episodes`, `phrase_extractions`, `extracted_phrases`, `user_profiles`, …), so
the migrations alone can't set up an empty project. Start from a backup instead:
see "Backups & Disaster Recovery" in [CLAUDE.md](CLAUDE.md).

## Worker

```bash
cp .env.worker.example .env.worker   # Supabase settings and at least one LLM key
chmod 600 .env.worker
npm run worker                       # or: docker compose up -d --build
```

See [worker/README.md](worker/README.md) for the job types, retries and tuning.
