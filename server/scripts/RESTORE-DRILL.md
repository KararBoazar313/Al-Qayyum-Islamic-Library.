# Isolated backup restore drill

This is a one-off operational script for validating the application schema backup against the dedicated Supabase test project. It is intentionally **not** an HTTP endpoint and must never be exposed to the public API.

## Scope and safeguards

- Restores only the `qayyum` schema, not Supabase-managed schemas such as `auth` or `storage`.
- Hard-pins the destination to project ref `nhgwdjvwovjvjjerutzg` and host `db.nhgwdjvwovjvjjerutzg.supabase.co`.
- Refuses to run unless the target `qayyum` schema has no tables, views, materialized views, sequences, or foreign tables.
- Refuses production as a destination.
- Reads the encrypted backup using the configured private object-storage provider, verifies SHA-256 and stored byte size, decrypts it, validates the PostgreSQL custom archive, then restores with `--single-transaction`, `--no-owner`, and `--no-acl`.
- Writes only a compact summary to stdout; connection strings, credentials, dump bytes, and encryption keys are never printed.
- Removes the temporary plaintext dump on exit.

## Required environment

Run from the server package/runtime where the existing production backup dependencies and private-storage provider are available. Provide these variables through a secure one-off job environment, never in source control or chat:

- `DATABASE_URL`: source production database connection string (read-only use by this script).
- `BACKUP_ENCRYPTION_KEY`: existing 32-byte backup key.
- Existing private storage configuration: `RAPIDFILE_SECRET_KEY` or the complete S3 variable set used by the backup service.
- `RESTORE_TARGET_PROJECT_REF=nhgwdjvwovjvjjerutzg`.
- `RESTORE_TARGET_DATABASE_URL`: direct connection string for the dedicated test project's database.
- `RESTORE_BACKUP_RUN_ID`: exact successful backup run UUID to restore.
- TLS certificate verification is enabled for both connections. If your environment uses a private CA, provide `SUPABASE_CA_CERT` for the source and `RESTORE_TARGET_CA_CERT` for the test target. The `pg_restore` subprocess uses `PGSSLMODE=verify-full` by default; only set `PGSSLROOTCERT` to a trusted CA file path when needed.

Do not copy secret values into command history, pull requests, logs, or messages. Set them in the secure environment's variable manager.

## Run

From the repository root:

```sh
node server/scripts/restore-backup-to-test.js
```

A successful run emits a JSON summary with `scope=qayyum_schema_only`, verified checksum, archive entry count, restored table/row totals, and migration-ledger count. A non-zero exit means the drill did not pass.

## Important

This is a schema-scoped application-data restore drill, not a full Supabase project clone. It does not modify production. The script must be reviewed and tested in an isolated one-off runtime before use. Do not merge this pull request into the Railway production-tracked branch until a separate, explicitly approved execution plan is in place; merging that branch triggers production deployment and its pre-deploy migration command.
