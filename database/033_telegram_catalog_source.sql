-- Register Telegram/Telepath as a metadata discovery source only.
-- The presence of a Telegram post or downloadable attachment does not grant
-- permission to redistribute the underlying book or file.
BEGIN;
SET search_path TO qayyum, public;

INSERT INTO catalog_sources
  (source_code, source_name, base_url, content_scope, access_method, rights_policy, scale_note, enabled)
VALUES
  (
    'SRC033',
    'Telegram / Telepath discovery',
    'https://telegram.org/',
    'Bibliographic candidates and original post references from explicitly accessible Telegram channels.',
    'Telepath archive or Telegram Desktop JSON conversation export; attachment files handled separately.',
    'Metadata-only by default. A post or attachment being accessible does not establish copyright permission or redistribution rights. Require item-specific rights evidence before hosting files.',
    'Import in resumable batches using stable chat/message identifiers; preserve private provenance.',
    TRUE
  )
ON CONFLICT (source_code) DO UPDATE SET
  source_name=EXCLUDED.source_name,
  base_url=EXCLUDED.base_url,
  content_scope=EXCLUDED.content_scope,
  access_method=EXCLUDED.access_method,
  rights_policy=EXCLUDED.rights_policy,
  scale_note=EXCLUDED.scale_note,
  enabled=EXCLUDED.enabled;

COMMIT;
