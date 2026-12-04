import 'dotenv/config';
import pg from 'pg';

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is required');
  process.exit(2);
}

const databaseUrl = new URL(process.env.DATABASE_URL);
for (const key of ['sslmode', 'sslrootcert', 'sslcert', 'sslkey']) {
  databaseUrl.searchParams.delete(key);
}

const pool = new pg.Pool({
  connectionString: databaseUrl.toString(),
  ssl: process.env.PGSSL === 'true'
    ? { ca: process.env.SUPABASE_CA_CERT || undefined, rejectUnauthorized: true }
    : undefined,
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 5000,
  max: 1
});

try {
  const identity = await pool.query(`
    SELECT
      current_user AS current_role,
      session_user AS session_role,
      current_setting('role') AS role_setting,
      r.rolsuper AS is_superuser,
      r.rolbypassrls AS bypasses_rls,
      r.rolinherit AS inherits_roles,
      r.rolcanlogin AS can_login,
      has_schema_privilege(current_user, 'qayyum', 'USAGE') AS has_qayyum_usage
    FROM pg_roles r
    WHERE r.rolname = current_user
  `);

  const access = await pool.query(`
    SELECT
      count(*)::int AS qayyum_relations,
      count(*) FILTER (
        WHERE has_table_privilege(current_user, c.oid, 'SELECT')
      )::int AS selectable_relations,
      count(*) FILTER (
        WHERE c.relrowsecurity
      )::int AS rls_enabled_relations,
      count(*) FILTER (
        WHERE c.relforcerowsecurity
      )::int AS rls_forced_relations
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'qayyum'
      AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
  `);

  console.log(JSON.stringify({
    diagnostic: 'read_only_database_role_inspection',
    identity: identity.rows[0] || null,
    access: access.rows[0] || null,
    note: 'No schema, table, role, grant, or data changes were made.'
  }, null, 2));
} catch (error) {
  console.error('Database role inspection failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
