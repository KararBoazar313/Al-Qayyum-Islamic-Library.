import test from 'node:test';
import assert from 'node:assert/strict';
import { isBackupDue } from '../server/src/backup-scheduler.js';

test('scheduled backup cadence handles daily and weekly intervals', () => {
  const now = new Date('2026-11-29T12:00:00.000Z');
  assert.equal(isBackupDue(now, '2026-11-28T11:59:59.000Z', 'daily'), true);
  assert.equal(isBackupDue(now, '2026-11-28T12:00:01.000Z', 'daily'), false);
  assert.equal(isBackupDue(now, '2026-11-22T12:00:00.000Z', 'weekly'), true);
  assert.equal(isBackupDue(now, '2026-11-22T12:00:01.000Z', 'weekly'), false);
});

test('monthly cadence clamps dates to the final day of shorter months', () => {
  assert.equal(isBackupDue(new Date('2026-02-28T00:00:00Z'), '2026-01-31T00:00:00Z', 'monthly'), true);
  assert.equal(isBackupDue(new Date('2026-02-27T23:59:59Z'), '2026-01-31T00:00:00Z', 'monthly'), false);
});

test('manual and unknown cadences are never auto-scheduled', () => {
  assert.equal(isBackupDue(new Date(), null, 'manual'), false);
  assert.equal(isBackupDue(new Date(), null, 'hourly'), false);
  assert.equal(isBackupDue(new Date(), null, 'daily'), true);
});

test('scheduler remains off when explicitly disabled', async () => {
  const { startBackupScheduler } = await import('../server/src/backup-scheduler.js');
  const scheduler = startBackupScheduler({ pool: {}, objectStorage: { mode: 'rapidfile' }, enabled: 'false' });
  assert.equal(scheduler, null);
});

test('scheduler remains off when durable private storage is not configured', async () => {
  const { startBackupScheduler } = await import('../server/src/backup-scheduler.js');
  const previous = {
    databaseUrl: process.env.DATABASE_URL,
    encryptionKey: process.env.BACKUP_ENCRYPTION_KEY
  };
  delete process.env.DATABASE_URL;
  delete process.env.BACKUP_ENCRYPTION_KEY;
  try {
    assert.equal(startBackupScheduler({ pool: {}, objectStorage: { mode: 'local' } }), null);
  } finally {
    if (previous.databaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previous.databaseUrl;
    if (previous.encryptionKey === undefined) delete process.env.BACKUP_ENCRYPTION_KEY;
    else process.env.BACKUP_ENCRYPTION_KEY = previous.encryptionKey;
  }
});

test('scheduler fails closed for an unknown storage provider', async () => {
  const { startBackupScheduler } = await import('../server/src/backup-scheduler.js');
  const previous = {
    databaseUrl: process.env.DATABASE_URL,
    encryptionKey: process.env.BACKUP_ENCRYPTION_KEY
  };
  process.env.DATABASE_URL = 'postgres://test:test@127.0.0.1:5432/test';
  process.env.BACKUP_ENCRYPTION_KEY = Buffer.alloc(32, 1).toString('base64');
  try {
    assert.equal(startBackupScheduler({ pool: {}, objectStorage: { mode: 'unknown' } }), null);
  } finally {
    if (previous.databaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previous.databaseUrl;
    if (previous.encryptionKey === undefined) delete process.env.BACKUP_ENCRYPTION_KEY;
    else process.env.BACKUP_ENCRYPTION_KEY = previous.encryptionKey;
  }
});
