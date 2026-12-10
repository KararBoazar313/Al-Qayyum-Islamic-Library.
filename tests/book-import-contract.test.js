import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const localServerPath = new URL('../server/src/index.js', import.meta.url);
const dockerServerPath = new URL('../src/index.js', import.meta.url);
const server = readFileSync(existsSync(localServerPath) ? localServerPath : dockerServerPath, 'utf8');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

test('bulk book import is owner-only, pinned, resumable in small slices, and requires durable storage', () => {
  assert.match(server, /app\.post\('\/api\/admin\/import\/open-arabic-books',auth,ownerOnly/);
  assert.match(server, /OPEN_ARABIC_BOOKS_PINNED_REVISION/);
  assert.match(server, /durable_private_storage_not_configured/);
  assert.match(server, /colophonAllowsRelease/);
  assert.match(server, /min\\(1\\)\\.max\\(5\\)/);
  assert.match(server, /text_raw/);
  assert.match(server, /work_provenance/);
  assert.match(app, /open-arabic-import-start/);
  assert.match(app, /qayyum-open-arabic-import-offset-v1/);
});

test('public library results only point to internally hosted approved reader files', () => {
  assert.match(server, /AS reader_file_id/);
  assert.match(server, /p\.scan_status='clean'/);
  assert.match(server, /r\.access_status='open_access'/);
  assert.match(app, /reader\.html\?file=/);
  assert.match(app, /الكتب المستضافة داخل مكتبة القيّوم/);
  assert.doesNotMatch(app, /data-action="external-search"/);
  assert.doesNotMatch(app, /const sections=\[\.\.\.approvedCards,\.\.\.openCards,\.\.\.archiveCards/);
});

test('owner publication requires a clean file and a current approved open-access rights review', () => {
  assert.match(server, /app\.post\('\/api\/admin\/files\/:id\/publish',auth,ownerOnly/);
  assert.match(server, /rights_review_must_approve_open_access_before_publication/);
  assert.match(server, /digital_book_published/);
  assert.match(app, /data-action="file-publish"/);
});
