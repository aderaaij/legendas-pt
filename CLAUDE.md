# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

LegendasPT (branded "CENA") is a language learning application for **European Portuguese and Spanish (Spain)** that extracts useful phrases from subtitle files (.vtt/.srt) and translates them to English with an LLM. See "Target Languages" below. The application features role-based authentication where users can browse and favorite phrases, while admins can upload subtitles, extract phrases, and manage content. All phrases can be exported to Anki for spaced repetition learning.

## Development Commands

```bash
# Start development server with Turbopack
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Run linting
npm run lint

# Run the data-plane worker (all scraping + LLM extraction; see below)
npm run worker          # one-off; npm run worker:watch to auto-reload
```

Development server runs on http://localhost:3000

## Worker / Data Plane Architecture

All heavy work (subtitle scraping + LLM phrase extraction) runs in a **persistent
worker**, not on Vercel. The Next.js app is the **control plane**: it handles UI,
auth, reads, and **enqueues jobs**; it holds **no LLM keys** and does no LLM work.
The two planes communicate only through Supabase.

```
Vercel (Next.js)  ──enqueue jobs──▶  Supabase (extraction_jobs)  ◀──claim+process──  Worker
   UI · auth · reads                  DB · Auth · Realtime              scrape + extract + persist
```

- **`worker/`** — the orchestrator (a Node/TypeScript process run via `tsx`; the
  `@/*` alias resolves from `tsconfig.json`, no build step). Outbound-only, no
  exposed ports. Claims jobs, runs the pipeline, owns **all** job-state writes.
  Reuses the shared, framework-free libs: `@/lib/extractor` (subtitle → phrases,
  the pure LLM core), `@/lib/sources` (RTP + RTVE scrapers),
  `@/lib/series-import/process-episode`, `@/lib/db/extractions`
  (`persistExtraction`). See `worker/README.md`.
- **Job types** (`extraction_jobs.job_type`): `rtp_series` — a **series import
  from RTP or RTVE** (the name predates RTVE; `results.plan.source` is
  `rtp`/`rtve`, absent = `rtp`); the worker scrapes each episode — and
  `manual_upload` (browser POSTs the file content to
  `/api/manual-upload/start`, which embeds it in the job; the worker extracts it —
  no scraper) — and `essentials_backfill` (pick essentials for already-extracted
  episodes from their stored subtitle; see "Episode Essentials") — and
  `phrase_review` (run the translation review for stored extractions; see
  "Translation Review"). All enqueue with `status='queued'`; the worker claims
  `queued → running`.
- **Robustness:** atomic claim (safe to run multiple workers), a per-job
  heartbeat + stale-reclaim (a crashed worker's job auto-resumes; dedup makes
  re-processing safe), per-unit retries with backoff, graceful shutdown, and a
  `worker_status` liveness row surfaced as a "worker online" badge on `/upload`.
- **Progress** reaches the UI via **Supabase Realtime** on `extraction_jobs`
  (`useExtractionJobs` subscribes; a slow poll is the backstop).
- **Enqueue endpoints:** `POST /api/series-import/start`, `POST /api/manual-upload/start`,
  `POST /api/essentials/start`, `POST /api/phrase-review/start` (all admin-only, enqueue-only); `POST /api/series-import/preview` lists a
  series' episodes (and seasons, for RTVE) for the importer UI. There is **no** `/api/extract-phrases` route
  anymore — extraction is the worker's job.

**Run it:** `cp .env.worker.example .env.worker` (fill in Supabase + LLM keys,
`chmod 600`), then `npm run worker` — or `docker compose up -d --build` (the
worker-only `docker-compose.yml`). The worker needs `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SECRET_KEY`, and at least one LLM key.

**Required DB migrations** (in `database/`, idempotent — apply with `psql`):
`extraction_jobs_table.sql`, `add_queued_status.sql`, `worker_status_table.sql`,
`enable_realtime_extraction_jobs.sql`, `user_card_studies_learning_steps.sql`,
`essentials.sql`, `phrase_review.sql`, `tighten_access.sql`. Deploy order for
schema changes: migration → worker → app.

