-- Qayyum Library: account-scoped research projects.
-- Reconcile the earlier platform schema (owner_user_id/project_kind) with the
-- current API schema (user_id/project_type) without discarding legacy fields.
BEGIN;
SET search_path TO qayyum, public;

CREATE TABLE IF NOT EXISTS research_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title varchar(500) NOT NULL,
  description text NOT NULL DEFAULT '',
  project_type varchar(40) NOT NULL DEFAULT 'research'
    CHECK (project_type IN ('research','study','text_edition','evidence_comparison','reading_plan')),
  status varchar(30) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','active','paused','review','completed','archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE research_projects
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE research_projects
  ADD COLUMN IF NOT EXISTS project_type varchar(40) NOT NULL DEFAULT 'research';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='qayyum' AND table_name='research_projects'
      AND column_name='owner_user_id'
  ) THEN
    UPDATE research_projects SET user_id=owner_user_id WHERE user_id IS NULL;
    ALTER TABLE research_projects ALTER COLUMN owner_user_id DROP NOT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='qayyum.research_projects'::regclass
      AND conname='research_projects_project_type_check'
  ) THEN
    ALTER TABLE research_projects
      ADD CONSTRAINT research_projects_project_type_check
      CHECK (project_type IN ('research','study','text_edition','evidence_comparison','reading_plan'));
  END IF;
END $$;

UPDATE research_projects SET description='' WHERE description IS NULL;
ALTER TABLE research_projects ALTER COLUMN title TYPE varchar(500);
ALTER TABLE research_projects ALTER COLUMN description SET DEFAULT '';
ALTER TABLE research_projects ALTER COLUMN description SET NOT NULL;
ALTER TABLE research_projects ALTER COLUMN user_id SET NOT NULL;

ALTER TABLE research_projects DROP CONSTRAINT IF EXISTS research_projects_status_check;
ALTER TABLE research_projects
  ADD CONSTRAINT research_projects_status_check
  CHECK (status IN ('draft','active','paused','review','completed','archived'));

CREATE INDEX IF NOT EXISTS idx_research_projects_user_updated
  ON research_projects(user_id,updated_at DESC);

COMMIT;
