import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import pg from 'pg';
import { createPrivateObjectStorage } from '../src/private-object-storage.js';
import { decryptBackup, verifyPostgresCustomDump } from '../src/backup-service.js';

const { Pool } = pg;
const EXPECTED_TARGET_REF = 'nhgwdjvwovjvjjerutzg';
const EXPECTED_TARGET_HOST = `db.${EXPECTED_TARGET_REF}.supabase.co`;
const MAX_BYTES = Number(process.env.MAX_BACKUP_BYTES || 2 * 1024 * 1024 * 1024);

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`missing_required_environment_variable:${name}`);
  return value;
}

function connectionParts(connectionString) {
  const url = new URL(connectionString);
  return {
    host: url.hostname,
    port: url.port || '5432',
    database: decodeURIComponent(url.pathname.replace(/^\//, '')),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password)
  };
}

function runPgRestore(dumpPath, target) {
  const env = {
    ...process.env,
    PGHOST: target.host,
    PGPORT: target.port,
    PGDATABASE: target.database,
    PGUSER: target.user,
    PGPASSWORD: target.password,
    PGSSLMODE: process.env.PGSSLMODE || 'verify-full',
    PGSSLROOTCERT: process.env.PGSSLROOTCERT || undefined
  };
  return new Promise((resolve, reject) => {
    const child = spawn(process.env.PG_RESTORE_BIN || 'pg_restore', [
      '--no-owner',
      '--no-acl',
      '--exit-on-error',
      '--single-transaction',
      '--schema=qayyum',
      '--dbname=' + target.database,
      dumpPath
    ], { env, stdio: ['ignore', 'ignore', 'pipe'] });
    const errors = [];
    let errorBytes = 0;
    child.stderr.on('data', chunk => {
      if (errorBytes < 8192) {
        errors.push(chunk.subarray(0, 8192 - errorBytes));
        errorBytes += chunk.length;
      }
    });
    child.on('error', error => reject(new Error(
      error.code === 'ENOENT' ? 'pg_restore_not_installed' : 'pg_restore_process_failed'
    )));
    child.on('close', code => {
      if (code === 0) return resolve();
      const safeError = Buffer.concat(errors).toString('utf8')
        .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, '[redacted-connection]')
        .slice(0, 1200);
      reject(new Error('pg_restore_failed:' + safeError));
    });
  });
}

async function main() {
  const targetRef = required('RESTORE_TARGET_PROJECT_REF');
  const targetUrl = required('RESTORE_TARGET_DATABASE_URL');
  const backupRunId = required('RESTORE_BACKUP_RUN_ID');

  if (targetRef !== EXPECTED_TARGET_REF) {
    throw new Error('restore_target_project_ref_mismatch');
  }

  const target = connectionParts(targetUrl);
  if (target.host !== EXPECTED_TARGET_HOST) {
    throw new Error('restore_target_host_mismatch');
  }
  if (!target.database || !target.user || !target.password) {
    throw new Error('restore_target_connection_incomplete');
  }

  const sourceUrl = required('DATABASE_URL');
  const source = connectionParts(sourceUrl);
  if (source.host === target.host || source.host.includes('sjuorbpbgurnumwdbbxz')) {
    throw new Error('production_restore_target_forbidden');
  }

  const pool = new Pool({
    connectionString: sourceUrl,
    ssl: { ca: process.env.SUPABASE_CA_CERT || undefined, rejectUnauthorized: true },
    connectionTimeoutMillis: 10000,
    max: 2
  });
  const targetPool = new Pool({
    connectionString: targetUrl,
    ssl: { ca: process.env.RESTORE_TARGET_CA_CERT || undefined, rejectUnauthorized: true },
    connectionTimeoutMillis: 10000,
    max: 1
  });
  const storage = createPrivateObjectStorage({
    storageDir: path.resolve(process.env.PRIVATE_STORAGE_DIR || './storage/private')
  });
  let tempDir;

  try {
    const backupResult = await pool.query(
      `SELECT storage_object_key, checksum_sha256, byte_size, encrypted, status
       FROM qayyum.backup_runs WHERE id = $1`,
      [backupRunId]
    );
    if (!backupResult.rowCount) throw new Error('backup_run_not_found');
    const backup = backupResult.rows[0];
    if (backup.status !== 'succeeded' || backup.encrypted !== true || !backup.storage_object_key) {
      throw new Error('backup_run_not_restorable');
    }
    if (!Number.isSafeInteger(Number(backup.byte_size)) ||
        Number(backup.byte_size) <= 0 || Number(backup.byte_size) > MAX_BYTES) {
      throw new Error('backup_size_out_of_bounds');
    }

    const chunks = [];
    let size = 0;
    for await (const chunk of await storage.get(backup.storage_object_key)) {
      size += chunk.length;
      if (size > MAX_BYTES) throw new Error('backup_size_limit_exceeded');
      chunks.push(chunk);
    }
    const encryptedPayload = Buffer.concat(chunks);
    const checksum = crypto.createHash('sha256').update(encryptedPayload).digest('hex');
    if (checksum !== backup.checksum_sha256 || size !== Number(backup.byte_size)) {
      throw new Error('backup_checksum_mismatch');
    }

    const dump = decryptBackup(encryptedPayload);
    const structure = await verifyPostgresCustomDump(dump);
    const existing = await targetPool.query(
      `SELECT count(*)::int AS object_count
       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'qayyum'
         AND c.relkind IN ('r','p','v','m','S','f')`
    );
    if (existing.rows[0].object_count !== 0) {
      throw new Error('restore_target_qayyum_schema_not_empty');
    }

    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'qayyum-restore-drill-'));
    const dumpPath = path.join(tempDir, 'verified.dump');
    await fs.writeFile(dumpPath, dump, { mode: 0o600, flag: 'wx' });
    await runPgRestore(dumpPath, target);

    const tables = await targetPool.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'qayyum' AND table_type = 'BASE TABLE'
       ORDER BY table_name`
    );
    if (!tables.rowCount) throw new Error('restore_completed_without_qayyum_tables');

    let totalRows = 0;
    for (const row of tables.rows) {
      const identifier = '"' + row.table_name.replace(/"/g, '""') + '"';
      const count = await targetPool.query(`SELECT count(*)::bigint AS n FROM qayyum.${identifier}`);
      totalRows += Number(count.rows[0].n);
    }

    const migrationLedger = tables.rows.some(row => row.table_name === 'schema_migrations')
      ? await targetPool.query('SELECT count(*)::int AS n FROM qayyum.schema_migrations')
      : { rows: [{ n: 0 }] };

    process.stdout.write(JSON.stringify({
      success: true,
      scope: 'qayyum_schema_only',
      targetProjectRef: EXPECTED_TARGET_REF,
      backupRunId,
      checksumVerified: true,
      decrypted: true,
      archiveEntries: structure.entryCount,
      restoredTables: tables.rowCount,
      restoredRows: totalRows,
      migrationLedgerEntries: migrationLedger.rows[0].n
    }) + '\n');
  } finally {
    if (tempDir) await fs.rm(tempDir, { recursive: true, force: true });
    await Promise.allSettled([pool.end(), targetPool.end()]);
  }
}

main().catch(error => {
  process.stderr.write(JSON.stringify({
    success: false,
    error: String(error.message || 'restore_drill_failed').slice(0, 1500)
  }) + '\n');
  process.exitCode = 1;
});
