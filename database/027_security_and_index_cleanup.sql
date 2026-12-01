-- Qayyum Library: harden trigger functions and remove duplicate indexes.
-- The qayyum schema is private; browser roles have no USAGE or table grants.
-- Keep RLS policy decisions separate: enabling RLS without app-specific policies
-- would block any non-BYPASSRLS application role.

BEGIN;

ALTER FUNCTION qayyum.assign_public_user_id()
  SET search_path = pg_catalog, qayyum;
ALTER FUNCTION qayyum.enforce_account_username()
  SET search_path = pg_catalog, qayyum;
ALTER FUNCTION qayyum.enforce_immutable_public_user_id()
  SET search_path = pg_catalog, qayyum;

-- Keep the named indexes from the integrated hadith/rijal migration;
-- these generated FK indexes cover the exact same single columns.
DROP INDEX IF EXISTS qayyum.idx_fk_hadith_grades_fc7cc699;
DROP INDEX IF EXISTS qayyum.idx_fk_hadith_variants_92600a1d;
DROP INDEX IF EXISTS qayyum.idx_fk_isnad_links_16fece56;
DROP INDEX IF EXISTS qayyum.idx_fk_isnads_b78a8e81;
DROP INDEX IF EXISTS qayyum.idx_fk_narrator_assessments_d7df494c;
DROP INDEX IF EXISTS qayyum.idx_fk_narrator_names_28ebd27a;

-- Add the four missing FK-supporting indexes reported by the database linter.
CREATE INDEX IF NOT EXISTS idx_content_entries_created_by
  ON qayyum.content_entries(created_by);
CREATE INDEX IF NOT EXISTS idx_content_entries_approved_by
  ON qayyum.content_entries(approved_by);
CREATE INDEX IF NOT EXISTS idx_content_test_attempts_content_id
  ON qayyum.content_test_attempts(content_id);
CREATE INDEX IF NOT EXISTS idx_site_identity_updated_by
  ON qayyum.site_identity(updated_by);

COMMIT;
