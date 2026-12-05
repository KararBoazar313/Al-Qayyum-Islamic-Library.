# OpenITI pilot metadata review — 2026-12-05

## Scope and limits

This is a metadata/header consistency review of the eight records in `data/catalog/pilot-openiti-metadata-2026-12-03.json`. It is not a scholarly authentication, edition collation, legal opinion, or permission to copy/rehost texts. The upstream header fields and source paths recorded in the snapshot were compared. No full-text files were imported or published by this review.

## Record-by-record findings

| # | Work | Snapshot attribution | Header/path observation | Recommendation |
|---|---|---|---|---|
| 1 | الكافي | محمد بن يعقوب الكليني | Header identifies الكليني and الاثنا عشرية; title matches. Header lists Dar al-Kutub al-Islamiyya, Tehran, 1968, 8 vols. | Candidate for metadata verification only; separately verify edition and rights. |
| 2 | نهج البلاغة | الشريف الرضي | Header AuthorNAME says خطب الإمام علي (ع), while snapshot names الشريف الرضي. Compiler/editor versus attributed speaker is unresolved by these fields. | Keep attribution conflict; do not create a draft until a human records distinct roles and authoritative bibliographic evidence. |
| 3 | شرح نهج البلاغة | ابن أبي الحديد | Header author and title match. Header identifies a 20-volume edition and editor محمد أبو الفضل إبراهيم; publisher/place are NODATA. | Candidate for metadata verification only; complete missing edition data and rights review. |
| 4 | المبسوط | شمس الأئمة السرخسي | Header identifies شمس الدين السرخسي and Hanafi jurisprudence; title matches; 30 vols; Dar al-Ma'rifa, Beirut. | Candidate for metadata verification only; separately verify edition and rights. |
| 5 | بدائع الصنائع في ترتيب الشرائع | علاء الدين الكاساني | Header author/title match; Hanafi jurisprudence; 7 vols; Dar al-Kitab al-Arabi, Beirut, 1982. | Candidate for metadata verification only; separately verify edition and rights. |
| 6 | المدونة الكبرى | سحنون بن سعيد | Repository path is under SahnunIbnSacid, but header AuthorNAME says مالك بن أنس and BookURI points to Malik. | Keep attribution conflict; distinguish compiler/transmitter from attributed author using scholarly sources before any draft. |
| 7 | الأم | محمد بن إدريس الشافعي | Header identifies al-Shafi'i and Shafi'i jurisprudence; title matches; edition data present (Dar al-Ma'rifa, Beirut, 1393 AH). | Candidate for metadata verification only; separately verify edition and rights. |
| 8 | المغني | موفق الدين ابن قدامة المقدسي | Header identifies Ibn Qudama and Hanbali jurisprudence; title corresponds to the header title; 12 vols; Dar al-Fikr, Beirut, 1405 AH. | Candidate for metadata verification only; separately verify edition and rights. |

## Batch-level decision

- 8 metadata records examined.
- 2 records have explicit attribution conflicts (#2 and #6); keep them in `needs_review` and block draft creation.
- 6 records have no direct author/title/tradition mismatch in the supplied header fields. This is only a preliminary consistency result, not scholarly authentication; owner review and a recorded citation/note are still required before marking `verified`.
- All 8 records remain metadata-only. The snapshot explicitly says `rehosting_allowed: false`; no full-text ingestion, public download, or publication is authorized by this review.
- Edition, publisher, editorial material, source provenance and applicable rights must be reviewed per version. Public-domain status of an author's work does not automatically clear a modern edition or digital transcription.

## Safe next steps

1. Preserve #2 and #6 as attribution conflicts.
2. Have the owner record a source-backed review note for each candidate record before using the owner-only review endpoint.
3. Create drafts only after an explicit `verified` decision; drafts must remain unpublished and identity/attribution/rights-pending.
4. Do not fetch or rehost the upstream full texts until the exact version's license and reuse terms have been established.
