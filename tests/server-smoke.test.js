import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {createHmac} from 'node:crypto';
const root=path.resolve(import.meta.dirname||'.','..');
test('owner bootstrap verifies Supabase TLS with the configured CA certificate',()=>{const s=fs.readFileSync(path.join(root,'server/src/bootstrap-owner.js'),'utf8');assert.match(s,/SUPABASE_CA_CERT/);assert.match(s,/rejectUnauthorized:true/);assert.match(s,/sslmode/)});
test('server enforces JWT secret configuration',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/JWT_SECRET.*length<32/)});
test('file reads require the latest rights review to approve access',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/rr\.id FROM qayyum\.rights_reviews rr WHERE rr\.file_id=f\.id ORDER BY rr\.reviewed_at DESC NULLS LAST,rr\.id DESC LIMIT 1/);assert.match(s,/automated_malware_scan_required/);assert.match(s,/api\/admin\/files\/review-queue/)});
test('rejected and infected files leave the active review queue unless held for further review',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/p\.scan_status IN \('pending','error'\) OR r\.decision='hold'/)});
test('admin file review UI exposes quarantine queue and requires scan evidence',()=>{const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(ui,/api\/admin\/files\/review-queue/);assert.match(ui,/file-review-save/);assert.match(ui,/حالة الفحص الآلي/);assert.match(ui,/fileScan-.*disabled/)});
test('quarantined files can only be downloaded by authenticated admins for offline scanning',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(s,/api\/admin\/files\/:id\/quarantine',auth,admin/);assert.match(s,/application\/octet-stream/);assert.match(s,/Cache-Control','no-store/);assert.match(ui,/file-quarantine-download/)});
test('private uploads are quarantined and rights default to hold',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/PRIVATE_STORAGE_DIR/);assert.match(s,/unknown','unknown','hold/);assert.match(s,/private_file_objects/)});
test('notes are owner scoped and private by default',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/WHERE user_id=\$1/);assert.match(s,/visibility[\s\S]*private/)});

test('file distribution requires a recorded license URL and reviewer decision',()=>{const sql=fs.readFileSync(path.join(root,'database/005_complete_catalog_workflows.sql'),'utf8');assert.match(sql,/license_url IS NOT NULL/);assert.match(sql,/reviewer_id IS NOT NULL/);assert.match(sql,/approve_distribution/)});
test('import API stages drafts and never publishes automatically',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/batch_staged/);assert.match(s,/publicationStatus:'draft'/);assert.match(s,/published:0/)});


test('calendar suggestions require review and owner-only publication',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/api\/calendar\/events\/suggest/);assert.match(s,/owner_approval_queue/);assert.match(s,/owner_approval_required/);assert.match(s,/publication_status='published'/)});
test('notifications are user-scoped and support read state',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/FROM qayyum\.notifications WHERE user_id=\$1/);assert.match(s,/UPDATE qayyum\.notifications SET read_at/);assert.match(s,/api\/notifications\/read-all/)});
test('calendar and notification preferences are persisted per account',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/user_platform_preferences/);assert.match(s,/notification_preferences/);assert.match(s,/api\/preferences\/platform/)});

test('owner-only member and role administration never elevates account types',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/const ownerOnly=/);assert.match(s,/api\/admin\/members/);assert.match(s,/account_type='member'/);assert.match(s,/privileged_account_types_cannot_be_granted_as_roles/);assert.match(s,/cannot_suspend_current_owner/)});
test('department creation and assignments are owner-controlled and audited',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/api\/admin\/departments/);assert.match(s,/department_assignment_granted/);assert.match(s,/department_created/);assert.match(s,/assignment_role/)});
test('dashboard exposes real member and staff administration actions',()=>{const s=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(s,/loadAdminMembers/);assert.match(s,/loadAdminStaff/);assert.match(s,/member-roles/);assert.match(s,/department-assign/) });


test('admin access is owner-granted, account-backed, and revocable',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/api\/auth\/me/);assert.match(s,/SELECT account_type,status,token_version/);assert.match(s,/api\/admin\/members\/:id\/access/);assert.match(s,/account_type=\$2,status='active'/);assert.match(s,/admin_access_granted/);assert.match(s,/admin_access_revoked/);assert.match(s,/ownerOnly/)});
test('owner center is not rendered for ordinary members or administrators',()=>{const s=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(s,/key==='dashboard'&&currentSession\?\.accountType!=='owner'/);assert.match(s,/key==='admin'&&!currentSession\?\.isAdmin/);assert.match(s,/a\[href="\#dashboard"\]/)});


test('admin workspace schema contains projects, tasks, text meetings and report snapshots',()=>{const sql=fs.readFileSync(path.join(root,'database/007_admin_projects_tasks_meetings.sql'),'utf8');for(const name of ['admin_projects','admin_tasks','admin_meetings','admin_meeting_participants','admin_meeting_messages','admin_reports'])assert.match(sql,new RegExp(`CREATE TABLE IF NOT EXISTS ${name}`));assert.match(sql,/CHECK \(period_end >= period_start\)/)});
test('workspace endpoints require an active admin and scope tasks and meetings',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/api\/admin\/workspace\/projects',auth,admin/);assert.match(s,/api\/admin\/workspace\/tasks\/:id',auth,admin/);assert.match(s,/api\/admin\/workspace\/meetings\/:id\/messages',auth,admin/);assert.match(s,/assigned_to=\$4 OR created_by=\$4/);assert.match(s,/admin_meeting_participants/)});
test('only the owner can schedule administrative meetings and generate audited workspace records',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/api\/admin\/workspace\/meetings',auth,ownerOnly/);assert.match(s,/api\/admin\/workspace\/reports',auth,admin/);assert.match(s,/admin_project_created/);assert.match(s,/admin_meeting_created/)});
test('admin and owner dashboards expose workspace actions',()=>{const s=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(s,/admin-workspace-load/);assert.match(s,/workspace-project-create/);assert.match(s,/workspace-task-status/);assert.match(s,/workspace-meeting-open/);assert.match(s,/workspace-report-create/)});

