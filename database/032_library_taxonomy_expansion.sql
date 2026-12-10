-- Expand the Qayyum catalog taxonomy for schools, traditions and disciplines.
-- All added affiliations are review-only. This migration does not approve works,
-- authors, editions, files, or rights, and it does not publish draft records.

INSERT INTO qayyum.schools (code, name, school_kind, description)
VALUES
  ('tradition-sunni-general', 'تراث سني (غير محدد المذهب)', 'intellectual_tradition',
   'فئة عامة للمصادر التي تصف نفسها أو تُوسم بأنها من التراث السني؛ لا تثبت مذهباً فقهياً بعينه.'),
  ('tradition-shia-general', 'تراث شيعي (غير محدد الفرع)', 'intellectual_tradition',
   'فئة عامة للمصادر التي تحمل وصفاً شيعياً؛ لا تعني إثبات الانتماء الإمامي الاثني عشري أو الزيدي أو الإسماعيلي.'),
  ('tradition-zaydi', 'زيدي', 'fiqh',
   'المدرسة الزيدية؛ لا تُسند الأعمال إليها إلا بدليل خاص بالعمل أو مؤلفه.'),
  ('tradition-ismaili', 'إسماعيلي', 'intellectual_tradition',
   'التقاليد الإسماعيلية وفروعها؛ يتطلب تعيين الفرع دليلاً مستقلاً.'),
  ('tradition-ibadi', 'إباضي', 'fiqh',
   'التراث الفقهي والعلمي الإباضي.'),
  ('madhhab-zahiri', 'ظاهري', 'madhhab',
   'المذهب الظاهري؛ يجب التمييز بين الانتساب الصريح والتأثر الفقهي.'),
  ('madhhab-awza-i', 'أوزاعي (تاريخي)', 'madhhab',
   'مدرسة فقهية تاريخية منسوبة إلى الإمام الأوزاعي.'),
  ('madhhab-laythi', 'ليثي (تاريخي)', 'madhhab',
   'مدرسة فقهية تاريخية منسوبة إلى الليث بن سعد.'),
  ('madhhab-thawri', 'ثوري (تاريخي)', 'madhhab',
   'مدرسة فقهية تاريخية منسوبة إلى سفيان الثوري.'),
  ('madhhab-jariri', 'جريري / طبري (تاريخي)', 'madhhab',
   'مدرسة فقهية تاريخية منسوبة إلى ابن جرير الطبري.'),
  ('kalam-ashari', 'أشعري', 'kalam',
   'اتجاه كلامي أشعري؛ لا يساوي مذهباً فقهياً.'),
  ('kalam-maturidi', 'ماتريدي', 'kalam',
   'اتجاه كلامي ماتريدي؛ لا يساوي مذهباً فقهياً.'),
  ('kalam-mutazili', 'معتزلي', 'kalam',
   'المدرسة الكلامية المعتزلية.'),
  ('kalam-athari', 'أثري', 'kalam',
   'اتجاه عقدي أثري؛ يجب تمييز وصف المصدر عن التصنيف الاجتهادي.'),
  ('tradition-sufi-general', 'التصوف الإسلامي (عام)', 'intellectual_tradition',
   'مصادر التصوف والسلوك؛ لا تمثل بالضرورة مذهباً فقهياً مستقلاً.'),
  ('tariqa-qadiri', 'الطريقة القادرية', 'intellectual_tradition',
   'طريقة صوفية؛ تصنيفها هنا روحي/تاريخي وليس مذهباً فقهياً.'),
  ('tariqa-naqshbandi', 'الطريقة النقشبندية', 'intellectual_tradition',
   'طريقة صوفية؛ تصنيفها هنا روحي/تاريخي وليس مذهباً فقهياً.'),
  ('tariqa-shadhili', 'الطريقة الشاذلية', 'intellectual_tradition',
   'طريقة صوفية؛ تصنيفها هنا روحي/تاريخي وليس مذهباً فقهياً.'),
  ('tariqa-chishti', 'الطريقة الجشتية', 'intellectual_tradition',
   'طريقة صوفية؛ تصنيفها هنا روحي/تاريخي وليس مذهباً فقهياً.')
ON CONFLICT (code) DO NOTHING;

