-- Phrase search: the public /search page. Finds phrases by a Portuguese, Spanish
-- or English term, ignoring accents, case and punctuation ("nao" finds "Não!").
--
--   phrase_search_text(text)   folds a text to " lower case words " (unaccented,
--                              punctuation as single spaces, padded), so one LIKE
--                              can match a substring or, with spaces, whole words
--   search_phrases(...)        the search, called through PostgREST rpc
--
-- Read-only and SECURITY INVOKER: the caller's RLS policies apply, so it returns
-- nothing the caller could not already select. No table changes, only two
-- indexes. Until this has run, the app falls back to an accent-sensitive query.
--
-- If phrase_search_text ever changes, REINDEX the two indexes below: they store
-- its output.
--
-- Idempotent: safe to run repeatedly.

BEGIN;

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- unaccent() is only STABLE because its dictionary could change; naming the
-- dictionary makes it safe to declare IMMUTABLE, which an index needs. An
-- already-installed extension may live in another schema, so look it up.
DO $migration$
DECLARE
  ext_schema text;
BEGIN
  SELECT n.nspname INTO STRICT ext_schema
  FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
  WHERE e.extname = 'unaccent';

  EXECUTE format($ddl$
    CREATE OR REPLACE FUNCTION public.phrase_search_text(value text)
    RETURNS text
    LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE COST 1000
    SET search_path = ''
    AS $fn$
      SELECT ' ' || btrim(regexp_replace(
        lower(%1$I.unaccent(%2$L::regdictionary, normalize(value, NFC))),
        '[^[:alnum:]]+', ' ', 'g')) || ' '
    $fn$
  $ddl$, ext_schema, format('%I.unaccent', ext_schema));

  -- Trigram indexes; the operator class needs its schema spelled out too.
  SELECT n.nspname INTO STRICT ext_schema
  FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
  WHERE e.extname = 'pg_trgm';

  EXECUTE format(
    'CREATE INDEX IF NOT EXISTS idx_extracted_phrases_phrase_search
       ON public.extracted_phrases
       USING gin (public.phrase_search_text(phrase) %I.gin_trgm_ops)', ext_schema);
  EXECUTE format(
    'CREATE INDEX IF NOT EXISTS idx_extracted_phrases_translation_search
       ON public.extracted_phrases
       USING gin (public.phrase_search_text(translation) %I.gin_trgm_ops)', ext_schema);
END $migration$;

-- Matches in shows of one language (shows.language; null = Portuguese), best
-- first: the whole phrase, then whole words, then parts of words; shorter
-- phrases before longer ones. At most 100 rows whatever p_limit says.
--
-- plpgsql with custom plans, so the planner sees the actual pattern.
CREATE OR REPLACE FUNCTION public.search_phrases(
  p_query text,
  p_language text DEFAULT 'pt',
  p_limit integer DEFAULT 50
)
RETURNS TABLE (
  id uuid,
  phrase text,
  translation text,
  show_name text,
  season integer,
  episode_number integer,
  episode_title text
)
LANGUAGE plpgsql STABLE SECURITY INVOKER
SET search_path = ''
SET plan_cache_mode = force_custom_plan
AS $$
DECLARE
  folded text := public.phrase_search_text(left(p_query, 100));
  term text := btrim(folded);
  word_pattern text;
  pattern text;
BEGIN
  IF term IS NULL OR length(term) < 2 THEN
    RETURN;
  END IF;

  -- Folding already removed LIKE's wildcards; escape anyway so that this never
  -- depends on it.
  term := regexp_replace(term, '([\\%_])', '\\\1', 'g');
  word_pattern := '% ' || term || ' %';
  -- Two letters inside a word match almost everything (and no trigram), so
  -- short terms like "já" only match as a word.
  pattern := CASE WHEN length(term) < 3 THEN word_pattern
                  ELSE '%' || term || '%' END;

  RETURN QUERY
  WITH matches AS (
    -- Ranking needs every match; the cap bounds that work for very common terms.
    SELECT ep.id, ep.phrase, ep.translation,
           s.name AS show_name,
           e.season, e.episode_number, e.title AS episode_title,
           public.phrase_search_text(ep.phrase) AS phrase_text,
           public.phrase_search_text(ep.translation) AS translation_text
    FROM public.extracted_phrases ep
    JOIN public.phrase_extractions pe ON pe.id = ep.extraction_id
    JOIN public.shows s ON s.id = pe.show_id
    LEFT JOIN public.episodes e ON e.id = pe.episode_id
    WHERE (public.phrase_search_text(ep.phrase) LIKE pattern
        OR public.phrase_search_text(ep.translation) LIKE pattern)
      AND (s.language = p_language OR (s.language IS NULL AND p_language = 'pt'))
    LIMIT 2000
  )
  SELECT m.id, m.phrase::text, m.translation::text, m.show_name::text,
         m.season::integer, m.episode_number::integer, m.episode_title::text
  FROM matches m
  ORDER BY
    (m.phrase_text = folded OR m.translation_text = folded) DESC,
    (m.phrase_text LIKE word_pattern OR m.translation_text LIKE word_pattern) DESC,
    length(m.phrase), m.phrase, m.id
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 100);
END;
$$;

REVOKE ALL ON FUNCTION public.search_phrases(text, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.phrase_search_text(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.search_phrases(text, text, integer)
  TO anon, authenticated, service_role;

COMMIT;

-- Make the new function visible to the API right away.
NOTIFY pgrst, 'reload schema';
