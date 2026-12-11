-- Persist catalog import metadata review decisions and attribution-conflict resolution.
BEGIN;
SET search_path TO qayyum, public;

ALTER TABLE catalog_import_records
  ADD COLUMN IF NOT EXISTS review_note TEXT,
  ADD COLUMN IF NOT EXISTS attribution_conflict_resolved BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN catalog_import_records.review_note IS
  'Reviewer note and bibliographic cross-check reference; does not establish digital distribution rights.';
COMMENT ON COLUMN catalog_import_records.attribution_conflict_resolved IS
  'Explicit reviewer attestation that a flagged attribution conflict was checked against scholarly evidence.';

COMMIT;
