import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const server = readFileSync(new URL('../server/src/index.js', import.meta.url), 'utf8');
const reviewUi = readFileSync(new URL('../catalog-review.20261212.5.js', import.meta.url), 'utf8');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const importSchema = readFileSync(new URL('../database/003_catalog_import.sql', import.meta.url), 'utf8');
const auditSchema = readFileSync(new URL('../database/005_complete_catalog_workflows.sql', import.meta.url), 'utf8');

test('catalog import metadata review uses existing catalog and audit columns without a new migration', () => {
  assert.match(server, /app\.patch\('\/api\/admin\/import\/records\/:id\/review',auth,admin/);
  assert.match(server, /status:z\.enum\(\['verified','needs_review','rejected'\]\)/);
  assert.match(server, /attribution_conflict_requires_resolution/);
  assert.match(server, /record_metadata_reviewed/);
  assert.match(server, /reviewed_by=\$3,reviewed_at=now\(\)/);
  assert.match(server, /details->>'note'/);
  assert.match(server, /details->>'attributionResolved'/);
  assert.match(server, /details->>'recordId'=r\.id::text/);
  assert.match(importSchema, /reviewed_by UUID REFERENCES users\(id\)/);
  assert.match(importSchema, /reviewed_at TIMESTAMPTZ/);
  assert.match(auditSchema, /CREATE TABLE IF NOT EXISTS import_batch_audit/);
  assert.match(reviewUi, /\/api\/admin\/import\/records\//);
  assert.match(reviewUi, /record\.attribution_conflict_resolved !== true/);
  assert.match(reviewUi, /record\.review_note \|\| ''/);
});

test('unreviewed records require explicit metadata decision and bulk-review five selected records', () => {
  assert.match(reviewUi, /اختر قرار المراجعة/);
  assert.match(reviewUi, /required/);
  assert.match(reviewUi, /اختر قرار المراجعة أولاً/);
  assert.match(reviewUi, /apply-initial-five-review/);
  assert.match(reviewUi, /batch\.source_code === 'SRC019'/);
  assert.match(reviewUi, /Cache-safe build: 20261212\.5/);
  assert.doesNotMatch(reviewUi, /batch\.source_code === 'SRC012'/);
  assert.match(reviewUi, /بدأ التنفيذ: جارٍ حصر دفعات مصدر الفِكر/);
  assert.match(reviewUi, /السجلات المفحوصة/);
  for (const sourceRecordId of ['alfeker:5627','alfeker:5603','alfeker:5607','alfeker:4955','alfeker:5605']) {
    assert.ok(reviewUi.includes("sourceRecordId:'" + sourceRecordId + "'"));
  }
  assert.doesNotMatch(reviewUi, /6281ee73-85d4-4eec-afbc-470c9c23523f|3d6c2408-6764-424d-b093-f8c93edf39a2|f43f6fed-d27f-42e5-95f8-21ae80446714|449c0744-2dea-4124-a0a8-14074acdcfa6|b95a871a-8305-4e1e-a9c2-02f389ac1fc3/);
});


test('owner catalog navigation explicitly mounts the import review panel', () => {
  assert.match(reviewUi, /window\.mountQayyumCatalogReview\s*=\s*mount/);
  assert.match(app, /loadAdminCatalogManager\(\);window\.mountQayyumCatalogReview\?\.\(\)/);
});
