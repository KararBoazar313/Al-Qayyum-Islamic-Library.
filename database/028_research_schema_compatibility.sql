-- Reconcile the deployed research schema with the current API contract.
-- The 009/010 files were already recorded in production, so this forward
-- migration applies the same additive compatibility fixes to existing installs.
BEGIN;

ALTER TABLE qayyum.research_projects
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES qayyum.users(id) ON DELETE CASCADE;
ALTER TABLE qayyum.research_projects
  ADD COLUMN IF NOT EXISTS project_type varchar(40) NOT NULL DEFAULT 'research';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='qayyum' AND table_name='research_projects'
      AND column_name='owner_user_id'
  ) THEN
    UPDATE qayyum.research_projects SET user_id=owner_user_id WHERE user_id IS NULL;
    ALTER TABLE qayyum.research_projects ALTER COLUMN owner_user_id DROP NOT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='qayyum.research_projects'::regclass
      AND conname='research_projects_project_type_check'
  ) THEN
    ALTER TABLE qayyum.research_projects
      ADD CONSTRAINT research_projects_project_type_check
      CHECK (project_type IN ('research','study','text_edition','evidence_comparison','reading_plan'));
  END IF;
END $$;

UPDATE qayyum.research_projects SET description='' WHERE description IS NULL;
ALTER TABLE qayyum.research_projects ALTER COLUMN title TYPE varchar(500);
ALTER TABLE qayyum.research_projects ALTER COLUMN description SET DEFAULT '';
ALTER TABLE qayyum.research_projects ALTER COLUMN description SET NOT NULL;
ALTER TABLE qayyum.research_projects ALTER COLUMN user_id SET NOT NULL;
ALTER TABLE qayyum.research_projects DROP CONSTRAINT IF EXISTS research_projects_status_check;
ALTER TABLE qayyum.research_projects
  ADD CONSTRAINT research_projects_status_check
  CHECK (status IN ('draft','active','paused','review','completed','archived'));
CREATE INDEX IF NOT EXISTS idx_research_projects_user_updated
  ON qayyum.research_projects(user_id,updated_at DESC);

ALTER TABLE qayyum.research_sections
  ADD COLUMN IF NOT EXISTS section_kind varchar(20) NOT NULL DEFAULT 'chapter';
ALTER TABLE qayyum.research_sections
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE qayyum.research_sections
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='qayyum.research_sections'::regclass
      AND conname='research_sections_section_kind_check'
  ) THEN
    ALTER TABLE qayyum.research_sections
      ADD CONSTRAINT research_sections_section_kind_check
      CHECK(section_kind IN ('chapter','section','topic'));
  END IF;
END $$;
UPDATE qayyum.research_sections SET body='' WHERE body IS NULL;
ALTER TABLE qayyum.research_sections ALTER COLUMN title TYPE varchar(500);
ALTER TABLE qayyum.research_sections ALTER COLUMN body SET DEFAULT '';
ALTER TABLE qayyum.research_sections ALTER COLUMN body SET NOT NULL;
CREATE INDEX IF NOT EXISTS idx_research_sections_project_order
  ON qayyum.research_sections(project_id,sort_order,created_at);

COMMIT;
