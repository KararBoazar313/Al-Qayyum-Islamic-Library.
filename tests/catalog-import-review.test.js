import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const server = await readFile(new URL('../server/src/index.js', import.meta.url), 'utf8');
const ui = await readFile(new URL('../catalog-review.js', import.meta.url), 'utf8');

test('catalog import review reads and mutates records through owner-only routes', () => {
  for (const route of [
    "app.get('/api/admin/import/batches',auth,ownerOnly",
    "app.get('/api/admin/import/batches/:id/records',auth,ownerOnly",
    "app.patch('/api/admin/import/records/:id/review',auth,ownerOnly",
    "app.post('/api/admin/import/records/:id/create-draft',auth,ownerOnly"
  ]) assert.ok(server.includes(route), 'missing owner-only route: ' + route);
});

test('metadata verification requires an audit note and explicit attribution resolution', () => {
  assert.match(server, /note:z\.string\(\)\.trim\(\)\.min\(5\)\.max\(2000\)/);
  assert.match(server, /attribution_review_required===true&&v\.status==='verified'&&!v\.attributionResolved/);
  assert.match(server, /attribution_review_required===true&&v\.status==='verified'&&v\.attributionResolved/);
  assert.match(server, /'record_reviewed'/);
});

test('draft creation remains separate and cannot publish or resolve attribution implicitly', () => {
  assert.match(server, /verification_status='verified' AND imported_work_id IS NULL/);
  assert.match(server, /raw\.attribution_review_required===true/);
  assert.match(server, /VALUES\(\$1,\$2,\$3,\$4,\$5,'unverified','draft','pending'\)/);
  assert.match(server, /'record_converted_to_draft'/);
  assert.match(server, /legacy_approval_disabled/);
  assert.doesNotMatch(server, /record_converted_to_draft[\s\S]{0,800}publication_status='approved'/);
});

test('owner catalog interface exposes review actions and never presents publish controls', () => {
  for (const action of ['import-batches-refresh','import-batch-open','import-record-review','import-record-draft']) {
    assert.ok(ui.includes(action), 'missing UI action: ' + action);
  }
  assert.match(ui, /لا نشر تلقائي/);
  assert.doesNotMatch(ui, /data-action=["']import-record-publish["']/);
});

test('draft conversion preserves edition provenance without approving access or publication', () => {
  assert.match(server, /INSERT INTO qayyum\.editions\(work_id,publisher_id,editor_name,edition_number,publication_year_text,volume_count,edition_language,review_status,publication_place,digital_access_status\)/);
  assert.match(server, /'pending',\$8,'metadata_only'/);
  assert.match(server, /work_provenance\(work_id,edition_id,catalog_source_id/);
  assert.match(server, /source_record_url,r\.raw_record->>'source_uri'\) AS source_record_url/);
  assert.match(server, /proposedSchoolFamily:r\.proposed_school_family/);
  assert.match(server, /work_authors\(work_id,author_id,contribution,attribution_note\)/);
  assert.match(server, /author identity and attribution remain unverified/);
  assert.match(server, /school classification, rights and scientific publication remain unapproved/);
});
