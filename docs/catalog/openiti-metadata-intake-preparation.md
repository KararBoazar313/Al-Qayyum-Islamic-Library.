# OpenITI metadata intake preparation

This utility converts an existing OpenITI/KITAB metadata JSON snapshot into the library's review CSV format.

## Run locally

From the repository root, with Node.js installed:

```bash
node scripts/catalog/prepare-openiti-intake.mjs data/catalog/pilot-openiti-metadata-2026-12-03.json data/catalog/openiti-intake-candidates.csv
node scripts/catalog/validate-metadata-csv.mjs data/catalog/openiti-intake-candidates.csv
```

The generated CSV is a candidate intake batch only. It defaults rights to `unknown`, redistribution permission to `no`, and review status to `rights_review`. Records explicitly flagged with `attribution_review_required` remain in `attribution_review`.

## Safety boundary

- Reads only the supplied local JSON snapshot.
- Does not connect to Telegram, OpenITI, GitHub raw file URLs, or any database.
- Does not download book text or media.
- Does not assert that a source edition is public domain or licensed for redistribution.
- Does not create database rows, drafts, or public catalog entries.
- A generated CSV must pass validation and then receive owner/human bibliographic and rights review.

The script has been added to the repository but has not been executed in this change. Do not describe a batch as imported until it has actually been run, validated, reviewed, and separately committed through the approved intake process.
