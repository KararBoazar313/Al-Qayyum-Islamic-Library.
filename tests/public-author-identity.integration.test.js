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
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    await pool.end();
  }
});
