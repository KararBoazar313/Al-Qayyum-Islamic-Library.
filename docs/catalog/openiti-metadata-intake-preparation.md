# OpenITI metadata intake preparation

This utility converts an existing OpenITI/KITAB metadata JSON snapshot into the library's review CSV format.

## Run locally

From the repository root, with Node.js installed:

```bash
node scripts/catalog/prepare-openiti-intake.mjs data/catalog/pilot-openiti-metadata-2026-12-03.json data/catalog/openiti-intake-candidates.csv
node scripts/catalog/validate-metadata-csv.mjs data/catalog/openiti-intake-candidates.csv
```

The generated CSV is a candidate intake batch only. It defaults every record to `candidate` so the batch goes straight into the owner's review queue without a separate preliminary-review gate. Attribution conflicts remain explicitly marked in `attribution_status` as `attribution_review` and are explained in `owner_review_notes`; rights remain `unknown` and redistribution permission remains `no` until evidence is checked.

## Safety boundary

- Reads only the supplied local JSON snapshot.
- Does not connect to Telegram, OpenITI, GitHub raw file URLs, or any database.
- Does not download book text or media.
- Does not assert that a source edition is public domain or licensed for redistribution.
- Does not create database rows, drafts, or public catalog entries.
- The owner can inspect the complete candidate batch directly and set `review_status` to `owner_approved_metadata_only` for records approved for metadata display.
- An attribution flag is a warning for the owner's decision, not a separate intake gate; preserve the uncertainty unless the owner resolves it with evidence.
- File hosting remains blocked until the exact edition/file has documented permission or a verified applicable open license, independently of metadata approval.

A candidate CSV generated from the existing eight-record snapshot has been committed at `data/catalog/openiti-intake-candidates-2026-12-06.csv` for direct owner review. It contains metadata only; it is not an application/database import. The CSV was generated from the snapshot in this change, but the repository validator and full application intake have not been run. Do not describe these records as imported into the live catalog until a separate, approved application import is actually completed.
