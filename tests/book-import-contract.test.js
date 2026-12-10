import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const localServerPath = new URL('../server/src/index.js', import.meta.url);
const dockerServerPath = new URL('../src/index.js', import.meta.url);
const server = readFileSync(existsSync(localServerPath) ? localServerPath : dockerServerPath, 'utf8');

test('bulk import stores complete text as private EPUB and preserves source rights evidence', () => {
  assert.ok(server.includes("app.post('/api/admin/import/open-arabic-books',auth,ownerOnly"));
  assert.ok(server.includes('OPEN_ARABIC_BOOKS_PINNED_REVISION'));
  assert.ok(server.includes('durable_private_storage_not_configured'));
  assert.ok(server.includes('colophonAllowsRelease'));
  assert.ok(server.includes('min(1).max(5)'));
  assert.ok(server.includes('text_raw'));
  assert.ok(server.includes('createBookEpub(book)'));
  assert.ok(server.includes("const storageKey=(await objectStorage.put(uploadKey,generated.buffer,'application/epub+zip'))||uploadKey"));
  assert.ok(server.includes('work_provenance'));
  assert.ok(server.includes('rights_reviews'));
  assert.ok(server.includes("rightsDecision:'hold'"));
});

test('public work and edition responses expose only internally hosted files cleared for reading', () => {
  assert.equal((server.match(/AS reader_file_id/g) || []).length, 2);
  assert.ok(server.includes("p.scan_status='clean'"));
  assert.ok(server.includes("r.access_status='open_access'"));
  assert.ok(server.includes("app.get('/api/files/:id/read'"));
});

test('owner publication requires a clean file and a current approved open-access rights review', () => {
  assert.ok(server.includes("app.post('/api/admin/files/:id/publish',auth,ownerOnly"));
  assert.ok(server.includes('rights_review_must_approve_open_access_before_publication'));
  assert.ok(server.includes("'digital_book_published'"));
  assert.ok(server.includes('AS book_title'));
});
