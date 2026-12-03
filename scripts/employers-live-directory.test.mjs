import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const worker = read('../Cloudflare-worker/worker.js');
const data = read('../app-data.js');
const cards = read('../app-cards.js');
const admin = read('../admin.html');

function section(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  assert.notEqual(start, -1, `missing source marker: ${startMarker}`);
  const end = source.indexOf(endMarker, start);
  assert.notEqual(end, -1, `missing source marker: ${endMarker}`);
  return source.slice(start, end);
}

test('admin employer mirror upserts and deletes republish the public R2 directory', () => {
  const handler = section(worker, 'async function adminD1WriteThroughResponse(', '__name(adminD1WriteThroughResponse');
  assert.equal((handler.match(/if \(table === "employers"\) await publishPublicEmployerDirectory\(env\);/g) || []).length, 2);

  const publisher = section(worker, 'async function publishPublicEmployerDirectory(', '__name(publishPublicEmployerDirectory');
  assert.match(publisher, /SELECT id,name,industry,website,contact,email,location,address,photo,verified,created_at FROM employers/);
  assert.doesNotMatch(publisher, /manage_token/);
  assert.match(publisher, /vacancy_count: vacancyCounts\.get/);
  assert.match(publisher, /counts: \{ \.\.\.\(snapshot\.counts \|\| \{\}\), employers: employers\.length \}/);
  assert.match(publisher, /writePublicStartupSnapshot\(env, payload\)/);
  assert.match(publisher, /invalidatePublicInventoryCaches\(env\)/);
  assert.match(publisher, /const employers = \(result\.results \|\| \[\]\)\.map/);
});

test('deployment refresh publishes the D1 employer snapshot only with the internal service key', () => {
  const handler = section(worker, 'async function publishEmployersInternalResponse(', '__name(publishEmployersInternalResponse');
  assert.match(worker, /path === "\/api\/internal\/employers\/publish" && request\.method === "POST"/);
  assert.match(handler, /isInternalSyncRequest\(request, env\)/);
  assert.match(handler, /publishPublicEmployerDirectory\(env\)/);
  assert.match(handler, /if \(!env\.DB \|\| !env\.MEDIA_BUCKET\)/);
  assert.match(worker, /function isInternalSyncRequest\(request, env\)[\s\S]+?token === env\.SUPABASE_SERVICE_ROLE_KEY/);
});

test('public startup cache keys follow the globally published R2 ETag rather than D1', () => {
  const startup = section(worker, 'async function startupResponse(', '__name(startupResponse');
  assert.match(startup, /MEDIA_BUCKET\.head\(PUBLIC_STARTUP_SNAPSHOT_KEY\)/);
  assert.match(startup, /snapshotMetadata\?\.etag/);
  assert.match(startup, /cacheKeyUrl\.searchParams\.set\("snapshot", snapshotEtag\)/);
  assert.doesNotMatch(startup, /readPublicDataVersion\(env\)|env\.DB/);
});

test('company directory includes unverified employer records and only searches public profile fields', () => {
  const start = cards.indexOf('export function renderAllEmployersList()');
  const end = cards.indexOf('\n}', start) + 2;
  const renderer = cards.slice(start, end);
  assert.match(renderer, /var list = employersCache\.slice\(\)/);
  assert.doesNotMatch(renderer, /\.filter\([^\n]*verified/);
});

test('public employer loading stays on the Worker startup snapshot, not direct Supabase table reads', () => {
  const loader = section(data, 'export async function getEmployers() {', '\n}');
  assert.match(loader, /getStartupData\(\)/);
  assert.doesNotMatch(loader, /supabaseClient\.from\(['"]employers['"]\)/);
  assert.match(worker, /SELECT \* FROM employers ORDER BY created_at DESC/);
  assert.match(data, /startup\.agencies, startup\.branches, startup\.vacancies, startup\.employers/);
});

test('Admin employer list reconciles existing rows without mirroring manager tokens', () => {
  const loader = section(admin, 'async function getEmployers(){', '\n}');
  assert.match(loader, /verified,created_at,manage_token/);
  assert.match(loader, /await writeThroughD1Mirror\('employers', employers\)/);
  assert.match(loader, /public app directory could not be refreshed/);
  const allowedColumns = section(admin, 'var D1_WRITE_THROUGH_COLUMNS = {', '\n};');
  const employerColumns = allowedColumns.match(/employers: \[([^\]]+)\]/)?.[1] || '';
  assert.match(employerColumns, /'id'.*'name'.*'verified'.*'created_at'/);
  assert.doesNotMatch(employerColumns, /manage_token/);
});

test('Admin employer management is consistently labeled Hiring companies', () => {
  assert.match(admin, /<h2>Hiring companies<\/h2>/);
  assert.match(admin, /employers:'Hiring companies'/);
  assert.match(admin, /id:'employers', label:'Hiring companies'/);
  assert.match(admin, /tile\('employers', cache\.employers\.length, 'Hiring companies'\)/);
  assert.match(admin, /No hiring companies/);
  assert.match(admin, /Register hiring company/);
  assert.match(admin, /Edit hiring company/);
});
