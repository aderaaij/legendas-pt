-- Phrase levels: a CEFR level (A1-C2) per phrase, assigned by the worker with a
-- cheap model, shown on the phrase card and used to filter an episode's phrases.
--
--   extracted_phrases.cefr_level  A1 | A2 | B1 | B2 | C1 | C2; null = no level yet
--
-- Written by the worker (service role). Reads and admin edits go through the
-- existing extracted_phrases policies. No new policies needed.
--
-- Also: 'phrase_levels' as an extraction_jobs.job_type (level every phrase that
-- has none, from /upload). Run AFTER essentials.sql and phrase_review.sql: both
-- re-create the job_type check from a fixed list without it. This file keeps
-- whatever types the current check allows and adds its own. If you re-run one of
-- those two later, re-run this one after it.
--
-- To level an episode again, set cefr_level to null on its phrases and queue the
-- job: it only looks at phrases without a level.
--
-- Idempotent: safe to run repeatedly.

BEGIN;

ALTER TABLE public.extracted_phrases
  ADD COLUMN IF NOT EXISTS cefr_level TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'extracted_phrases_cefr_level_check'
      AND conrelid = 'public.extracted_phrases'::regclass
  ) THEN
    ALTER TABLE public.extracted_phrases
      ADD CONSTRAINT extracted_phrases_cefr_level_check
      CHECK (cefr_level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2'));
  END IF;
END $$;

-- The worker and the backfill count look for phrases that still need a level.
CREATE INDEX IF NOT EXISTS idx_extracted_phrases_unlevelled
  ON public.extracted_phrases (extraction_id)
  WHERE cefr_level IS NULL;

-- New job type: drop whatever CHECK currently governs job_type (its name can
-- vary after a restore), then re-add it with every type it allowed plus
-- 'phrase_levels'.
DO $$
DECLARE
  c record;
  types text[] := ARRAY['rtp_series', 'manual_upload', 'essentials_backfill',
                        'phrase_review', 'phrase_levels'];
BEGIN
  FOR c IN
    SELECT conname, pg_get_constraintdef(oid) AS def
    FROM pg_constraint
    WHERE conrelid = 'public.extraction_jobs'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%job_type%'
  LOOP
    types := types || ARRAY(
      SELECT m[1] FROM regexp_matches(c.def, '''([^'']+)''', 'g') AS m
    );
    EXECUTE format('ALTER TABLE public.extraction_jobs DROP CONSTRAINT %I', c.conname);
  END LOOP;

  EXECUTE format(
    'ALTER TABLE public.extraction_jobs
       ADD CONSTRAINT extraction_jobs_job_type_check CHECK (job_type IN (%s))',
    (SELECT string_agg(DISTINCT quote_literal(t), ', ') FROM unnest(types) AS t)
  );
END $$;

COMMIT;
