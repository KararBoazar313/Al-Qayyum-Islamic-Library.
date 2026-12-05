# Metadata intake workflow

Project: مكتبة القيّوم  
Status: operational policy and intake template; this document does not claim that external channels have been crawled or that records have been imported.

## 1. Intake boundary

Use `metadata-intake-template.csv` for candidate bibliographic records. Work in small, reviewable batches. A channel link is only a discovery lead; it is not proof that a title exists in the channel, that a file is authentic, or that redistribution is permitted.

Do not request or store Telegram passwords, one-time codes, session strings, or account tokens. Only use content the project owner is authorized to access and process.

## 2. Keep three kinds of provenance separate

- **Discovery provenance (internal):** source channel/group, original post URL, discovery date, and intake operator. Keep this in owner/admin records for audit. It need not appear as a public-facing discovery-source label.
- **Bibliographic attribution (catalog):** author, editor, translator, compiler, publisher, edition, and other roles. Preserve uncertainty and cite evidence. Never convert a discovery channel into an author or publisher.
- **Rights provenance (catalog/admin):** rights holder, rights status, permission evidence, and whether the specific edition/file may be redistributed. Never infer permission from a public Telegram post, a free download, or the age of the underlying work.

Public display may omit internal discovery-channel details, but must retain bibliographic attribution and any copyright, license, publisher, or source notices required by law or license. Do not imply that the library owns a book or edition when it does not.

## 3. Rights states

Use controlled values consistently:

- `unknown`: no reliable rights evidence yet.
- `public_domain_work_only`: the underlying work may be public domain; the specific edition, scan, translation, or transcription remains unverified.
- `permission_verified`: written or otherwise reliable permission covers this exact material and intended use.
- `open_license_verified`: a license is identified and its terms are recorded.
- `restricted`: permission is absent, denied, or redistribution is prohibited.

Set `redistribution_permission` to `yes` only when evidence covers the exact edition/file and the planned use. Otherwise use `no` or `unknown`. Metadata-only cataloging does not authorize hosting the file.

## 4. Review states

Suggested values:

- `candidate`: newly captured metadata, not checked.
- `metadata_checked`: title/author/edition fields checked against reliable catalog evidence.
- `attribution_review`: author/compiler/translator attribution is disputed or uncertain.
- `rights_review`: edition/file rights need verification.
- `owner_approved_metadata_only`: owner approved bibliographic metadata for catalog display; no file-hosting permission implied.
- `owner_approved_file`: owner approved a specific file only after rights evidence is recorded.
- `rejected`: duplicate, unreliable, irrelevant, or otherwise unsuitable.

No candidate is automatically published. Keep attribution and rights decisions independent.

## 5. Deduplication and normalization

1. Preserve original title and author spellings.
2. Add normalized forms for matching; never overwrite the originals.
3. Compare author roles and edition data before merging records.
4. Group likely duplicates using `duplicate_group`; do not delete records solely because titles look similar.
5. If a file is lawfully available for analysis, a checksum may help identify identical files. Do not download files merely to generate hashes.

## 6. Batch handoff

For each batch, provide:
- the completed CSV;
- the source links and original post links available to the operator;
- evidence supporting author, edition, and publisher fields;
- rights evidence for any proposed hosted file;
- a short note describing uncertain or conflicting records.

The owner review workflow should create unpublished drafts only. Publishing and file hosting remain separate explicit decisions.

## 7. Current implementation status

This is the intake schema and review policy. It does not mean Telegram sources have been crawled, books have been imported, rights have been cleared, or files have been published. The registered candidate sources remain discovery leads until verified.