test('support tickets are account-scoped and staff operations require admin access',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/api\/support\/tickets',auth/);assert.match(s,/WHERE t\.user_id=\$1/);assert.match(s,/api\/admin\/support\/tickets',auth,admin/);assert.match(s,/support_ticket_updated/)});
test('moderation reports are user-submitted and staff-reviewed with recorded decisions',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/api\/moderation\/reports',auth/);assert.match(s,/api\/admin\/moderation\/reports',auth,admin/);assert.match(s,/moderation_decision_issued/);assert.match(s,/moderation_reports/)});
test('appeals are limited to the sanctioned account and reviewed by authorized staff',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/api\/moderation\/decisions\/mine/);assert.match(s,/r\.target_id=\$2/);assert.match(s,/api\/moderation\/decisions\/:id\/appeals',auth/);assert.match(s,/api\/admin\/moderation\/appeals\/:id',auth,admin/)});
test('support and moderation forms submit to the API and expose staff review actions',()=>{const s=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(s,/id="supportForm"/);assert.match(s,/id="moderationForm"/);assert.match(s,/api\/support\/tickets/);assert.match(s,/api\/moderation\/reports/);assert.match(s,/admin-moderation-load/);assert.match(s,/appeal-submit/)});

test('community space creation is authenticated and owner review is required before publication',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/api\/community\/spaces',auth/);assert.match(s,/pending_owner_review/);assert.match(s,/api\/admin\/community\/spaces',auth,ownerOnly/);assert.match(s,/community_space_reviewed/)});
test('community memberships enforce public and private join states and prevent restricted rejoin',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/api\/community\/spaces\/:id\/join/);assert.match(s,/privacy==='public'\?'active':'pending'/);assert.match(s,/membership_restricted/);assert.match(s,/membership_status='left'/)});
test('community posts are held for moderation and channels restrict publishing to managers',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/moderation_status='pending'/);assert.match(s,/channel_publish_permission_required/);assert.match(s,/api\/admin\/community\/posts\/:id\/moderation/);assert.match(s,/community_post_moderated/)});
test('community moderation is scoped to owner or assigned space moderators and schema indexes review queues',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');const sql=fs.readFileSync(path.join(root,'database/008_community_spaces_workflows.sql'),'utf8');assert.match(s,/owner_required_to_grant_moderator_role/);assert.match(s,/space_not_found_or_not_moderated/);assert.match(sql,/idx_community_spaces_owner_queue/);assert.match(sql,/idx_community_posts_review_queue/)});
test('groups page exposes connected creation, join, feed and owner approval workflows',()=>{const s=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(s,/communitySpaceForm/);assert.match(s,/community-join/);assert.match(s,/communityPostForm/);assert.match(s,/community-owner-queue/);assert.match(s,/api\/community\/spaces/)});

test('workspace dashboard renders task status counts, project deadlines, and saved report snapshots',()=>{const s=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(s,/summary\.tasks\.map/);assert.match(s,/p\.due_at/);assert.match(s,/JSON\.stringify\(r\.snapshot,null,2\)/);assert.match(s,/report-snapshot/) });

test('community UI exposes scoped member management and pending-post moderation controls',()=>{const s=fs.readFileSync(path.join(root,'app.js'),'utf8');for(const token of ['community-members','community-pending-posts','community-member-status','community-member-role','community-post-decision','/posts/pending','/moderation'])assert.ok(s.includes(token),`missing ${token}`)});

test('research projects are persisted and scoped to the authenticated owner',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');const sql=fs.readFileSync(path.join(root,'database/009_user_research_projects.sql'),'utf8');assert.match(s,/api\/research\/projects',auth/);assert.match(s,/api\/research\/projects\/:id',auth/);assert.match(s,/WHERE id=\$1 AND user_id=\$2/);assert.match(sql,/REFERENCES users\(id\) ON DELETE CASCADE/);assert.match(sql,/idx_research_projects_user_updated/)});
test('research center creates, lists, updates and deletes server projects when signed in',()=>{const s=fs.readFileSync(path.join(root,'app.js'),'utf8');for(const token of ['/api/research/projects','research-project-status','research-project-delete','id="researchType"','loadResearchProjects'])assert.ok(s.includes(token),`missing ${token}`)});

test('research outlines and bibliographies are tied to an owned project',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');const sql=fs.readFileSync(path.join(root,'database/010_research_structure_sources.sql'),'utf8');assert.match(s,/api\/research\/projects\/:id\/outline',auth/);assert.match(s,/api\/research\/projects\/:id\/sections',auth/);assert.match(s,/api\/research\/projects\/:id\/sources',auth/);assert.match(s,/p\.user_id=\$2/);assert.match(s,/project_or_parent_section_not_found/);assert.match(sql,/CREATE TABLE IF NOT EXISTS research_sections/);assert.match(sql,/CREATE TABLE IF NOT EXISTS research_sources/);assert.match(sql,/CREATE TABLE IF NOT EXISTS research_project_revisions/) });
test('research center exposes chapter, source and revision workflows',()=>{const s=fs.readFileSync(path.join(root,'app.js'),'utf8');for(const token of ['research-project-outline','researchSectionForm','researchSourceForm','research-project-revision','/outline'])assert.ok(s.includes(token),`missing ${token}`)});

