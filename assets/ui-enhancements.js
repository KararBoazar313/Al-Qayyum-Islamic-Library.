(() => {
  'use strict';
  const THEME_KEY = 'qayyum-theme-mode';
  const root = document.documentElement;
  const prefersDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const safeGet = (key, fallback='') => { try { return localStorage.getItem(key) || fallback; } catch { return fallback; } };
  const safeSet = (key, value) => { try { localStorage.setItem(key, value); return true; } catch { return false; } };
  const validMode = value => ['light','dark','system'].includes(value) ? value : 'system';
  let mode = validMode(safeGet(THEME_KEY, 'system'));
  function applyTheme() {
    const dark = mode === 'dark' || (mode === 'system' && !!prefersDark?.matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.themeMode = mode;
    root.style.colorScheme = dark ? 'dark' : 'light';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = dark ? '#071d19' : '#063c34';
    const select = document.getElementById('settingsThemeMode');
    if (select && select.value !== mode) select.value = mode;
  }
  function setTheme(next) {
    mode = validMode(next);
    safeSet(THEME_KEY, mode);
    applyTheme();
    document.dispatchEvent(new CustomEvent('qayyum:themechange', { detail: { mode, theme: root.dataset.theme } }));
  }
  applyTheme();
  prefersDark?.addEventListener?.('change', () => { if (mode === 'system') applyTheme(); });

  function installThemeSettings() {
    const page = document.getElementById('pageView');
    if (!page || page.dataset.themeSettingsReady === '1' || !location.hash.startsWith('#settings')) return;
    const shell = page.querySelector('.page-shell');
    if (!shell) return;
    page.dataset.themeSettingsReady = '1';
    const section = document.createElement('section');
    section.className = 'paper-card theme-preferences-card';
    section.innerHTML = '<h2>مظهر مكتبة القيّوم</h2><div class="card-body"><div class="field"><label for="settingsThemeMode">طريقة عرض الموقع</label><select id="settingsThemeMode"><option value="system">حسب إعداد الجهاز تلقائياً</option><option value="light">الوضع النهاري</option><option value="dark">الوضع الليلي</option></select></div><p class="muted">يُطبّق الاختيار على جميع صفحات المكتبة ولوحة الإدارة، ويُحفظ على هذا الجهاز. عند اختيار الوضع التلقائي يتبع الموقع إعداد مظهر جهازك.</p><p class="theme-current-status" aria-live="polite"></p></div>';
    const first = shell.querySelector('.paper-card');
    shell.insertBefore(section, first || shell.firstChild);
    const select = section.querySelector('#settingsThemeMode');
    select.value = mode;
    select.addEventListener('change', () => {
      setTheme(select.value);
      section.querySelector('.theme-current-status').textContent = mode === 'system' ? 'المظهر يتبع إعداد جهازك.' : mode === 'dark' ? 'تم اختيار الوضع الليلي.' : 'تم اختيار الوضع النهاري.';
    });
  }
  const pageObserver = new MutationObserver(installThemeSettings);
  const observePage = () => {
    const page = document.getElementById('pageView');
    if (page) pageObserver.observe(page, { childList: true, subtree: true });
    installThemeSettings();
    installPasswordToggles();
    installOtpSlots();
    installDialogPatterns();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', observePage, { once: true });
  else observePage();
  window.addEventListener('hashchange', () => { const p=document.getElementById('pageView'); if(p) delete p.dataset.themeSettingsReady; installThemeSettings(); });

  // Searchable combobox: native datalist preserves keyboard, screen-reader and free-text behavior.
  function installSearchCombobox() {
    const input = document.getElementById('searchInput');
    if (!input || input.dataset.comboboxReady) return;
    input.dataset.comboboxReady = '1';
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-haspopup', 'listbox');
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('list', 'qayyumSearchSuggestions');
    const list = document.createElement('datalist');
    list.id = 'qayyumSearchSuggestions';
    ['نهج البلاغة','الكافي','بحار الأنوار','وسائل الشيعة','الخصال','القرآن الكريم','التفسير','علم الرجال','أصول الفقه','العقيدة والإمامة','التاريخ الإسلامي','المؤلفون والطبعات'].forEach(value => {
      const option=document.createElement('option'); option.value=value; list.append(option);
    });
    input.insertAdjacentElement('afterend', list);
    input.addEventListener('focus', () => input.setAttribute('aria-expanded','true'));
    input.addEventListener('blur', () => input.setAttribute('aria-expanded','false'));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', installSearchCombobox, { once:true });
  else installSearchCombobox();

  // Click-operated account menu; no hover-only interaction.
  function installAccountMenu() {
    const chip = document.querySelector('.top-tools a.profile-chip');
    if (!chip || chip.dataset.accountMenuReady) return;
    chip.dataset.accountMenuReady = '1';
    chip.outerHTML = '<div class="account-menu-wrap"><button class="profile-chip account-menu-trigger" id="accountMenuButton" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="accountMenu"><span class="profile-avatar" aria-hidden="true">♙</span><span><small>مرحباً بك</small><b>حسابك</b></span><span aria-hidden="true">⌄</span></button><div class="account-menu" id="accountMenu" role="menu" hidden><div class="account-menu-heading"><b>حساب مكتبة القيّوم</b><small>إدارة القراءة والإعدادات</small></div><a role="menuitem" href="#personal">مكتبتي الشخصية</a><a role="menuitem" href="#settings">الإعدادات والمظهر</a><a role="menuitem" href="#login">تسجيل الدخول</a><button role="menuitem" type="button" data-action="logout">تسجيل الخروج</button></div></div>';
    const button=document.getElementById('accountMenuButton');
    const menu=document.getElementById('accountMenu');
    const close=()=>{menu.hidden=true;button.setAttribute('aria-expanded','false');};
    button.addEventListener('click',()=>{menu.hidden=!menu.hidden;button.setAttribute('aria-expanded',String(!menu.hidden));});
    document.addEventListener('click',e=>{if(!e.target.closest('.account-menu-wrap'))close();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'){close();button.focus();}});
    menu.addEventListener('click',e=>{if(e.target.closest('a'))close();});
  }

  // Existing mobile navigation is enhanced as a proper off-canvas drawer with a scrim.
  function installNavigationDrawer() {
    const nav=document.getElementById('mainNav');
    const toggle=document.getElementById('menuToggle');
    if(!nav||!toggle||toggle.dataset.drawerReady)return;
    toggle.dataset.drawerReady='1';
    const scrim=document.createElement('button');
    scrim.type='button'; scrim.className='nav-drawer-scrim'; scrim.setAttribute('aria-label','إغلاق قائمة التنقل');
    nav.insertAdjacentElement('afterend',scrim);
    const close=()=>{nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');scrim.hidden=true;};
    const open=()=>{nav.classList.add('open');toggle.setAttribute('aria-expanded','true');scrim.hidden=false;};
    scrim.hidden=true;
    toggle.addEventListener('click',e=>{e.stopImmediatePropagation();nav.classList.contains('open')?close():open();},true);
    scrim.addEventListener('click',close);
    nav.addEventListener('click',e=>{if(e.target.closest('a'))close();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
  }

  // Decorative marquee uses the library's real emblem only; no invented partner logos.
  function installMarquee() {
    if(document.querySelector('.qayyum-marquee'))return;
    const navWrap=document.querySelector('.nav-wrap');
    if(!navWrap)return;
    const bar=document.createElement('div');
    bar.className='qayyum-marquee';
    bar.setAttribute('aria-label','هوية مكتبة القيّوم');
    bar.innerHTML='<div class="qayyum-marquee-track"><div class="qayyum-marquee-group"><span><img src="assets/qayyum-logo.png" alt=""> مكتبة القيّوم</span><i>✦</i><span>المصادر العلمية</span><i>✦</i><span>الفهارس والتحقيقات</span><i>✦</i><span>القراءة والبحث</span><i>✦</i></div><div class="qayyum-marquee-group" aria-hidden="true"><span><img src="assets/qayyum-logo.png" alt=""> مكتبة القيّوم</span><i>✦</i><span>المصادر العلمية</span><i>✦</i><span>الفهارس والتحقيقات</span><i>✦</i><span>القراءة والبحث</span><i>✦</i></div></div>';
    navWrap.insertAdjacentElement('afterend',bar);
  }

  function installTextScramble() {
    const heading=document.querySelector('.home-hero h1');
    if(!heading||heading.dataset.scrambleReady||root.dataset.themeMotion==='reduced'||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    heading.dataset.scrambleReady='1';
    const finalText=heading.textContent.trim();
    const chars='ابتثجحخدذرزسشصضطظعغفقكلمنهوي0123456789';
    let frame=0;
    const total=18;
    const tick=()=>{
      frame++;
      const settled=Math.floor(frame/total*finalText.length);
      heading.textContent=[...finalText].map((ch,i)=>i<settled||ch===' '?ch:chars[Math.floor(Math.random()*chars.length)]).join('');
      if(frame<total)requestAnimationFrame(tick);else heading.textContent=finalText;
    };
    requestAnimationFrame(tick);
  }

  // Data-driven reusable components. Presence is only rendered when a real status is supplied.
  function presenceDot(status='offline') {
    const aliases={online:'available',active:'available',idle:'away',dnd:'busy',unavailable:'offline'};
    const normalized=aliases[String(status||'').toLowerCase()]||String(status||'').toLowerCase();
    const allowed=['available','away','busy','offline','warning'];
    const safe=allowed.includes(normalized)?normalized:'offline';
    const dot=document.createElement('span');
    dot.className='qayyum-presence-dot is-'+safe;
    dot.setAttribute('role','img');
    dot.setAttribute('aria-label',({available:'متصل',away:'غير نشط',busy:'مشغول',offline:'غير متصل',warning:'يتطلب الانتباه'})[safe]);
    return dot;
  }
  function avatarGroup(members=[],limit=4) {
    const wrap=document.createElement('div'); wrap.className='qayyum-avatar-group'; wrap.setAttribute('role','group'); wrap.setAttribute('aria-label','أعضاء المجموعة');
    const rows=Array.isArray(members)?members:[];
    rows.slice(0,Math.max(1,limit)).forEach(member=>{
      const avatar=document.createElement('span'); avatar.className='qayyum-avatar';
      if(member?.avatarUrl){const img=document.createElement('img');img.src=member.avatarUrl;img.alt=member.name||'عضو';avatar.append(img);}
      else avatar.textContent=(String(member?.name||'؟').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('')||'؟');
      avatar.title=String(member?.name||'عضو');
      if(member?.presence)avatar.append(presenceDot(member.presence));
      wrap.append(avatar);
    });
    if(rows.length>limit){const more=document.createElement('span');more.className='qayyum-avatar qayyum-avatar-overflow';more.textContent='+'+(rows.length-limit);more.setAttribute('aria-label',(rows.length-limit)+' أعضاء آخرين');wrap.append(more);}
    return wrap;
  }
  window.QayyumUI=Object.freeze({setTheme,applyTheme,presenceDot,avatarGroup});


  // Password visibility controls are delegated so they work on login and registration forms.
  function installPasswordToggles() {
    if (document.documentElement.dataset.passwordTogglesReady === '1') return;
    document.documentElement.dataset.passwordTogglesReady = '1';
    // Capture the click before form-level handlers; this remains active after SPA page re-renders.
    document.addEventListener('click', event => {
      const target = event.target instanceof Element ? event.target : event.target?.parentElement;
      const button = target?.closest('[data-password-toggle]');
      if (!button) return;
      event.preventDefault();
      const wrap = button.closest('.password-input-wrap');
      const input = (button.dataset.passwordToggle && document.getElementById(button.dataset.passwordToggle))
        || wrap?.querySelector('input[type="password"], input[type="text"]');
      if (!input) return;
      const visible = input.type === 'password';
      input.type = visible ? 'text' : 'password';
      button.type = 'button';
      button.setAttribute('aria-pressed', String(visible));
      button.setAttribute('aria-label', visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
      button.title = visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور';
      button.dataset.visible = String(visible);
      button.innerHTML = visible
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18"/><path d="M10.6 5.2A10.9 10.9 0 0 1 12 5c6.4 0 10 7 10 7s-1.1 2.2-3.1 3.8"/><path d="M6.2 6.2C3.5 8.1 2 12 2 12s3.6 7 10 7a10.9 10.9 0 0 0 4.2-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
      input.focus({ preventScroll: true });
    }, true);
  }

  // Six visible OTP cells backed by the original accessible one-time-code input.
  function installOtpSlots() {
    document.querySelectorAll('input[autocomplete="one-time-code"]:not([data-otp-ready])').forEach(input => {
      input.dataset.otpReady = '1';
      input.inputMode = 'numeric';
      input.maxLength = 6;
      input.pattern = '[0-9]{6}';
      const host = document.createElement('div');
      host.className = 'qayyum-otp-control';
      host.setAttribute('dir', 'ltr');
      const slots = document.createElement('div');
      slots.className = 'qayyum-otp-slots';
      slots.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 6; i++) {
        const cell = document.createElement('span');
        cell.className = 'qayyum-otp-slot';
        slots.append(cell);
      }
      input.parentNode.insertBefore(host, input);
      host.append(input, slots);
      input.classList.add('qayyum-otp-native');
      const paint = () => {
        const cells = slots.querySelectorAll('.qayyum-otp-slot');
        [...cells].forEach((cell, index) => {
          cell.textContent = input.value[index] || '';
          cell.classList.toggle('is-current', index === input.value.length && input.value.length < 6);
        });
      };
      input.addEventListener('input', () => {
        const clean = input.value.replace(/\D/g, '').slice(0, 6);
        if (input.value !== clean) input.value = clean;
        paint();
      });
      input.addEventListener('focus', paint);
      input.addEventListener('blur', paint);
      host.addEventListener('click', () => input.focus());
      paint();
    });
  }

  // Reusable native dialog helpers: modal by default, bottom-sheet presentation on phones.
  function installDialogPatterns() {
    document.querySelectorAll('dialog').forEach(dialog => {
      dialog.classList.add('qayyum-dialog');
      if (dialog.id === 'languageDialog' || dialog.hasAttribute('data-ui-sheet')) dialog.classList.add('qayyum-sheet');
      if (dialog.hasAttribute('data-ui-drawer')) dialog.classList.add('qayyum-dialog-drawer');
    });
  }

  function boot() {
    document.getElementById('languageDialog')?.classList.add('qayyum-sheet');
    installAccountMenu();
    installNavigationDrawer();
    installMarquee();
    installSearchCombobox();
    installTextScramble();
    installThemeSettings();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
  const homeObserver=new MutationObserver(()=>{installAccountMenu();installNavigationDrawer();installMarquee();installSearchCombobox();installTextScramble();installPasswordToggles();installOtpSlots();installDialogPatterns();});
  if(document.body)homeObserver.observe(document.body,{childList:true,subtree:true});
})();