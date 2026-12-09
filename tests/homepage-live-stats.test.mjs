import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');

test('homepage statistics have stable accessible targets for live catalog counts', () => {
  for (const id of [
    'homeStatWorks',
    'homeStatAuthors',
    'homeStatEditions',
    'homeStatFiles',
    'homeStatAudio',
    'homeStatArticles'
  ]) {
    assert.match(html, new RegExp('id="' + id + '"'));
    assert.match(app, new RegExp(id + ':'));
  }
  assert.match(html, /aria-live="polite"/);
});

test('homepage loads only live API metrics and never substitutes estimated counts', () => {
  assert.match(app, /async function loadHomeStatistics\(\)/);
  assert.match(app, /apiRequest\('\/api\/quality\/summary'\)/);
  assert.match(app, /Number\.isSafeInteger\(value\)&&value>=0/);
  assert.match(app, /لم نعرض أرقاماً تقديرية/);
  assert.match(app, /loadHomeStatistics\(\)/);
});

test('public catalog wording separates metadata records from approved digital copies', () => {
  assert.match(app, /وجود سجل كتاب لا يعني بالضرورة وجود طبعة رقمية/);
  assert.match(app, /لا توجد طبعة رقمية معتمدة/);
  assert.match(app, /سجل ببليوغرافي منشور/);
});

test('owner catalog import review UI supports loading additional pages of a large batch', () => {
  const ui = fs.readFileSync(new URL('../catalog-review.js', import.meta.url), 'utf8');
  assert.match(ui, /limit:'100',offset:String\(offset\)/);
  assert.match(ui, /import-records-more/);
  assert.match(ui, /data-next-offset/);
  assert.match(ui, /data\.hasMore/);
  assert.match(ui, /insertAdjacentHTML\('beforeend'/);
});
