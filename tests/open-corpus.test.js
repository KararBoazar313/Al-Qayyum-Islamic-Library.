import test from 'node:test';
import assert from 'node:assert/strict';
import { isHindawiTextReadable, isWikisourceTextReadable, parseTanzilText, parseTanzilMetadata } from '../server/src/open-corpus.js';

test('allows an explicitly covered translation only when its original author is verified public domain', () => {
  assert.equal(isHindawiTextReadable({
    original_text_status: 'public-domain',
    is_translation: true,
    translation_covered: true,
    credits: [
      { role: 'author', name: 'Author', death_year: 1946 },
      { role: 'translator', name: 'Translator', death_year: null }
    ]
  }), true);
  assert.equal(isHindawiTextReadable({
    original_text_status: 'public-domain',
    translation_covered: true,
    credits: [
      { role: 'author', name: 'Author', death_year: null },
      { role: 'translator', name: 'Translator', death_year: null }
    ]
  }), false);
  assert.equal(isHindawiTextReadable({
    original_text_status: 'public-domain',
    translation_covered: true,
    credits: [{ role: 'translator', name: 'Translator', death_year: null }]
  }), false);
});

test('allows CC BY 3.0 text', () => {
  assert.equal(isHindawiTextReadable({
    original_text_status: 'CC-BY-3.0',
    credits: []
  }), true);
});

test('allows public-domain text only when every credited contributor has a known death year by 1955', () => {
  assert.equal(isHindawiTextReadable({
    original_text_status: 'public-domain',
    credits: [
      { role: 'author', death_year: 1910 },
      { role: 'editor', death_year: 1955 }
    ]
  }), true);
  assert.equal(isHindawiTextReadable({
    original_text_status: 'public-domain',
    credits: [
      { role: 'author', death_year: 1910 },
      { role: 'translator', death_year: null }
    ]
  }), false);
  assert.equal(isHindawiTextReadable({
    original_text_status: 'public-domain',
    credits: [{ role: 'author', death_year: 1956 }]
  }), false);
});

test('does not make unknown or restricted rights readable', () => {
  assert.equal(isHindawiTextReadable({ original_text_status: 'reserved-rights', credits: [] }), false);
  assert.equal(isHindawiTextReadable({ original_text_status: 'public-domain', credits: [] }), false);
  assert.equal(isHindawiTextReadable(null), false);
});

test('Wikisource permits only classified public-domain core non-poetry works under CC BY-SA 4.0', () => {
  assert.equal(isWikisourceTextReadable({
    tier: 'works-pd-core',
    pd_rule: 'all-died-by-1955',
    latest_death_year: 870,
    genre: 'hadith',
    source_license: 'CC BY-SA 4.0'
  }), true);
  assert.equal(isWikisourceTextReadable({
    tier: 'works-pd-core',
    pd_rule: 'religious-primary-text',
    latest_death_year: null,
    genre: 'quran',
    source_license: 'CC BY-SA 4.0'
  }), true);
  assert.equal(isWikisourceTextReadable({
    tier: 'works-pd-core',
    pd_rule: 'religious-primary-text',
    genre: 'tafsir',
    source_license: 'CC BY-SA 4.0'
  }), false);
  assert.equal(isWikisourceTextReadable({
    tier: 'works-pd-core',
    pd_rule: 'all-died-by-1955',
    latest_death_year: null,
    genre: 'hadith',
    source_license: 'CC BY-SA 4.0'
  }), false);
  assert.equal(isWikisourceTextReadable({
    tier: 'works-pd-core',
    pd_rule: 'all-died-by-1955',
    latest_death_year: 1956,
    genre: 'fiqh',
    source_license: 'CC BY-SA 4.0'
  }), false);
  assert.equal(isWikisourceTextReadable({
    tier: 'works-pd-core',
    pd_rule: 'all-died-by-1955',
    latest_death_year: 1900,
    genre: 'poetry',
    source_license: 'CC BY-SA 4.0'
  }), false);
  assert.equal(isWikisourceTextReadable({
    tier: 'other',
    pd_rule: 'all-died-by-1955',
    latest_death_year: 1900,
    genre: 'hadith',
    source_license: 'CC BY-SA 4.0'
  }), false);
});

test('Tanzil verse parser preserves source verse bytes and validates the surah sequence', () => {
  const verseOne = 'ٱلْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ';
  const verseTwo = 'الرَّحْمَٰنِ الرَّحِيمِ';
  const raw = '1|1|' + verseOne + '\n1|2|' + verseTwo + '\n2|1|قُلْ هُوَ اللَّهُ أَحَدٌ';
  const parsed = parseTanzilText(raw, { expectedAyahCount: 3, expectedSurahCount: 2 });
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].text, verseOne);
  assert.equal(parsed[1].text, verseTwo);
  assert.equal(parsed[2].surah, 2);
  assert.equal(parsed[2].number, 1);
  assert.throws(() => parseTanzilText('1|1|آية\\n1|3|قفز', { expectedAyahCount: 2, expectedSurahCount: 1 }));
});

test('Tanzil parser recognises Unicode line separator U+2028 without altering verse text', () => {
  const verseOne = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';
  const verseTwo = 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ';
  const raw = '1|1|' + verseOne + '\u2028' + '1|2|' + verseTwo;
  const parsed = parseTanzilText(raw, { expectedAyahCount: 2, expectedSurahCount: 1 });
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].text, verseOne);
  assert.equal(parsed[1].text, verseTwo);
});

test('Tanzil parser ignores a leading BOM and whitespace-only separator lines', () => {
  const verse = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';
  const raw = '\uFEFF\n\n1|1|' + verse + '\n';
  const parsed = parseTanzilText(raw, { expectedAyahCount: 1, expectedSurahCount: 1 });
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].text, verse);
});

test('Tanzil parser permits the mandatory copyright footer only after all verses', () => {
  const verse = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';
  const footer = '\n# PLEASE DO NOT REMOVE OR CHANGE THIS COPYRIGHT BLOCK\n# License: Creative Commons Attribution 3.0\n';
  const parsed = parseTanzilText('1|1|' + verse + footer, {
    expectedAyahCount: 1,
    expectedSurahCount: 1
  });
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].text, verse);
  assert.throws(() => parseTanzilText('# COPYRIGHT NOTICE\n1|1|' + verse, {
    expectedAyahCount: 1,
    expectedSurahCount: 1
  }));
});

test('Tanzil metadata parser reads all 114 surahs and their original Arabic labels', () => {
  const xml = '<quran><suras>' + Array.from({ length: 114 }, (_, index) => {
    const number = index + 1;
    return '<sura index="' + number + '" ayas="' + (number === 1 ? 7 : 1) + '" name="سورة ' + number + '" tname="Surah ' + number + '" ename="Chapter ' + number + '" type="Meccan" order="' + number + '" rukus="1" />';
  }).join('') + '</suras></quran>';
  const parsed = parseTanzilMetadata(xml);
  assert.equal(parsed.length, 114);
  assert.equal(parsed[0].nameArabic, 'سورة 1');
  assert.equal(parsed[0].ayahCount, 7);
  assert.equal(parsed[113].number, 114);
  assert.equal(parsed[113].nameEnglish, 'Chapter 114');
});