test('research bibliography can search and link only approved catalog editions',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');const sql=fs.readFileSync(path.join(root,'database/011_research_catalog_links.sql'),'utf8');assert.match(s,/api\/catalog\/editions',auth/);assert.match(s,/e\.review_status='approved'/);assert.match(s,/w\.publication_status='approved'/);assert.match(s,/catalog_edition_not_approved/);assert.match(s,/edition_id/);assert.match(sql,/REFERENCES editions\(id\)/)});
test('research UI exposes catalog edition search and selection',()=>{const s=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(s,/researchCatalogQuery/);assert.match(s,/research-catalog-search/);assert.match(s,/research-catalog-pick/);assert.match(s,/editionId:/)});
test('hadith and narrator search are connected to authenticated corpus endpoints',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(s,/api\/hadith\/reports/);assert.match(s,/api\/rijal\/narrators/);assert.match(s,/api\/hadith\/reports\/:id/);assert.match(ui,/api\/hadith\/reports\?/);assert.match(ui,/api\/rijal\/narrators\?q=/);assert.doesNotMatch(ui,/تم استلام شروط البحث محلياً/) });

test('manuscript catalogue has rights and human review states',()=>{const sql=fs.readFileSync(path.join(root,'database/012_manuscript_registry.sql'),'utf8');const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(sql,/CREATE TABLE IF NOT EXISTS manuscript_witnesses/);assert.match(sql,/rights_status/);assert.match(sql,/review_status/);assert.match(s,/api\/manuscripts/);assert.match(s,/pending/)});

test('hadith corpus supports staff curation of reports, variants and ordered chains',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');for(const token of ['/api/admin/hadith/reports','/api/admin/hadith/reports/:id/variants','/api/admin/hadith/variants/:id/isnads','unknown_narrator','catalog_edition_not_approved'])assert.ok(s.includes(token),`missing ${token}`);assert.match(s,/auth,admin,safe/)});
test('rijal records and attributed assessments are staff curated',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/api\/admin\/rijal\/narrators/);assert.match(s,/api\/admin\/rijal\/narrators\/:id\/assessments/);assert.match(s,/assessment_status/)});
test('manuscript search and submission UI use the review API',()=>{const s=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(s,/manuscriptSearchForm/);assert.match(s,/api\/manuscripts/);assert.match(s,/manuscriptForm/)});

test('manuscript publication is owner-reviewed and audited',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/api\/admin\/manuscripts\/pending',auth,ownerOnly/);assert.match(s,/api\/admin\/manuscripts\/:id\/review',auth,ownerOnly/);assert.match(s,/manuscript_catalogue_reviewed/)});
test('hadith grades preserve scholar attribution and source edition provenance',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/api\/admin\/hadith\/reports\/:id\/grades/);assert.match(s,/grade_label/);assert.match(s,/catalog_edition_not_approved/)});

