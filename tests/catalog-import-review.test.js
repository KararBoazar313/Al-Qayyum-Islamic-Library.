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
  assert.match(server, /'unverified','draft','pending'/);
  assert.match(server, /'record_converted_to_draft'/);
  assert.match(server, /legacy_approval_disabled/);
  assert.doesNotMatch(server, /record_converted_to_draft[\s\S]{0,800}publication_status='approved'/);
});

test('owner catalog interface exposes review actions and metadata-only publishing without file publication', () => {
  for (const action of ['import-batches-refresh','import-batch-open','import-batch-publish-metadata','import-record-review','import-record-draft']) {
    assert.ok(ui.includes(action), 'missing UI action: ' + action);
  }
  assert.match(ui, /البيانات الوصفية فقط/);
  assert.match(ui, /لا تُنشر ملفات/);
  assert.doesNotMatch(ui, /data-action=["']import-record-publish["']/);
});

test('OpenITI batch metadata publication is owner-gated and limited to metadata-only source records', () => {
  const start = server.indexOf("app.post('/api/admin/import/batches/:id/publish-metadata-only'");
  const end = server.indexOf("app.post('/api/admin/import/records/:id/approve'", start);
  assert.ok(start >= 0 && end > start, 'missing bounded metadata-only publication route');
  const route = server.slice(start, end);
  assert.match(route, /auth,ownerOnly/);
  assert.match(route, /source_code!=='SRC001'/);
  assert.match(route, /raw\.rights_status!=='metadata_only'\|\|raw\.rehosting_allowed!==false/);
  assert.match(route, /publication_status,identity_review_status/);
  assert.match(route, /conflict\?'disputed':'unverified'/);
  assert.match(route, /digitalFilesPublished:0/);
  assert.doesNotMatch(route, /INSERT INTO qayyum\.(digital_files|private_file_objects|editions)/);
});

test('public catalog hides Telegram ingestion details while preserving non-private source attribution and owner provenance', () => {
  const listStart = server.indexOf("app.get('/api/catalog/works'");
  const detailStart = server.indexOf("app.get('/api/catalog/works/:id'");
  const provenanceStart = server.indexOf("app.get('/api/admin/works/:id/provenance'");
  assert.ok(listStart >= 0 && detailStart > listStart && provenanceStart > detailStart);
  const publicList = server.slice(listStart, detailStart);
  const publicDetail = server.slice(detailStart, provenanceStart);
  for (const route of [publicList, publicDetail]) {
    assert.match(route, /ILIKE '%telegram%'/);
    assert.match(route, /THEN NULL ELSE cs\\.source_name END/);
    assert.match(route, /THEN NULL ELSE p\\.source_record_url END/);
    assert.ok(route.includes('t.me') || route.includes('telegram'), 'Telegram source detection is required');
  }
  assert.match(server.slice(provenanceStart), /auth,admin/);
  assert.match(server.slice(provenanceStart), /source_record_url/);
  assert.match(server, /AS school_labels/);
  assert.match(server, /identity_status='verified'/);
});


test('catalog import batch records support bounded offset pagination without an empty terminal page',()=>{
 const start=server.indexOf("app.get('/api/admin/import/batches/:id/records'");
 const end=server.indexOf("app.patch('/api/admin/import/records/:id/review'",start);
 assert.ok(start>=0&&end>start);
 const route=server.slice(start,end);
 assert.match(route,/auth,ownerOnly/);
 assert.match(route,/Math\.trunc\(Math\.min\(100,/);
 assert.match(route,/Math\.trunc\(Math\.min\(1000000,/);
 assert.match(route,/LIMIT \$2 OFFSET \$3/);
 assert.match(route,/\[id,limit\+1,offset\]/);
 assert.match(route,/const items=q\.rows\.slice\(0,limit\)/);
 assert.match(route,/const hasMore=q\.rows\.length>limit/);
 assert.match(route,/nextOffset:hasMore\?offset\+items\.length:null/);
 assert.match(route,/hasMore\}/);
 assert.doesNotMatch(route,/LIMIT 500/);
});
