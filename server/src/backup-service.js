import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const MAGIC = Buffer.from('QYB1');
const MAX_BACKUP_BYTES = Number(process.env.MAX_BACKUP_BYTES || 2 * 1024 * 1024 * 1024);

export function backupKey() {
  const raw = process.env.BACKUP_ENCRYPTION_KEY || '';
  let key;
  if (/^[a-f0-9]{64}$/i.test(raw)) key = Buffer.from(raw, 'hex');
  else {
    try { key = Buffer.from(raw, 'base64'); } catch { key = Buffer.alloc(0); }
  }
  if (key.length !== 32) throw Object.assign(new Error('backup_encryption_key_must_be_32_bytes'), { status: 503 });
  return key;
}

export function encryptBackup(plain, key = backupKey()) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), encrypted]);
}

export function decryptBackup(payload, key = backupKey()) {
  if (!Buffer.isBuffer(payload) || payload.length < 32 || !payload.subarray(0, 4).equals(MAGIC)) {
    throw Object.assign(new Error('invalid_backup_format'), { status: 400 });
  }
  const iv = payload.subarray(4, 16);
  const tag = payload.subarray(16, 32);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(payload.subarray(32)), decipher.final()]);
}

function databaseEnvironment() {
  if (!process.env.DATABASE_URL) throw Object.assign(new Error('database_url_missing'), { status: 503 });
  const url = new URL(process.env.DATABASE_URL);
  return {
    ...process.env,
    PGHOST: url.hostname,
    PGPORT: url.port || '5432',
    PGDATABASE: decodeURIComponent(url.pathname.replace(/^\//, '')),
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGSSLMODE: process.env.PGSSLMODE || (url.searchParams.get('sslmode') === 'disable' ? 'disable' : 'require')
  };
}

export async function createEncryptedPostgresDump() {
  const env = databaseEnvironment();
  const chunks = [];
  let size = 0;
  await new Promise((resolve, reject) => {
    const child = spawn(process.env.PG_DUMP_BIN || 'pg_dump', ['--format=custom', '--no-owner', '--no-acl'], {
      env, stdio: ['ignore', 'pipe', 'pipe']
    });
    const stderr = [];
    child.stdout.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BACKUP_BYTES) {
        child.kill('SIGKILL');
        reject(Object.assign(new Error('backup_size_limit_exceeded'), { status: 413 }));
        return;
      }
      chunks.push(chunk);
    });
    child.stderr.on('data', chunk => { if (Buffer.concat(stderr).length < 8192) stderr.push(chunk); });
    child.on('error', error => reject(Object.assign(error, { status: 503, message: error.code === 'ENOENT' ? 'pg_dump_not_installed' : error.message })));
    child.on('close', code => {
      if (code === 0) resolve();
      else reject(Object.assign(new Error('pg_dump_failed: ' + Buffer.concat(stderr).toString('utf8').slice(0, 1200)), { status: 502 }));
    });
  });
  const dump = Buffer.concat(chunks);
  if (!dump.length) throw Object.assign(new Error('empty_database_backup'), { status: 502 });
  return encryptBackup(dump);
}


export async function verifyPostgresCustomDump(dump) {
  if (!Buffer.isBuffer(dump) || dump.length < 5) throw Object.assign(new Error('invalid_postgres_dump'), { status: 400 });
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'qayyum-pg-restore-'));
  const dumpPath = path.join(tempDir, 'backup.dump');
  try {
    await fs.writeFile(dumpPath, dump, { mode: 0o600 });
    const chunks = [], errors = [];
    let outputBytes = 0;
    await new Promise((resolve, reject) => {
      const child = spawn(process.env.PG_RESTORE_BIN || 'pg_restore', ['--list', dumpPath], {
        env: databaseEnvironment(),
        stdio: ['ignore', 'pipe', 'pipe']
      });
      child.stdout.on('data', chunk => {
        outputBytes += chunk.length;
        if (outputBytes <= 65536) chunks.push(chunk);
      });
      child.stderr.on('data', chunk => {
        if (errors.reduce((n, part) => n + part.length, 0) < 8192) errors.push(chunk);
      });
      child.on('error', error => reject(Object.assign(error, {
        status: 503,
        message: error.code === 'ENOENT' ? 'pg_restore_not_installed' : error.message
      })));
      child.on('close', code => code === 0
        ? resolve()
        : reject(Object.assign(new Error('pg_restore_validation_failed: ' + Buffer.concat(errors).toString('utf8').slice(0, 1200)), { status: 422 })));
    });
    const listing = Buffer.concat(chunks).toString('utf8');
    if (!listing.includes('Dumped from database version') || !listing.includes('Dumped by pg_dump version')) {
      throw Object.assign(new Error('postgres_dump_header_missing'), { status: 422 });
    }
    return {
      entryCount: listing.split(String.fromCharCode(10)).filter(line => /^\\s*\\d+;/.test(line)).length
    };
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}


// Persist the provider's canonical object identifier. Some providers (for example Rapidfile)
// return an ID different from the requested upload name; reads and deletes must use that ID.
export async function storeEncryptedBackup(objectStorage, requestedKey, payload) {
  const storedKey = await objectStorage.put(requestedKey, payload, 'application/vnd.qayyum.encrypted-postgres-backup');
  if (typeof storedKey !== 'string' || !storedKey.trim()) {
    throw Object.assign(new Error('backup_storage_did_not_return_object_id'), { status: 502 });
  }
  return storedKey;
}
