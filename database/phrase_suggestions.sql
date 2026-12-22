-- Reader suggestions: a signed-in user proposes a better translation for a
-- phrase; an admin accepts or rejects it on the episode edit page. Separate
-- from the model's translation review (phrase_review.sql).
--
--   phrase_suggestions  one row per suggestion. The phrase and translation it
--                       was made against are copied onto the row, so it still
--                       makes sense after the phrase is edited or deleted
--                       (phrase_id becomes null, e.g. on re-extraction).
--
-- Who can do what:
--   anon            nothing.
--   authenticated   insert (phrase_id, suggested_translation, note) as
--                   themselves, always pending; read their own rows.
--   admin           read every row; move a pending one to accepted | rejected.
-- Enforced twice: column grants limit which fields a client can send at all,
-- RLS policies limit which rows. Everything else on the row (snapshot,
-- resolver, timestamps) is filled in by triggers.
--
-- Accepting does not touch extracted_phrases here: the app updates the phrase
-- through the existing admin update policy, then marks the suggestion.
--
-- Needs public.current_user_is_admin(). Idempotent: safe to run repeatedly.
-- Runs in one transaction so the table never exists without its policies.

BEGIN;

-- 1) Table ------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.phrase_suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  phrase_id UUID REFERENCES public.extracted_phrases(id) ON DELETE SET NULL,
  episode_id UUID NOT NULL REFERENCES public.episodes(id) ON DELETE CASCADE,
  -- The phrase as it was when the suggestion was made.
  original_phrase TEXT NOT NULL,
  original_translation TEXT NOT NULL,
  -- Lengths mirror src/utils/phraseSuggestions.ts.
  suggested_translation TEXT NOT NULL
    CHECK (char_length(suggested_translation) BETWEEN 1 AND 300),
  note TEXT CHECK (char_length(note) BETWEEN 1 AND 500),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'rejected')),
  resolved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- One open suggestion per user and phrase.
CREATE UNIQUE INDEX IF NOT EXISTS phrase_suggestions_one_open
  ON public.phrase_suggestions (user_id, phrase_id)
  WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_phrase_suggestions_episode
  ON public.phrase_suggestions (episode_id, status);
CREATE INDEX IF NOT EXISTS idx_phrase_suggestions_phrase
  ON public.phrase_suggestions (phrase_id);

-- 2) Insert: clean the text, snapshot the phrase, cap open suggestions --------------
-- SECURITY DEFINER so the snapshot and the count don't depend on the caller's
-- policies. The exception messages are matched by suggestionErrorKey() in
-- src/utils/phraseSuggestions.ts.
CREATE OR REPLACE FUNCTION public.prepare_phrase_suggestion()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  max_open CONSTANT INTEGER := 20;
  -- Zero-width and text-direction characters: invisible, and they can make a
  -- translation look different from what it is.
  invisible CONSTANT TEXT := '[\x200B-\x200F\x202A-\x202E\x2060-\x2069\xFEFF]';
BEGIN
  NEW.suggested_translation := btrim(regexp_replace(
    regexp_replace(NEW.suggested_translation, invisible, '', 'g'), '\s+', ' ', 'g'));
  NEW.note := NULLIF(btrim(regexp_replace(
    regexp_replace(NEW.note, invisible, '', 'g'), '\s+', ' ', 'g')), '');

  SELECT e.episode_id, p.phrase, p.translation
    INTO NEW.episode_id, NEW.original_phrase, NEW.original_translation
    FROM public.extracted_phrases p
    JOIN public.phrase_extractions e ON e.id = p.extraction_id
    WHERE p.id = NEW.phrase_id AND e.episode_id IS NOT NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'suggestion_phrase_missing';
  END IF;
  IF NEW.suggested_translation = btrim(NEW.original_translation) THEN
    RAISE EXCEPTION 'suggestion_unchanged';
  END IF;

  -- Serialize a user's inserts so parallel requests can't slip past the cap.
  -- Suggestions whose phrase is gone don't use up a slot.
  PERFORM pg_advisory_xact_lock(hashtextextended('phrase_suggestions:' || NEW.user_id, 0));
  IF (SELECT count(*) FROM public.phrase_suggestions s
      WHERE s.user_id = NEW.user_id AND s.status = 'pending'
        AND s.phrase_id IS NOT NULL) >= max_open THEN
    RAISE EXCEPTION 'suggestion_limit';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prepare_phrase_suggestion ON public.phrase_suggestions;
CREATE TRIGGER prepare_phrase_suggestion
  BEFORE INSERT ON public.phrase_suggestions
  FOR EACH ROW EXECUTE FUNCTION public.prepare_phrase_suggestion();

-- 3) Resolve: a decision is final, and records who made it --------------------------
CREATE OR REPLACE FUNCTION public.resolve_phrase_suggestion()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF OLD.status <> 'pending' THEN
    RAISE EXCEPTION 'suggestion_already_resolved';
  END IF;
  IF NEW.status <> 'pending' THEN
    NEW.resolved_by := auth.uid();
    NEW.resolved_at := NOW();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS resolve_phrase_suggestion ON public.phrase_suggestions;
CREATE TRIGGER resolve_phrase_suggestion
  BEFORE UPDATE OF status ON public.phrase_suggestions
  FOR EACH ROW EXECUTE FUNCTION public.resolve_phrase_suggestion();

-- 4) Row-Level Security -------------------------------------------------------------
ALTER TABLE public.phrase_suggestions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users insert own pending suggestions" ON public.phrase_suggestions;
CREATE POLICY "Users insert own pending suggestions" ON public.phrase_suggestions
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND status = 'pending'
    AND resolved_by IS NULL
    AND resolved_at IS NULL
  );

DROP POLICY IF EXISTS "Users read own suggestions" ON public.phrase_suggestions;
CREATE POLICY "Users read own suggestions" ON public.phrase_suggestions
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins read all suggestions" ON public.phrase_suggestions;
CREATE POLICY "Admins read all suggestions" ON public.phrase_suggestions
  FOR SELECT TO authenticated USING (public.current_user_is_admin());

DROP POLICY IF EXISTS "Admins resolve suggestions" ON public.phrase_suggestions;
CREATE POLICY "Admins resolve suggestions" ON public.phrase_suggestions
  FOR UPDATE TO authenticated
  USING (public.current_user_is_admin())
  WITH CHECK (public.current_user_is_admin());

-- Supabase grants new tables to anon and authenticated by default; start from
-- nothing and allow only the columns a client may send.
REVOKE ALL ON public.phrase_suggestions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.phrase_suggestions TO authenticated;
GRANT INSERT (phrase_id, suggested_translation, note) ON public.phrase_suggestions TO authenticated;
GRANT UPDATE (status) ON public.phrase_suggestions TO authenticated;
GRANT ALL ON public.phrase_suggestions TO service_role;

COMMIT;
