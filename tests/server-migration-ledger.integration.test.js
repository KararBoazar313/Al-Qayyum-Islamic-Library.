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

test('migration runner reconciles the recognized legacy 012 schema and rejects unknown ledger aliases',{skip:!process.env.DATABASE_URL},async()=>{
  assert.ok(process.env.DATABASE_URL,'DATABASE_URL must point to a disposable local PostgreSQL test database');
  const sourceUrl=new URL(process.env.DATABASE_URL);
  assert.ok(['localhost','127.0.0.1'].includes(sourceUrl.hostname),'integration test is restricted to local PostgreSQL');
  const adminUrl=new URL(sourceUrl);
  adminUrl.pathname='/postgres';
  const admin=new Pool({connectionString:adminUrl.toString(),max:1});
  const databaseName='qayyum_legacy_test';
  let pool;
  const migrationsDir=await fs.mkdtemp(path.join(os.tmpdir(),'qayyum-legacy-migrations-'));
  const oldId='11111111-1111-4111-8111-111111111111';
  const projectId='22222222-2222-4222-8222-222222222222';
  const userId='33333333-3333-4333-8333-333333333333';

  const createLegacySchema=async(filename)=>{
    await pool.query('DROP SCHEMA IF EXISTS qayyum CASCADE');
    await pool.query('CREATE SCHEMA qayyum');
    await pool.query(`CREATE TABLE qayyum.schema_migrations(
      version text PRIMARY KEY,
      filename text NOT NULL,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`);
    await pool.query(
      'INSERT INTO qayyum.schema_migrations(version,filename) VALUES($1,$2)',
      ['012',filename]
    );
    await pool.query(`CREATE TABLE qayyum.manuscript_witnesses(
      id uuid PRIMARY KEY,
      project_id uuid NOT NULL,
      source_id uuid,
      repository varchar(300) NOT NULL DEFAULT '',
      shelfmark varchar(300) NOT NULL,
      manuscript_date varchar(160) NOT NULL DEFAULT '',
      script_description varchar(300) NOT NULL DEFAULT '',
      notes text NOT NULL DEFAULT '',
      created_by uuid NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )`);
    await pool.query(
      `INSERT INTO qayyum.manuscript_witnesses
        (id,project_id,repository,shelfmark,manuscript_date,script_description,notes,created_by)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
      [oldId,projectId,'مكتبة النجف','MS-55','القرن الثامن','خط نسخي','ملاحظات الفهرسة القديمة',userId]
    );
  };

  const runMigration=()=>spawnSync(process.execPath,[path.join(root,'server/scripts/migrate.js')],{
    cwd:root,
    encoding:'utf8',
    env:{
      ...process.env,
      DATABASE_URL:testUrl.toString(),
      QAYYUM_MIGRATIONS_DIR:migrationsDir
    },
    timeout:30000
  });

  let testUrl;
  try{
    await fs.copyFile(
      path.join(root,'database/012_manuscript_registry.sql'),
      path.join(migrationsDir,'012_manuscript_registry.sql')
    );
    await fs.copyFile(
      path.join(root,'database/031_manuscript_registry_legacy_compatibility.sql'),
      path.join(migrationsDir,'031_manuscript_registry_legacy_compatibility.sql')
    );
    await admin.query(`DROP DATABASE IF EXISTS ${databaseName} WITH (FORCE)`);
    await admin.query(`CREATE DATABASE ${databaseName}`);
    testUrl=new URL(sourceUrl);
    testUrl.pathname='/'+databaseName;
    pool=new Pool({connectionString:testUrl.toString(),max:1});

    await createLegacySchema('012_manuscript_collation.sql');
    const compatible=runMigration();
    const compatibleOutput=(compatible.stdout||'')+'\n'+(compatible.stderr||'');
    assert.equal(compatible.status,0,compatibleOutput);
    assert.match(compatibleOutput,/SKIP recognized legacy migration 012_manuscript_collation\.sql/);
    assert.match(compatibleOutput,/APPLIED 031_manuscript_registry_legacy_compatibility\.sql/);

    const ledger=await pool.query(
      'SELECT version,filename FROM qayyum.schema_migrations ORDER BY version'
    );
    assert.deepEqual(ledger.rows.map(row=>[row.version,row.filename]),[
      ['012','012_manuscript_collation.sql'],
      ['031','031_manuscript_registry_legacy_compatibility.sql']
    ]);

    const record=await pool.query(
      `SELECT id,title,repository_name,shelfmark,manuscript_date,script_description,
              description,language_code,rights_status,review_status,project_id,repository,notes
       FROM qayyum.manuscript_witnesses WHERE id=$1`,
      [oldId]
    );
    assert.equal(record.rowCount,1);
    assert.equal(record.rows[0].title,'سجل مخطوطة سابق MS-55');
    assert.equal(record.rows[0].repository_name,'مكتبة النجف');
    assert.equal(record.rows[0].shelfmark,'MS-55');
    assert.equal(record.rows[0].manuscript_date,'القرن الثامن');
    assert.equal(record.rows[0].script_description,'خط نسخي');
    assert.equal(record.rows[0].description,'ملاحظات الفهرسة القديمة');
    assert.equal(record.rows[0].language_code,'und');
    assert.equal(record.rows[0].rights_status,'unknown_review');
    assert.equal(record.rows[0].review_status,'pending');
    assert.equal(record.rows[0].project_id,projectId);
    assert.equal(record.rows[0].repository,'مكتبة النجف');
    assert.equal(record.rows[0].notes,'ملاحظات الفهرسة القديمة');

    const optionalColumns=await pool.query(
      `SELECT column_name,is_nullable FROM information_schema.columns
       WHERE table_schema='qayyum' AND table_name='manuscript_witnesses'
         AND column_name IN ('project_id','shelfmark')`
    );
    assert.deepEqual(
      Object.fromEntries(optionalColumns.rows.map(row=>[row.column_name,row.is_nullable])),
      {project_id:'YES',shelfmark:'YES'},
      'legacy project_id and shelfmark must be optional for current API inserts'
    );

    // Only the exact historical filename is accepted. An unknown filename mismatch
    // must continue to fail closed, even when the compatibility migration is present.
    await createLegacySchema('012_unrecognized_legacy_file.sql');
    const rejected=runMigration();
    const rejectedOutput=(rejected.stdout||'')+'\n'+(rejected.stderr||'');
    assert.notEqual(rejected.status,0,'unknown migration aliases must be rejected');
    assert.match(rejectedOutput,/refusing to skip 012_manuscript_registry\.sql/);
    const rejectedLedger=await pool.query(
      'SELECT filename FROM qayyum.schema_migrations WHERE version=$1',
      ['012']
    );
    assert.equal(rejectedLedger.rows[0]?.filename,'012_unrecognized_legacy_file.sql');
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