After this split, the LLM keys (`OPENAI_API_KEY`, etc.) live **only** on the
worker and should be **removed from the Vercel env**; the `ai`/`@ai-sdk/*` SDK no
longer ships in the Vercel bundle.

## Admin Setup

For first-time deployment, you'll need to manually promote a user to admin status:

1. Create a user account through the application
2. Run the following SQL query in your Supabase SQL editor:
```sql
UPDATE user_profiles 
SET role = 'admin' 
WHERE id = 'your-user-id-here';  -- user_profiles.id is the auth user's id
```

See `AUTHENTICATION_SETUP.md` for detailed authentication setup instructions.

## Backups & Disaster Recovery

All application data lives **only** in Supabase — there is no other persistence
layer. The project has run on the Supabase free tier, where a project can be
**paused/terminated after inactivity**; when that happens Supabase provides
downloadable backups (a `db_cluster-*.backup.gz` SQL dump and a `*.storage.zip`).
This happened once (June 2026) and the project was restored to a **new** project.

To restore a `db_cluster` backup into a brand-new Supabase project:

1. Create a fresh project (save the DB password; leave the public schema empty).
2. Generate a clean, conflict-free restore file (do **not** run the raw cluster
   dump — it recreates Supabase's managed roles/schemas and fails):
   ```bash
   gunzip -c ~/Downloads/db_cluster-*.backup.gz > db_cluster.sql
   python3 scripts/restore-from-cluster-dump.py db_cluster.sql restore.sql
   ```
3. Load it with `psql` (the SQL editor can't stream `COPY`; install via
   `brew install libpq`):
   ```bash
   psql "postgresql://postgres:[PW]@db.[NEW-REF].supabase.co:5432/postgres" \
        -v ON_ERROR_STOP=1 -f restore.sql
   ```
4. Update `.env.local` with the new project's `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` (use the **publishable**/anon key, never the
   secret/service_role key), then restart `npm run dev`.