INSERT INTO qayyum.disciplines (name, slug, description)
VALUES
  ('العلوم الشرعية والإسلامية', 'islamic-studies', 'العلوم القرآنية والحديثية والفقهية والعقدية والأخلاقية.'),
  ('اللغة العربية وآدابها', 'arabic-language-literature', 'علوم اللغة العربية وفنون الأدب والنظم والنثر.'),
  ('التاريخ والعلوم الإنسانية', 'history-humanities', 'التاريخ والسيرة والتراجم والعلوم الاجتماعية والإنسانية.'),
  ('العلوم الطبيعية والتطبيقية', 'natural-applied-sciences', 'الرياضيات والعلوم الطبيعية والطب والتقنيات والهندسة.'),
  ('المخطوطات والفهرسة والتحقيق', 'manuscripts-bibliography', 'علم المخطوطات والفهارس والتحقيق والنشر العلمي.')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO qayyum.disciplines (name, slug, parent_id, description)
SELECT v.name, v.slug, p.id, v.description
FROM (VALUES
  ('islamic-studies','علوم القرآن','ulum-al-quran','جمع القرآن وتاريخه ومباحثه ومناهج دراسته.'),
  ('islamic-studies','التفسير','tafsir','تفسير القرآن ومناهج المفسرين واتجاهاتهم.'),
  ('islamic-studies','القراءات','qiraat','القراءات القرآنية وأصولها وتوجيهها.'),
  ('islamic-studies','الحديث','hadith','مصادر الحديث والرواية وجوامعها.'),
  ('islamic-studies','علوم الحديث','ulum-al-hadith','مصطلح الحديث وعلله ومناهج نقد الرواية.'),
  ('islamic-studies','علم الرجال والتراجم الحديثية','rijal-hadith','توثيق الرواة وطبقاتهم وأحوالهم.'),
  ('islamic-studies','دراية الحديث','dirayat-al-hadith','دراسة أسانيد الحديث ومتونه ومراتب نقله.'),
  ('islamic-studies','الفقه','fiqh','الأحكام الشرعية وأبواب الفقه.'),
  ('islamic-studies','أصول الفقه','usul-al-fiqh','أدلة الأحكام وقواعد الاستنباط.'),
  ('islamic-studies','الفقه المقارن','comparative-fiqh','دراسة الأقوال الفقهية ومناهج الاستدلال المقارنة.'),
  ('islamic-studies','القواعد الفقهية','qawaid-fiqhiyyah','القواعد الكلية والضوابط الفقهية.'),
  ('islamic-studies','العقائد وعلم الكلام','aqidah-kalam','المباحث العقدية والكلامية والمدارس الكلامية.'),
  ('islamic-studies','الفلسفة','islamic-philosophy','الفلسفة الإسلامية وتاريخها ومباحثها.'),
  ('islamic-studies','المنطق','logic-mantiq','مباحث المنطق وصوره ومناهجه.'),
  ('islamic-studies','الأخلاق','akhlaq','الأخلاق والتهذيب والسلوك العملي.'),
  ('islamic-studies','التصوف والعرفان','tasawwuf-irfan','التصوف والعرفان والسلوك الروحي وتاريخه.'),
  ('islamic-studies','الأديان والمذاهب المقارنة','comparative-religions','دراسة الأديان والفرق والمذاهب دراسة علمية مقارنة.'),
  ('arabic-language-literature','النحو','nahw','قواعد النحو والإعراب.'),
  ('arabic-language-literature','الصرف','sarf','بنية الكلمة والتصريف والاشتقاق.'),
  ('arabic-language-literature','البلاغة','balagha','علوم المعاني والبيان والبديع.'),
  ('arabic-language-literature','اللغة والمعاجم','arabic-language-dictionaries','المعاجم وفقه اللغة والدلالة.'),
  ('arabic-language-literature','الأدب','adab','النقد الأدبي والنصوص الأدبية وتاريخها.'),
  ('arabic-language-literature','الشعر','poetry','الشعر العربي وأوزانه ودواوينه.'),
  ('arabic-language-literature','النثر والرسائل','prose-essays','النثر والرسائل والخطابة والمقامات.'),
  ('history-humanities','التاريخ','history','التاريخ العام والإقليمي والحضاري.'),
  ('history-humanities','السيرة','sira-biography','السيرة النبوية وسير الشخصيات التاريخية.'),
  ('history-humanities','التراجم والطبقات','biographies-tabaqat','تراجم الأعلام وكتب الطبقات.'),
  ('history-humanities','الأنساب','genealogy','الأنساب والأسر والقبائل.'),
  ('history-humanities','الجغرافيا والبلدان','geography-topography','الجغرافيا والبلدان والرحلات.'),
  ('history-humanities','السياسة ونظم الحكم','politics-governance','الفكر السياسي ونظم الحكم والإدارة.'),
  ('history-humanities','الاقتصاد','economics','الاقتصاد وتاريخه والفكر الاقتصادي.'),
  ('history-humanities','علم الاجتماع','sociology','المجتمع والعلاقات والمؤسسات الاجتماعية.'),
  ('history-humanities','التربية والتعليم','education-pedagogy','التربية ومناهج التعليم وطرائق التدريس.'),
  ('history-humanities','القانون والأنظمة','law-legal-studies','القانون والدراسات النظامية والتشريعية.'),
  ('natural-applied-sciences','الرياضيات','mathematics','الرياضيات والحساب والهندسة الرياضية.'),
  ('natural-applied-sciences','الفلك','astronomy','علم الفلك والهيئة والتقاويم.'),
  ('natural-applied-sciences','الفيزياء','physics','الفيزياء ومباحث المادة والطاقة.'),
  ('natural-applied-sciences','الكيمياء','chemistry','الكيمياء وخواص المواد وتفاعلاتها.'),
  ('natural-applied-sciences','الأحياء','biology','علوم الأحياء والكائنات الحية.'),
  ('natural-applied-sciences','الطب','medicine','الطب وتاريخه والعلوم الطبية.'),
  ('natural-applied-sciences','الصيدلة','pharmacy','الصيدلة والعقاقير وتاريخ الأدوية.'),
  ('natural-applied-sciences','الزراعة','agriculture','الزراعة والنبات والتربة والموارد.'),
  ('natural-applied-sciences','الهندسة','engineering','فروع الهندسة والتصميم التقني.'),
  ('natural-applied-sciences','علوم الحاسوب','computer-science','الحوسبة والبرمجيات ونظم المعلومات.'),
  ('natural-applied-sciences','العمارة','architecture','العمارة والتخطيط العمراني وفن البناء.'),
  ('manuscripts-bibliography','علم المخطوطات','codicology','المخطوطات وخصائص النسخ والخطوط والورق.'),
  ('manuscripts-bibliography','الفهرسة والببليوغرافيا','bibliography-cataloging','الفهارس والوصف الببليوغرافي وضبط البيانات.'),
  ('manuscripts-bibliography','تحقيق النصوص','critical-editing','تحقيق النصوص ومقابلة النسخ وإعداد الطبعات العلمية.')
) AS v(parent_slug, name, slug, description)
JOIN qayyum.disciplines p ON p.slug=v.parent_slug
ON CONFLICT (slug) DO NOTHING;

