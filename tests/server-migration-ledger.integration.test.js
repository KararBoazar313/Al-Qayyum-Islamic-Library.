import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const require=createRequire(new URL('../server/package.json',import.meta.url));
const {Pool}=require('pg');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');

test('migration runner refuses a legacy 012 ledger entry without changing the old schema',{skip:!process.env.DATABASE_URL},async()=>{
  assert.ok(process.env.DATABASE_URL,'DATABASE_URL must point to a disposable local PostgreSQL test database');
  const sourceUrl=new URL(process.env.DATABASE_URL);
  assert.ok(['localhost','127.0.0.1'].includes(sourceUrl.hostname),'integration test is restricted to local PostgreSQL');
  const adminUrl=new URL(sourceUrl);
  adminUrl.pathname='/postgres';
  const admin=new Pool({connectionString:adminUrl.toString(),max:1});
  const databaseName='qayyum_legacy_test';
  let pool;
  const migrationsDir=await fs.mkdtemp(path.join(os.tmpdir(),'qayyum-legacy-migrations-'));
  try{
    await fs.copyFile(
      path.join(root,'database/012_manuscript_registry.sql'),
      path.join(migrationsDir,'012_manuscript_registry.sql')
    );
    await admin.query(`DROP DATABASE IF EXISTS ${databaseName} WITH (FORCE)`);
    await admin.query(`CREATE DATABASE ${databaseName}`);

    const testUrl=new URL(sourceUrl);
    testUrl.pathname='/'+databaseName;
    pool=new Pool({connectionString:testUrl.toString(),max:1});
    await pool.query('CREATE SCHEMA qayyum');
    await pool.query(`CREATE TABLE qayyum.schema_migrations(
      version text PRIMARY KEY,
      filename text NOT NULL,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`);
    await pool.query(
      'INSERT INTO qayyum.schema_migrations(version,filename) VALUES($1,$2)',
      ['012','012_manuscript_collation.sql']
    );
    // Model the distinct table shape created by the legacy collation migration.
    await pool.query(`CREATE TABLE qayyum.manuscript_witnesses(
      id uuid PRIMARY KEY,
      project_id uuid NOT NULL,
      repository varchar(300) NOT NULL DEFAULT '',
      shelfmark varchar(300) NOT NULL
    )`);

    const result=spawnSync(process.execPath,[path.join(root,'server/scripts/migrate.js')],{
      cwd:root,
      encoding:'utf8',
      env:{
        ...process.env,
        DATABASE_URL:testUrl.toString(),
        QAYYUM_MIGRATIONS_DIR:migrationsDir
      },
      timeout:30000
    });
    const output=(result.stdout||'')+'\n'+(result.stderr||'');
    assert.notEqual(result.status,0,'runner must stop on a filename mismatch');
    assert.match(
      output,
      /Migration version 012 is recorded as 012_manuscript_collation\.sql; refusing to skip 012_manuscript_registry\.sql/
    );

    const ledger=await pool.query(
      'SELECT filename FROM qayyum.schema_migrations WHERE version=$1',
      ['012']
    );
    assert.equal(ledger.rows[0]?.filename,'012_manuscript_collation.sql');

    const columns=await pool.query(`SELECT column_name
      FROM information_schema.columns
      WHERE table_schema='qayyum' AND table_name='manuscript_witnesses'`);
    const names=new Set(columns.rows.map(row=>row.column_name));
    assert.ok(names.has('project_id'),'legacy table must remain unchanged');
    assert.ok(!names.has('title'),'current registry migration must not be partially applied');
  }finally{
    if(pool){
      await pool.query('DROP SCHEMA IF EXISTS qayyum CASCADE').catch(()=>{});
      await pool.end();
    }
    await admin.query(`DROP DATABASE IF EXISTS ${databaseName} WITH (FORCE)`).catch(()=>{});
    await admin.end();
    await fs.rm(migrationsDir,{recursive:true,force:true});
  }
});
