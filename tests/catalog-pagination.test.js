import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../catalog-review.js', import.meta.url), 'utf8');
const start = source.indexOf('  async function fetchAllBatches(pageSize = 100) {');
const end = source.indexOf('  async function loadBatches(host) {', start);
assert.ok(start >= 0 && end > start, 'pagination function must remain available for testing');
const functionSource = source.slice(start, end);
const createFetcher = vm.runInNewContext(
  '(apiRequest) => { ' + functionSource + '; return fetchAllBatches; }',
  { Set, Number, String, Array }
);

test('fetches every catalog batch across multiple pages', async () => {
  const all = Array.from({ length: 205 }, (_, i) => ({ id: 'batch-' + (i + 1) }));
  const offsets = [];
  const fetchAllBatches = createFetcher(async path => {
    const url = new URL(path, 'https://example.test');
    const offset = Number(url.searchParams.get('offset'));
    const limit = Number(url.searchParams.get('limit'));
    offsets.push(offset);
    const items = all.slice(offset, offset + limit);
    return { items, hasMore: offset + items.length < all.length, nextOffset: offset + items.length };
  });
  const result = await fetchAllBatches(100);
  assert.equal(result.items.length, 205);
  assert.deepEqual(Array.from(result.items, item => item.id), all.map(item => item.id));
  assert.deepEqual(offsets, [0, 100, 200]);
  assert.equal(result.truncated, false);
});

test('deduplicates repeated records while continuing to later pages', async () => {
  const pages = [
    { items: Array.from({ length: 100 }, (_, i) => ({ id: 'b' + i })), hasMore: true, nextOffset: 100 },
    { items: [{ id: 'b99' }, { id: 'b100' }, { id: 'b101' }], hasMore: false, nextOffset: 103 }
  ];
  let calls = 0;
  const fetchAllBatches = createFetcher(async () => pages[calls++]);
  const result = await fetchAllBatches(100);
  assert.equal(calls, 2);
  assert.equal(result.items.length, 102);
  assert.equal(new Set(result.items.map(item => item.id)).size, 102);
  assert.equal(result.truncated, false);
});

test('stops and marks the result truncated when the server repeats its offset', async () => {
  let calls = 0;
  const fetchAllBatches = createFetcher(async () => {
    calls++;
    return { items: Array.from({ length: 100 }, (_, i) => ({ id: 'b' + i })), hasMore: true, nextOffset: 0 };
  });
  const result = await fetchAllBatches(100);
  assert.equal(calls, 1);
  assert.equal(result.items.length, 100);
  assert.equal(result.truncated, true);
});

test('stops rather than looping when a legacy API ignores offset', async () => {
  let calls = 0;
  const repeated = Array.from({ length: 100 }, (_, i) => ({ id: 'b' + i }));
  const fetchAllBatches = createFetcher(async () => {
    calls++;
    return { items: repeated, hasMore: true };
  });
  const result = await fetchAllBatches(100);
  assert.equal(calls, 2);
  assert.equal(result.items.length, 100);
  assert.equal(result.truncated, true);
});
