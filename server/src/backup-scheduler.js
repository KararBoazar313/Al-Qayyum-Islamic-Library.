import crypto from 'node:crypto';
import { createEncryptedPostgresDump, backupKey } from './backup-service.js';

const LOCK_ID = '4815162342';
const CHECK_INTERVAL_MS = 5 * 60 * 1000;
const RETRY_DELAY_MS = 6 * 60 * 60 * 1000;
const STALE_RUN_MS = 2 * 60 * 60 * 1000;

function addCadence(date, cadence) {
  const next = new Date(date);
  if (cadence === 'daily') next.setUTCDate(next.getUTCDate() + 1);
  else if (cadence === 'weekly') next.setUTCDate(next.getUTCDate() + 7);
  else if (cadence === 'monthly') {
    const day = next.getUTCDate();
    next.setUTCDate(1);
    next.setUTCMonth(next.getUTCMonth() + 1);
    const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
    next.setUTCDate(Math.min(day, lastDay));
  }
  return next;
}

export function isBackupDue(now, lastCompletedAt, cadence) {
  if (!['daily', 'weekly', 'monthly'].includes(cadence)) return false;
  if (!lastCompletedAt) return true;
  return now.getTime() >= addCadence(new Date(lastCompletedAt), cadence).getTime();
}

async function createScheduledBackup({ pool, objectStorage, policy }) {
  const run = await pool.query(
    "INSERT INTO qayyum.backup_runs(policy_id,status,encrypted,result_note) VALUES($1,'running',true,'بدأت النسخة الاحتياطية المجدولة') RETURNING id",
    [policy.id]
  );
  const id = run.rows[0].id;
  let objectKey = null;
  try {
    const payload = await createEncryptedPostgresDump();
    objectKey = crypto.randomUUID();
    await objectStorage.put(objectKey, payload, 'application/vnd.qayyum.encrypted-postgres-backup');
    const checksum = crypto.createHash('sha256').update(payload).digest('hex');
    await pool.query(
      "UPDATE qayyum.backup_runs SET status='succeeded',completed_at=now(),storage_object_key=$2,checksum_sha256=$3,byte_size=$4,result_note='اكتملت النسخة المجدولة المشفرة' WHERE id=$1",
      [id, objectKey, checksum, payload.length]
    );

    const stale = await pool.query(
      "SELECT id,storage_object_key FROM qayyum.backup_runs WHERE policy_id=$1 AND status='succeeded' ORDER BY completed_at DESC OFFSET $2",
      [policy.id, policy.retention_count]
    );
    for (const item of stale.rows) {
      try {
        if (item.storage_object_key) await objectStorage.delete(item.storage_object_key);
        await pool.query('DELETE FROM qayyum.backup_runs WHERE id=$1', [item.id]);
      } catch (error) {
        console.error('[BACKUP_RETENTION_ERROR]', String(error.message || error).slice(0, 500));
      }
    }
    console.log('[BACKUP_SCHEDULED_SUCCESS]', JSON.stringify({ policyId: policy.id, runId: id, byteSize: payload.length }));
  } catch (error) {
    if (objectKey) await objectStorage.delete(objectKey).catch(() => {});
    await pool.query(
      "UPDATE qayyum.backup_runs SET status='failed',completed_at=now(),result_note=$2 WHERE id=$1",
      [id, String(error.message || 'scheduled_backup_failed').slice(0, 1500)]
    ).catch(() => {});
    console.error('[BACKUP_SCHEDULED_FAILED]', JSON.stringify({ policyId: policy.id, runId: id, message: String(error.message || error).slice(0, 500) }));
  }
}

export function startBackupScheduler({ pool, objectStorage, enabled = process.env.BACKUP_SCHEDULER_ENABLED }) {
  if (enabled === 'false') return null;
  if (!process.env.DATABASE_URL || objectStorage?.mode === 'local' || !process.env.BACKUP_ENCRYPTION_KEY) {
    console.warn('[BACKUP_SCHEDULER_DISABLED] Durable database, private object storage, and BACKUP_ENCRYPTION_KEY are required.');
    return null;
  }
  try { backupKey(); } catch (error) {
    console.error('[BACKUP_SCHEDULER_DISABLED]', error.message);
    return null;
  }

  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    let client;
    let locked = false;
    try {
      client = await pool.connect();
      const lock = await client.query('SELECT pg_try_advisory_lock($1::bigint) AS locked', [LOCK_ID]);
      locked = lock.rows[0]?.locked === true;
      if (!locked) return;

      const policies = await client.query(
        "SELECT id,cadence,retention_count FROM qayyum.backup_policies WHERE enabled=true AND encryption_required=true AND cadence IN ('daily','weekly','monthly') ORDER BY id"
      );
      const now = new Date();
      for (const policy of policies.rows) {
        const latest = await client.query(
          'SELECT started_at,completed_at,status FROM qayyum.backup_runs WHERE policy_id=$1 ORDER BY started_at DESC LIMIT 1',
          [policy.id]
        );
        const last = latest.rows[0];
        if (last?.status === 'running') {
          if (now.getTime() - new Date(last.started_at).getTime() < STALE_RUN_MS) continue;
          await client.query(
            "UPDATE qayyum.backup_runs SET status='failed',completed_at=now(),result_note='انتهت مهلة التنفيذ؛ أُغلق التشغيل العالق بواسطة المجدول' WHERE policy_id=$1 AND status='running' AND started_at=$2",
            [policy.id, last.started_at]
          );
        } else if (last?.status === 'failed') {
          if (now.getTime() - new Date(last.started_at).getTime() < RETRY_DELAY_MS) continue;
        } else if (!isBackupDue(now, last?.completed_at, policy.cadence)) {
          continue;
        }
        await createScheduledBackup({ pool: client, objectStorage, policy });
      }
    } catch (error) {
      console.error('[BACKUP_SCHEDULER_ERROR]', String(error.message || error).slice(0, 1000));
    } finally {
      if (client && locked) await client.query('SELECT pg_advisory_unlock($1::bigint)', [LOCK_ID]).catch(() => {});
      client?.release();
      running = false;
    }
  };

  const timer = setInterval(tick, CHECK_INTERVAL_MS);
  timer.unref?.();
  void tick();
  return { stop: () => clearInterval(timer), tick };
}
