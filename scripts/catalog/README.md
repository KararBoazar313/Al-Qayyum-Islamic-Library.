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
