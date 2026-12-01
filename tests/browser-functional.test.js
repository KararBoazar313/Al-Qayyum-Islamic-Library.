import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'server', 'package.json'));
const { chromium } = require('playwright');

const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.jpg':'image/jpeg', '.png':'image/png', '.svg':'image/svg+xml', '.json':'application/json' };

test('owner center: navigation, data loading, content submission and role protection', { timeout: 120000 }, async () => {
  const calls = [];
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    const target = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!target.startsWith(root)) { res.writeHead(403).end(); return; }
    fs.readFile(target, (error, bytes) => {
      if (error) { res.writeHead(404).end('not found'); return; }
      res.writeHead(200, { 'content-type': mime[path.extname(target)] || 'application/octet-stream' });
      res.end(bytes);
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext();
    await context.addInitScript(() => { try { localStorage.setItem('qayyum-session-token', 'test-owner-token'); } catch {} });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    await page.route('https://al-qayyum-library-api-production.up.railway.app/**', async route => {
      const url = new URL(route.request().url());
      const p = url.pathname;
      const method = route.request().method();
      const corsHeaders = {
        'access-control-allow-origin': origin,
        'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
        'access-control-allow-headers': 'authorization,content-type'
      };
      if (method === 'OPTIONS') { await route.fulfill({ status:204, headers:corsHeaders, body:'' }); return; }
      calls.push(method + ' ' + p + url.search);
      let body = {};
      if (p === '/api/auth/me') body = { id:'owner-test', publicId:'313', displayName:'مالك الاختبار', accountType:'owner', isOwner:true, isAdmin:true };
      else if (p === '/api/site/identity') body = { siteName:'مكتبة القيّوم', siteSubtitle:'مكتبة علمية', siteSlogan:'معرفة وإيمان', footerNote:'', hasLogo:false, hasEmblem:false, hasFavicon:false };
      else if (p === '/api/admin/dashboard/stats') body = { books:12, members:7, spaces:2, pending_reviews:1 };
      else if (p === '/api/admin/members' || p === '/api/admin/departments' || p === '/api/admin/community/spaces' || p === '/api/admin/moderation/reports' || p === '/api/admin/moderation/appeals' || p === '/api/admin/support/tickets' || p === '/api/admin/audit-logs' || p === '/api/admin/files/review-queue' || p === '/api/admin/calendar/events') body = { items:[], summary:{} };
      else if (p === '/api/admin/workspace/summary') body = { tasks:[], projects:{ active:0, total:0 }, upcomingMeetings:0 };
      else if (p === '/api/admin/workspace/projects' || p === '/api/admin/workspace/meetings' || p === '/api/admin/workspace/reports') body = { items:[] };
      else if (p === '/api/admin/backups') body = { policies:[], runs:[] };
      else if (p === '/api/admin/site-identity') body = { siteName:'مكتبة القيّوم', siteSubtitle:'مكتبة علمية', siteSlogan:'معرفة وإيمان', footerNote:'', hasLogo:false, hasEmblem:false, hasFavicon:false };
      else if (p.startsWith('/api/admin/content/')) body = method === 'POST' ? { id:'new-content' } : { items:[] };
      await route.fulfill({ status:200, headers:corsHeaders, contentType:'application/json', body:JSON.stringify(body) });
    });

    await page.goto(origin + '/index.html#dashboard', { waitUntil:'domcontentloaded' });
    // This test covers owner workflows, not the startup movie. Hide the fixed overlay
    // immediately after navigation so it cannot intercept Playwright pointer events.
    await page.addStyleTag({ content:'#qayyumIntro{display:none!important;pointer-events:none!important}' });
    await page.locator('.owner-layout').waitFor({ state:'visible' });
    await page.waitForFunction(() => {
      const value = document.querySelector('#ownerStatBooks')?.textContent.trim();
      return !!value && value !== '—';
    }, null, { timeout:15000 }).catch(async error => {
      throw new Error(error.message + ' | stats=' + (await page.locator('#ownerStatBooks').textContent()) + ' | calls=' + calls.join(', ') + ' | pageErrors=' + pageErrors.join(' | '));
    });
    assert.ok(calls.some(call => call.startsWith('GET /api/admin/dashboard/stats')), 'dashboard stats endpoint was not called');

    const sections = [
      ['catalog','الكتب والفهرس','GET /api/admin/files/review-queue'],
      ['members','الأعضاء والحسابات','GET /api/admin/members'],
      ['staff','الأقسام والموظفون','GET /api/admin/departments'],
      ['spaces','المجموعات والقنوات','GET /api/admin/community/spaces'],
      ['reports','البلاغات والاستئناف','GET /api/admin/moderation/reports'],
      ['reviews','مركز المراجعة',''],
      ['audit','سجل العمليات','GET /api/admin/audit-logs'],
      ['backups','النسخ الاحتياطية','GET /api/admin/backups'],
      ['workspace','المشاريع والمهام','GET /api/admin/workspace/projects'],
      ['content','المحتوى العلمي','GET /api/admin/content/audio'],
      ['identity','هوية المكتبة وإعداداتها','GET /api/admin/site-identity']
    ];
    for (const [section, title, expectedCall] of sections) {
      await page.locator('.owner-sidebar [data-action="admin-section"][data-section="' + section + '"]').click();
      try {
        await page.waitForFunction(expected => document.querySelector('#ownerSectionTitle')?.textContent === expected, title, { timeout:8000 });
      } catch (error) {
        throw new Error('section=' + section + ' expected=' + title + ' actual=' + await page.locator('#ownerSectionTitle').textContent() + ' notice=' + await page.locator('#notice').textContent() + ' calls=' + calls.join(', ') + ' pageErrors=' + pageErrors.join(' | ') + ' original=' + error.message);
      }
      await page.waitForTimeout(120);
      if (expectedCall) assert.ok(calls.some(call => call.startsWith(expectedCall)), 'section did not request its data: ' + section);
      assert.equal(await page.locator('#ownerSectionPanel').isVisible(), true, 'section panel hidden: ' + section);
    }

    await page.locator('.owner-sidebar [data-action="admin-section"][data-section="reviews"]').click();
    await page.locator('[data-action="admin-files-load"]').click();
    await page.waitForFunction(() => document.querySelector('#adminFileQueuePanel')?.textContent.includes('مركز مراجعة الملفات') || document.querySelector('#adminFileQueuePanel')?.textContent.includes('لا توجد'));
    await page.locator('[data-action="admin-calendar-load"]').click();
    await page.waitForTimeout(100);
    assert.ok(calls.some(call => call.startsWith('GET /api/admin/calendar/events')));

    await page.locator('[data-action="admin-section"][data-section="content"]').click();
    await page.locator('#ownerContentKind').selectOption('article');
    await page.locator('#ownerArticleFields').waitFor({ state:'visible' });
    await page.locator('#ownerContentTitle').fill('اختبار واجهة المحتوى');
    await page.locator('#ownerContentBody').fill('نص تجريبي لاختبار إرسال المادة إلى قائمة مراجعة المالك.');
    await page.locator('#ownerContentForm button[type="submit"]').click();
    await page.waitForFunction(() => document.querySelector('#notice')?.textContent.includes('أُرسلت المادة'));
    assert.ok(calls.some(call => call === 'POST /api/admin/content/article'));

    await page.locator('[data-action="owner-refresh"]').click();
    await page.waitForTimeout(120);
    assert.deepEqual(pageErrors, [], 'uncaught browser errors');

    const memberContext = await browser.newContext();
    await memberContext.addInitScript(() => { try { localStorage.setItem('qayyum-session-token', 'test-member-token'); } catch {} });
    const memberPage = await memberContext.newPage();
    await memberPage.route('https://al-qayyum-library-api-production.up.railway.app/**', async route => {
      const p = new URL(route.request().url()).pathname;
      const corsHeaders = {
        'access-control-allow-origin': origin,
        'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
        'access-control-allow-headers': 'authorization,content-type'
      };
      if (route.request().method() === 'OPTIONS') { await route.fulfill({ status:204, headers:corsHeaders, body:'' }); return; }
      const body = p === '/api/auth/me'
        ? { id:'member-test', publicId:'900001', displayName:'عضو اختبار', accountType:'member', isOwner:false, isAdmin:false }
        : {};
      await route.fulfill({ status:200, headers:corsHeaders, contentType:'application/json', body:JSON.stringify(body) });
    });
    await memberPage.goto(origin + '/index.html#dashboard', { waitUntil:'domcontentloaded' });
    await memberPage.waitForFunction(() => location.hash === '#home');
    assert.equal(await memberPage.locator('.owner-layout').count(), 0);
    await memberContext.close();
    await context.close();
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
});

test('mobile home and owner center fit the viewport and expose the compact navigation', { timeout: 120000 }, async () => {
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    const target = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!target.startsWith(root)) { res.writeHead(403).end(); return; }
    fs.readFile(target, (error, bytes) => {
      if (error) { res.writeHead(404).end('not found'); return; }
      res.writeHead(200, { 'content-type': mime[path.extname(target)] || 'application/octet-stream' });
      res.end(bytes);
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ headless:true });
  try {
    const context = await browser.newContext({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true });
    await context.addInitScript(() => { try { localStorage.setItem('qayyum-session-token','test-owner-token'); } catch {} });
    const page = await context.newPage();
    const pageErrors=[];
    page.on('pageerror', error => pageErrors.push(error.message));
    await page.route('https://al-qayyum-library-api-production.up.railway.app/**', async route => {
      const p=new URL(route.request().url()).pathname;
      const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'GET,POST,PUT,PATCH,DELETE,OPTIONS','access-control-allow-headers':'authorization,content-type'};
      if(route.request().method()==='OPTIONS'){await route.fulfill({status:204,headers,body:''});return}
      let body={};
      if(p==='/api/auth/me') body={id:'owner-mobile-test',publicId:'313',displayName:'مالك الاختبار',accountType:'owner',isOwner:true,isAdmin:true};
      else if(p==='/api/site/identity'||p==='/api/admin/site-identity') body={siteName:'مكتبة القيّوم',siteSubtitle:'مكتبة علمية',siteSlogan:'معرفة وإيمان',footerNote:'',hasLogo:false,hasEmblem:false,hasFavicon:false};
      else if(p==='/api/admin/dashboard/stats') body={books:0,members:0,spaces:0,pending_reviews:0};
      else if(p.startsWith('/api/admin/')) body={items:[],policies:[],runs:[],summary:{}};
      await route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify(body)});
    });
    await page.goto(origin+'/index.html#home',{waitUntil:'domcontentloaded'});
    await page.addStyleTag({content:'#qayyumIntro{display:none!important;pointer-events:none!important}'});
    await page.locator('#homeView').waitFor({state:'visible'});
    const homeMetrics=await page.evaluate(()=>({viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth}));
    assert.ok(homeMetrics.documentWidth<=homeMetrics.viewport+1,'mobile homepage overflows horizontally: '+JSON.stringify(homeMetrics));
    assert.equal(await page.locator('#menuToggle').isVisible(),true,'mobile menu toggle should be visible');
    await page.locator('#menuToggle').click();
    assert.equal(await page.locator('#mainNav').isVisible(),true,'mobile navigation should open');

    await page.goto(origin+'/index.html#dashboard',{waitUntil:'domcontentloaded'});
    await page.locator('.owner-layout').waitFor({state:'visible'});
    const ownerMetrics=await page.evaluate(()=>({viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth}));
    assert.ok(ownerMetrics.documentWidth<=ownerMetrics.viewport+1,'mobile owner center overflows horizontally: '+JSON.stringify(ownerMetrics));
    assert.equal(await page.locator('.owner-sidebar').isVisible(),true,'owner navigation should remain reachable on mobile');
    assert.deepEqual(pageErrors,[],'uncaught browser errors on mobile');
    await context.close();
  } finally {
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});
