/* Cache-safe build: 20261212.5 | AlFeker source: SRC019 */
'use strict';
(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const statusLabel = value => ({unverified:'غير مُتحقّق',verified:'تم التحقق من البيانات',needs_review:'يحتاج تدقيقاً إضافياً',rejected:'مرفوض'}[value] || value || 'غير محدد');
  const css = document.createElement('style');
  css.textContent = `
    .catalog-import-shell{margin:0 0 22px;padding:22px;border:1px solid #cbd5e1;border-radius:18px;background:linear-gradient(145deg,rgba(6,40,30,.98),rgba(13,59,46,.96));color:#f8fafc;box-shadow:0 12px 30px rgba(2,20,15,.12)}
    .catalog-import-shell h2,.catalog-import-shell h3{color:#f8fafc;margin:0 0 10px}
    .catalog-import-shell p,.catalog-import-shell small{color:#dbe7e2}
    .catalog-import-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
    .catalog-import-batches{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin-top:16px}
    .catalog-import-batch{padding:14px;border:1px solid rgba(226,232,240,.25);border-radius:14px;background:rgba(255,255,255,.07)}
    .catalog-import-batch strong{display:block;margin-bottom:6px}
    .catalog-import-counts{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}
    .catalog-import-counts span{font-size:.82rem;padding:4px 8px;border-radius:20px;background:rgba(255,255,255,.12)}
    .catalog-import-record{margin-top:12px;padding:16px;border:1px solid #d5dfda;border-radius:14px;background:#fff;color:#15251e}
    .catalog-import-record p,.catalog-import-record small{color:#52645b}
    .catalog-import-record h3{color:#0d3b2e}
    .catalog-import-record .flag{display:inline-block;margin:4px 4px 4px 0;padding:4px 9px;border-radius:20px;background:#fff1d6;color:#80520a;font-size:.82rem}
    .catalog-import-record .field{margin:10px 0}
    .catalog-import-record textarea,.catalog-import-record select{width:100%;max-width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:9px}
    .catalog-import-record .btn{margin:4px 4px 4px 0}
    .catalog-import-record .draft-note{padding:9px 12px;border-radius:9px;background:#edf5f1;color:#244b3a}
    .catalog-import-more{display:flex;justify-content:center;margin:16px 0}
    .catalog-bulk-publish{padding:16px;margin:16px 0;border:1px solid rgba(226,232,240,.3);border-radius:14px;background:rgba(255,255,255,.09)}
    .catalog-bulk-publish button{font-weight:800}
    .catalog-bulk-progress{margin-top:10px;min-height:1.5em;color:#e2e8f0}
    @media(max-width:600px){.catalog-import-shell{padding:14px}.catalog-import-toolbar{align-items:flex-start}}
  `;
  document.head.append(css);

  async function fetchAllBatches(pageSize = 100) {
    const items = [];
    const seen = new Set();
    let offset = 0;
    let truncated = false;
    for (let page = 0; page < 1000; page++) {
      const data = await apiRequest('/api/admin/import/batches?limit=' + pageSize + '&offset=' + offset);
      const pageItems = Array.isArray(data.items) ? data.items : [];
      let added = 0;
      for (const item of pageItems) {
        const key = String(item.id || '');
        if (!key || seen.has(key)) continue;
        seen.add(key);
        items.push(item);
        added++;
      }
      if (data.hasMore === false || pageItems.length < pageSize) break;
      if (data.nextOffset != null) {
        const nextOffset = Number(data.nextOffset);
        // A server must advance the cursor; otherwise repeated pages can waste requests.
        if (!Number.isSafeInteger(nextOffset) || nextOffset <= offset) {
          truncated = true;
          break;
        }
        offset = nextOffset;
      } else {
        // Compatibility with older APIs: stop rather than loop forever if offset is ignored.
        if (!added) { truncated = true; break; }
        offset += pageItems.length;
      }
      if (page === 999) truncated = true;
    }
    return { items, truncated };
  }

  async function loadBatches(host) {
    const target = host.querySelector('#catalogImportBatches');
    if (!target) return;
    target.innerHTML = '<div class="empty-state">جارٍ تحميل جميع دفعات بيانات الكتب…</div>';
    try {
      const result = await fetchAllBatches(100);
      const items = result.items;
      target.innerHTML = (items.length ? items.map(batch => `
        <article class="catalog-import-batch">
          <strong>${esc(batch.batch_name)}</strong>
          <small>${esc(batch.source_name || batch.source_code || 'مصدر غير محدد')} · ${esc(new Date(batch.created_at).toLocaleString('ar'))}</small>
          <div class="catalog-import-counts">
            <span>السجلات: ${Number(batch.records_total || 0)}</span>
            <span>غير محققة: ${Number(batch.unverified_count || 0)}</span>
            <span>متحقق منها: ${Number(batch.verified_count || 0)}</span>
            <span>مرفوضة: ${Number(batch.rejected_count || 0)}</span>
            <span>مسودات: ${Number(batch.draft_count || 0)}</span>
          </div>
          <button class="btn secondary" type="button" data-action="import-batch-open" data-id="${esc(batch.id)}">مراجعة سجلات الدفعة</button>
          ${batch.source_code === 'SRC001' ? '<button class="btn" type="button" data-action="import-batch-publish-metadata" data-id="' + esc(batch.id) + '">نشر بيانات الفهرسة فقط</button>' : ''}
        </article>`).join('') : '<div class="empty-state">لا توجد دفعات استيراد حالياً.</div>') +
        (result.truncated ? '<div class="notice-strip warning">تعذر جلب بقية الدفعات: حدّث API الترقيم أولاً حتى لا تُخفى دفعات أقدم.</div>' : '');
    } catch (error) {
      target.innerHTML = '<div class="notice-strip warning">تعذر تحميل الدفعات: ' + esc(error.message) + '</div>';
    }
  }

  function recordCard(record) {
    const raw = record.raw_record || {};
    const conflict = record.attribution_conflict_resolved !== true && (raw.attribution_review_required === true || raw.author_metadata_conflict === true || ['0406SharifRadi.NahjBalagha.Shia20200618-ara1','0240SahnunIbnSacid.MudawwanaKubra.JK000227-ara1'].includes(record.source_record_id));
    const imported = Boolean(record.imported_work_id);
    const status = record.verification_status || 'unverified';
    const rawSchool = record.proposed_school_family || raw.proposed_school_family || raw.school_family || raw.tradition || '';
    const rawLanguage = raw.language || '';
    const validation = Array.isArray(record.validation_errors) ? record.validation_errors : [];
    return `
      <article class="catalog-import-record" data-import-record="${esc(record.id)}">
        <div class="catalog-import-toolbar">
          <h3>${esc(record.normalized_title || 'عنوان غير متاح')}</h3>
          <span class="chip">${esc(statusLabel(status))}</span>
        </div>
        <p>المؤلف المنسوب في المصدر: <b>${esc(record.normalized_author || 'غير محدد')}</b></p>
        <p>المدرسة المقترحة: ${esc(rawSchool || 'غير محددة')} · اللغة: ${esc(rawLanguage || 'غير محددة')}</p>
        <p>معرّف المصدر: <code>${esc(record.source_record_id)}</code></p>
        ${record.source_record_url ? '<p><a href="' + esc(record.source_record_url) + '" target="_blank" rel="noopener noreferrer">فتح سجل المصدر</a></p>' : ''}
        ${conflict ? '<div class="flag">تعارض نسبة يحتاج حسم المراجع قبل إنشاء المسودة</div>' : ''}
        ${validation.length ? '<p>ملاحظات التحقق: ' + esc(validation.join(' · ')) + '</p>' : ''}
        ${record.imported_work_id ? '<p class="draft-note">أُنشئت مسودة بالفعل، ولم تُنشر. رقم العمل: ' + esc(record.imported_work_id) + '</p>' : ''}
        <div class="field">
          <label for="importStatus-${esc(record.id)}">قرار مراجعة البيانات الوصفية</label>
          <select id="importStatus-${esc(record.id)}" required>
            <option value="" disabled ${['verified','needs_review','rejected'].includes(status)?'':'selected'}>اختر قرار المراجعة</option>
            <option value="verified" ${status==='verified'?'selected':''}>تم التحقق من البيانات</option>
            <option value="needs_review" ${status==='needs_review'?'selected':''}>يحتاج تدقيقاً إضافياً</option>
            <option value="rejected" ${status==='rejected'?'selected':''}>رفض السجل</option>
          </select>
        </div>
        ${conflict ? '<label class="field"><input type="checkbox" id="importAttributionResolved-' + esc(record.id) + '"> أؤكد أنني حسمت تعارض نسبة المؤلف بعد الرجوع إلى مصدر علمي</label>' : ''}
        <div class="field">
          <label for="importNote-${esc(record.id)}">سبب القرار / مرجع التحقق (إلزامي)</label>
          <textarea id="importNote-${esc(record.id)}" minlength="5" maxlength="2000" rows="2" placeholder="اكتب مرجع المقابلة أو سبب إبقاء السجل للمراجعة أو رفضه">${esc(record.review_note || '')}</textarea>
        </div>
        <button class="btn" type="button" data-action="import-record-review" data-id="${esc(record.id)}">حفظ قرار المراجعة</button>
        ${status==='verified' && !conflict && !imported ? '<button class="btn secondary" type="button" data-action="import-record-draft" data-id="' + esc(record.id) + '">إنشاء مسودة كتاب منفصلة</button>' : ''}
        <small>التحقق هنا للبيانات الوصفية فقط؛ لا يثبت صحة النسبة أو المذهب أو حقوق النسخة، ولا ينشر الكتاب.</small>
      </article>`;
  }

  async function loadBatchPage(host, batchId, offset = 0, append = false) {
    const target = host.querySelector('#catalogImportRecords');
    if (!target) return;
    if (!append) target.innerHTML = '<div class="empty-state">جارٍ تحميل سجلات الدفعة…</div>';
    try {
      const query = new URLSearchParams({limit:'100',offset:String(offset)});
      const data = await apiRequest('/api/admin/import/batches/' + encodeURIComponent(batchId) + '/records?' + query.toString());
      const items = data.items || [];
      if (append) {
        const list = target.querySelector('.catalog-import-record-list');
        if (list && items.length) list.insertAdjacentHTML('beforeend', items.map(recordCard).join(''));
      } else {
        target.innerHTML = items.length
          ? '<div class="catalog-import-record-list">' + items.map(recordCard).join('') + '</div>'
          : '<div class="empty-state">هذه الدفعة لا تحتوي سجلات.</div>';
      }
      host.dataset.activeBatchId = batchId;
      host.dataset.activeBatchOffset = String(data.nextOffset ?? (offset + items.length));
      target.querySelector('.catalog-import-more')?.remove();
      if (data.hasMore) {
        target.insertAdjacentHTML('beforeend',
          '<div class="catalog-import-more"><button class="btn secondary" type="button" data-action="import-records-more" data-id="' + esc(batchId) + '" data-next-offset="' + Number(data.nextOffset) + '">تحميل المزيد من السجلات</button></div>');
      }
      target.scrollIntoView({behavior:'smooth',block:'start'});
    } catch (error) {
      if (append) {
        const more = target.querySelector('[data-action="import-records-more"]');
        if (more) { more.disabled = false; more.textContent = 'إعادة محاولة تحميل المزيد'; }
        let notice = target.querySelector('.catalog-import-pagination-error');
        if (!notice) { notice = document.createElement('p'); notice.className = 'catalog-import-pagination-error notice-strip warning'; target.append(notice); }
        notice.textContent = 'تعذر تحميل الصفحة التالية: ' + error.message;
      } else {
        target.innerHTML = '<div class="notice-strip warning">تعذر تحميل السجلات: ' + esc(error.message) + '</div>';
      }
    }
  }

  async function openBatch(host, batchId) {
    host.dataset.activeBatchId = batchId;
    host.dataset.activeBatchOffset = '0';
    return loadBatchPage(host, batchId, 0, false);
  }

  function mount() {
    const host = document.querySelector('#adminManagementPanel');
    if (!host || currentSession?.accountType !== 'owner' || !document.querySelector('.owner-nav-item.active[data-section="catalog"]')) return;
    if (host.querySelector('#catalogImportReview')) return;
    const section = document.createElement('section');
    section.id = 'catalogImportReview';
    section.className = 'catalog-import-shell';
    section.innerHTML = `
      <div class="catalog-import-toolbar">
        <div><small>OWNER ONLY · METADATA REVIEW</small><h2>مراجعة دفعات فهرسة الكتب</h2><p>راجع المصدر والعنوان والمؤلف والمدرسة المقترحة، ثم سجّل قرارك مع مرجع التحقق.</p></div>
        <button class="btn secondary" type="button" data-action="import-batches-refresh">تحديث الدفعات</button>\n         <button class="btn" type="button" data-action="apply-initial-five-review">تطبيق مراجعة السجلات الخمسة</button>
      </div>
      <div class="catalog-bulk-publish">
        <div class="catalog-import-toolbar">
          <div><h3>النشر الجماعي</h3><p>يحصر جميع دفعات OpenITI / KITAB المسجلة ويتيح نشر بياناتها الببليوغرافية فقط. لا يشمل هذا الزر مصادر أخرى حتى تُراجع حقوقها وقواعد نشرها بصورة مستقلة. تبقى الملفات الرقمية وحقوق الطبعات خارج النشر.</p></div>
          <button class="btn" type="button" data-action="import-batches-publish-all">نشر جميع بيانات OpenITI الوصفية</button>
        </div>
        <div id="catalogBulkProgress" class="catalog-bulk-progress" role="status" aria-live="polite">يعرض النظام الدفعات المتاحة بعد تحميلها.</div>
      </div>
      <div id="catalogImportBatches" class="catalog-import-batches"></div>
      <div class="catalog-import-toolbar" style="margin-top:22px"><h2>سجلات الدفعة المحددة</h2><small>النشر هنا مقتصر على البيانات الوصفية فقط؛ لا تُنشر ملفات ولا تُعتمد نسبة المؤلف</small></div>
      <div id="catalogImportRecords"><div class="empty-state">اختر دفعة لعرض سجلاتها.</div></div>`;
    host.insertBefore(section, host.firstChild);
    loadBatches(section);
  }

  // Public entry point: app.js calls this immediately after rendering the owner catalog panel.
  // The observer remains as a fallback for layouts that mount the panel asynchronously.
  window.mountQayyumCatalogReview = mount;

  const observer = new MutationObserver(() => mount());
  const start = () => {
    observer.observe(document.body, {childList:true,subtree:true});
    mount();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
  else start();

  document.addEventListener('click', async event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    if (!['import-batches-refresh','import-batch-open','import-batch-publish-metadata','import-batches-publish-all','import-record-review','import-record-draft','apply-initial-five-review'].includes(action)) return;
    event.preventDefault();
    const host = document.querySelector('#catalogImportReview');
    if (!host || currentSession?.accountType !== 'owner') return;
    if (action === 'import-batches-refresh') return loadBatches(host);
    if (action === 'apply-initial-five-review') {
      const decisions = [
        {sourceRecordId:'alfeker:5627',status:'needs_review',note:'تمت مقابلة العنوان واسم المؤلف مع فهرس رافد. الاسم الكامل للمؤلف: السيد علي بن السيد محمد علي الطباطبائي. توجد اختلافات في صيغة العنوان وعدد الأجزاء بحسب الطبعة؛ يلزم تثبيت الطبعة المحددة قبل اعتماد البيانات النهائية.'},
        {sourceRecordId:'alfeker:5603',status:'verified',note:'طوبق العنوان واسم المؤلف وعدد الصفحات (384) مع فهرسة مستقلة. وتذكر فهرسة نرجس دار العلوم – بيروت وطبعة 1432هـ/2012م. هذا التحقق يخص بيانات الفهرسة فقط ولا يثبت حقوق النسخة الرقمية.'},
        {sourceRecordId:'alfeker:5607',status:'needs_review',note:'تطابق اسم المؤلف وعدد الصفحات (500) مع فهرسة مستقلة. توجد ملاحظة في صيغة العنوان بين (النبين) و(النبيين)، لذا يلزم الرجوع إلى صفحة عنوان النسخة لتثبيت الصيغة الصحيحة.'},
        {sourceRecordId:'alfeker:4955',status:'verified',note:'طوبق عنوان الكتاب واسم المؤلف وعدد الصفحات (184) مع فهرسة مستقلة. وتذكر بيانات المصدر أن السيد محمد رضا الحسيني الجلالي قدّم له. التحقق هنا يخص بيانات الفهرسة فقط.'},
        {sourceRecordId:'alfeker:5605',status:'needs_review',note:'تتفق المصادر على عنوان الكتاب واسم المؤلف، لكن عدد الصفحات مختلف بين النسخ والفهارس (418 و399 صفحة). كما ورد اسم المؤلف بخطأ في تسمية أحد الملفات؛ يجب ربط عدد الصفحات بالطبعة والملف المحدد قبل اعتماد البيانات.'}
      ];
      if (!confirm('سيتم حفظ قرارات المراجعة الوصفية على خمسة سجلات محددة فقط: السجلان 2 و4 تم التحقق من بياناتهما، والسجلات 1 و3 و5 تبقى بحاجة إلى تدقيق. لن يُنشر أي كتاب، ولن تتغير المدرسة أو حقوق النسخة أو المسودات الموجودة. هل تؤكد؟')) return;
      const progress = host.querySelector('#catalogBulkProgress');
      button.disabled = true;
      if (progress) progress.textContent = 'بدأ التنفيذ: جارٍ حصر دفعات مصدر الفِكر (AlFeker)…';
      toast('بدأت مراجعة السجلات الخمسة؛ ستظهر مراحل الفحص هنا.');
      // Resolve only within the AlFeker import batches; do not scan unrelated sources.
      try {
        const batchResult = await fetchAllBatches(100);
        if (batchResult.truncated) throw new Error('قائمة الدفعات لم تكتمل؛ لم يُحفظ أي قرار. حدّث الصفحة ثم أعد المحاولة.');
        const wanted = new Set(decisions.map(item => item.sourceRecordId));
        const sourceBatches = batchResult.items.filter(batch => batch.source_code === 'SRC019');
        if (!sourceBatches.length) throw new Error('لم توجد دفعات استيراد لمصدر الفِكر (SRC019)؛ لم يُحفظ أي قرار.');
        const matches = new Map();
        const duplicates = new Set();
        let scannedRecords = 0;
        for (let batchIndex = 0; batchIndex < sourceBatches.length; batchIndex++) {
          const batch = sourceBatches[batchIndex];
          let offset = 0;
          for (let page = 0; page < 1000; page++) {
            if (progress) progress.textContent = 'جارٍ فحص دفعة الفِكر ' + (batchIndex + 1) + ' من ' + sourceBatches.length + ' · السجلات المفحوصة: ' + scannedRecords + '…';
            const data = await apiRequest('/api/admin/import/batches/' + encodeURIComponent(batch.id) + '/records?limit=100&offset=' + offset);
            const records = Array.isArray(data.items) ? data.items : [];
            scannedRecords += records.length;
            for (const record of records) {
              if (!wanted.has(record.source_record_id)) continue;
              if (matches.has(record.source_record_id)) duplicates.add(record.source_record_id);
              else matches.set(record.source_record_id, record.id);
            }
            if (!data.hasMore || !records.length) break;
            const next = Number(data.nextOffset ?? (offset + records.length));
            if (!Number.isSafeInteger(next) || next <= offset) throw new Error('تعذر متابعة صفحات سجلات الاستيراد بأمان.');
            offset = next;
          }
        }
        const missing = [...wanted].filter(key => !matches.has(key));
        const ambiguous = [...duplicates];
        if (missing.length || ambiguous.length) {
          const details = [];
          if (missing.length) details.push('غير موجود: ' + missing.join(', '));
          if (ambiguous.length) details.push('له أكثر من تطابق: ' + ambiguous.join(', '));
          throw new Error('تعذر تحديد سجلات فريدة. ' + details.join('؛ '));
        }
        for (const item of decisions) item.id = matches.get(item.sourceRecordId);
        if (progress) progress.textContent = 'تم العثور على السجلات الخمسة الصحيحة. جارٍ حفظ قرارات المراجعة…';
      } catch (error) {
        if (progress) progress.textContent = 'توقف التطبيق قبل الحفظ: ' + error.message;
        toast('لم يُحفظ أي سجل: ' + error.message);
        button.disabled = false;
        return;
      }
      let saved = 0, failed = 0;
      const errors = [];
      try {
        for (const item of decisions) {
          try {
            await apiRequest('/api/admin/import/records/' + encodeURIComponent(item.id) + '/review', {
              method: 'PATCH',
              body: JSON.stringify({status:item.status,note:item.note,attributionResolved:false})
            });
            saved++;
          } catch (error) {
            failed++;
            errors.push(item.id + ': ' + error.message);
          }
          if (progress) progress.textContent = 'تم حفظ ' + saved + ' من 5 قرارات مراجعة · تعذّر ' + failed + '.';
        }
        const activeBatchId = host.dataset.activeBatchId;
        if (activeBatchId) await openBatch(host, activeBatchId);
        await loadBatches(host);
        if (progress) {
          progress.textContent = 'انتهى تطبيق المراجعة: تم حفظ ' + saved + ' سجلات، وتعذر ' + failed + '. النشر والملفات الرقمية: دون تغيير.';
          if (errors.length) progress.textContent += ' تفاصيل التعذر: ' + errors.join(' | ');
        }
        toast('اكتملت المراجعة الجماعية: ' + saved + ' من 5 سجلات، وتعذر ' + failed + '.');
      } finally {
        button.disabled = false;
      }
      return;
    }

    if (action === 'import-batch-open') return openBatch(host, button.dataset.id);
    if (action === 'import-records-more') {
      const batchId = button.dataset.id || host.dataset.activeBatchId;
      const offset = Number(button.dataset.nextOffset);
      if (!batchId || !Number.isSafeInteger(offset) || offset < 0) { toast('تعذر تحديد موضع السجل التالي.'); return; }
      button.disabled = true;
      button.textContent = 'جارٍ تحميل السجلات…';
      return loadBatchPage(host, batchId, offset, true);
    }
    if (action === 'import-batches-publish-all') {
      const progress = host.querySelector('#catalogBulkProgress');
      if (button.disabled) return;
      let batches;
      try {
        button.disabled = true;
        progress.textContent = 'جارٍ حصر دفعات OpenITI / KITAB والتحقق من جاهزيتها…';
        const batchResult = await fetchAllBatches(100);
        batches = batchResult.items.filter(batch => batch.source_code === 'SRC001' && batch.source_name === 'OpenITI / KITAB');
        if (batchResult.truncated) {
          progress.textContent = 'توقف الحصر لأن API الحالي لا يدعم الترقيم الكامل بعد. لم يبدأ النشر؛ حدّث API من طلب الدمج رقم 67 أولاً.';
          return;
        }
        if (!batches.length) {
          progress.textContent = 'ماكو دفعات OpenITI مسجلة حالياً للنشر.';
          return;
        }
        const totalRecords = batches.reduce((sum, batch) => sum + Number(batch.records_total || 0), 0);
        const already = batches.reduce((sum, batch) => sum + Number(batch.draft_count || 0), 0);
        const confirmText = 'سيتم فحص ' + batches.length + ' دفعة من OpenITI / KITAB (نحو ' + totalRecords + ' سجل). ستُنشر البيانات الببليوغرافية فقط، وتبقى ملفات PDF/EPUB والنصوص خارج النشر، وتظل النسب والتصنيفات غير المحققة معلّمة للمراجعة. الدفعات المنشورة سابقاً ستُتجاوز بأمان. هل تؤكد النشر الجماعي؟';
        if (!confirm(confirmText)) {
          progress.textContent = 'تم إلغاء النشر الجماعي دون إجراء أي تغيير.';
          return;
        }
        let published = 0, alreadyPublished = 0, disputed = 0, failed = 0, completed = 0;
        const errors = [];
        for (const batch of batches) {
          try {
            const result = await apiRequest('/api/admin/import/batches/' + encodeURIComponent(batch.id) + '/publish-metadata-only', {
              method: 'POST',
              body: JSON.stringify({note:'موافقة المالك عبر زر النشر الجماعي على نشر بيانات OpenITI / KITAB الببليوغرافية فقط؛ لا تتضمن اعتماد نسبة المؤلف أو إعادة استضافة النصوص أو الطبعات.'})
            });
            published += Number(result.publishedMetadata || 0);
            alreadyPublished += Number(result.alreadyPublished || 0);
            disputed += Number(result.disputedAttributions || 0);
          } catch (error) {
            failed++;
            errors.push(batch.batch_name + ': ' + error.message);
          }
          completed++;
          progress.textContent = 'اكتمل فحص ' + completed + ' من ' + batches.length + ' دفعة · نُشر الآن ' + published + ' سجل · سبق نشر ' + alreadyPublished + ' · تعذر ' + failed + '.';
        }
        await loadBatches(host);
        progress.textContent = 'انتهى النشر الجماعي: نُشر ' + published + ' سجل ببليوغرافي، سبق نشر ' + alreadyPublished + '، ونسبة متنازع عليها ' + disputed + '، ودفعات تعذّر نشرها ' + failed + '. الملفات الرقمية المنشورة: 0.';
        
        if (errors.length) progress.textContent += ' تفاصيل الأخطاء: ' + errors.slice(0, 3).join(' | ');
        toast('اكتمل النشر الجماعي. السجلات المنشورة الآن: ' + published + '، والأخطاء: ' + failed + '.');
      } catch (error) {
        progress.textContent = 'تعذر إكمال النشر الجماعي: ' + error.message;
        toast('تعذر تنفيذ النشر الجماعي: ' + error.message);
      } finally {
        button.disabled = false;
      }
      return;
    }
    if (action === 'import-batch-publish-metadata') {
      if (!confirm('سيُنشر عنوان الكتاب وبياناته الببليوغرافية فقط في الفهرس العام. لن تُرفع ملفات PDF/EPUB، وستبقى نسبة المؤلف والتصنيف العلمي غير محققة أو متنازعاً عليها. هل تؤكد؟')) return;
      button.disabled = true;
      try {
        const result = await apiRequest('/api/admin/import/batches/' + encodeURIComponent(button.dataset.id) + '/publish-metadata-only', {
          method: 'POST',
          body: JSON.stringify({note:'موافقة المالك على نشر بيانات OpenITI الببليوغرافية فقط؛ لا تتضمن اعتماد نسبة المؤلف أو إعادة استضافة النصوص أو الطبعات.'})
        });
        toast('تم نشر ' + Number(result.publishedMetadata || 0) + ' سجلات وصفية فقط؛ الملفات المنشورة: 0.');
        await loadBatches(host);
      } catch (error) {
        toast('تعذر نشر البيانات الوصفية: ' + error.message);
      } finally {
        button.disabled = false;
      }
      return;
    }
    const id = button.dataset.id;
    const note = host.querySelector('#importNote-' + CSS.escape(id))?.value.trim() || '';
    if (note.length < 5) { toast('اكتب سبب القرار أو مرجع التحقق أولاً.'); return; }
    button.disabled = true;
    try {
      if (action === 'import-record-review') {
        const status = host.querySelector('#importStatus-' + CSS.escape(id))?.value;
        if (!status) { toast('اختر قرار المراجعة أولاً.'); return; }
        const attributionResolved = host.querySelector('#importAttributionResolved-' + CSS.escape(id))?.checked === true;
        await apiRequest('/api/admin/import/records/' + encodeURIComponent(id) + '/review', {method:'PATCH',body:JSON.stringify({status,note,attributionResolved})});
        toast('تم حفظ قرار المراجعة وتسجيله في سجل التدقيق.');
        const activeBatchId = host.dataset.activeBatchId;
        if (activeBatchId) await openBatch(host, activeBatchId);
        await loadBatches(host);
      } else {
        if (!confirm('إنشاء مسودة كتاب فقط؟ لن تُنشر ولن تصبح قابلة للقراءة أو التنزيل.')) return;
        const result = await apiRequest('/api/admin/import/records/' + encodeURIComponent(id) + '/create-draft', {method:'POST',body:JSON.stringify({note})});
        toast('أُنشئت مسودة غير منشورة. بقيت مراجعة النسبة والحقوق والنشر منفصلة.');
        const activeBatchId = host.dataset.activeBatchId;
        if (activeBatchId) await openBatch(host, activeBatchId);
        await loadBatches(host);
      }
    } catch (error) {
      toast('تعذر تنفيذ القرار: ' + error.message);
    } finally {
      button.disabled = false;
    }
  });
})();