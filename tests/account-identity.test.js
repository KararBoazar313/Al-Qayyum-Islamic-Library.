import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

test('database assigns immutable six-digit public IDs and reserves owner ID 313',()=>{
  const sql=read('database/025_immutable_account_identity.sql');
  assert.match(sql,/user_public_id_seq/);
  assert.match(sql,/MAXVALUE 999999 NO CYCLE/);
  assert.match(sql,/public_id_is_immutable/);
  assert.match(sql,/public_id_313_reserved_for_owner/);
  assert.match(sql,/NEW\.public_id := '313'/);
  assert.match(sql,/LPAD\(n::text,6,'0'\)/);
  assert.match(sql,/users_public_id_format_check/);
  assert.match(sql,/CREATE TRIGGER trg_immutable_public_user_id/);
});

test('username policy is enforced in the database with case-insensitive uniqueness',()=>{
  const sql=read('database/026_username_policy_6_20.sql');
  const identity=read('database/025_immutable_account_identity.sql');
  assert.match(identity,/uq_user_profiles_username_ci/);
  assert.match(identity,/lower\(username\)/);
  assert.match(sql,/username='K'/);
  assert.match(sql,/username_K_reserved_for_owner/);
  assert.match(sql,/\^\[A-Za-z\]\{6,20\}\$/);
  assert.match(sql,/trg_enforce_account_username/);
});

test('registration requires and stores a unique alphabetic username with generated public ID',()=>{
  const api=read('server/src/index.js');
  assert.match(api,/registerSchema=z\.object\(\{email:[\s\S]*?username:z\.string\(\)\.trim\(\)\.min\(6\)[\s\S]*?\^\[A-Za-z\]\{6,20\}\$/);
  assert.match(api,/INSERT INTO qayyum\.users\(account_type\) VALUES\('member'\) RETURNING id,public_id,account_type/);
  assert.match(api,/user_profiles\(user_id,display_name,username\) VALUES\(\$1,\$2,\$3\)/);
  assert.match(api,/username_taken/);
  assert.match(api,/publicId:u\.rows\[0\]\.public_id/);
});

test('Google first-time registration requires a chosen username without changing existing Google login',()=>{
  const api=read('server/src/index.js');
  assert.match(api,/username_required_for_new_google_account/);
  assert.match(api,/v\.username\.toLowerCase\(\)/);
  const ui=read('app.js');
  assert.match(ui,/id="googleUsername"/);
  assert.match(ui,/googleUsername\?\{username:googleUsername\}/);
});

test('owner username K is fixed and protected from member reservation',()=>{
  const api=read('server/src/index.js');
  assert.match(api,/owner_username_is_fixed_to_K/);
  assert.match(api,/username_reserved/);
  assert.match(api,/accountType:req\.user\.account_type/);
  const ui=read('app.js');
  assert.match(ui,/readOnly=d\.accountType==='owner'/);
});

test('registration and account settings expose the required username and identity rules',()=>{
  const ui=read('app.js');
  assert.match(ui,/id="registerUsername" required minlength="6" maxlength="20" pattern="\[A-Za-z\]\{6,20\}"/);
  assert.match(ui,/اسم المستخدم يجب أن يتكون من 6 إلى 20 حرفاً إنجليزياً فقط/);
  assert.match(ui,/id="profilePublicId"/);
  assert.match(ui,/id="profileAvatarForm"/);
  assert.match(ui,/id="profileCoverForm"/);
  assert.match(ui,/إعدادات الحساب والملف الشخصي/);
});


test('profile and site identity image failures never leave broken image elements',()=>{
  const ui=read('app.js');
  assert.match(ui,/image-fallback/);
  assert.match(ui,/preview\.hidden=true;if\(fallback\)fallback\.hidden=false/);
  assert.match(ui,/preview\.onerror=/);
  const api=read('server/src/index.js');
  assert.equal((api.match(/durable_private_storage_not_configured/g)||[]).length>=4,true);
});


test('account audit log uses explicit UUID and text casts for the actor and target ID',()=>{
  const api=read('server/src/index.js');
  for(const action of ['terms_accepted','profile_updated','profile_avatar_updated','profile_cover_updated','profile_cover_deleted','profile_password_changed','profile_avatar_deleted']){
    assert.ok(api.includes("VALUES($1::uuid,'"+action+"','user',$1::text"),'missing explicit casts for '+action);
  }
  assert.doesNotMatch(api,/VALUES\(\$1,'(?:terms_accepted|profile_updated|profile_avatar_updated|profile_cover_updated|profile_cover_deleted|profile_password_changed|profile_avatar_deleted)','user',\$1/);
});
