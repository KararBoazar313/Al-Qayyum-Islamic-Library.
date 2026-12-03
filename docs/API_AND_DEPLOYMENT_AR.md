# تشغيل API مكتبة القيّوم

## المتطلبات
- Node.js 20 أو أحدث.
- PostgreSQL 16 أو أحدث.
- قاعدة بيانات مخصصة ومستخدم تطبيق بأقل صلاحيات ممكنة.
- HTTPS، نسخ احتياطية، ومخزن ملفات خاص خارج مجلد الويب.

## إعداد قاعدة البيانات

أنشئ قاعدة بيانات اختبار PostgreSQL 16 أولاً، واضبط `DATABASE_URL` في بيئة التشغيل. مشغّل الترحيلات المعتمد هو `server/scripts/migrate.js)، ويطبّق 26 ترحيلاً نشطاً من 32 ملف SQL: الملفات `001` إلى `011`، ثم `012_manuscript_registry.sql)، ثم `018` إلى `031`.

يتجاوز المشغّل عمداً ملفات النموذج القديم:
`012_manuscript_collation.sql` و`013_hadith_corpus.sql` و`014_narrators_isnad.sql` و`015_scientific_review_workflows.sql` و`016_research_quality_indexes.sql` و`017_hadith_workspace_indexes.sql`.
ملفا `012` لهما رقم متكرر. إذا كانت قاعدة قديمة تسجل `012_manuscript_collation.sql` والجدول التاريخي موجوداً، يتعرف المشغّل على هذا الاسم المحدد ويطبق ترحيل التوافق `031_manuscript_registry_legacy_compatibility.sql` مع إبقاء الحقول والصفوف القديمة، ووضع السجلات القديمة في حالة مراجعة وحقوق غير محسومة. أي اختلاف غير معروف يوقف الترحيل. لا تطبّق ملف collation القديم يدوياً ولا تغيّر قائمة التجاوزات دون مراجعة الاعتماديات.

من مجلد `server/` شغّل:

```bash
npm install
npm run migrate
```

يسجل المشغّل كل ترحيل في `qayyum.schema_migrations` وينفذ كل ملف داخل معاملة مستقلة، ويتجاوز النسخ المسجلة. خذ نسخة احتياطية قابلة للاستعادة قبل أي ترحيل على قاعدة تحتوي بيانات. لا تشغّل ملفات SQL يدوياً بالتوازي مع الأداة. ابدأ دائماً بقاعدة اختبار فارغة؛ لا تعتبر نجاح GitHub Actions دليلاً على تنفيذ PostgreSQL فعلياً.

## تشغيل الخادم

```bash
cd server
cp .env.example .env
# عدّل DATABASE_URL وJWT_SECRET وCORS_ORIGIN وPRIVATE_STORAGE_DIR
npm install
npm run migrate
npm start
```

لإنشاء حساب المالك مرة واحدة: عيّن `OWNER_EMAIL` و`OWNER_PASSWORD` (16 محرفاً أو أكثر) في البيئة، ثم شغّل `npm run bootstrap-owner`. أزل كلمة المرور من البيئة فور نجاح الإنشاء. لا تضع الأسرار في ملفات الواجهة أو المستودع.

## واجهات API الأساسية
- `GET /api/health`
- `POST /api/auth/register`, `POST /api/auth/login`
- `GET /api/catalog/works?q=` يعرض الأعمال المنشورة فقط.
- `POST /api/research/notes`, `GET/PUT/DELETE /api/research/notes` — ملاحظات خاصة بصاحب الحساب.
- `PUT /api/reader/progress`, `GET /api/reader/progress/:editionId`
- `POST /api/files` — رفع PDF/EPUB إلى الحجر الخاص؛ لا يعطي رابط قراءة.
- `GET /api/files/:id/read` — يتطلب جلسة، وفحصاً نظيفاً، وقرار حقوق يسمح بالقراءة؛ الوصول المقيد لصاحب الملف/الإدارة.
- `POST /api/admin/import/preview`, `POST /api/admin/import/stage`
- `POST /api/admin/import/records/:id/approve` — يحوّل السجل المقبول إلى مسودة عمل، لا ينشره.
- `PUT /api/admin/files/:id/review` — تسجيل نتيجة الفحص ومراجعة الحقوق.
- `POST /api/admin/works/:id/publish` — قرار النشر العلمي النهائي للمالك/المدير.
- `GET /api/admin/review/rights`

## دورة الملف الرقمي
1. رفع الملف بعد المصادقة.
2. فحص امتداد وتوقيع PDF/ZIP، الحجم، وتوليد SHA-256.
3. تخزينه في مجلد خاص بصلاحية ملف مقيدة، وتسجيل حالة `pending`.
4. تشغيل ماسح برمجيات خبيثة خارجي على مسار الحجر؛ لا تضبط `scanStatus=clean` قبل نتيجة موثقة.
5. يراجع مختص المصدر والرخصة الأصلية والرابط ومالك الحق ونطاق الوصول.
6. يسجل المدير قراراً مناسباً؛ لا يُسمح بالتوزيع إلا مع دليل موثق ورخصة صريحة ومراجع وتاريخ مراجعة.
7. لا يسمح مسار القراءة إلا بملف نظيف وقرار قراءة صالح. الروابط ليست عامة ولا تُخزن في صفحات ثابتة.

## دفعات الفهرسة
استخدم أدوات `tools/` لتحويل المصدر، ثم `tools_validate_catalog.py`، ثم `match_catalog_editions.py`، ثم `review_workflow.py`. ابدأ دائماً بالمعاينة وdry-run. خدمة API تخزن سجلات المصدر كـ`needs_review`، وعند قبول السجل ينشئ مسودة فقط. النشر العلمي وحقوق الملفات قراران منفصلان.

## حدود الاستضافة الثابتة
GitHub Pages مناسب لملفات `index.html`, `styles.css`, `app.js` فقط. لا يتيح تشغيل API أو PostgreSQL أو تخزين ملفات خاصة. انشر مجلد الواجهة على Pages، وانشر `server/` على استضافة خادم منفصلة، ثم اضبط عنوان API وCORS. لا تضع بيانات الاتصال أو مفاتيح JWT داخل JavaScript للمتصفح.

## ربط واجهة GitHub Pages بالخادم

يحتوي `index.html` في المستودع حالياً على وسم `qayyum-api-base` بعنوان API المهيأ. بعد نشر API على عنوان HTTPS ثابت، حدّث قيمة `content` إلى عنوان الخادم الفعلي (من دون `/` أخيرة)، ولا تضع أي أسرار فيه. اضبط `CORS_ORIGIN` في الخادم على نطاق GitHub Pages الفعلي فقط.

وجود الوسم في الواجهة لا يثبت أن الخادم منشور أو جاهز أو متصل بقاعدة البيانات. تحقّق من `/api/ready` ومن تسجيل الدخول والبحث والرفع في بيئة اختبار قبل اعتبار الربط مكتملاً. رمز الدخول يبقى في `sessionStorage` للجلسة الحالية ولا يوضع في مستودع Git.
