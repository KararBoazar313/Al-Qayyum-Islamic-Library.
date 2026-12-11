-- Record the exact antivirus engine/version and result for every accepted file.
BEGIN;
ALTER TABLE qayyum.private_file_objects
  ADD COLUMN IF NOT EXISTS scan_engine TEXT,
  ADD COLUMN IF NOT EXISTS scan_engine_version TEXT,
  ADD COLUMN IF NOT EXISTS scanned_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS scan_signature TEXT,
  ADD COLUMN IF NOT EXISTS scan_error_code TEXT;

-- No previously marked-clean file can be trusted: the old deployment had no
-- connected production scanner. Require a fresh scan before any file is read.
UPDATE qayyum.private_file_objects
SET scan_status='pending',
    scan_engine=NULL,
    scan_engine_version=NULL,
    scanned_at=NULL,
    scan_signature=NULL,
    scan_error_code=NULL
WHERE scan_status='clean';
COMMIT;
