import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import { createBookEpub } from '../server/src/epub-generator.js';

function readLocalZipEntries(buffer) {
  const entries = new Map();
  let offset = 0;
  while (offset + 30 <= buffer.length && buffer.readUInt32LE(offset) === 0x04034b50) {
    const method = buffer.readUInt16LE(offset + 8);
    const compressedSize = buffer.readUInt32LE(offset + 18);
    const nameLength = buffer.readUInt16LE(offset + 26);
    const extraLength = buffer.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    const name = buffer.subarray(nameStart, nameStart + nameLength).toString('utf8');
    const compressed = buffer.subarray(dataStart, dataStart + compressedSize);
    const data = method === 0 ? compressed : method === 8 ? inflateRawSync(compressed) : null;
    assert.ok(data, 'ZIP entry must use store or deflate compression');
    entries.set(name, data.toString('utf8'));
    offset = dataStart + compressedSize;
  }
  return entries;
}

test('creates a readable EPUB3 with book text, footnotes and source credit but no outbound links', () => {
  const book = {
    book_id: 'hindawi-example-001',
    title: 'كتاب تجريبي عربي',
    authors: ['مؤلف تجريبي'],
    credits: [
      { role: 'author', role_ar: 'تأليف', name: 'مؤلف تجريبي' },
      { role: 'translator', role_ar: 'ترجمة', name: 'مترجم تجريبي' }
    ],
    front_matter: 'مقدمة قصيرة.',
    text_raw: 'النص الكامل للكتاب.\n\nفقرة ثانية بها <script>alert(1)</script> لا يجوز تنفيذها.',
    footnotes: [{ marker: '1', text: 'حاشية تجريبية' }],
    rights_statement: 'بيان حقوق هذا الكتاب. https://publisher.example/book',
    license_quote: 'نص الترخيص: CC BY 4.0. https://license.example/terms',
    license_page: 'https://publisher.example/colophon',
    attribution: 'رابط المصدر https://publisher.example/book'
  };

  const result = createBookEpub(book);
  assert.equal(result.title, book.title);
  assert.equal(result.bookId, book.book_id);
  assert.match(result.sha256, /^[a-f0-9]{64}$/);
  assert.equal(result.buffer.readUInt32LE(0), 0x04034b50);

  const entries = readLocalZipEntries(result.buffer);
  assert.equal(entries.get('mimetype'), 'application/epub+zip');
  assert.ok(entries.has('META-INF/container.xml'));
  assert.ok(entries.has('OEBPS/package.opf'));
  assert.ok(entries.has('OEBPS/nav.xhtml'));

  const content = entries.get('OEBPS/content.xhtml');
  assert.match(content, /النص الكامل للكتاب/);
  assert.match(content, /حاشية تجريبية/);
  assert.match(content, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(content, /<script\b/i);
  assert.doesNotMatch(content, /publisher\.example|license\.example/i);
  assert.doesNotMatch(content, /href=["']https?:/i);
  assert.match(content, /عنوان المصدر محفوظ في سجل القيّوم/);
  assert.match(content, /Creative Commons Attribution 4\.0 International/);
});

test('rejects a catalogue row without the complete book text', () => {
  assert.throws(
    () => createBookEpub({ book_id: 'empty-book', title: 'بلا نص', text_raw: ' ' }),
    /book_missing_title_id_or_full_text/
  );
});

test('rejects an oversized text payload before building the EPUB', () => {
  assert.throws(
    () => createBookEpub({ book_id: 'large-book', title: 'كتاب كبير', text_raw: 'x'.repeat(8_000_001) }),
    /book_text_exceeds_safe_import_limit/
  );
});
