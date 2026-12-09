import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';

test('public catalog HTTP responses hide unverified author identities', {
  skip: !process.env.DATABASE_URL && 'requires the isolated PostgreSQL test database',
}, async () => {
  // The API is imported only after selecting test mode so it does not start
  // production-only background jobs.
  process.env.NODE_ENV = 'test';
  const { app, pool } = await import('../server/src/index.js');
  assert.ok(pool, 'DATABASE_URL must configure the test database');

  const marker = `author-visibility-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const verifiedName = `Verified ${marker}`;
  const unverifiedName = `Unverified ${marker}`;
  const verifiedAlias = `Verified Alias ${marker}`;
  const unverifiedAlias = `Unverified Alias ${marker}`;
  let verifiedAuthorId;
  let unverifiedAuthorId;
  let workId;
  let catalogSourceId;
  let createdCatalogSource = false;
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const getJson = async (path) => {
    const response = await fetch(baseUrl + path);
    return { status: response.status, body: await response.json() };
  };

  try {
    const verified = await pool.query(
      "INSERT INTO qayyum.authors(canonical_name, identity_status, biography) VALUES($1, 'verified', 'integration fixture') RETURNING id",
      [verifiedName],
    );
    verifiedAuthorId = verified.rows[0].id;

    const unverified = await pool.query(
      "INSERT INTO qayyum.authors(canonical_name, identity_status, biography) VALUES($1, 'unverified', 'integration fixture') RETURNING id",
      [unverifiedName],
    );
    unverifiedAuthorId = unverified.rows[0].id;

    await pool.query(
      'INSERT INTO qayyum.author_names(author_id, name) VALUES($1, $2), ($3, $4)',
      [verifiedAuthorId, verifiedAlias, unverifiedAuthorId, unverifiedAlias],
    );

    const work = await pool.query(
      "INSERT INTO qayyum.works(canonical_title, language_code, publication_status) VALUES($1, 'ar', 'approved') RETURNING id",
      [`Public work ${marker}`],
    );
    workId = work.rows[0].id;

    await pool.query(
      "INSERT INTO qayyum.work_authors(work_id, author_id, contribution) VALUES($1, $2, 'author'), ($1, $3, 'author')",
      [workId, verifiedAuthorId, unverifiedAuthorId],
    );


    const sourceCode = `TGTEST${Date.now()}`;
    const sourceInsert = await pool.query(
      "INSERT INTO qayyum.catalog_sources(source_code, source_name, base_url) VALUES($1, 'Telegram integration fixture', 'https://telegram.org/') ON CONFLICT(source_code) DO NOTHING RETURNING id",
      [sourceCode],
    );
    createdCatalogSource = sourceInsert.rowCount === 1;
    const sourceRow = createdCatalogSource
      ? sourceInsert.rows[0]
      : (await pool.query('SELECT id FROM qayyum.catalog_sources WHERE source_code=$1', [sourceCode])).rows[0];
    catalogSourceId = sourceRow.id;
    await pool.query(
      "INSERT INTO qayyum.work_provenance(work_id, catalog_source_id, source_record_id, source_record_url, source_snapshot) VALUES($1,$2,$3,$4,$5::jsonb)",
      [workId, catalogSourceId, `telegram-test:${marker}`, 'https://t.me/fixture_channel/1', JSON.stringify({source_platform:'telegram'})],
    );

    const authorSearch = await getJson(
      `/api/catalog/authors?q=${encodeURIComponent(marker)}`,
    );
    assert.equal(authorSearch.status, 200);
    assert.deepEqual(
      authorSearch.body.items.map((item) => item.canonical_name),
      [verifiedName],
    );
    assert.ok(!JSON.stringify(authorSearch.body).includes(unverifiedAlias));

    const verifiedDetail = await getJson(
      `/api/catalog/authors/${verifiedAuthorId}`,
    );
    assert.equal(verifiedDetail.status, 200);
    assert.equal(verifiedDetail.body.author.identity_status, 'verified');

    const unverifiedDetail = await getJson(
      `/api/catalog/authors/${unverifiedAuthorId}`,
    );
    assert.equal(unverifiedDetail.status, 404);
    assert.equal(unverifiedDetail.body.error, 'author_not_found');

    const workSearch = await getJson(
      `/api/catalog/works?q=${encodeURIComponent(marker)}`,
    );
    assert.equal(workSearch.status, 200);
    assert.equal(workSearch.body.items.length, 1);
    assert.deepEqual(workSearch.body.items[0].authors, [verifiedName]);

    const hiddenAuthorFilter = await getJson(
      `/api/catalog/works?author=${encodeURIComponent(unverifiedName)}`,
    );
    assert.equal(hiddenAuthorFilter.status, 200);
    assert.equal(hiddenAuthorFilter.body.items.length, 0);

    const verifiedAuthorFilter = await getJson(
      `/api/catalog/works?author=${encodeURIComponent(verifiedName)}`,
    );
    assert.equal(verifiedAuthorFilter.status, 200);
    assert.equal(verifiedAuthorFilter.body.items.length, 1);

    const workDetail = await getJson(`/api/catalog/works/${workId}`);
    assert.equal(workDetail.status, 200);
    assert.deepEqual(workDetail.body.work.authors, [verifiedName]);
    assert.ok(!JSON.stringify(workDetail.body).includes(unverifiedName));
    const sourceAttribution = workDetail.body.work.source_attribution;
    assert.ok(sourceAttribution, 'public work response includes a source attribution object');
    assert.equal(sourceAttribution.source, null);
    assert.equal(sourceAttribution.url, null);
    assert.ok(!JSON.stringify(sourceAttribution).includes('Telegram'));
    assert.ok(!JSON.stringify(sourceAttribution).includes('t.me'));

    const stats = await getJson('/api/quality/summary');
    assert.equal(stats.status, 200);
    for (const key of ['total','published','verified_authors','approved_editions','available_files','approved_audio','approved_articles']) {
      assert.ok(Number.isSafeInteger(Number(stats.body.summary[key])) && Number(stats.body.summary[key]) >= 0, 'invalid public statistic: ' + key);
    }
    assert.ok(Number(stats.body.summary.published) >= 1);
    assert.ok(Number(stats.body.summary.verified_authors) >= 1);

  } finally {
    if (workId) {
      await pool.query('DELETE FROM qayyum.works WHERE id = $1', [workId]);
    }
    if (verifiedAuthorId || unverifiedAuthorId) {
      await pool.query(
        'DELETE FROM qayyum.authors WHERE id = ANY($1::uuid[])',
        [[verifiedAuthorId, unverifiedAuthorId].filter(Boolean)],
      );
    }
    if (createdCatalogSource && catalogSourceId) {
      await pool.query('DELETE FROM qayyum.catalog_sources WHERE id=$1', [catalogSourceId]);
    }
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    await pool.end();
  }
});
