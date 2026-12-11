# Catalog intake utility

Validate a metadata batch locally before submitting it for owner review:

```bash
node scripts/catalog/validate-metadata-csv.mjs path/to/metadata-batch.csv
```

The validator checks required title/source fields, duplicate column names, controlled rights/review states, and unsafe claims of redistribution permission without evidence. It reports likely title/author duplicates as warnings.

Exit codes:
- `0`: no validation errors (warnings may still be present).
- `1`: one or more record validation errors.
- `2`: usage, file-read, CSV-structure, or parsing error.

This is a preflight validator only. It does not connect to Telegram, download files, write to the database, approve rights, or publish catalog records. A clean report is not legal clearance or scholarly verification.

## Telegram/Telepath intake

Prepare a Telegram Desktop JSON conversation export for the existing Qayyum import-review API:

```bash
node scripts/catalog/prepare-telegram-intake.mjs result.json telegram-stage-payload.json
```

The command also writes `telegram-stage-payload.files.json` unless a third output path is supplied. The stage payload uses the `SRC033` source registered by migration `033_telegram_catalog_source.sql` and is shaped for the existing owner/admin route `POST /api/admin/import/stage`.

The utility only extracts PDF/EPUB attachment candidates and message posts with book-related text plus links. It preserves stable chat/message IDs for idempotent staging, makes public post URLs only when a username is present, and never treats the Telegram uploader as the book author. It records rights as unknown, rehosting as false, and malware scanning as not scanned.

The files manifest records whether an attachment file was actually present beside the JSON export and its SHA-256 when present. A hash is not a malware scan. This utility does not download media, follow external URLs, upload files, call the API, write to the database, approve rights, or publish records. Submit only after reviewing the output; keep each imported record's source message in private provenance. The public catalog API deliberately omits ingestion-channel names and Telegram message URLs, while owner/admin provenance remains available for audit.
