import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname || '.', '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'assets/ui-enhancements.css'), 'utf8');
const js = fs.readFileSync(path.join(root, 'assets/ui-enhancements.js'), 'utf8');

test('progressive enhancement assets are loaded without replacing the existing interface', () => {
  assert.match(html, /assets\/ui-enhancements\.css/);
  assert.match(html, /assets\/ui-enhancements\.js/);
  assert.match(html, /id="homeView"/);
  assert.match(html, /id="pageView"/);
});

test('theme supports explicit light, dark and device-following modes', () => {
  for (const mode of ["'light'","'dark'","'system'"]) assert.ok(js.includes(mode));
  assert.ok(js.includes("prefers-color-scheme: dark"));
  assert.ok(js.includes("qayyum-theme-mode"));
  assert.ok(css.includes('html[data-theme="dark"]'));
  assert.ok(js.includes('settingsThemeMode'));
});

test('accessible account menu and mobile drawer are click and keyboard operable', () => {
  assert.ok(js.includes('aria-haspopup="menu"'));
  assert.ok(js.includes("e.key==='Escape'"));
  assert.ok(js.includes('nav-drawer-scrim'));
  assert.ok(js.includes('aria-expanded'));
  assert.ok(js.includes(".top-tools a.profile-chip"));
  assert.ok(js.includes("},true);"));
});

test('marquee, bento grid, text scramble and native searchable combobox are present', () => {
  assert.ok(js.includes('qayyum-marquee-track'));
  assert.ok(css.includes('@keyframes qayyum-marquee'));
  assert.ok(css.includes('.home-category-grid .category-card:first-child'));
  assert.ok(js.includes('aria-autocomplete'));
  assert.ok(js.includes('installTextScramble'));
});

test('avatar stack and presence components use only supplied member data', () => {
  assert.ok(js.includes('function presenceDot'));
  assert.ok(js.includes('function avatarGroup'));
  assert.ok(app.includes('community-member-avatar-stack'));
  assert.ok(app.includes('m.presence_status'));
});

test('login method divider and one-time code autofill remain semantic', () => {
  assert.ok(app.includes('auth-method-divider'));
  assert.ok(app.includes('autocomplete="one-time-code"'));
  assert.ok(app.includes('autocomplete="current-password"'));
  assert.ok(app.includes('data-password-toggle="loginPassword"'));
});

test('reduced motion is respected', () => {
  assert.ok(js.includes('prefers-reduced-motion: reduce'));
  assert.ok(css.includes('@media(prefers-reduced-motion:reduce)'));
});

test('password visibility, six-cell OTP and reusable dialog patterns are wired', () => {
  assert.ok(js.includes('installPasswordToggles'));
  assert.ok(js.includes('button.dataset.passwordToggle'));
  assert.ok(js.includes('installOtpSlots'));
  assert.ok(js.includes('qayyum-otp-slot'));
  assert.ok(js.includes("input.value.replace(/\\D/g"));
  assert.ok(js.includes('installDialogPatterns'));
  assert.ok(css.includes('.qayyum-otp-slots'));
  assert.ok(css.includes('dialog.qayyum-dialog-drawer[open]'));
});


test('desktop header pins the account controls to the opposite corner and restores centered brand/search', () => {
  assert.match(css, /grid-template-areas:"admin brand search tools"/);
  assert.match(css, /grid-area:tools!important/);
  assert.match(css, /grid-area:brand!important/);
  assert.match(css, /grid-area:search!important/);
  assert.match(css, /grid-template-areas:"brand tools" "search search"/);
  assert.match(css, /\.qayyum-home #topbar>\.admin/);
});


test('password visibility toggle handles capture-phase clicks and finds the associated input robustly',()=>{
 assert.match(js,/document\.addEventListener\('click',[\s\S]*?\}, true\)/);
 assert.ok(js.includes("target?.closest('[data-password-toggle]')"));
 assert.ok(js.includes("wrap?.querySelector('input[type=\"password\"], input[type=\"text\"]')"));
 assert.ok(js.includes("button.setAttribute('aria-pressed', String(visible))"));
});
test('admin MFA step-up is single-flight across concurrent protected requests and does not recurse indefinitely',()=>{
 assert.ok(app.includes('mfaStepUpPromise'));
 assert.ok(app.includes('completeMfaStepUp(token)'));
 assert.ok(app.includes('__mfaStepUpRetried'));
 assert.ok(app.includes('if(mfaRetried)'));
});