test('owner bootstrap assigns the reserved public ID required by the database trigger',()=>{const s=fs.readFileSync(path.join(root,'server/src/bootstrap-owner.js'),'utf8');const sql=fs.readFileSync(path.join(root,'database/004_security_community_backups.sql'),'utf8');assert.match(s,/INSERT INTO qayyum\.users\(public_id,account_type\) VALUES\('313','owner'\)/);assert.match(sql,/NEW\.account_type = 'owner' AND NEW\.public_id IS DISTINCT FROM '313'/)});
test('migration runner removes SQL transaction wrappers while keeping ledger writes atomic',()=>{const s=fs.readFileSync(path.join(root,'server/scripts/migrate.js'),'utf8');assert.ok(s.includes("raw.replace(/(^|\\n)\\s*BEGIN"));assert.match(s,/await client\.query\('BEGIN'\)/);assert.match(s,/await client\.query\('INSERT INTO qayyum\.schema_migrations/);assert.match(s,/await client\.query\('COMMIT'\)/)});
test('migration runner refuses to skip a version recorded under a different filename',()=>{const s=fs.readFileSync(path.join(root,'server/scripts/migrate.js'),'utf8');assert.match(s,/SELECT filename FROM qayyum\.schema_migrations WHERE version=\$1/);assert.match(s,/appliedFilename!==filename/);assert.match(s,/refusing to skip/)});

test('login and registration have dedicated rate limits beyond the global API limiter',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/const loginRateLimit=rateLimit\(\{windowMs:15\*60\*1000,limit:10/);assert.match(s,/const registerRateLimit=rateLimit\(\{windowMs:60\*60\*1000,limit:5/);assert.match(s,/api\/auth\/login',loginRateLimit,safe/);assert.match(s,/api\/auth\/register',registerRateLimit,safe/)});
test('production file uploads require durable private storage and readiness checks it',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.ok(s.includes("const durableStorage=['s3','rapidfile'].includes(objectStorage.mode)||process.env.PRIVATE_STORAGE_PERSISTENT==='true';"));assert.ok(s.includes('/api/ready'));assert.ok(s.includes("process.env.NODE_ENV==='production'&&!durableStorage"));});
test('account UI exposes a working logout action',()=>{const s=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.ok(s.includes('data-action="logout"'));assert.ok(s.includes("sessionStorage.removeItem('qayyum-session-token')"));});

test('private storage supports persistent private Rapidfile objects',()=>{
  const storage=fs.readFileSync(path.join(root,'server/src/private-object-storage.js'),'utf8');
  const api=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');
  assert.ok(storage.includes('RAPIDFILE_SECRET_KEY'));
  assert.ok(storage.includes("url.searchParams.set('acl', 'private')"));
  assert.ok(storage.includes('/signed-url'));
  assert.ok(storage.includes('Readable.fromWeb'));
  assert.ok(api.includes("['s3','rapidfile'].includes(objectStorage.mode)"));
  assert.ok(api.includes('const storageKey=(await objectStorage.put'));
});
test('preflight requires a durable private storage provider instead of assuming local disk persists',()=>{
  const s=fs.readFileSync(path.join(root,'server/scripts/preflight.js'),'utf8');
  assert.ok(s.includes('Durable private storage provider configured'));
  assert.ok(s.includes('hasRapidfile'));
  assert.ok(s.includes('PRIVATE_STORAGE_PERSISTENT'));
});

test('owner dashboard statistics are served from live database counts behind owner-only authorization',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(s,/api\/admin\/dashboard\/stats',auth,ownerOnly/);assert.match(s,/FROM qayyum\.works/);assert.match(s,/FROM qayyum\.users WHERE account_type<>'owner'/);assert.match(s,/FROM qayyum\.community_spaces/);assert.match(ui,/loadOwnerDashboardStats/);assert.match(ui,/apiRequest\('\/api\/admin\/dashboard\/stats'\)/)});

test('remember-me stores persistent token and issues 30-day JWT while default sessions remain 2 hours',()=>{const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');const api=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(ui,/localStorage\.getItem\('qayyum-session-token'\)/);assert.match(ui,/storeSessionToken\(d\.token,\$\('#rememberMe'\)\?\.checked===true\)/);assert.match(ui,/clearSessionToken\(\)/);assert.match(api,/rememberMe:z\.boolean\(\)\.optional\(\)\.default\(false\)/);assert.match(api,/v\.rememberMe\?'30d':'2h'/);assert.match(api,/expiresIn:v\.rememberMe\?2592000:7200/)});

test('registration requires explicit terms consent and records accepted terms version',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/acceptedTerms:z\.literal\(true\)/);assert.match(s,/termsVersion:z\.string\(\)/);assert.match(s,/terms_accepted/);assert.match(s,/Buffer\.byteLength\(value,'utf8'\)<=72/)});
test('account forms include password visibility, confirmation, terms consent and compact save action',()=>{const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');const enhancements=fs.readFileSync(path.join(root,'assets/ui-enhancements.js'),'utf8');assert.match(ui,/data-password-toggle="registerPassword"/);assert.match(ui,/registerPasswordConfirm/);assert.match(ui,/id="acceptTerms" type="checkbox" required/);assert.match(ui,/حفظ التسجيل/);assert.match(enhancements,/إخفاء كلمة المرور/);assert.match(enhancements,/إظهار كلمة المرور/);assert.match(enhancements,/button\.innerHTML = visible/)});

test('member profile can be viewed and edited only by its authenticated account',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/app\.get\('\/api\/profile',auth/);assert.match(s,/app\.patch\('\/api\/profile',auth/);assert.match(s,/LEFT JOIN qayyum\.user_profiles p ON p\.user_id=u\.id/);assert.match(s,/u\.public_id/);assert.match(s,/username_taken/);assert.match(s,/profile_updated/)});
test('numeric public member IDs are assigned by the database while owner ID 313 stays reserved',()=>{const sql=fs.readFileSync(path.join(root,'server/database/013_public_user_ids.sql'),'utf8');const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(sql,/user_public_id_seq/);assert.match(sql,/NEW\.account_type\s*=\s*'owner'/);assert.match(sql,/NEW\.public_id := '313'/);assert.match(sql,/BEFORE INSERT OR UPDATE/);assert.match(sql,/UPDATE qayyum\.users SET public_id = '313' WHERE account_type = 'owner'/);assert.match(fs.readFileSync(path.join(root,'server/scripts/migrate.js'),'utf8'),/server\/database|\.\.\/database/);assert.match(s,/publicId:p\.public_id/)});
test('book submission creates a draft work, edition, quarantined file and review tasks',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(s,/app\.post\('\/api\/catalog\/submissions',auth,requireProductionMalwareScanner,upload\.single\('file'\)/);assert.match(s,/INSERT INTO qayyum\.works/);assert.match(s,/INSERT INTO qayyum\.editions/);assert.match(s,/INSERT INTO qayyum\.review_tasks/);assert.match(s,/scan_status\) VALUES\(\$1,\$2,\$3,\$4,\$5,\$6,'pending'\)/);assert.match(ui,/bookSubmissionForm/);assert.match(ui,/apiRequest\('\/api\/catalog\/submissions'/)});
test('profile avatars are private, signature-checked, size-limited, and removable',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/profileUpload=multer/);assert.match(s,/5\*1024\*1024/);assert.match(s,/avatar_signature_mismatch/);assert.match(s,/app\.get\('\/api\/profile\/avatar',auth/);assert.match(s,/app\.delete\('\/api\/profile\/avatar',auth/);assert.match(s,/objectStorage\.get/);assert.match(s,/profile_avatar_deleted/)});
test('profile page exposes editable name, username, biography, language, timezone and avatar controls',()=>{const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');for(const id of ['profileForm','profileDisplayName','profileUsername','profileBio','profileLanguage','profileTimezone','profileAvatarForm','profileAvatarFile'])assert.match(ui,new RegExp(id));assert.match(ui,/loadMyProfile/);assert.match(ui,/api\/profile\/avatar/)});

test('settings save language, privacy, and accessibility preferences to account or local storage',()=>{const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(ui,/settings-save/);assert.match(ui,/profileVisibility/);assert.match(ui,/saveReadingProgress/);assert.match(ui,/saveSettingsPreferences/);assert.match(ui,/api\/preferences\/platform/)});
test('owner community panel lists and manages active, paused, rejected and pending spaces',()=>{const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(ui,/loadCommunityOwnerQueue/);assert.match(ui,/community-members/);assert.match(ui,/community-pending-posts/);assert.match(s,/api\/admin\/community\/spaces',auth,ownerOnly/);assert.match(s,/WHERE \(\$1::text IS NULL OR s\.status=\$1\)/)});
test('owner backup panel reads and updates database-backed policies without claiming execution is enabled',()=>{const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(ui,/loadOwnerBackups/);assert.match(ui,/backup-policy-save/);assert.match(s,/api\/admin\/backups',auth,ownerOnly/);assert.match(s,/api\/admin\/backups\/policies\/:id',auth,ownerOnly/);assert.ok(s.includes("app.post('/api/admin/backups/run',auth,ownerOnly"));assert.match(s,/createEncryptedPostgresDump/);assert.match(s,/executionConfigured,storageMode/)});
test('owner audit log UI is connected to its authenticated API endpoint',()=>{const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(ui,/async function loadOwnerAuditLogs/);assert.match(ui,/api\/admin\/audit-logs/);assert.match(ui,/ownerAuditLogList/)});

test('account password changes verify the current credential and hash the replacement',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/api\/profile\/password',auth/);assert.match(s,/bcrypt\.compare\(v\.currentPassword/);assert.match(s,/bcrypt\.hash\(v\.newPassword,12\)/);assert.match(s,/profile_password_changed/);assert.match(s,/password_change_unavailable/)});

test('catalog starts without fabricated books and supports connected multi-field search filters',()=>{const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');for(const field of ['catalogAuthor','catalogSchool','catalogCategory','catalogLanguage','catalogType','category-select','/api/catalog/works?'])assert.ok(ui.includes(field));assert.ok(!ui.includes('demoBooks.map'));for(const field of ['author','school','category','language','type'])assert.ok(s.includes(field+':z.string'))});

test('personal library reads account-scoped reading history, bookmarks, and research notes',()=>{const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(ui,/loadMyLibraryData/);assert.match(ui,/api\/reader\/progress/);assert.match(ui,/api\/reader\/bookmarks/);assert.match(ui,/api\/research\/notes/);assert.match(s,/app\.get\('\/api\/reader\/progress',auth/);assert.match(s,/WHERE rp\.user_id=\$1/)});

test('author directory searches verified author records and opens their approved works',()=>{const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(ui,/authorSearchForm/);assert.match(ui,/api\/catalog\/authors/);assert.match(ui,/author-detail/);assert.match(s,/api\/catalog\/authors',safe/);assert.match(s,/api\/catalog\/authors\/:id',safe/);assert.match(s,/w\.publication_status='approved'/)});

test('assistant form saves a question draft without pretending to generate an AI answer',()=>{const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(ui,/assistantDraftStatus/);assert.match(ui,/qayyum-assistant-drafts/);assert.match(ui,/سؤال محفوظ للمساعد العلمي/);assert.match(ui,/المساعد لا يولّد إجابة آلية حالياً/)});
test('external catalog search opens a real source and personal notes can be exported as JSON',()=>{const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(ui,/openlibrary\.org\/search/);assert.match(ui,/qayyum-personal-notes-/);assert.match(ui,/application\/json;charset=utf-8/)});

test('profile cover uploads are private, validated, user-scoped, and removable',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');const migration=fs.readFileSync(path.join(root,'database/020_user_profile_cover.sql'),'utf8');assert.match(s,/api\/profile\/cover',auth,profileUpload\.single\('cover'\)/);assert.match(s,/cover_object_key,cover_mime_type/);assert.match(s,/profile_cover_updated/);assert.match(s,/profile_cover_deleted/);assert.match(ui,/profileCoverForm/);assert.match(ui,/profile-cover-remove/);assert.match(ui,/loadProfileImage\('cover'/);assert.match(migration,/ADD COLUMN IF NOT EXISTS cover_mime_type/);});

test('sources, publishers and translations pages search only approved catalog records',()=>{const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');for(const id of ['sourceSearchForm','publisherSearchForm','translationSearchForm'])assert.match(ui,new RegExp(id));for(const endpoint of ['/api/catalog/sources','/api/catalog/publishers','/api/catalog/translations'])assert.ok(s.includes(endpoint));assert.match(s,/w\.publication_status='approved'/);assert.match(s,/e\.review_status='approved'/)});
test('global search submits the real catalog form instead of only copying the query',()=>{const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(ui,/catalogForm.*requestSubmit/s);assert.doesNotMatch(ui,/النتائج الحقيقية تحتاج ربط قاعدة البيانات/)});

test('mapped research, digital reading and staff pages trigger their corresponding data loaders',()=>{const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(ui,/key==='research'\|\|key==='projects'/);assert.match(ui,/key==='reader'\|\|key==='digital'/);assert.match(ui,/key==='dashboard'\|\|key==='staff'/)});


test('owner site identity can be read publicly, edited only by owner, and uses stored image objects',()=>{
 const api=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');
 const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');
 const migration=fs.readFileSync(path.join(root,'database/021_site_identity.sql'),'utf8');
 for(const route of ["/api/site/identity'","/api/site/identity/:kind","/api/admin/site-identity'","/api/admin/site-identity/:kind"])assert.ok(api.includes(route),`missing ${route}`);
 assert.match(api,/app\.put\('\/api\/admin\/site-identity',auth,ownerOnly/);
 assert.match(api,/app\.post\('\/api\/admin\/site-identity\/:kind',auth,ownerOnly,profileUpload\.single\('image'\)/);
 assert.match(api,/site_identity_image_updated/);
 assert.match(ui,/loadOwnerSiteIdentity/);
 assert.match(ui,/site-identity-save/);
 assert.match(ui,/site-identity-image-upload/);
 assert.match(migration,/CREATE TABLE IF NOT EXISTS qayyum\.site_identity/);
});


test('owner site identity save and image buttons have delegated click handlers',()=>{
 const ui=fs.readFileSync(path.join(root,'app.js'),'utf8'),api=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');
 for(const action of ['site-identity-save','site-identity-image-upload','site-identity-image-delete'])assert.ok(ui.includes("else if(a==='"+action+"')"),'missing handler '+action);
 assert.match(api,/app\.put\('\/api\/admin\/site-identity',auth,ownerOnly/);
});
test('owner can edit member profile and avatar while owner account stays protected',()=>{
 const api=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8'),ui=fs.readFileSync(path.join(root,'app.js'),'utf8');
 assert.match(api,/api\/admin\/members\/:id\/profile',auth,ownerOnly/);
 assert.match(api,/api\/admin\/members\/:id\/avatar',auth,ownerOnly/);
 assert.match(ui,/member-profile-save/);assert.match(ui,/member-avatar-upload/);
});
test('owner departments have working create edit assignment and status controls',()=>{
 const api=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8'),ui=fs.readFileSync(path.join(root,'app.js'),'utf8');
 assert.match(api,/api\/admin\/departments\/:id',auth,ownerOnly/);
 for(const action of ['department-edit-save','department-assign-save','department-status-set'])assert.ok(ui.includes(action));
 assert.ok(ui.includes('ownerDepartmentCreateForm'));
});
test('owner dashboard charts use live database counts',()=>{
 const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(ui,/function ownerBarChart/);assert.match(ui,/ownerStatsChart/);assert.match(ui,/value:d\.books/);
});


test('owner moderation section loads reports appeals and support tickets from live APIs',()=>{
 const ui=fs.readFileSync(path.join(root,'app.js'),'utf8'),api=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');
 assert.match(ui,/async function loadAdminModeration\(\)/);
 for(const endpoint of ['/api/admin/moderation/reports','/api/admin/moderation/appeals','/api/admin/support/tickets'])assert.ok(ui.includes(endpoint));
 assert.match(ui,/report-assign/);assert.match(api,/api\/admin\/moderation\/reports\/:id\/assign/);
});
test('owner moderation and review interfaces include data-driven charts',()=>{
 const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');
 assert.match(ui,/مؤشرات الرقابة والمتابعة/);
 assert.match(ui,/مركز مراجعة الملفات/);
 assert.match(ui,/مراجعة المناسبات/);
 assert.match(ui,/حالة المجموعات والقنوات/);
});

test('content hub provides separate audio, article and test workflows with owner approval',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');const sql=fs.readFileSync(path.join(root,'database/022_content_hub.sql'),'utf8');assert.match(s,/api\/content\/:kind/);assert.match(s,/api\/admin\/content\/:kind/);assert.match(s,/api\/content\/tests\/:id\/attempt/);assert.match(s,/owner_approval_required/);assert.match(sql,/content_test_attempts/);assert.match(ui,/function renderAudio\(\)\{return renderContentLibrary\('audio'\)\}/);assert.match(ui,/function renderTests\(\)\{return renderContentLibrary\('test'\)\}/);assert.match(ui,/function renderArticles\(\)\{return renderContentLibrary\('article'\)\}/);assert.match(ui,/owner-content-publish/)});
test('public test payload omits correct answers and scoring is performed server-side',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/function publicContentRow/);assert.match(s,/correctIndex:q\.correctIndex/);assert.match(s,/const correct=Number\(v\.answers\[i\]\)===Number\(q\.correctIndex\)/)});
test('OCR workspace runs client-side and quality page reads catalog integrity data',()=>{const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(ui,/function renderOCR\(\)/);assert.match(ui,/Tesseract\.recognize/);assert.match(ui,/function renderQuality\(\)/);assert.match(s,/api\/quality\/summary/);assert.match(s,/api\/admin\/quality\/report/)});
test('API startup applies pending database migrations before listening',()=>{const p=JSON.parse(fs.readFileSync(path.join(root,'server/package.json'),'utf8'));assert.match(p.scripts.start,/scripts\/migrate\.js && node src\/index\.js/)});

test('scientific assistant performs source retrieval instead of a placeholder toast',()=>{const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');const handlers=ui.match(/if\(e\.target\.id==='assistantForm'\)/g)||[];assert.equal(handlers.length,1);assert.match(ui,/api\/catalog\/works\?q=/);assert.match(ui,/api\/content\/article\?q=/);assert.match(ui,/assistant-save-draft/);assert.match(ui,/assistant-external-search/) });

test('owner department creation form is connected to the department API',()=>{const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');assert.match(ui,/if\(e\.target\.id==='ownerDepartmentCreateForm'\)/);assert.match(ui,/api\/admin\/departments/)});


test('manual backup execution and verification are owner-only, encrypted and stored privately',()=>{
 const api=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');
 const service=fs.readFileSync(path.join(root,'server/src/backup-service.js'),'utf8');
 assert.ok(api.includes("app.post('/api/admin/backups/run',auth,ownerOnly"));
 assert.ok(api.includes("app.post('/api/admin/backups/:id/verify',auth,ownerOnly"));
 assert.ok(api.includes('storeEncryptedBackup(objectStorage,crypto.randomUUID(),payload'));
 assert.match(service,/aes-256-gcm/);
 assert.match(service,/--format=custom/);
 assert.match(service,/pg_restore/);
});

test('error middleware delegates stream failures after headers are sent instead of writing a second response',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/app\.use\(\(err,req,res,next\)=>\{if\(res\.headersSent\|\|res\.destroyed\)return next\(err\)/);});

test('migration 027 hardens trigger search paths and cleans duplicate and missing indexes',()=>{
  const sql=fs.readFileSync(path.join(root,'database/027_security_and_index_cleanup.sql'),'utf8');
  for(const fn of ['assign_public_user_id','enforce_account_username','enforce_immutable_public_user_id']) {
    assert.match(sql,new RegExp('ALTER FUNCTION qayyum\\.'+fn+'\\(\\)[\\s\\S]*?SET search_path = pg_catalog, qayyum'));
  }
  for(const idx of ['idx_fk_hadith_grades_fc7cc699','idx_fk_hadith_variants_92600a1d','idx_fk_isnad_links_16fece56','idx_fk_isnads_b78a8e81','idx_fk_narrator_assessments_d7df494c','idx_fk_narrator_names_28ebd27a']) {
    assert.ok(sql.includes('DROP INDEX IF EXISTS qayyum.'+idx), 'missing duplicate index cleanup: '+idx);
  }
  for(const idx of ['idx_content_entries_created_by','idx_content_entries_approved_by','idx_content_test_attempts_content_id','idx_site_identity_updated_by']) {
    assert.ok(sql.includes('CREATE INDEX IF NOT EXISTS '+idx), 'missing FK index: '+idx);
  }
  assert.doesNotMatch(sql,/ENABLE ROW LEVEL SECURITY/);
});

test('migration runner prefers the integrated root migration directory and supports an explicit override',()=>{
  const s=fs.readFileSync(path.join(root,'server/scripts/migrate.js'),'utf8');
  assert.match(s,/process\.env\.QAYYUM_MIGRATIONS_DIR/);
  assert.match(s,/path\.resolve\(scriptDir,'\.\.\/\.\.\/database'\)/);
  assert.match(s,/path\.resolve\(scriptDir,'\.\.\/database'\)/);
});

test('research migrations reconcile the legacy platform schema with the current API contract',()=>{
  const m9=fs.readFileSync(path.join(root,'database/009_user_research_projects.sql'),'utf8');
  const m10=fs.readFileSync(path.join(root,'database/010_research_structure_sources.sql'),'utf8');
  const m28=fs.readFileSync(path.join(root,'database/028_research_schema_compatibility.sql'),'utf8');
  assert.match(m9,/ADD COLUMN IF NOT EXISTS user_id/);
  assert.match(m9,/owner_user_id DROP NOT NULL/);
  assert.match(m9,/project_type/);
  assert.match(m10,/ADD COLUMN IF NOT EXISTS section_kind/);
  assert.match(m28,/ADD COLUMN IF NOT EXISTS user_id/);
  assert.match(m28,/ADD COLUMN IF NOT EXISTS section_kind/);
});

test('public ID migration initializes the sequence within its configured minimum',()=>{
  const sql=fs.readFileSync(path.join(root,'database/025_immutable_account_identity.sql'),'utf8');
  assert.match(sql,/GREATEST\(100000, COALESCE/);
  assert.doesNotMatch(sql,/GREATEST\(99999, COALESCE/);
  const forward=fs.readFileSync(path.join(root,'database/029_public_id_sequence_bounds.sql'),'utf8');
  assert.match(forward,/MINVALUE 100000 MAXVALUE 999999/);
  assert.match(forward,/GREATEST\(\s*100000/);
});

test('JWT sessions are invalidated after password, role, or account-status changes',()=>{
 const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');
 assert.match(s,/claims\.token_version\?\?0/);
 assert.match(s,/token_version=token_version\+1/);
 assert.match(s,/api\/auth\/logout-all/);
});
test('scientific work publication is owner-only',()=>{
 const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');
 assert.match(s,/api\/admin\/works\/:id\/publish',auth,ownerOnly/);
});
test('human file reviewers cannot mark a file malware-clean; approvals require stored scanner result',()=>{
 const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');
 assert.match(s,/api\/admin\/files\/:id\/review',auth,ownerOnly/);
 assert.match(s,/automated_malware_scan_required/);
 assert.doesNotMatch(s,/UPDATE qayyum\.private_file_objects SET scan_status=\$2/);
});

test('privileged API requires encrypted TOTP enrollment and recent step-up',()=>{
 const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');
 assert.match(s,/createCipheriv\('aes-256-gcm'/);
 assert.match(s,/createDecipheriv\('aes-256-gcm'/);
 assert.match(s,/api\/security\/mfa\/totp\/enroll/);
 assert.match(s,/api\/security\/mfa\/totp\/step-up/);
 assert.match(s,/mfa_enrollment_required/);
 assert.match(s,/mfa_step_up_required/);
 assert.match(s,/\(Date\.now\(\)\/1000-Number\(req\.user\.mfa_at\)\)<=7200/);
});

test('MFA verification endpoints are rate limited and step-up remains valid for the elevated session',()=>{
 const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');
 assert.match(s,/const mfaRateLimit=rateLimit/);
 assert.match(s,/mfa\/totp\/verify',auth,mfaRateLimit/);
 assert.match(s,/mfa\/totp\/step-up',auth,mfaRateLimit/);
 assert.match(s,/<=7200/);
});

test('password changes revoke sessions atomically and published content edits require owner approval',()=>{
 const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');
 const password=s.slice(s.indexOf("app.patch('/api/profile/password'"),s.indexOf("app.get('/api/profile/avatar'"));
 assert.match(password,/BEGIN/);
 assert.match(password,/token_version=token_version\+1/);
 assert.match(password,/sessionsRevoked:true/);
 assert.match(s,/owner_approval_required_for_published_content/);
});

test('MFA recovery codes are stored as hashes and consumed once',()=>{
 const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');
 assert.match(s,/mfa\/totp\/recovery-codes/);
 assert.match(s,/mfa_recovery_codes_generated/);
 assert.match(s,/public_key_data/);
 assert.match(s,/hashes\.filter\(x=>x!==hash\)/);
 assert.match(s,/invalid_totp_or_recovery_code/);
});

test('TOTP step-up accepts six numeric digits and MFA assurance matches the two-hour elevated token',()=>{
 const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');
 assert.ok(s.includes(String.raw`code:z.string().regex(/^(?:\d{6}|[A-Fa-f0-9]{16})$/)`));
 assert.ok(s.includes(String.raw`if(/^\d{6}$/.test(v.code))`));
 assert.ok(s.includes('<=7200;'));
});
test('MFA step-up token is issued only after a valid TOTP or one-time recovery code',()=>{
 const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');
 assert.ok(s.includes('invalid_totp_or_recovery_code'));
 assert.ok(s.includes("aal:'aal2',mfa_at:now"));
 assert.ok(s.includes("expiresIn:'2h'"));
});

test('public site identity images allow cross-origin embedding from GitHub Pages',()=>{const s=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');assert.match(s,/crossOriginResourcePolicy:\{policy:'cross-origin'\}/)});


test('production upload routes return HTTP 503 before processing multipart book files',async()=>{
 const previousNodeEnv=process.env.NODE_ENV,previousJwtSecret=process.env.JWT_SECRET,previousDatabaseUrl=process.env.DATABASE_URL;
 process.env.NODE_ENV='test';
 process.env.JWT_SECRET='test-only-secret-for-upload-guard-integration-test';
 process.env.DATABASE_URL='';
 let server;
 try{
  const {app}=await import('../server/src/index.js');
  process.env.NODE_ENV='production';
  server=app.listen(0,'127.0.0.1');
  await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject)});
  const address=server.address();
  const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  const unsigned=encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:'00000000-0000-4000-8000-000000000313',account_type:'member'});
  const signature=createHmac('sha256',process.env.JWT_SECRET).update(unsigned).digest('base64url');
  const token=unsigned+'.'+signature;
  for(const route of ['/api/catalog/submissions','/api/files']){
   const form=new FormData();
   form.append('file',new Blob([Buffer.from('%PDF-1.7 test fixture')],{type:'application/pdf'}),'guard-test.pdf');
   const response=await fetch('http://127.0.0.1:'+address.port+route,{method:'POST',headers:{Authorization:'Bearer '+token},body:form});
   assert.equal(response.status,503,route+' must reject production uploads before Multer');
   assert.deepEqual(await response.json(),{error:'secure_file_scanner_unavailable',message:'Book uploads are temporarily disabled until secure malware scanning is available.'});
  }
 }finally{
  if(server)await new Promise(resolve=>server.close(resolve));
  if(previousNodeEnv===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=previousNodeEnv;
  if(previousJwtSecret===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=previousJwtSecret;
  if(previousDatabaseUrl===undefined)delete process.env.DATABASE_URL;else process.env.DATABASE_URL=previousDatabaseUrl;
 }
});

test('API client preserves non-JSON and empty error response details for owner diagnostics',()=>{
  const ui=fs.readFileSync(path.join(root,'app.js'),'utf8');
  assert.match(ui,/const rawResponse=response\.status===204\?'':await response\.text\(\)/);
  assert.match(ui,/fallbackDetail=rawResponse\.trim\(\)/);
  assert.match(ui,/response\.headers\.get\('content-type'\)/);
});

import {totpCodePattern,recoveryCodePattern,stepUpCodePattern} from '../server/src/mfa-code.js';

test('MFA step-up accepts six-digit TOTP and sixteen-character recovery codes',()=>{
 assert.equal(totpCodePattern.test('123456'),true);
 assert.equal(totpCodePattern.test('12345'),false);
 assert.equal(totpCodePattern.test('1234567'),false);
 assert.equal(recoveryCodePattern.test('0123456789ABCDEF'),true);
 assert.equal(recoveryCodePattern.test('0123456789ABCDE'),false);
 assert.equal(stepUpCodePattern.test('123456'),true);
 assert.equal(stepUpCodePattern.test('0123456789ABCDEF'),true);
 assert.equal(stepUpCodePattern.test('12AB56'),false);
});
