-- Series requests: signed-in users ask for an RTP Play / RTVE Play series to be
-- added. The server (service role, POST /api/series-requests) validates the URL,
-- checks that the series has subtitles and stores the outcome here; admins
-- handle open requests on /upload. A request never starts an import by itself.
--
-- Every attempt is a row, also the rejected ones, because the per-user limits
-- count attempts (each one makes us fetch pages from the broadcaster):
--
--   checking      being looked up right now (or the server died doing it)
--   open          has subtitles, waiting for an admin
--   no_subtitles  rejected: the sampled episodes have no subtitles
--   failed        could not be checked, not found, or already covered
--   added         an admin imported it
--   dismissed     an admin turned it down
--
-- Users read their own rows, admins read all and may only close open ones.
-- Nobody but the service role can insert.
--
-- Idempotent: safe to run repeatedly. Runs in one transaction so a failure can
-- never leave the table behind without its RLS policies.

BEGIN;

CREATE TABLE IF NOT EXISTS public.series_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'checking'
    CHECK (status IN ('checking', 'open', 'no_subtitles', 'failed', 'added', 'dismissed')),
  source TEXT NOT NULL CHECK (source IN ('rtp', 'rtve')),
  -- Canonical address, rebuilt by the server from the ids in the pasted one.
  url TEXT NOT NULL
    CHECK (length(url) <= 300 AND url ~ '^https://www\.(rtp\.pt/play|rtve\.es)/'),
  -- What identifies the series across URL variants, e.g. 'rtp:p14147'.
  series_key TEXT CHECK (length(series_key) <= 200),
  title TEXT CHECK (length(title) <= 200),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  CONSTRAINT series_requests_resolved_check CHECK (
    status IN ('checking', 'failed', 'no_subtitles')
    OR (series_key IS NOT NULL AND title IS NOT NULL)
  )
);

-- One open request per series, whoever asked.
CREATE UNIQUE INDEX IF NOT EXISTS idx_series_requests_open_key
  ON public.series_requests (series_key) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS idx_series_requests_user_created
  ON public.series_requests (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_series_requests_key_created
  ON public.series_requests (series_key, created_at DESC);

ALTER TABLE public.series_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own series requests" ON public.series_requests;
CREATE POLICY "Users read own series requests" ON public.series_requests
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins read all series requests" ON public.series_requests;
CREATE POLICY "Admins read all series requests" ON public.series_requests
  FOR SELECT TO authenticated USING (public.current_user_is_admin());

DROP POLICY IF EXISTS "Admins close open series requests" ON public.series_requests;
CREATE POLICY "Admins close open series requests" ON public.series_requests
  FOR UPDATE TO authenticated
  USING (public.current_user_is_admin() AND status = 'open')
  WITH CHECK (public.current_user_is_admin() AND status IN ('added', 'dismissed'));

-- Supabase's default privileges grant everything to anon/authenticated: start
-- from nothing, then allow only what the policies are for.
REVOKE ALL ON public.series_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE (status) ON public.series_requests TO authenticated;
GRANT ALL ON public.series_requests TO service_role;

-- Enforce the per-user limits and register the attempt, in one step. Called
-- before anything is fetched from the broadcaster. Attempts of one user are
-- serialised by a lock, so parallel calls can't slip past the counts.
-- Returns {"id": uuid} or {"limit": "rate" | "open"}.
CREATE OR REPLACE FUNCTION public.claim_series_request(
  p_user_id UUID,
  p_source TEXT,
  p_url TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  max_per_hour CONSTANT INTEGER := 6;
  max_per_day CONSTANT INTEGER := 15;
  max_open CONSTANT INTEGER := 5;
  hour_count INTEGER;
  day_count INTEGER;
  open_count INTEGER;
  new_id UUID;
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('series_requests:' || p_user_id::text, 0)
  );

  SELECT count(*) FILTER (WHERE created_at > pg_catalog.now() - INTERVAL '1 hour'), count(*)
    INTO hour_count, day_count
    FROM public.series_requests
    WHERE user_id = p_user_id
      AND created_at > pg_catalog.now() - INTERVAL '1 day';
  IF hour_count >= max_per_hour OR day_count >= max_per_day THEN
    RETURN pg_catalog.jsonb_build_object('limit', 'rate');
  END IF;

  -- A check still under way may become an open request, so it counts too.
  SELECT count(*) INTO open_count
    FROM public.series_requests
    WHERE user_id = p_user_id
      AND (status = 'open'
        OR (status = 'checking' AND created_at > pg_catalog.now() - INTERVAL '2 minutes'));
  IF open_count >= max_open THEN
    RETURN pg_catalog.jsonb_build_object('limit', 'open');
  END IF;

  INSERT INTO public.series_requests (user_id, source, url)
    VALUES (p_user_id, p_source, p_url)
    RETURNING id INTO new_id;
  RETURN pg_catalog.jsonb_build_object('id', new_id);
END;
$$;

REVOKE ALL ON FUNCTION public.claim_series_request(UUID, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_series_request(UUID, TEXT, TEXT) TO service_role;

COMMIT;
