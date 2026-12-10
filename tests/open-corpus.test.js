import test from 'node:test';
import assert from 'node:assert/strict';
import { isHindawiTextReadable } from '../server/src/open-corpus.js';

test('allows an Arabic translation only when its translation is explicitly covered', () => {
  assert.equal(isHindawiTextReadable({
    original_text_status: 'public-domain',
    translation_covered: true,
    credits: [{ role: 'translator', name: 'مترجم معاصر', death_year: null }]
  }), true);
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
