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
