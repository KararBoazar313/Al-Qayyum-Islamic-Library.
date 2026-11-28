BEGIN;
CREATE TABLE IF NOT EXISTS qayyum.content_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_kind text NOT NULL CHECK (content_kind IN ('audio','article','test')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 500),
  summary text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  author_name text NOT NULL DEFAULT '',
  source_reference text NOT NULL DEFAULT '',
  media_url text,
  duration_seconds integer CHECK (duration_seconds IS NULL OR duration_seconds BETWEEN 1 AND 86400),
  content_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  publication_status text NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft','pending_owner_review','approved','rejected')),
  created_by uuid NOT NULL REFERENCES qayyum.users(id) ON DELETE RESTRICT,
  approved_by uuid REFERENCES qayyum.users(id) ON DELETE SET NULL,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS content_entries_public_idx ON qayyum.content_entries(content_kind, publication_status, published_at DESC);
CREATE INDEX IF NOT EXISTS content_entries_owner_idx ON qayyum.content_entries(content_kind, created_at DESC);
CREATE TABLE IF NOT EXISTS qayyum.content_test_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id uuid NOT NULL REFERENCES qayyum.content_entries(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES qayyum.users(id) ON DELETE CASCADE,
  answers jsonb NOT NULL DEFAULT '[]'::jsonb,
  score integer NOT NULL CHECK (score >= 0),
  total integer NOT NULL CHECK (total >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS content_test_attempts_user_idx ON qayyum.content_test_attempts(user_id, created_at DESC);
COMMIT;
