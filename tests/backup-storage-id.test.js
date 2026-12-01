import test from 'node:test';
import assert from 'node:assert/strict';
import { storeEncryptedBackup } from '../server/src/backup-service.js';

test('stores the provider canonical ID rather than the requested upload name', async () => {
  const providerId = 'rapidfile_object_123456';
  let received;
  const storage = { async put(key, payload, type) { received = { key, payload, type }; return providerId; } };
  const payload = Buffer.from('encrypted backup');
  const result = await storeEncryptedBackup(storage, 'requested-uuid', payload);
  assert.equal(received.key, 'requested-uuid');
  assert.equal(received.payload, payload);
  assert.equal(result, providerId);
});

test('rejects storage providers that do not return a usable object ID', async () => {
  await assert.rejects(() => storeEncryptedBackup({ async put() { return null; } }, 'requested-uuid', Buffer.from('x')), /backup_storage_did_not_return_object_id/);
});

test('propagates provider upload failures without masking them', async () => {
  const providerError = new Error('provider_unavailable');
  await assert.rejects(
    () => storeEncryptedBackup({ async put() { throw providerError; } }, 'requested-uuid', Buffer.from('x')),
    error => error === providerError
  );
});

test('rejects empty and non-string canonical provider IDs', async () => {
  for (const invalidId of ['', 123, undefined]) {
    await assert.rejects(
      () => storeEncryptedBackup({ async put() { return invalidId; } }, 'requested-uuid', Buffer.from('x')),
      /backup_storage_did_not_return_object_id/
    );
  }
});


test('Rapidfile reads and deletes use the provider canonical ID returned by upload', async () => {
  const previousFetch = globalThis.fetch;
  const previousRapidfileKey = process.env.RAPIDFILE_SECRET_KEY;
  const s3Names = ['S3_ENDPOINT', 'S3_REGION', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'];
  const previousS3 = Object.fromEntries(s3Names.map(name => [name, process.env[name]]));
  const calls = [];
  process.env.RAPIDFILE_SECRET_KEY = 'test-only-rapidfile-secret';
  for (const name of s3Names) delete process.env[name];
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(input);
    calls.push({ url: url.toString(), method: init.method || 'GET' });
    if (init.method === 'PUT') {
      return new Response(JSON.stringify({ file: { id: 'rapidfile_object_123456', acl: 'private', status: 'ready' } }), { status: 200 });
    }
    if (url.pathname.endsWith('/signed-url')) {
      return new Response(JSON.stringify({ url: 'https://cdn.rapidfile.cc/private/test-download' }), { status: 200 });
    }
    if (url.hostname === 'cdn.rapidfile.cc') {
      return new Response('encrypted-backup-payload', { status: 200 });
    }
    if (init.method === 'DELETE') return new Response('{}', { status: 200 });
    throw new Error('unexpected_rapidfile_request');
  };

  try {
    const { createPrivateObjectStorage } = await import('../server/src/private-object-storage.js');
    const storage = createPrivateObjectStorage({ storageDir: '/tmp/qayyum-test-private-storage' });
    const requestedName = '11111111-1111-4111-8111-111111111111';
    const canonicalId = await storage.put(requestedName, Buffer.from('encrypted'), 'application/octet-stream');
    assert.equal(canonicalId, 'rapidfile_object_123456');

    const chunks = [];
    for await (const chunk of await storage.get(canonicalId)) chunks.push(chunk);
    assert.equal(Buffer.concat(chunks).toString('utf8'), 'encrypted-backup-payload');
    await storage.delete(canonicalId);

    assert.ok(calls.some(call => call.method === 'PUT' && new URL(call.url).searchParams.get('name') === requestedName));
    assert.ok(calls.some(call => call.method === 'POST' && call.url.includes('/v1/files/rapidfile_object_123456/signed-url')));
    assert.ok(calls.some(call => call.method === 'DELETE' && call.url.endsWith('/v1/files/rapidfile_object_123456')));
  } finally {
    globalThis.fetch = previousFetch;
    if (previousRapidfileKey === undefined) delete process.env.RAPIDFILE_SECRET_KEY;
    else process.env.RAPIDFILE_SECRET_KEY = previousRapidfileKey;
    for (const name of s3Names) {
      if (previousS3[name] === undefined) delete process.env[name];
      else process.env[name] = previousS3[name];
    }
  }
});
