import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname || '.', '..');
const ui = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const api = fs.readFileSync(path.join(root, 'server/src/index.js'), 'utf8');

function clickHandlerBlock() {
  const start = ui.indexOf("document.addEventListener('click',async e=>{const b=e.target.closest('[data-action]')");
  assert.notEqual(start, -1, 'the delegated data-action click handler must exist');
  const end = ui.indexOf("document.addEventListener('change'", start);
  assert.notEqual(end, -1, 'the delegated click handler must be closed before change handling');
  return ui.slice(start, end);
}

test('every statically declared data-action has a real click handler', () => {
  const handler = clickHandlerBlock();
  const separatelyHandled = ui.slice(0, ui.indexOf("document.addEventListener('change'"));
  const actions = [...new Set([...ui.matchAll(/data-action=["']([^"']+)["']/g)]
    .map(m => m[1]).filter(x => !x.includes('${')))];
  const missing = actions.filter(action =>
    !handler.includes(action) &&
    !separatelyHandled.includes(action)
  );
  assert.deepEqual(missing, [], 'unhandled data-action values: ' + missing.join(', '));
});

test('owner center navigation exposes a loader for every management panel', () => {
  const panels = ['catalog','members','staff','spaces','reports','reviews','audit','backups','workspace','content','identity'];
  for (const panel of panels) {
    assert.match(ui, new RegExp('data-section=["\\']' + panel + '["\\']'));
  }
  for (const loader of ['loadAdminCatalogManager','loadAdminMembers','loadAdminStaff','loadCommunityOwnerQueue','loadAdminModeration','loadOwnerAuditLogs','loadOwnerBackups','loadAdminWorkspace','loadOwnerContentManager','loadOwnerSiteIdentity']) {
    assert.ok(ui.includes(loader), 'missing owner panel loader: ' + loader);
  }
  assert.match(ui, /section==='reviews'[\\s\\S]*admin-files-load[\\s\\S]*admin-calendar-load/);
});

test('specialty routes render their own contextual collection interfaces', () => {
  for (const key of ['history','fiqh','ahlulbayt','aqaed','quran','ethics','language','comparative','logic','usul','economy','society','education','geography','law','natural','prayers']) {
    assert.match(ui, new RegExp(key + ':\\(\\)=>renderLibrary\\('));
  }
  assert.match(ui, /function renderLibrary\\(defaultCategory='',subject=null\\)/);
  assert.match(ui, /subject\\.tools\\.map/);
  assert.match(ui, /if\\(form\\)queueMicrotask\\(\\(\\)=>form\\.requestSubmit\\(\\)\\)/);
});

test('audio, articles and tests have a complete owner-review-to-public workflow', () => {
  assert.match(api, /app\\.get\\('\\/api\\/content\\/:kind'/);
  assert.match(api, /app\\.post\\('\\/api\\/admin\\/content\\/:kind'/);
  assert.match(api, /app\\.patch\\('\\/api\\/admin\\/content\\/:kind\\/:id'/);
  assert.match(api, /app\\.post\\('\\/api\\/content\\/tests\\/:id\\/attempt'/);
  assert.match(ui, /function loadPublicContent\\(kind,q=''/);
  assert.match(ui, /function startContentTest\\(id,title\\)/);
  assert.match(ui, /owner-content-publish/);
});

test('backup panel does not advertise a working restore while execution is unavailable', () => {
  assert.match(api, /executionConfigured:false/);
  assert.match(ui, /إنشاء النسخة والاستعادة الآمنة يحتاجان ربط منفّذ نسخ احتياطي/);
  assert.doesNotMatch(ui, /data-action=["']backup-restore["']/);
});
