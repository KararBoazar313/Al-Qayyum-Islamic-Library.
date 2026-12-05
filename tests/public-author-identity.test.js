import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const api=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');
const route=(path)=> {
  const line=api.split('\n').find(value=>value.includes("app.get('"+path+"'"));
  assert.ok(line, 'missing public route '+path);
  return line;
};

test('public author search excludes identities that are not verified',()=>{
  const sql=route('/api/catalog/authors');
  assert.match(sql,/a\.identity_status='verified'/);
  assert.match(sql,/a\.canonical_name ILIKE/);
  assert.match(sql,/n\.name ILIKE/);
});

test('public author detail returns no record unless identity is verified',()=>{
  const sql=route('/api/catalog/authors/:id');
  assert.match(sql,/WHERE id=\$1 AND identity_status='verified'/);
  assert.match(sql,/author_not_found/);
  assert.match(sql,/w\.publication_status='approved'/);
});

test('public work listings expose only verified author names and filter by verified authors',()=>{
  const sql=route('/api/catalog/works');
  assert.match(sql,/LEFT JOIN qayyum\.authors a ON a\.id=wa\.author_id AND a\.identity_status='verified'/);
  assert.match(sql,/y\.identity_status='verified'/);
  assert.match(sql,/w\.publication_status='approved'/);
});

test('public work details expose only verified author names',()=>{
  const sql=route('/api/catalog/works/:id');
  assert.match(sql,/LEFT JOIN qayyum\.authors a ON a\.id=wa\.author_id AND a\.identity_status='verified'/);
  assert.match(sql,/w\.publication_status='approved'/);
});
