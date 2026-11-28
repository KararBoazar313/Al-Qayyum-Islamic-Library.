BEGIN;
SET search_path TO qayyum, public;

CREATE TABLE IF NOT EXISTS qayyum.hadith_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  canonical_text text NOT NULL,
  text_status varchar(30) NOT NULL DEFAULT 'needs_review'
    CHECK (text_status IN ('verified','variant','needs_review','disputed')),
  topic_tags text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_hadith_reports_created
  ON qayyum.hadith_reports(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_hadith_reports_status
  ON qayyum.hadith_reports(text_status);

CREATE TABLE IF NOT EXISTS qayyum.hadith_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES qayyum.hadith_reports(id) ON DELETE CASCADE,
  wording text NOT NULL,
  edition_id uuid REFERENCES qayyum.editions(id) ON DELETE SET NULL,
  volume_label varchar(80),
  page_label varchar(80),
  hadith_number varchar(80),
  verification_status varchar(30) NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('verified','unverified','disputed','incomplete')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_hadith_variants_report
  ON qayyum.hadith_variants(report_id);

CREATE TABLE IF NOT EXISTS qayyum.hadith_grades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES qayyum.hadith_reports(id) ON DELETE CASCADE,
  scholar_name varchar(300) NOT NULL,
  grade_label varchar(120) NOT NULL,
  explanation text,
  edition_id uuid REFERENCES qayyum.editions(id) ON DELETE SET NULL,
  volume_label varchar(80),
  page_label varchar(80),
  verification_status varchar(30) NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('verified','unverified','disputed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_hadith_grades_report
  ON qayyum.hadith_grades(report_id);

CREATE TABLE IF NOT EXISTS qayyum.narrators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  canonical_name varchar(500) NOT NULL,
  identity_status varchar(30) NOT NULL DEFAULT 'unverified'
    CHECK (identity_status IN ('verified','under_review','disputed','unverified')),
  biography text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_narrators_canonical_name
  ON qayyum.narrators(canonical_name);

CREATE TABLE IF NOT EXISTS qayyum.narrator_names (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  narrator_id uuid NOT NULL REFERENCES qayyum.narrators(id) ON DELETE CASCADE,
  name varchar(500) NOT NULL,
  name_kind varchar(30) NOT NULL DEFAULT 'alternate'
    CHECK (name_kind IN ('alternate','kunya','nisba','laqab')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_narrator_names_name
  ON qayyum.narrator_names(name);
CREATE INDEX IF NOT EXISTS idx_narrator_names_narrator
  ON qayyum.narrator_names(narrator_id);

CREATE TABLE IF NOT EXISTS qayyum.narrator_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  narrator_id uuid NOT NULL REFERENCES qayyum.narrators(id) ON DELETE CASCADE,
  scholar_name varchar(300) NOT NULL,
  assessment_text text NOT NULL,
  assessment_status varchar(30) NOT NULL DEFAULT 'needs_review'
    CHECK (assessment_status IN ('verified','needs_review','disputed')),
  edition_id uuid REFERENCES qayyum.editions(id) ON DELETE SET NULL,
  volume_label varchar(80),
  page_label varchar(80),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_narrator_assessments_narrator
  ON qayyum.narrator_assessments(narrator_id);

CREATE TABLE IF NOT EXISTS qayyum.isnads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id uuid NOT NULL REFERENCES qayyum.hadith_variants(id) ON DELETE CASCADE,
  source_id uuid REFERENCES qayyum.sources(id) ON DELETE SET NULL,
  edition_id uuid REFERENCES qayyum.editions(id) ON DELETE SET NULL,
  chain_note text,
  route_label varchar(300),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_isnads_variant
  ON qayyum.isnads(variant_id);

CREATE TABLE IF NOT EXISTS qayyum.isnad_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  isnad_id uuid NOT NULL REFERENCES qayyum.isnads(id) ON DELETE CASCADE,
  sequence_no integer NOT NULL CHECK (sequence_no > 0),
  narrator_id uuid NOT NULL REFERENCES qayyum.narrators(id) ON DELETE RESTRICT,
  transmission_wording varchar(160),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(isnad_id, sequence_no)
);
CREATE INDEX IF NOT EXISTS idx_isnad_links_narrator
  ON qayyum.isnad_links(narrator_id);

COMMIT;
