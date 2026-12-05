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
      count(*) FILTER (WHERE c.relrowsecurity)::int AS rls_enabled_relations,
      count(*) FILTER (WHERE c.relforcerowsecurity)::int AS rls_forced_relations
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'qayyum'
      AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
  `);

  const policies = await pool.query(`
    SELECT
      tablename,
      policyname,
      permissive,
      roles,
      cmd,
      qual,
      with_check
    FROM pg_policies
    WHERE schemaname = 'qayyum'
    ORDER BY tablename, policyname
  `);

  const grants = await pool.query(`
    SELECT
      grantee,
      privilege_type,
      count(*)::int AS relation_count,
      array_agg(table_name ORDER BY table_name) AS relations
    FROM information_schema.table_privileges
    WHERE table_schema = 'qayyum'
    GROUP BY grantee, privilege_type
    ORDER BY grantee, privilege_type
  `);

  const schemaAccess = await pool.query(`
    SELECT role_name,
      has_schema_privilege(to_regrole(role_name), 'qayyum', 'USAGE') AS has_usage,
      has_schema_privilege(to_regrole(role_name), 'qayyum', 'CREATE') AS has_create
    FROM (VALUES ('anon'), ('authenticated'), ('service_role'), ('postgres'))
      AS known_roles(role_name)
    WHERE to_regrole(role_name) IS NOT NULL
    ORDER BY role_name
  `);

  const roles = await pool.query(`
    SELECT
      rolname AS role_name,
      rolsuper AS is_superuser,
      rolbypassrls AS bypasses_rls,
      rolinherit AS inherits_roles,
      rolcanlogin AS can_login,
      pg_has_role(current_user, oid, 'MEMBER') AS current_role_is_member
    FROM pg_roles
    WHERE rolname IN ('anon', 'authenticated', 'service_role', 'postgres')
       OR rolname = current_user
    ORDER BY rolname
  `);

  const policySummary = await pool.query(`
    SELECT cmd, permissive, count(*)::int AS policy_count
    FROM pg_policies
    WHERE schemaname = 'qayyum'
    GROUP BY cmd, permissive
    ORDER BY cmd, permissive
  `);

  console.log(JSON.stringify({
    diagnostic: 'read_only_database_security_inspection',
    identity: identity.rows[0] || null,
    access: access.rows[0] || null,
    policy_summary: policySummary.rows,
    policies: policies.rows,
    table_grants: grants.rows,
    schema_access: schemaAccess.rows,
    relevant_roles: roles.rows,
    note: 'SELECT-only catalog inspection. No schema, table, role, grant, policy, or data changes were made.'
  }, null, 2));
} catch (error) {
  console.error('Database security inspection failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
