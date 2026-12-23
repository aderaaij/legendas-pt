-- Keep stored subtitle text private.
--
-- phrase_extractions is readable by everyone, but content_full (the whole
-- subtitle) and content_preview (its first lines) are only needed by the worker
-- and the server, which use the service role. RLS works on rows, so this uses
-- column privileges: clients may select every column except those two.
--
-- For clients, selecting * from phrase_extractions therefore fails: name the
-- columns (EXTRACTION_COLUMNS in src/lib/db/extractions.ts). A column added to
-- this table later stays private until this file is run again.
--
-- Row access and admin writes are unchanged. Idempotent: safe to run repeatedly.

BEGIN;

REVOKE SELECT ON public.phrase_extractions FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  EXECUTE (
    SELECT format('GRANT SELECT (%s) ON public.phrase_extractions TO anon, authenticated',
                  string_agg(quote_ident(attname), ', ' ORDER BY attnum))
    FROM pg_attribute
    WHERE attrelid = 'public.phrase_extractions'::regclass
      AND attnum > 0 AND NOT attisdropped
      AND attname NOT IN ('content_full', 'content_preview')
  );
END $$;

COMMIT;
