import test from 'node:test';
import assert from 'node:assert/strict';
import { encryptBackup, decryptBackup } from '../server/src/backup-service.js';

test('encrypted backup round-trip preserves bytes and rejects tampering', () => {
  const key = Buffer.alloc(32, 7);
  const source = Buffer.from('qayyum backup test payload');
  const encrypted = encryptBackup(source, key);
  assert.notDeepEqual(encrypted, source);
  assert.deepEqual(decryptBackup(encrypted, key), source);
  const tampered = Buffer.from(encrypted);
  tampered[tampered.length - 1] ^= 1;
  assert.throws(() => decryptBackup(tampered, key));
});

test('encrypted backup rejects unknown formats', () => {
  assert.throws(() => decryptBackup(Buffer.from('not-a-backup'), Buffer.alloc(32)));
});


test('backup verification rejects invalid PostgreSQL dump inputs before invoking pg_restore', async () => {
 const { verifyPostgresCustomDump } = await import('../server/src/backup-service.js');
 await assert.rejects(() => verifyPostgresCustomDump('not-a-buffer'), /invalid_postgres_dump/);
 await assert.rejects(() => verifyPostgresCustomDump(Buffer.from('x')), /invalid_postgres_dump/);
});
