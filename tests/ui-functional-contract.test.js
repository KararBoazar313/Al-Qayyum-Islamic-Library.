import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname || '.', '..');
const ui = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const serverRoot = fs.existsSync(path.join(root, 'server/src/index.js')) ? path.join(root, 'server') : root;
const api = fs.readFileSync(path.join(serverRoot, 'src/index.js'), 'utf8');
const hadithSchema = fs.readFileSync(path.join(root, 'database/023_hadith_rijal_api.sql'), 'utf8');

test('every statically declared data-action is wired to a click handler', () => {
  const marker = "document.addEventListener('click',async e=>{const b=e.target.closest('[data-action]')";
  const start = ui.indexOf(marker);
  assert.notEqual(start, -1, 'delegated data-action click handler must exist');
  const handler = ui.slice(start);
  const separateHandlers = ui.slice(0, start);
  const actions = [...new Set([...ui.matchAll(/data-action=["']([^"']+)["']/g)]
    .map(match => match[1]).filter(action => !action.includes('$' + '{')))];
  const missing = actions.filter(action => !handler.includes(action) && !separateHandlers.includes(action));
  assert.deepEqual(missing, [], 'unhandled actions: ' + missing.join(', '));
});

test('every static form has a submit handler', () => {
  const forms = [...new Set([...ui.matchAll(/<form[^>]*id=["']([^"']+)["']/g)]
    .map(match => match[1]).filter(id => !id.includes('$' + '{')))];
  const handled = [...new Set([...ui.matchAll(/e\.target\.id===['"]([^'"]+)['"]/g)]
    .map(match => match[1]))];
  const missing = forms.filter(id => !handled.includes(id));
  assert.deepEqual(missing, [], 'forms without submit handling: ' + missing.join(', '));
});

test('every owner management section has navigation and a loader', () => {
  const panels = ['catalog','members','staff','spaces','reports','reviews','audit','backups','workspace','content','identity'];
  for (const panel of panels) {
    assert.ok(ui.includes('data-section="' + panel + '"') || ui.includes("data-section='" + panel + "'"), 'missing owner panel: ' + panel);
  }
  for (const loader of ['loadAdminCatalogManager','loadAdminMembers','loadAdminStaff','loadCommunityOwnerQueue','loadAdminModeration','loadOwnerAuditLogs','loadOwnerBackups','loadAdminWorkspace','loadOwnerContentManager','loadOwnerSiteIdentity']) {
    assert.ok(ui.includes(loader), 'missing owner loader: ' + loader);
  }
  assert.ok(ui.includes("section==='reviews'") && ui.includes("admin-files-load") && ui.includes("admin-calendar-load"));
});

test('specialty routes render contextual subject interfaces and topic filters', () => {
  for (const key of ['history','fiqh','ahlulbayt','aqaed','quran','ethics','language','comparative','logic','usul','economy','society','education','geography','law','natural','prayers']) {
    assert.ok(ui.includes(key + ':()=>renderLibrary('), 'missing specialty route: ' + key);
  }
  assert.ok(ui.includes("function renderLibrary(defaultCategory='',subject=null)"));
  assert.ok(ui.includes('subject.tools.map'));
  assert.ok(ui.includes('form.requestSubmit()'));
});

test('audio, articles and tests have a complete owner-review-to-public workflow', () => {
  assert.ok(api.includes("app.get('/api/content/:kind'"));
  assert.ok(api.includes("app.post('/api/admin/content/:kind'"));
  assert.ok(api.includes("app.patch('/api/admin/content/:kind/:id'"));
  assert.ok(api.includes("app.post('/api/content/tests/:id/attempt'"));
  assert.ok(ui.includes("function loadPublicContent(kind,q=''"));
  assert.ok(ui.includes('function startContentTest(id,title)'));
  assert.ok(ui.includes('owner-content-publish'));
});

test('hadith and rijal interfaces have working entry forms and matching database schema', () => {
  for (const form of ['hadithCreateForm','hadithVariantForm','hadithGradeForm','hadithIsnadForm','rijalCreateForm','rijalAssessmentForm']) {
    assert.ok(ui.includes('id="' + form + '"'), 'missing form: ' + form);
    assert.ok(ui.includes("e.target.id==='" + form + "'"), 'missing submit handler: ' + form);
  }
  for (const table of ['hadith_reports','hadith_variants','hadith_grades','narrators','narrator_names','narrator_assessments','isnads','isnad_links']) {
    assert.ok(hadithSchema.includes('CREATE TABLE IF NOT EXISTS qayyum.' + table), 'missing table: ' + table);
  }
});

test('backup interface does not claim execution or restore when service is unavailable', () => {
  assert.ok(api.includes('executionConfigured:false'));
  assert.ok(ui.includes('إنشاء النسخة والاستعادة الآمنة يحتاجان ربط منفّذ نسخ احتياطي'));
  assert.ok(!ui.includes('data-action="backup-restore"'));
});
