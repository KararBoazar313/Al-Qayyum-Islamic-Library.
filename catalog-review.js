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
    @media(max-width:600px){.catalog-import-shell{padding:14px}.catalog-import-toolbar{align-items:flex-start}}
  `;
  document.head.append(css);

  async function loadBatches(host) {
    const target = host.querySelector('#catalogImportBatches');
    if (!target) return;
    target.innerHTML = '<div class="empty-state">جارٍ تحميل دفعات بيانات الكتب…</div>';
    try {
      const data = await apiRequest('/api/admin/import/batches?limit=50');
      const items = data.items || [];
      target.innerHTML = items.length ? items.map(batch => `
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
        </article>`).join('') : '<div class="empty-state">لا توجد دفعات استيراد حالياً.</div>';
    } catch (error) {
      target.innerHTML = '<div class="notice-strip warning">تعذر تحميل الدفعات: ' + esc(error.message) + '</div>';
    }
  }

  function recordCard(record) {
    const raw = record.raw_record || {};
    const conflict = raw.attribution_review_required === true || raw.author_metadata_conflict === true || ['0406SharifRadi.NahjBalagha.Shia20200618-ara1','0240SahnunIbnSacid.MudawwanaKubra.JK000227-ara1'].includes(record.source_record_id);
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
          <select id="importStatus-${esc(record.id)}">
            <option value="verified" ${status==='verified'?'selected':''}>تم التحقق من البيانات</option>
            <option value="needs_review" ${status==='needs_review'?'selected':''}>يحتاج تدقيقاً إضافياً</option>
            <option value="rejected" ${status==='rejected'?'selected':''}>رفض السجل</option>
          </select>
        </div>
        ${conflict ? '<label class="field"><input type="checkbox" id="importAttributionResolved-' + esc(record.id) + '"> أؤكد أنني حسمت تعارض نسبة المؤلف بعد الرجوع إلى مصدر علمي</label>' : ''}
        <div class="field">
          <label for="importNote-${esc(record.id)}">سبب القرار / مرجع التحقق (إلزامي)</label>
          <textarea id="importNote-${esc(record.id)}" minlength="5" maxlength="2000" rows="2" placeholder="اكتب مرجع المقابلة أو سبب إبقاء السجل للمراجعة أو رفضه"></textarea>
        </div>
        <button class="btn" type="button" data-action="import-record-review" data-id="${esc(record.id)}">حفظ قرار المراجعة</button>
        ${status==='verified' && !conflict && !imported ? '<button class="btn secondary" type="button" data-action="import-record-draft" data-id="' + esc(record.id) + '">إنشاء مسودة كتاب منفصلة</button>' : ''}
        <small>التحقق هنا للبيانات الوصفية فقط؛ لا يثبت صحة النسبة أو المذهب أو حقوق النسخة، ولا ينشر الكتاب.</small>
      </article>`;
  }

  async function openBatch(host, batchId) {
    const target = host.querySelector('#catalogImportRecords');
    if (!target) return;
    host.dataset.activeBatchId = batchId;
    target.innerHTML = '<div class="empty-state">جارٍ تحميل سجلات الدفعة…</div>';
    try {
      const data = await apiRequest('/api/admin/import/batches/' + encodeURIComponent(batchId) + '/records');
      const items = data.items || [];
      target.innerHTML = items.length ? items.map(recordCard).join('') : '<div class="empty-state">هذه الدفعة لا تحتوي سجلات.</div>';
      target.scrollIntoView({behavior:'smooth',block:'start'});
    } catch (error) {
      target.innerHTML = '<div class="notice-strip warning">تعذر تحميل السجلات: ' + esc(error.message) + '</div>';
    }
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
        <button class="btn secondary" type="button" data-action="import-batches-refresh">تحديث الدفعات</button>
      </div>
      <div id="catalogImportBatches" class="catalog-import-batches"></div>
      <div class="catalog-import-toolbar" style="margin-top:22px"><h2>سجلات الدفعة المحددة</h2><small>النشر هنا مقتصر على البيانات الوصفية فقط؛ لا تُنشر ملفات ولا تُعتمد نسبة المؤلف</small></div>
      <div id="catalogImportRecords"><div class="empty-state">اختر دفعة لعرض سجلاتها.</div></div>`;
    host.insertBefore(section, host.firstChild);
    loadBatches(section);
  }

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
    if (!['import-batches-refresh','import-batch-open','import-batch-publish-metadata','import-record-review','import-record-draft'].includes(action)) return;
    event.preventDefault();
    const host = document.querySelector('#catalogImportReview');
    if (!host || currentSession?.accountType !== 'owner') return;
    if (action === 'import-batches-refresh') return loadBatches(host);
    if (action === 'import-batch-open') return openBatch(host, button.dataset.id);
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