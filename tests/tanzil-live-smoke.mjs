import assert from 'node:assert/strict';
import {
  parseTanzilMetadata,
  parseTanzilText
} from '../server/src/open-corpus.js';

const timeout = (ms) => AbortSignal.timeout(ms);
const textUrl = new URL('https://tanzil.net/pub/download/index.php');
for (const [key, value] of Object.entries({
  quranType: 'uthmani',
  outType: 'txt-2',
  marks: 'true',
  sajdah: 'true',
  rub: 'true',
  tatweel: 'true',
  agree: 'true'
})) textUrl.searchParams.set(key, value);

const [textResponse, metadataResponse] = await Promise.all([
  fetch(textUrl, {
    headers: {
      accept: 'text/plain,text/*;q=0.9,*/*;q=0.1',
      'user-agent': 'Al-Qayyum-Library-CI/1.0 (+https://tanzil.net)'
    },
    signal: timeout(60_000)
  }),
  fetch('https://tanzil.net/res/text/metadata/quran-data.xml', {
    headers: {
      accept: 'application/xml,text/xml',
      'user-agent': 'Al-Qayyum-Library-CI/1.0 (+https://tanzil.net)'
    },
    signal: timeout(30_000)
  })
]);

assert.equal(textResponse.status, 200, 'Tanzil Quran text download must return HTTP 200');
assert.equal(metadataResponse.status, 200, 'Tanzil metadata must return HTTP 200');

const [rawText, rawMetadata] = await Promise.all([
  textResponse.text(),
  metadataResponse.text()
]);

let ayahs;
try {
  ayahs = parseTanzilText(rawText);
} catch (error) {
  console.error(JSON.stringify({
    requestedUrl: textUrl.toString(),
    responseUrl: textResponse.url,
    contentType: textResponse.headers.get('content-type'),
    contentDisposition: textResponse.headers.get('content-disposition'),
    bytes: Buffer.byteLength(rawText, 'utf8'),
    firstLines: rawText.split(/[\r\n\u2028\u2029]+/u).slice(0, 5),
    lastLines: rawText.split(/[\r\n\u2028\u2029]+/u).slice(-5),
    parseError: error.message,
    lineNumber: error.lineNumber,
    lineExcerpt: error.lineExcerpt
  }, null, 2));
  throw error;
}
const surahs = parseTanzilMetadata(rawMetadata);
const counts = new Map();
for (const ayah of ayahs) counts.set(ayah.surah, (counts.get(ayah.surah) || 0) + 1);

assert.equal(ayahs.length, 6236);
assert.equal(surahs.length, 114);
assert.ok(surahs.every(surah => counts.get(surah.number) === surah.ayahCount));
assert.equal(surahs[0].nameArabic, 'الفاتحة');
assert.equal(ayahs[0].surah, 1);
assert.equal(ayahs[0].number, 1);
assert.ok(ayahs[0].text.length > 0);

process.stdout.write(JSON.stringify({
  source: 'Tanzil',
  textVersion: '1.1',
  surahs: surahs.length,
  ayahs: ayahs.length,
  perSurahCountsMatch: true,
  firstSurah: surahs[0].nameArabic,
  attributionRequired: true,
  textMutated: false
}) + '\\n');
