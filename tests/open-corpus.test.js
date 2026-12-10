import test from 'node:test';
import assert from 'node:assert/strict';
import { isHindawiTextReadable, isWikisourceTextReadable } from '../server/src/open-corpus.js';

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
