import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const require=createRequire(new URL('../server/package.json',import.meta.url));
const jwt=require('jsonwebtoken');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const databaseUrl=process.env.DATABASE_URL;

test('owner dashboard statistics endpoint returns valid counts and rejects non-owner access', {skip:!databaseUrl}, async()=>{
  const parsedUrl=new URL(databaseUrl);
  assert.ok(['localhost','127.0.0.1'].includes(parsedUrl.hostname),'integration test is restricted to local PostgreSQL');

  process.env.NODE_ENV='test';
  process.env.JWT_SECRET ||= 'qayyum-owner-dashboard-integration-test-secret-32-bytes-minimum';
  const secret=process.env.JWT_SECRET;
  const {app,pool}=await import('../server/src/index.js');
  const ownerIdResult=await pool.query("INSERT INTO qayyum.users(public_id,account_type) VALUES('313','owner') RETURNING id");
  const ownerId=ownerIdResult.rows[0].id;
  let memberId=null;
  let server=null;

  try {
    await pool.query("INSERT INTO qayyum.user_mfa_methods(user_id,method_kind,enabled_at) VALUES($1,'totp',now())",[ownerId]);
    const memberResult=await pool.query("INSERT INTO qayyum.users(account_type) VALUES('member') RETURNING id");
    memberId=memberResult.rows[0].id;

    server=app.listen(0,'127.0.0.1');
    await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject)});
    const address=server.address();
    const endpoint=`http://127.0.0.1:${address.port}/api/admin/dashboard/stats`;
    const ownerToken=jwt.sign({sub:ownerId,token_version:0,aal:'aal2',mfa_at:Math.floor(Date.now()/1000)},secret,{expiresIn:'5m'});
    const memberToken=jwt.sign({sub:memberId,token_version:0,aal:'aal2',mfa_at:Math.floor(Date.now()/1000)},secret,{expiresIn:'5m'});

    const unauthenticated=await fetch(endpoint);
    assert.equal(unauthenticated.status,401,'requests without a session must be rejected');

    const memberResponse=await fetch(endpoint,{headers:{Authorization:`Bearer ${memberToken}`}});
    assert.equal(memberResponse.status,403,'ordinary members must not read owner statistics');

    const ownerResponse=await fetch(endpoint,{headers:{Authorization:`Bearer ${ownerToken}`}});
    const body=await ownerResponse.json();
    assert.equal(ownerResponse.status,200,JSON.stringify(body));
    for(const key of ['books','members','spaces','pending_reviews']){
      assert.ok(Number.isInteger(body[key])&&body[key]>=0,`expected a non-negative integer for ${key}`);
    }
  } finally {
    if(server) await new Promise(resolve=>server.close(resolve));
    if(memberId) await pool.query('DELETE FROM qayyum.users WHERE id=$1',[memberId]);
    await pool.query('DELETE FROM qayyum.users WHERE id=$1',[ownerId]);
    await pool.end();
  }
});