5. **Verify Row-Level Security after restore.** A data/schema restore can leave a
   table's policies in place while silently dropping its `ENABLE ROW LEVEL
   SECURITY` flag — the policies then become *dormant* and the table is wide open
   to the anon key. This happened to `user_profiles` after the June 2026 restore
   (fixed July 2026 by `database/enable_rls_user_tables.sql`). Confirm every
   `public` table reports RLS on:
   ```sql
   SELECT relname, relrowsecurity
   FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity;
   ```
   Then run `database/tighten_access.sql`, after `enable_rls_user_tables.sql` if
   that was re-run: older backups and that file bring back broader access.
   Any row returned above is a table with RLS **off** — re-run the relevant migration
   (or `ALTER TABLE public.<t> ENABLE ROW LEVEL SECURITY`). Supabase's own
   "rls_disabled_in_public" advisor also catches this.

What the generator handles (see the script header for details): keeps the whole
`public` schema + data, preserves `auth.users`/`auth.identities` so existing
logins and user-linked data (study progress, favorites) survive with the same
UUIDs, drops `ALTER DEFAULT PRIVILEGES FOR ROLE` blocks (non-superuser `postgres`
can't run them), and re-creates the `auth.users` signup trigger after `COMMIT`.
The `*.storage.zip` backup only matters if Storage buckets were used (they were
empty here — the app stores image URLs, not uploaded files).

## Architecture Overview

### Tech Stack
- **Next.js 15.3.3** with App Router and React 19
- **TypeScript** for type safety
- **Supabase** for PostgreSQL database, authentication, and Row Level Security
- **LLMs via the Vercel AI SDK** (worker only): GPT-6 Luna extracts and
  translates phrases, GPT-6 Sol picks essentials, Claude Sonnet 5.5 reviews the
  translations. Chosen with `scripts/model-bakeoff.ts` (Oct 2026), which
  re-runs the comparison on stored episodes.
- **The TVDB API** for TV show metadata enrichment
- **Tailwind CSS 4** for styling

### Key Components Structure
- `SubtitleUploader` - Handles file upload and metadata detection
- `PhraseExtractor` - Orchestrates AI-powered phrase extraction workflow  
- `PhraseEditor` - Manages editing and display of extracted phrases
- `AnkiExporter` - Exports phrases to Anki flashcard format
- `MetadataEditor` - Handles show/episode metadata management
- `AuthModal` - Authentication modal for login/signup
- `Navigation` - App navigation with authentication status and admin controls
- `ProtectedRoute` - Route protection wrapper with `AdminRoute` and `AuthenticatedRoute` variants
- `FavoriteButton` - User favorite functionality for phrases
- `SpacedRepetitionGame` - Interactive study interface with FSRS algorithm for optimal learning
- `StudyCard` - Individual flashcard component for spaced repetition
- `StudyProgressBar` - Progress tracking during study sessions

### Database Schema (Supabase)
```sql
shows - TV show metadata with TVDB enrichment
episodes - Episode information  
phrase_extractions - Extraction sessions with processing metadata
extracted_phrases - Individual phrases with Portuguese/English translations
user_profiles - User profile management with role assignment (user/admin)
user_favorites - User phrase favorites
user_study_sessions - Spaced repetition study session tracking
user_card_studies - Individual card progress with FSRS algorithm data (includes study_direction: 'pt-en' | 'en-pt')
```

**Key Database Changes (Dec 2024):**
- Added `study_direction` column to `user_card_studies` for direction-specific progress tracking
- Updated `get_due_cards_for_user()` database function to filter by study direction
- Compound unique constraint on `(user_id, phrase_id, study_direction)` to prevent duplicates
- Proper UUID/TEXT type handling in database functions

### Authentication System
The application implements a **role-based authentication system** with two user roles:
- **Users**: Can browse content, view phrases, and favorite phrases
- **Admins**: Can upload subtitles, extract phrases, edit content, and manage all data

**Authentication Features:**
- Email-based authentication with email confirmation
- Automatic user profile creation
- Database-level security with Row Level Security (RLS)
- Stored subtitle text (`phrase_extractions.content_full`, `content_preview`) is
  readable by the service role only (`database/hide_subtitle_text.sql`). Clients
  can't `select *` from that table. After a restore, or after adding a column to
  it that clients need, run that file again.
- Route protection for admin-only features
- User-specific favorites functionality

### API Integration Pattern
The application uses a service layer pattern:
- `PhraseExtractionService` - Central data access layer for database operations
- `TVDBService` - External API integration for show metadata
- `StudyService` - Spaced repetition management with direction-specific FSRS algorithm integration
- OpenAI API calls are made directly from components/hooks

**StudyService Key Methods:**
- `getDueCards(episodeId, studyDirection, limit)` - Fetch direction-specific due cards
- `processStudyResponse(phraseId, rating, studyDirection, responseTime)` - Update FSRS progress per direction

### Core Workflow
1. Upload subtitle file → Auto-detect metadata → Parse content
2. Check for existing extraction (SHA-256 deduplication) 
3. LLM phrase extraction (worker) → essentials → translation review → Enrich with TVDB metadata
4. Save to database → Display with export options

### Content Processing
- Subtitle parsing supports .vtt and .srt formats
- Automatic filename parsing (e.g., "Show.Name.S01E01.vtt")
- Content deduplication using SHA-256 hashing
- Show name normalization for matching across extractions

### Spaced Repetition Learning System
The application includes an advanced spaced repetition system for optimal language learning:

**Core Features:**
- **FSRS Algorithm** - Uses `ts-fsrs` library for scientifically-optimized scheduling
- **Direction-Specific Learning** - Separate progress tracking for Portuguese→English (recognition) and English→Portuguese (production)
- **Bidirectional Study Interface** - Toggle between study directions with visual indicators (🇵🇹→🇬🇧 / 🇬🇧→🇵🇹)
- **Anki-style Interface** - 4-button rating system with flip animation
- **Progress Tracking** - Persistent learning progress for authenticated users per direction
- **Guest Mode** - Temporary study sessions for non-authenticated users
- **Keyboard Shortcuts** - Space to flip, 1-4 for ratings, R to toggle direction, Escape to close
- **Favorite Integration** - Heart button to favorite phrases during study sessions

**Pedagogical Design:**
- **Recognition vs Production** - Portuguese→English (easier, receptive learning) and English→Portuguese (harder, productive learning) tracked separately
- **Independent FSRS Scheduling** - Each direction has its own optimized spaced repetition intervals based on difficulty
- **Scientific Accuracy** - Aligns with language learning research showing different cognitive pathways for recognition and production

**Learning States:**
- **New**: Cards being learned for the first time
- **Learning**: Cards in initial learning phase
- **Review**: Cards scheduled for periodic review
- **Relearning**: Previously learned cards that were forgotten

**User Experience:**
- Study sessions accessible via "Start Study" button on episode pages
- Real-time progress tracking with accuracy and timing statistics per direction
- Direction toggle automatically restarts session with fresh cards
- Intelligent scheduling based on individual memory patterns per cognitive skill
- Seamless integration with existing authentication and favorites systems

## Phrase Card Progress

The progress bar, state label and progress sort on the episode page come from
`useCardProgress`: it loads the user's `user_card_studies` once, then
`SpacedRepetitionGame` reports every saved review through `onStudied`. There is
no refetch when the modal closes, so a save still in flight at that moment also
reaches the card. Both study directions have their own row; a card shows the
direction **reviewed last** (tie: `pt-en`). The pure rules are in
`src/utils/cardProgress.ts`. No migration.

## Episode Essentials

Each episode can have a small **essentials** deck: the 20–30 expressions a
learner needs to follow it (idioms, slang, key words — short reusable chunks in
dictionary form, not whole lines). The episode page shows an **Essentials**
button and a readiness pill ("Essenciais · 18/25 sabidas" → "Pronto para ver").

- **Data** (`database/essentials.sql`): `essentials` is a per-language
  **lexicon** (unique on `language, normalized_key`); `episode_essentials` links
  an episode to ranked lexicon items with the line as heard and the meaning in
  that episode; `user_essential_studies` holds per-user FSRS progress **keyed by
  lexicon item**, so progress carries across episodes and survives a forced
  re-extraction. Content tables are public-read and written only by the worker.
- **Generation** (worker only): `src/lib/llm/extract-essentials.ts` (prompt +
  model default, `ESSENTIALS_LLM_PROVIDER`/`_MODEL`), `extractEssentialsFromSubtitle`
  in `src/lib/extractor` (grounding checks via `src/lib/essentials/grounding.ts`,
  importance ranking), `src/lib/essentials/generate.ts` (extract + save via
  `src/lib/db/essentials.ts`). Runs as a non-fatal step after each series-import
  and manual-upload extraction; the `essentials_backfill` job (Essentials tab on
  `/upload`, or "Regenerate essentials" on the episode edit page) is the retry
  and backfill path. `src/lib/db/essentials.ts` must not import runtime values
  from `@/lib/llm` (it's in the Next bundle).
- **Study:** a finite drill (`src/app/components/study/EssentialsSession/`):
  the not-yet-known essentials in rank order, "Again" requeues a card a few
  cards later, the round ends when every card is "Got it". Recognition only
  (`'pt-en'`). An essential is **known** when its latest rating was ≥ 3 (it
  doesn't expire). Progress lives in `useEssentialsProgress` on the episode page
  (shared by the pill and the session); FSRS scheduling is the shared pure
  `src/lib/fsrs.ts` (also used by the phrase deck — `learning_steps` must be
  persisted).

## Translation Review

Phrase extraction uses a cheap model, which occasionally gets a meaning wrong
(slang, idioms, who is speaking to whom). After each extraction the worker has
a stronger model (Claude Sonnet 5.5) check every translation against the whole
episode and **suggest** fixes; nothing is applied automatically, because in
testing the reviewer was wrong about a third of the time too.

- **Data** (`database/phrase_review.sql`): `extracted_phrases.review_translation`
  / `review_issue` / `review_status` (`pending` → `accepted` | `rejected`) and
  `phrase_extractions.reviewed_at` / `review_params`.
- **Generation** (worker only): `src/lib/llm/review-phrases.ts` (prompt; returns
  only meaning errors, drops no-op "fixes"), `reviewTranslationsFromSubtitle` in
  `src/lib/extractor`, `src/lib/phrase-review/review-extraction.ts` (load
  phrases → review → save). A non-fatal step after essentials in both
  series-import and manual-upload; an admin's earlier accept/reject is kept on
  re-review. The `phrase_review` job (`worker/process-phrase-review.ts`, enqueued
  by `POST /api/phrase-review/start`) is the on-request and backfill path:
  scope `episode` from the edit page's "Review again" button, scope
  `unreviewed` from the Review tab on `/upload`.
- **Admin UI:** "Translation review" card on the episode edit page
  (`useTranslationReview`): accept swaps in the suggestion, reject keeps the
  original — both through the existing `updatePhrase`; a button queues a fresh
  review. `src/lib/db/phrase-review.ts`
  is in the Next bundle, so it must not import runtime values from `@/lib/llm`.

## Phrase Levels (CEFR)

Each phrase can have a CEFR level (A1–C2), shown on its card. On the episode page
learners pick one or more levels to filter by; "Sem nível" selects the phrases
without one, and the filter is hidden when no phrase in the episode has a level.
The study deck and Anki export formats don't use levels.

- **Data** (`database/phrase_levels.sql`): `extracted_phrases.cefr_level`, null =
  not levelled yet. That null is the only state: there is no "done" marker, so
  phrases added by hand or skipped by the model are picked up by the next
  backfill. To level an episode again, set the column to null on its phrases and
  run the backfill. Editing a phrase's text keeps its level.
- **Generation** (worker only): `src/lib/llm/classify-levels.ts` (prompt, Zod
  schema; the provider's cheap extraction model, override with
  `LEVELS_LLM_PROVIDER`/`_MODEL`), `src/lib/phrase-levels/classify-extraction.ts`
  (load unlevelled phrases → batches of 100 → save per batch). A non-fatal step
  after the translation review in series-import and manual-upload. The
  `phrase_levels` job (`worker/process-phrase-levels.ts`, enqueued by
  `POST /api/phrase-levels/start` from the Levels tab on `/upload`) is the retry
  and backfill path.
- **UI:** `src/lib/phrase-levels/cefr.ts` (pure filter logic), `LevelFilter`,
  `LevelBadge`, `useLevelFilter`. `src/lib/db/phrase-levels.ts` is in the Next
  bundle, so it must not import runtime values from `@/lib/llm`.
- **Deploy:** `phrase_levels.sql` → worker → app → run the backfill. Apply it after
  `essentials.sql` and `phrase_review.sql`, and again if either is re-run: both
  reset the `job_type` check to a list without `phrase_levels`. Before the
  migration, pages work without levels and the worker step records an error
  without calling the model.

## Series Requests

Signed-in users can ask for a series on `/request` by pasting an RTP Play or
RTVE Play URL. The server checks right away whether it has subtitles and rejects
it if not; valid requests wait for an admin in the Requests tab on `/upload`,
where "Open in importer" prefills `SeriesImporter`. **A request never starts an
import or any LLM work.**

- **Data** (`database/series_requests.sql`): `series_requests` holds every
  attempt, because the per-user limits count attempts. Users read their own rows,
  admins read all and can only close open ones (`added` | `dismissed`); only the
  service role inserts. One open request per series (partial unique index).
- **Flow** (`src/lib/series-requests/submit.ts`, behind
  `POST /api/series-requests` + `requireUser`): parse → library / open request /
  recent rejection → `claim_series_request()` (limits, in the database, under a
  per-user lock) → probe → store. Nothing is fetched from a broadcaster before
  the claim succeeds. The limits are constants in that SQL function.
- **Untrusted URLs:** `src/lib/sources/series-url.ts` (exact hosts, https,
  whole-path patterns; the URL is rebuilt from the matched ids) and
  `safe-fetch.ts` (redirects re-checked per hop, time and size caps). Don't pass
  user input to the scrapers: `sourceIdForUrl`/`isValidUrl` are looser.
- **Probe** (`src/lib/sources/probe.ts`): samples up to 3 episodes.
  `no_subtitles` needs a definite "no" from every sample; any failed or
  unrecognised page makes it `could_not_check`, which is not a rejection. If RTP
  changes its player markup, update this along with `rtp.ts`.
- **Deploy:** apply `database/series_requests.sql`, then deploy the app (no worker
  change). Needs `SUPABASE_SECRET_KEY` on the app. Before the migration the form
  answers with a generic error and the Requests tab shows the database error.

## Episode Lookup (browser extension)

`GET /api/episode-lookup?url=<RTP Play or RTVE Play address>` tells the companion
extension what we have for the page someone has open: `episode` (essentials and
phrases), `series` (known show, unsure which episode) or `none` (a link to
`/request?url=…`, which fills in the form but never submits it). RTVE's short
links (`/v/`, `/pr/`) are refused: they don't name the program, and in a browser
they redirect.

- **Public:** no sign-in, open CORS, cached for 5 minutes, read through the anon
  client. It never contacts RTP or RTVE, and the route must not log the address (it says
  what someone is watching).
- **Columns** (`src/lib/episode-lookup/store.ts`): name every one. Never select
  `content_full`, `content_preview` or `*` from `phrase_extractions`, also not in
  an embed: the public key may not read the subtitle text.
- **Matching** (`match.ts`): the broadcaster's episode id, kept in `episodes.description` as a
  marker (`src/lib/sources/episode-marker.ts`; TVDB data can overwrite it), else
  the program's season from `shows.rtp_links` plus the `episode` number the page
  passes (and `season`, if it shows one). RTVE has one program for all seasons, so
  there the link's season is ignored and the page must pass both numbers. Any
  doubt gives `series`, not a guess.
- The answer's shape (`src/types/episode-lookup.ts`) is a contract with installed
  extensions: add fields, don't rename or remove them.

## Reader Suggestions

Signed-in users can suggest a better translation (plus an optional note) from
the phrase cards on the episode page; signed-out users see no control, like the
favorite button. Separate from "Translation Review", which is the model's.

- **Data** (`database/phrase_suggestions.sql`): `phrase_suggestions`, one row per
  suggestion (`pending` → `accepted` | `rejected`, final). Clients may only send
  `phrase_id`, `suggested_translation` and `note` (column grants); triggers fill
  in the rest: the phrase and translation as they were, the resolver, the time.
  Users read their own rows, admins read and resolve all. The database also
  enforces text lengths, one open suggestion per user and phrase, and 20 open
  per user. Deleting a phrase (also by re-extraction) keeps its suggestions with
  `phrase_id` null; they can only be dismissed.
- **App:** `src/lib/db/phrase-suggestions.ts` (queries),
  `src/utils/phraseSuggestions.ts` (validation, error mapping and drift; its
  limits and error names mirror the SQL), `components/phrase/SuggestTranslation/`
  and `useTranslationSuggestions` on the episode page.
- **Admin UI:** the "Reader suggestions" card on the episode edit page
  (`useReaderSuggestions`; accept goes through `updatePhrase`) and the
  Suggestions tab on `/upload`, which lists episodes with open suggestions.
- **Deploy:** apply the migration, then deploy the app; the worker is not
  involved. Without the migration the episode page hides the control and the
  admin views say what to apply.

## Phrase Search

`/search?q=` (public, linked from the nav) finds phrases by a Portuguese,
Spanish or English term and links each match to its episode. Results are limited
to shows in the selected language (`shows.language`, null = `pt`) and capped at
50; the UI says when there are more.

- **Data** (`database/phrase_search.sql`): `search_phrases(p_query, p_language,
  p_limit)` matches text folded by `phrase_search_text()` (no accents, case or
  punctuation), backed by trigram indexes, and ranks whole phrase → whole word →
  part of a word. It is SECURITY INVOKER, so RLS applies. Two-letter terms only
  match whole words. If the folding changes, reindex.
- **App:** `src/lib/db/phrase-search.ts` calls the function and, while it does
  not exist, falls back to an accent-sensitive, unranked query. User input must
  only reach a PostgREST filter through `containsFilter()`
  (`src/utils/phraseSearch.ts`), which escapes it. `usePhraseSearch` holds the
  debounce, abort and URL logic.
- **Deploy:** app and migration can ship in either order. An already-open tab
  uses the fallback until it is reloaded. The indexes need the `unaccent` and
  `pg_trgm` extensions; `scripts/restore-from-cluster-dump.py` creates them.

## Environment Variables Required

> **Note:** the LLM keys below now belong to the **worker** (`.env.worker`), not
> Vercel — see "Worker / Data Plane Architecture" above. The Next app does no LLM
> work, so remove them from the Vercel env. The variables below describe the full
> set across both planes.

```bash
# LLM providers — at least the one used as the default must be set (WORKER only).
OPENAI_API_KEY=               # OpenAI key (phrase extraction; default provider)
ANTHROPIC_API_KEY=            # Anthropic Claude key (translation review; optional extraction provider)
GOOGLE_GENERATIVE_AI_API_KEY= # Google Gemini key (optional provider)
LLM_PROVIDER=                 # Optional deploy-wide default: openai | anthropic | google (default: openai)
LLM_MODEL=                    # Optional model override for the default provider (blank → provider's default)

