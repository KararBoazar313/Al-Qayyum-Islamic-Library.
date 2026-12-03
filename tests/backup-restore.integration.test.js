import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createEncryptedPostgresDump, decryptBackup, verifyPostgresCustomDump } from '../server/src/backup-service.js';

function databaseEnv(connectionString) {
  const url = new URL(connectionString);
  return {
    ...process.env,
    PGHOST: url.hostname,
    PGPORT: url.port || '5432',
    PGDATABASE: decodeURIComponent(url.pathname.replace(/^\//, '')),
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGSSLMODE: url.searchParams.get('sslmode') === 'disable' ? 'disable' : 'require'
  };
}

function run(command, args, env) {
  const result = spawnSync(command, args, { env, encoding: 'utf8' });
  assert.equal(result.status, 0, `${command} ${args.join(' ')} failed: ${result.stderr || result.error || ''}`);
  return result.stdout.trim();
}

test('encrypted PostgreSQL backup can be decrypted, listed and restored into a separate test database', { skip: !process.env.DATABASE_URL || process.env.RUN_BACKUP_RESTORE_INTEGRATION !== 'true' }, async () => {
  const sourceUrl = process.env.DATABASE_URL;
  assert.ok(sourceUrl, 'DATABASE_URL must point to an isolated CI database');
  assert.ok(process.env.BACKUP_ENCRYPTION_KEY, 'test encryption key is required');
  const source = new URL(sourceUrl);
  const target = new URL(sourceUrl);
  target.pathname = '/qayyum_restore_target';
  const env = databaseEnv(sourceUrl);
  run('createdb', ['--maintenance-db=postgres', 'qayyum_backup_source'], env);
  run('createdb', ['--maintenance-db=postgres', 'qayyum_restore_target'], env);
  assert.equal(decodeURIComponent(source.pathname.replace(/^\//, '')), 'qayyum_backup_source');

  run('psql', ['--no-psqlrc', '--set', 'ON_ERROR_STOP=1', '--dbname', sourceUrl, '--command',
    "CREATE TABLE public.backup_restore_probe (id integer PRIMARY KEY, label text NOT NULL); INSERT INTO public.backup_restore_probe VALUES (1, 'qayyum-roundtrip'), (2, 'verified-data');"
  ], env);

  const encrypted = await createEncryptedPostgresDump();
  const checksumBefore = crypto.createHash('sha256').update(encrypted).digest('hex');
  const decrypted = decryptBackup(encrypted);
  const listing = await verifyPostgresCustomDump(decrypted);
  assert.ok(listing.entryCount > 0, 'pg_restore --list must report archive entries');

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'qayyum-backup-'));
  const dumpPath = path.join(tempDir, 'backup.dump');
  try {
    await fs.writeFile(dumpPath, decrypted, { mode: 0o600 });
    run('pg_restore', ['--no-owner', '--no-acl', '--dbname', target.toString(), dumpPath], env);
    const restored = run('psql', ['--no-psqlrc', '--tuples-only', '--no-align', '--set', 'ON_ERROR_STOP=1',
      '--dbname', target.toString(), '--command',
      "SELECT string_agg(id::text || ':' || label, ',' ORDER BY id) FROM public.backup_restore_probe;"
    ], env);
    assert.equal(restored, '1:qayyum-roundtrip,2:verified-data');
    const checksumAfter = crypto.createHash('sha256').update(encrypted).digest('hex');
    assert.equal(checksumAfter, checksumBefore);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
});