-- Add only tentative, source-derived affiliations to draft works.
-- Generic Shia/Sunni labels do not imply a specific legal school or branch.
INSERT INTO qayyum.work_schools (work_id, school_id, relation_note, evidence_status)
SELECT r.imported_work_id, s.id,
       'وسم مرشح من بيانات فهرسة OpenITI؛ الفرع والمذهب الفقهي غير محسومين، ويحتاج التصنيف إلى مراجعة بشرية.',
       'needs_review'
FROM qayyum.catalog_import_records r
JOIN qayyum.schools s ON s.code='tradition-shia-general'
JOIN qayyum.works w ON w.id=r.imported_work_id AND w.publication_status='draft'
WHERE r.source_id=1
  AND r.proposed_school_family IN ('shia_candidate','Shi''i')
  AND r.imported_work_id IS NOT NULL
ON CONFLICT (work_id, school_id) DO NOTHING;

INSERT INTO qayyum.work_schools (work_id, school_id, relation_note, evidence_status)
SELECT r.imported_work_id, s.id,
       'وسم المصدر يذكر التراث السني بصورة عامة ولا يحدد المذهب؛ يحتاج التصنيف إلى مراجعة بشرية.',
       'needs_review'
FROM qayyum.catalog_import_records r
JOIN qayyum.schools s ON s.code='tradition-sunni-general'
JOIN qayyum.works w ON w.id=r.imported_work_id AND w.publication_status='draft'
WHERE r.source_id=1
  AND r.proposed_school_family='Sunni'
  AND r.imported_work_id IS NOT NULL
ON CONFLICT (work_id, school_id) DO NOTHING;