NEXT_PUBLIC_SUPABASE_URL= # Supabase project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY= # Supabase anonymous key
SUPABASE_SECRET_KEY=      # Service-role key (server-only). Required for RTP imports:
                          # the import authorizes the admin once, then does all
                          # server work with a service-role client so the long
                          # episode loop doesn't depend on the user's JWT. Helper:
                          # src/lib/supabase-admin.ts. Never expose to the client.
NEXT_PUBLIC_TVDB_API_KEY= # The TVDB API key for show metadata
```

The active provider/model is chosen per extraction in the upload UI (admin), or
falls back to `LLM_PROVIDER`/`LLM_MODEL`, then the built-in defaults in
`src/lib/llm/types.ts`. Selection resolution + model construction live in
`src/lib/llm/providers.ts`.

## Target Languages (PT / ES)

The app teaches a **target language**: `pt` (European Portuguese) or `es`
(Spanish, Spain). Config lives in `src/lib/i18n/languages.ts` (UI-safe).

- **Data:** a show's `shows.language` is the source of truth (null = `pt`, via
  `toTargetLanguage`); episodes/extractions/phrases inherit it
  (`phrase_extractions.language` mirrors it). No per-language tables.
- **Switching:** the nav `LanguageSwitcher` sets the `cena-lang` cookie.
  **Every page lives under `src/app/[lang]/`** — a *hidden* prefix: `src/proxy.ts`
  (Next 16's renamed middleware) rewrites `/x` → `/{lang}/x` from the cookie, so
  URLs stay unprefixed while pages render (and ISR-cache) per language without
  reading cookies in the render. Don't add `dynamicParams = false` to the
  `[lang]` layout — it would also 404 shows added after the build.
- **Library:** the home page only lists shows in the selected language
  (`getLibraryShows(lang)`); show/episode pages work for any show.
- **UI chrome language = target language** (immersion). Public UI strings live in
  `src/lib/i18n/dictionaries/{pt,es}.ts` (`pt` is the reference shape); read them
  with `const { lang, t } = useLanguage()` in client components or
  `getDictionary(lang)` server-side. Admin pages (upload, edit) stay English.
  Keep the **UI language** (`lang`) distinct from a show's **content language**
  (`toTargetLanguage(show.language)`) — e.g. study card labels name the content
  language in the UI language (`t.languageNames[contentLang]`).
- **Study directions** `'pt-en' | 'en-pt'` are persisted keys meaning
  target→English / English→target for *any* target language — don't rename them.
- **Sources:** `src/lib/sources/` — `meta.ts` (UI-safe: `SERIES_SOURCES`, which
  language each source implies, `sourceIdForUrl`), `rtp.ts` (RTP Play, HTML
  scraping), `rtve.ts` (RTVE Play, public JSON API under `rtve.es/api/`; programs
  span several seasons, so a series is listed one season at a time and the
  importer shows a season picker), `index.ts` (`seriesSourceForUrl`). The URL
  decides the language; manual uploads pick it explicitly.
- **LLM prompt** (`src/lib/llm/extract-phrases.ts`) is built per language.
- `shows.rtp_links` holds watch links for **any** source (historical name);
  `src/utils/watchLinks.ts` labels them ("Ver no RTP" / "Ver en RTVE").

## File Structure Notes

### Routes
All page routes below live under `src/app/[lang]/` (hidden prefix, see above).
- `/` - Homepage showing the library of shows in the selected language (public)
- `/upload/` - Subtitle upload and phrase extraction interface (**admin only**)
- `/[series]/` - Show detail page (e.g., `/breaking-bad`) (public)
- `/[series]/edit/` - Show management and bulk operations (**admin only**)
- `/[series]/[episode]/` - Episode detail page (e.g., `/breaking-bad/s01e01`) (public)
- `/[series]/[episode]/edit/` - Episode management interface (**admin only**)

### Directories
- `/extension/` - Browser extension for RTP Play and RTVE Play: plain JavaScript, no
  build step, not part of the Next app. What depends on a site's pages lives only in
  `rtp.js`/`rtp.css` and `rtve.js`/`rtve.css`. Subtitle text
  must never leave the page. See `extension/README.md`.
- `/src/app/` - Next.js App Router pages and layouts
- `/src/app/components/` - Reusable UI components, grouped by intent: `layout/`,
  `home/`, `study/`, `phrase/`, `common/`, and `ui/` (shared primitives:
  ModalBase, FormField, StatCard). Large components are folders with an
  `index.tsx` orchestrator + a `use*` hook + small presentational parts.
- `/src/contexts/` - React contexts (AuthContext for authentication state)
- `/src/hooks/` - **Cross-cutting** custom hooks only — ones used by multiple
  components across different domains (useAuth, useAuthedFetch, useFavorites,
  useExtractionJobs). A hook bound to a single component is **colocated** next to
  that component (e.g. `components/home/useHomePage.ts`,
  `upload/components/usePhraseExtraction.ts`, `[series]/[episode]/edit/useEpisodeEdit.ts`),
  matching the folder-component pattern where `index.tsx` sits beside its `use*` hook.
  (useShowSelector/useEpisodeSelection stay here pending the ShowSelector reorg.)
- `/src/lib/` - Service layer. `supabase.ts` is a thin barrel: it exports the
  client, re-exports DB types, and assembles the `PhraseExtractionService` facade
  from per-domain modules in `/src/lib/db/*` (shows, episodes, extractions,
  phrases, extraction-jobs, stats, dedup). Also `tvdb.ts`, `study-service.ts`,
  `sources/` (series scrapers), `series-import/` (plan types + per-episode
  pipeline), `i18n/` (languages + UI dictionaries).
- `/src/lib/llm/` - Provider-agnostic LLM layer (Vercel AI SDK). `types.ts`
  (UI-safe: `Provider`, `DEFAULT_MODELS`, `LlmSelection`), `providers.ts`
  (`resolveSelection` = per-request override → `LLM_PROVIDER`/`LLM_MODEL` env →
  default; `getModel` builds the OpenAI/Anthropic/Google model — the only place
  providers are constructed), and `extract-phrases.ts` (first consumer:
  `generateObject` + Zod). Keep this layer **pure** (no Supabase/Next imports) so
  a future subtitle-translation consumer can reuse `providers.ts` unchanged. The
  chosen provider/model is persisted per extraction in `extraction_params`.
- `/src/types/` - TypeScript type definitions (auth.ts, database.ts, phrase.ts)
- `/src/utils/` - Utility functions for content processing and API interactions

## Tests & CI
- `npm test` runs `*.test.ts` files beside their source (`src/`, `worker/`; for
  `extension/`, `*.test.mjs`) with `node:test` through `tsx`. Unit tests cover pure logic only: no network and no
  Supabase. Importing `@/lib/supabase` (or a `src/lib/db/*` module) throws without
  env vars, so put testable logic in a module that doesn't.
- `npm run typecheck` generates the route types first; plain `tsc` fails on a fresh
  clone.
- `.github/workflows/ci.yml` runs lint, typecheck and tests on Node 22 and 24. It has
  no secrets and doesn't run `next build`, which prerenders from the live database;
  Vercel builds each PR.

## Code instructions
- Try and put hooks and hook related logic into custom hooks 
- Create util files and functions for utility functions
- Separate components logically, i.e. when we map over a list to create a card, this card should be its own component
- Don't forget to clean up. use knip (`npx knip`) to find and evaluate unused imports/exports

## Authentication Development Notes
- Use `ProtectedRoute` components to wrap admin-only pages and functionality
- Check user authentication state with the `useAuth` hook
- Database queries automatically respect RLS policies - no additional permission checks needed in application code
- Always handle loading states during authentication checks
- Admin functionality should be conditionally rendered based on user role