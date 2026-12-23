-- Tighten access to extraction_jobs, user_profiles and get_due_cards_for_user.
--
--   extraction_jobs: only admins may create, change or delete jobs. The app
--     enqueues through admin-only endpoints using the service role (which
--     bypasses RLS); the only write made as the user is an admin cancelling
--     their own job. Reading your own jobs is unchanged (Realtime needs it).
--   user_profiles: a user reads only their own profile. The app never reads
--     anyone else's, and current_user_is_admin() is SECURITY DEFINER, so admin
--     checks keep working. The policy does not query user_profiles itself, so
--     it cannot recurse (see enable_rls_user_tables.sql, which this supersedes
--     for the SELECT policy: re-run this file after re-running that one).
--
-- All existing policies on both tables are dropped first, whatever their name:
-- names can differ after a restore and permissive policies are OR-ed, so one
-- leftover would undo the change.
--
-- Requires public.current_user_is_admin(). Idempotent: safe to run repeatedly.

BEGIN;

DO $$
DECLARE p record;
BEGIN
  IF to_regprocedure('public.current_user_is_admin()') IS NULL THEN
    RAISE EXCEPTION 'public.current_user_is_admin() is missing; aborting';
  END IF;

  FOR p IN
    SELECT policyname, tablename FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('extraction_jobs', 'user_profiles')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, p.tablename);
  END LOOP;
END $$;

ALTER TABLE public.extraction_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own extraction jobs" ON public.extraction_jobs
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Admins can create their own extraction jobs" ON public.extraction_jobs
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND public.current_user_is_admin());

CREATE POLICY "Admins can update their own extraction jobs" ON public.extraction_jobs
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id AND public.current_user_is_admin())
  WITH CHECK (auth.uid() = user_id AND public.current_user_is_admin());

CREATE POLICY "Admins can delete their own extraction jobs" ON public.extraction_jobs
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id AND public.current_user_is_admin());

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

-- No write policies: profiles are created by the signup trigger and roles are
-- changed with the service role.
CREATE POLICY "Users can read their own profile" ON public.user_profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);

-- An older overload of get_due_cards_for_user is SECURITY DEFINER and trusts the
-- user id it is given. Only the server may call it. The app uses the overload
-- with p_study_direction, which runs with the caller's own permissions.
DO $$
DECLARE f regprocedure := to_regprocedure('public.get_due_cards_for_user(uuid, uuid, integer)');
BEGIN
  IF f IS NOT NULL THEN
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
  END IF;
END $$;

COMMIT;
