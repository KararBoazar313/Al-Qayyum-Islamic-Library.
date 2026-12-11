import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const server = readFileSync(new URL('../server/src/index.js', import.meta.url), 'utf8');
const reviewUi = readFileSync(new URL('../catalog-review.js', import.meta.url), 'utf8');
const migration = readFileSync(new URL('../database/032_catalog_import_review.sql', import.meta.url), 'utf8');

test('catalog import metadata review is authenticated, audited, and keeps attribution conflicts explicit', () => {
  assert.match(server, /app\.patch\('\/api\/admin\/import\/records\/:id\/review',auth,admin/);
  assert.match(server, /status:z\.enum\(\['verified','needs_review','rejected'\]\)/);
  assert.match(server, /attribution_conflict_requires_resolution/);
  assert.match(server, /record_metadata_reviewed/);
  assert.match(server, /review_note=\$4,attribution_conflict_resolved=\$5/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS review_note TEXT/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS attribution_conflict_resolved BOOLEAN/);
  assert.match(reviewUi, /\/api\/admin\/import\/records\//);
  assert.match(reviewUi, /record\.attribution_conflict_resolved !== true/);
  assert.match(reviewUi, /record\.review_note \|\| ''/);
});

test('unreviewed records require an explicit metadata decision instead of defaulting to verified', () => {
  assert.match(reviewUi, /اختر قرار المراجعة/);
  assert.match(reviewUi, /required/);
  assert.match(reviewUi, /اختر قرار المراجعة أولاً/);
  assert.match(reviewUi, /apply-initial-five-review/);
  assert.match(reviewUi, /6281ee73-85d4-4eec-afbc-470c9c23523f/);
  assert.match(reviewUi, /3d6c2408-6764-424d-b093-f8c93edf39a2/);
  assert.match(reviewUi, /f43f6fed-d27f-42e5-95f8-21ae80446714/);
  assert.match(reviewUi, /449c0744-2dea-4124-a0a8-14074acdcfa6/);
  assert.match(reviewUi, /b95a871a-8305-4e1e-a9c2-02f389ac1fc3/);
});
