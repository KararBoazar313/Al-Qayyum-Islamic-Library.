import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname || '.', '..');
const ui = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const serverRoot = fs.existsSync(path.join(root, 'server/src/index.js')) ? path.join(root, 'server') : root;
const api = fs.readFileSync(path.join(serverRoot, 'src/index.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const productionApiContract = JSON.parse(fs.readFileSync(path.join(root, 'production-api-route-contract.json'), 'utf8'));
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

test('backup interface exposes only the implemented encrypted manual backup action', () => {
  assert.ok(api.includes("api/admin/backups/run',auth,ownerOnly"));
  assert.ok(api.includes('createEncryptedPostgresDump'));
  assert.ok(ui.includes('data-action="backup-run"'));
  assert.ok(ui.includes('BACKUP_ENCRYPTION_KEY'));
  assert.ok(!ui.includes('data-action="backup-restore"'));
});


test('frontend assets are wired and the browser bundle parses before deployment', async () => {
  const { spawnSync } = await import('node:child_process');
  const checked = spawnSync(process.execPath, ['--check', path.join(root, 'app.js')], { encoding: 'utf8' });
  assert.equal(checked.status, 0, checked.stderr || 'app.js syntax check failed');
  assert.match(html,/href="styles\.css(?:\?v=[^"]+)?"/);
  assert.match(html,/src="app\.js\?v=\d+\.\d+"/);
  assert.ok(css.includes('QAYYUM 2030'));
  assert.ok(css.includes('--navy:#063f35'));
  assert.ok(css.includes('--paper:#f5f9f7'));
  assert.ok(css.includes('Owner workspace'));
});

test('every direct frontend API request resolves to a local or verified external production API route', () => {
  const localRoutes = [...api.matchAll(/app\\.(?:get|post|put|patch|delete)\\(['"]([^'"]+)['"]/g)]
    .map(m => m[1].replace(/\\/$/, '').split('?')[0]);
  const configuredApiBase = html.match(/<meta name="qayyum-api-base" content="([^"]+)"/)?.[1];
  assert.ok(configuredApiBase, 'a production API base URL must be configured');
  assert.equal(productionApiContract.baseUrl, configuredApiBase, 'external API route contract must match the configured API host');
  assert.match(productionApiContract.deploymentCommit, /^[0-9a-f]{40}$/, 'external API contract must be pinned to a verified deployment commit');
  assert.ok(Array.isArray(productionApiContract.routes) && productionApiContract.routes.length > 0, 'external API route contract must declare routes');
  const routes = [...new Set([...localRoutes, ...productionApiContract.routes])];
  const requests = [...ui.matchAll(/apiRequest\\(['"]([^'"]+)['"]/g)]
    .map(m => m[1])
    .filter(p => !p.includes('$' + '{') && !p.endsWith('/'))
    .map(p => p.split('?')[0].replace(/\\/$/, ''));
  const matches = (route, request) => {
    const a = route.split('/'), b = request.split('/');
    return a.length === b.length && a.every((part, i) => part.startsWith(':') || part === b[i]);
  };
  const missing = [...new Set(requests)].filter(request => !routes.some(route => matches(route, request)));
  assert.deepEqual(missing, [], 'frontend requests without local or verified external API routes: ' + missing.join(', '));
});

test('owner navigation exposes a distinct workspace for every management function', () => {
  const sections = ['overview','catalog','members','staff','spaces','reports','reviews','audit','backups','workspace','content','identity'];
  const nav = ui.slice(ui.indexOf('<div class="owner-layout">'), ui.indexOf('function renderLogin'));
  for (const section of sections) assert.ok(nav.includes('data-section="' + section + '"'), 'missing owner navigation: ' + section);
  assert.ok(ui.includes('panel.hidden=false'));
  assert.ok(ui.includes('adminManagementPanel'));
  assert.ok(css.includes('.owner-section-panel'));
});


test('owner dashboard route renders the actual control center instead of the generic placeholder', () => {
  assert.match(ui, /const renderers=\{dashboard:renderDashboard,/);
  assert.match(ui, /function renderDashboard\(\)/);
  assert.match(ui, /id="ownerOverview"/);
  assert.match(ui, /id="ownerSectionPanel"/);
  assert.match(ui, /data-section="catalog"/);
  assert.match(ui, /data-section="members"/);
  assert.match(ui, /data-section="staff"/);
  assert.match(ui, /data-section="spaces"/);
  assert.match(ui, /data-section="reports"/);
  assert.match(ui, /data-section="reviews"/);
  assert.match(ui, /data-section="audit"/);
  assert.match(ui, /data-section="backups"/);
  assert.match(ui, /data-section="workspace"/);
  assert.match(ui, /data-section="content"/);
  assert.match(ui, /data-section="identity"/);
});
