-- Reconcile the known pre-registry manuscript table without deleting its legacy fields or rows.
BEGIN;
SET search_path TO qayyum, public;

ALTER TABLE qayyum.manuscript_witnesses
  ADD COLUMN IF NOT EXISTS title varchar(700),
  ADD COLUMN IF NOT EXISTS author_name varchar(500),
  ADD COLUMN IF NOT EXISTS repository_name varchar(500),
  ADD COLUMN IF NOT EXISTS collection_code varchar(200),
  ADD COLUMN IF NOT EXISTS shelfmark varchar(200),
  ADD COLUMN IF NOT EXISTS manuscript_date varchar(160),
  ADD COLUMN IF NOT EXISTS copyist_name varchar(300),
  ADD COLUMN IF NOT EXISTS language_code varchar(16) NOT NULL DEFAULT 'und',
  ADD COLUMN IF NOT EXISTS folio_count varchar(80),
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS catalogue_url text,
  ADD COLUMN IF NOT EXISTS rights_status varchar(32) NOT NULL DEFAULT 'unknown_review',
  ADD COLUMN IF NOT EXISTS review_status varchar(24) NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS created_by uuid,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS script_description text;

-- Preserve the old repository and notes fields while copying their values into
-- the current API-facing columns. Keep the original columns for auditability.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='qayyum' AND table_name='manuscript_witnesses' AND column_name='repository'
  ) THEN
    EXECUTE $sql$
      UPDATE qayyum.manuscript_witnesses
      SET repository_name=COALESCE(NULLIF(BTRIM(repository),''),'غير محدد')
      WHERE repository_name IS NULL OR BTRIM(repository_name)=''
    $sql$;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='qayyum' AND table_name='manuscript_witnesses' AND column_name='notes'
  ) THEN
    EXECUTE $sql$
      UPDATE qayyum.manuscript_witnesses
      SET description=COALESCE(NULLIF(description,''),NULLIF(notes,''))
      WHERE description IS NULL OR description=''
    $sql$;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='qayyum' AND table_name='manuscript_witnesses' AND column_name='project_id'
  ) THEN
    ALTER TABLE qayyum.manuscript_witnesses ALTER COLUMN project_id DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='qayyum' AND table_name='manuscript_witnesses' AND column_name='shelfmark'
  ) THEN
    ALTER TABLE qayyum.manuscript_witnesses ALTER COLUMN shelfmark DROP NOT NULL;
  END IF;
END $$;

-- Historical rows did not record a bibliographic title. Use an explicit
-- review-needed label based on the shelfmark rather than inventing a title.
UPDATE qayyum.manuscript_witnesses
SET title='سجل مخطوطة سابق ' || COALESCE(NULLIF(BTRIM(shelfmark),''),id::text)
WHERE title IS NULL OR BTRIM(title)='';

UPDATE qayyum.manuscript_witnesses
SET repository_name='غير محدد'
WHERE repository_name IS NULL OR BTRIM(repository_name)='';

ALTER TABLE qayyum.manuscript_witnesses
  ALTER COLUMN title SET NOT NULL,
  ALTER COLUMN repository_name SET DEFAULT 'غير محدد',
  ALTER COLUMN repository_name SET NOT NULL,
  ALTER COLUMN language_code SET NOT NULL,
  ALTER COLUMN rights_status SET NOT NULL,
  ALTER COLUMN review_status SET NOT NULL,
  ALTER COLUMN created_at SET NOT NULL,
  ALTER COLUMN updated_at SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='qayyum.manuscript_witnesses'::regclass
      AND conname='manuscript_witnesses_rights_status_check'
  ) THEN
    ALTER TABLE qayyum.manuscript_witnesses
      ADD CONSTRAINT manuscript_witnesses_rights_status_check
      CHECK(rights_status IN ('public_domain','licensed_distribution','reading_only','special_permission','unknown_review','prohibited'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='qayyum.manuscript_witnesses'::regclass
      AND conname='manuscript_witnesses_review_status_check'
  ) THEN
    ALTER TABLE qayyum.manuscript_witnesses
      ADD CONSTRAINT manuscript_witnesses_review_status_check
      CHECK(review_status IN ('pending','approved','rejected'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_manuscript_witnesses_search
  ON qayyum.manuscript_witnesses
  USING gin(to_tsvector('simple',coalesce(title,'') || ' ' || coalesce(author_name,'') || ' ' || coalesce(repository_name,'') || ' ' || coalesce(shelfmark,'')));
CREATE INDEX IF NOT EXISTS idx_manuscript_witnesses_review
  ON qayyum.manuscript_witnesses(review_status,created_at DESC);

COMMENT ON COLUMN qayyum.manuscript_witnesses.title IS
  'Legacy rows receive a clearly labeled review-needed title when the historical schema did not store one.';

COMMIT;
