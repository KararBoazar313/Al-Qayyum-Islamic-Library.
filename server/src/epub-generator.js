import { deflateRawSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function zipArchive(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  const dosDate = 0x0021; // 1980-01-01
  const dosTime = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const data = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, 'utf8');
    const method = entry.store ? 0 : 8;
    const compressed = method === 0 ? data : deflateRawSync(data, { level: 6 });
    const checksum = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 filenames
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);

    localParts.push(local, name, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(0x0314, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(dosTime, 12);
    central.writeUInt16LE(dosDate, 14);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, name);

    offset += local.length + name.length + compressed.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, centralDirectory, end]);
}

function escapeXml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
  })[ch]);
}

function plainParagraphs(value) {
  const text = String(value ?? '').replace(/\r\n?/g, '\n').trim();
  if (!text) return '';
  return text.split(/\n{2,}/).map((part) => {
    const escaped = escapeXml(part).replace(/\n/g, '<br/>');
    return '<p>' + escaped + '</p>';
  }).join('\n');
}

function namesFromBook(book) {
  const names = Array.isArray(book.authors)
    ? book.authors.filter((x) => typeof x === 'string' && x.trim())
    : (typeof book.authors === 'string' ? book.authors.split(';').map((x) => x.trim()).filter(Boolean) : []);
  if (names.length) return [...new Set(names)];
  const author = String(book.original_author || '').trim();
  return author ? [author] : ['مؤلف غير محدد في بيانات النسخة'];
}

function createBookEpub(book) {
  const title = String(book.title || '').trim();
  const bookId = String(book.book_id || book.hindawi_id || '').trim();
  const body = String(book.text_raw || '').trim();
  if (!title || !bookId || !body) throw new Error('book_missing_title_id_or_full_text');
  if (body.length > 8_000_000) throw new Error('book_text_exceeds_safe_import_limit');

  const authors = namesFromBook(book);
  const frontMatter = plainParagraphs(book.front_matter);
  const mainText = plainParagraphs(body);
  const footnotes = Array.isArray(book.footnotes) ? book.footnotes : [];
  const footnoteHtml = footnotes.length
    ? '<section epub:type="endnotes" id="footnotes"><h2>الحواشي</h2><ol>' +
      footnotes.map((note) => '<li><span>' + escapeXml(note.marker || '') + '</span> ' + escapeXml(note.text || '') + '</li>').join('') +
      '</ol></section>'
    : '';
  const creditedPeople = Array.isArray(book.credits)
    ? book.credits.filter((item) => item && item.name).map((item) => {
        const role = item.role_ar || item.role || 'مساهمة';
        return role + ': ' + item.name;
      })
    : [];
  const stripExternalUrls = (value) => String(value ?? '')
    .replace(/https?:\\/\\/[^\\s)<>]+/gi, '[عنوان المصدر محفوظ في سجل القيّوم]')
    .replace(/www\\.[^\\s)<>]+/gi, '[عنوان المصدر محفوظ في سجل القيّوم]')
    .trim();
  const licenseDetails = [
    'المؤلفون والناشرون والمحققون والمترجمون كما وردوا في بيانات النسخة:',
    creditedPeople.join('؛ ') || authors.join('؛ '),
    'الناشر: مؤسسة هنداوي.',
    'المجموعة: Bayanat Labs، Open Arabic Books، الإصدار 0.1.0.',
    'المصدر السابق للنص: Andreas Hallberg، The Arabic E-Book Corpus، الإصدار 1، جامعة غوتنبرغ، 2024؛ DOI: 10.5878/7rbh-gy93.',
    'معالجة النص وفصل الفصول والحواشي: Bayanat Labs.',
    'بيان الحقوق كما ورد في بيانات الكتاب:',
    stripExternalUrls(book.rights_statement),
    stripExternalUrls(book.license_quote),
    stripExternalUrls(book.license_page),
    'رخصة قاعدة البيانات: Creative Commons Attribution 4.0 International (CC BY 4.0).'
  ].filter(Boolean).join('\\n\\n');
  const licenseHtml = plainParagraphs(licenseDetails);
  const xhtml = `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="ar" lang="ar" dir="rtl">
<head><title>${escapeXml(title)}</title><meta charset="utf-8"/><style>
body{font-family:serif;direction:rtl;text-align:justify;line-height:2;margin:5%;color:#222}
h1,h2{text-align:center;line-height:1.6}p{white-space:pre-wrap;text-indent:1em;margin:0 0 1em}
section{page-break-before:always} .credits{font-size:.9em;color:#444}
</style></head>
<body>
<section id="title"><h1>${escapeXml(title)}</h1><p class="credits">${escapeXml(authors.join('؛ '))}</p><p class="credits">نسخة رقمية أُعدّت للقراءة داخل مكتبة القيّوم.</p></section>
${frontMatter ? '<section id="front-matter"><h2>مقدمة وبيانات الكتاب</h2>' + frontMatter + '</section>' : ''}
<section id="body"><h2>${escapeXml(title)}</h2>${mainText}</section>
${footnoteHtml}
<section id="colophon"><h2>بيانات المصدر والإتاحة</h2>${licenseHtml}</section>
</body></html>`;

  const nav = `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="ar" lang="ar" dir="rtl">
<head><title>فهرس ${escapeXml(title)}</title><meta charset="utf-8"/></head>
<body><nav epub:type="toc" id="toc"><h1>فهرس الكتاب</h1><ol>
<li><a href="content.xhtml#title">عنوان الكتاب</a></li>
${frontMatter ? '<li><a href="content.xhtml#front-matter">المقدمة</a></li>' : ''}
<li><a href="content.xhtml#body">النص الكامل</a></li>
${footnotes.length ? '<li><a href="content.xhtml#footnotes">الحواشي</a></li>' : ''}
<li><a href="content.xhtml#colophon">المصدر وبيانات الحقوق</a></li>
</ol></nav></body></html>`;

  const packageXml = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id" xml:lang="ar" dir="rtl">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="book-id">${escapeXml(bookId)}</dc:identifier>
<dc:title>${escapeXml(title)}</dc:title>
<dc:language>ar</dc:language>
${authors.map((name) => '<dc:creator>' + escapeXml(name) + '</dc:creator>').join('')}
<dc:publisher>مكتبة القيّوم · استيراد نص عربي مفتوح</dc:publisher>
<dc:description>${escapeXml('نص عربي كامل من إصدار Open Arabic Books؛ بيانات الإسناد والحقوق محفوظة داخل هذا الكتاب وسجل مكتبة القيّوم.')}</dc:description>
<dc:rights>CC BY 4.0 dataset; راجع بيان الحقوق الخاص بهذا الكتاب داخل قسم بيانات المصدر.</dc:rights>
</metadata>
<manifest><item id="content" href="content.xhtml" media-type="application/xhtml+xml"/><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/></manifest>
<spine><itemref idref="content"/></spine>
</package>`;

  const container = `<?xml version="1.0" encoding="utf-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
<rootfiles><rootfile full-path="OEBPS/package.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`;

  const epub = zipArchive([
    { name: 'mimetype', data: 'application/epub+zip', store: true },
    { name: 'META-INF/container.xml', data: container },
    { name: 'OEBPS/package.opf', data: packageXml },
    { name: 'OEBPS/nav.xhtml', data: nav },
    { name: 'OEBPS/content.xhtml', data: xhtml }
  ]);
  return { buffer: epub, title, bookId, authors, sha256: createHash('sha256').update(epub).digest('hex') };
}

export { createBookEpub };
