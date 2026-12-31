/*
 * SA Recruiters -- app.js split 2/8: app-data.js
 * Data layer: agencies, employers, branches, vacancies, app settings, daily track, local cache, loadAll()
 *
 * Part of the original monolithic app.js. Now an ES module: it imports what it
 * uses from the other app-*.js files and exports its top-level declarations.
 * A window bridge at the bottom keeps inline onclick="" handlers and the
 * classic scripts (app-vacancy-v2.js, app-alerts.js, content*.js) working.
 * Bundled by Vite via app-entry.js (see scripts/bundle-app.js).
 */

import { buildHouseAdCardDocument, buildHouseAdImageDocument, houseAdKind, houseAdLoop, houseAdWithCurtain, watchHouseAdFrame } from './house-ad-html5.js';
import { houseAdForRotationIndex, nextHouseAdInRotation, orderHouseAdsForRotation } from './house-ad-rotation.mjs';
import { R2_WORKER_URL, STARTUP_DATA_URL, STATIC_DATA_URL, agenciesCache, branchesCache, dedicatedVacancyCounts, dedicatedVacancyCountsLoaded, dedicatedVacancyNextCursor, dedicatedVacancyPageSize, employerManagerMode, employerManagerPendingToken, employersCache, escapeHtml, generalVacancyCount, generalVacancyCountLoaded, generalVacancyNextCursor, generalVacancyPageSize, initials, isAdmin, managerMode, managerPendingToken, rebuildPublicListingSlugs, set_agenciesCache, set_branchesCache, set_dedicatedVacancyCounts, set_dedicatedVacancyCountsLoaded, set_dedicatedVacancyNextCursor, set_employerManagerPendingToken, set_employersCache, set_generalVacancyCount, set_generalVacancyCountLoaded, set_generalVacancyNextCursor, set_managerPendingToken, set_staticVacanciesCache, set_vacanciesCache, staticDataEnabled, staticVacanciesCache, supabaseClient, trackEvent, vacanciesCache } from './app-core.js';
import { filterAndRenderCached, verifiedBadge } from './app-cards.js';
import { getPoolCandidateCount, openPostJobSheet, poolCache, poolCandidateCount, poolLoaded, set_poolCandidateCount } from './app-sheets.js';
import { renderRestoredScreenContent, setRetryBanner, showToast, vacancyOverviewExtraRows } from './app-ui.js';
import { enterManagerMode, renderManagerMode, renderSmartManager } from './app-manager.js';
import { enterEmployerManagerMode, renderEmployerManagerMode } from './app-manager-employer.js';
import { filterVacanciesByQuality } from './vacancy-quality.mjs';


// ===== Data: AGENCIES (live Supabase table that works) =====
// SECURITY NOTE: manage_token is intentionally NOT selected here. The column
// is revoked from the anon role (see
// supabase/migrations/20260918_lock_down_manager_tokens.sql) so public reads
// can never leak Smart Manager links. Token resolution happens server-side
// via the Worker's /api/verify-manager endpoint (see app-manager.js).
export async function getAgencies() {
  var startup = await getStartupData();
  if (startup && Array.isArray(startup.agencies)) return startup.agencies;
  return markLoadError([]);
}
// Persist a SMART MANAGER token so any device can resolve it (not just the
// browser that generated it). Token writes are privileged: signed-in admins
// go through the admin_set_manager_token RPC; the legacy direct update is
// kept as a fallback for deployments where the authenticated role still has
// the column grant. Anonymous visitors can no longer write tokens at all —
// that is the point of the lockdown migration.
export async function saveManagerTokenToSupabase(agencyId, token) {
  try {
    var rpc = await supabaseClient.rpc('admin_set_manager_token', { p_agency_id: agencyId, p_token: token });
    if (!rpc.error && rpc.data === true) return;
  } catch(e) { /* fall through to the legacy path */ }
  try {
    var { error } = await supabaseClient.from('agencies').update({ manage_token: token }).eq('id', agencyId);
    if (error) {
      console.error('manage_token save', error);
      if (typeof showToast === 'function') showToast('⚠ Manager link not saved — generate links from the admin console (Regenerate ALL tokens).');
    }
  } catch(e) { console.error('manage_token save', e); }
}
export var D1_WRITE_THROUGH_COLUMNS = {
  agencies: ['id','name','website','contact','email','location','address','cvpref','photo','companies','trades','verified','created_at'],
  branches: ['id','agency_id','name','location','phone','email'],
  vacancies: ['id','agency_id','employer_id','title','company','company_photo','location','closing_date','notes','link','email','phone','remote','experience_level','employment_type','contract_type','work_schedule','hours','salary','start_date','created_at','updated_at','source_type','is_featured','featured_until','featured_order'],
  employers: ['id','name','industry','website','contact','email','location','address','photo','verified','created_at'],
  app_settings: ['key','value'],
  employer_posters: ['id','employer_id','agency_id','image_url','caption','vacancy_id','created_at','expires_at'],
  pool_candidates: ['id','full_name','position','sector','location','experience_years','about_you','photo_url','verified','status','created_at']
};
export async function writeThroughD1Mirror(table, value, operation) {
  if (!isAdmin || !supabaseClient || !R2_WORKER_URL) return false;
  try {
    var sessionResult = await supabaseClient.auth.getSession();
    var token = sessionResult && sessionResult.data && sessionResult.data.session && sessionResult.data.session.access_token;
    if (!token) return false;
    var requests = [];
    if (operation === 'delete') {
      var ids = Array.isArray(value) ? value : [value];
      for (var i = 0; i < ids.length; i += 200) requests.push({ operation: 'delete', table: table, ids: ids.slice(i, i + 200) });
    } else {
      var sourceRows = Array.isArray(value) ? value : [value];
      var allowed = D1_WRITE_THROUGH_COLUMNS[table] || [];
      var rows = sourceRows.map(function(row) {
        var safe = {};
        if (row && typeof row === 'object') allowed.forEach(function(column) {
          if (Object.prototype.hasOwnProperty.call(row, column)) safe[column] = row[column];
        });
        return safe;
      });
      for (var j = 0; j < rows.length; j += 100) requests.push({ operation: 'upsert', table: table, rows: rows.slice(j, j + 100) });
    }
    var lastVersion = null;
    for (var k = 0; k < requests.length; k++) {
      var response = await fetch(R2_WORKER_URL + '/api/admin/d1/write-through', {
        method: 'POST', cache: 'no-store',
        headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(requests[k])
      });
      var result = await response.json().catch(function(){ return null; });
      if (!response.ok || !result || result.ok !== true) {
        console.warn('D1 write-through failed after Supabase save', table, result && result.error || response.status);
        if (typeof showToast === 'function') showToast('Saved, but live public data could not be refreshed yet.');
        return false;
      }
      if (typeof result.data_version === 'number') lastVersion = result.data_version;
    }
    window.__saLastD1DataVersion = lastVersion;
    startupDataPromise = null;
    startupDataSource = '';
    startupDataResolved = false;
    window.__saStartupPayload = null;
    window.__saStaticData = null;
    return requests.length > 0;
  } catch (error) { console.warn('D1 write-through unavailable after Supabase save', table, error); return false; }
}

export async function upsertAgency(a) {
  var safe = Object.assign({}, a);
  var mutation = supabaseClient.from('agencies').upsert(safe);
  var result = isAdmin ? await mutation.select('*').single() : await mutation;
  if (!result.error) {
    if (isAdmin) await writeThroughD1Mirror('agencies', Object.assign({}, safe, result.data || {}));
    return;
  }
  var msg = (result.error.message || '') + ' ' + (result.error.hint || '') + ' ' + JSON.stringify(result.error.details || '');
  if (/trades/i.test(msg)) {
    var safeNoTrades = Object.assign({}, a); delete safeNoTrades.trades;
    var retryMutation = supabaseClient.from('agencies').upsert(safeNoTrades);
    var retry = isAdmin ? await retryMutation.select('*').single() : await retryMutation;
    if (retry.error) { console.error('agency save', retry.error); alert('Could not save. Check your Supabase setup.'); }
    else {
      if (isAdmin) await writeThroughD1Mirror('agencies', Object.assign({}, safeNoTrades, retry.data || {}));
      console.warn('Saved agency, but the `trades` column is missing — run ADD_TRADES_COLUMN.sql so trades persist.');
    }
    return;
  }
  console.error('agency save', result.error); alert('Could not save. Check your Supabase setup.');
}
export async function removeAgency(id) {
  var { error } = await supabaseClient.from('agencies').delete().eq('id', id);
  if (error) { console.error('agency delete', error); alert('Could not delete. Check your Supabase setup.'); return; }
  if (isAdmin) await writeThroughD1Mirror('agencies', id, 'delete');
}
/* ── Data: EMPLOYERS ──────────────────────────────────
   Companies that register directly and post their own vacancies (separate
   from the recruitment-agency directory). Same try-Supabase-then-fall-back
   pattern as branches/vacancies, so this works immediately even before the
   `employers` table + `employer_id` vacancies column are created — run
   CREATE_EMPLOYERS_TABLE.sql in the Supabase SQL Editor to make it live. */
export async function getEmployers() {
  var startup = await getStartupData();
  if (startup && Array.isArray(startup.employers)) return startup.employers;
  return markLoadError([]);
}
// ===== First-party house ads =====
export var houseAdsCache = [];
export function safeHouseAdUrl(value) {
  try {
    var url = new URL(String(value || ''), window.location.href);
    return /^https?:$/.test(url.protocol) ? url.href : '';
  } catch(e) { return ''; }
}
export function isHouseAdHtml5(url) {
  try { return /\.html?$/i.test(new URL(String(url || ''), window.location.href).pathname); } catch(e) { return false; }
}
// Load an HTML5 creative as text and hand it to the iframe via srcdoc. This avoids the host's
// "unknown path -> app shell" fallback and the service worker: if the response is not a real
// ad (no ad.size marker) the slot is hidden instead of showing the app inside the ad box.
export function loadHouseAdHtml5(frame, url, slot) {
  // Prefer srcdoc for the shared curtain animation. The public media host does
  // not expose CORS headers, so a direct sandboxed iframe is the safe fallback.
  function direct() {
    if (!frame) return;
    frame.removeAttribute('srcdoc');
    frame.src = url;
    if (slot) slot.hidden = false;
  }
  if (!frame) return;
  fetch(url, { credentials: 'omit', cache: 'no-cache' }).then(function(res) {
    if (!res.ok) throw new Error('ad ' + res.status);
    return res.text();
  }).then(function(html) {
    if (html.indexOf('name="ad.size"') === -1) throw new Error('not an ad');
    var doc = houseAdWithCurtain(html, 12); // same open/close curtain cycle as every other ad
    frame.srcdoc = doc;
    houseAdLoop(frame, doc);
  }).catch(direct);
}
export function houseAdHtml5Size(url) {
  var m = String(url || '').match(/(\d{2,4})x(\d{2,4})\.html?(?:[?#]|$)/i);
  return m ? { w: +m[1], h: +m[2] } : { w: 1200, h: 400 };
}
export function houseAdPlacementMatches(ad, placement, slot) {
  var targets = Array.isArray(ad && ad.target_screens) ? ad.target_screens : null;
  var screenMatch = targets && targets.length ? targets.indexOf(placement) !== -1 : (ad && (ad.placement === placement || ad.placement === 'directories'));
  return !!ad && screenMatch && (ad.ad_slot || 'top') === slot;
}
// Build one ad (link + sandboxed HTML5 iframe) inside `target` and count its impression.
// Shared by the rotating slots and by the Ads section list.
export function mountHouseAd(target, ad) {
  var imageUrl = safeHouseAdUrl(ad.image_url);
  var targetUrl = safeHouseAdUrl(ad.target_url);
  var kind = houseAdKind(ad, imageUrl);
  var width = 1200, height = 400;
  if (kind === 'html5') { var size = houseAdHtml5Size(imageUrl); width = size.w; height = size.h; }
  var altText = escapeHtml(ad.title || ad.advertiser_name || 'Promotion');
  // The whole creative is one link; the iframe ignores clicks so the card link gets them.
  target.hidden = false;
  target.setAttribute('data-ad-id', String(ad.id));
  target.innerHTML = '<a class="house-ad-card" href="' + escapeHtml(targetUrl) + '" target="_blank" rel="noopener sponsored" onclick="trackHouseAdEvent(\'' + escapeHtml(ad.id) + '\',\'click\')" aria-label="' + altText + '">' +
    '<div class="house-ad-creative house-ad-creative--html5" style="aspect-ratio:' + width + ' / ' + height + '">' +
      '<iframe title="' + altText + '" width="' + width + '" height="' + height + '" loading="lazy" scrolling="no" tabindex="-1" sandbox="allow-scripts" referrerpolicy="no-referrer"></iframe>' +
    '</div></a>';
  var frame = target.querySelector('iframe');
  if (kind === 'html5') loadHouseAdHtml5(frame, imageUrl, target);
  else {
    var adDoc = kind === 'card' ? buildHouseAdCardDocument(ad, imageUrl) : buildHouseAdImageDocument(imageUrl, ad);
    frame.srcdoc = adDoc;
    houseAdLoop(frame, adDoc); // card ads replay each cycle; picture ads loop themselves in CSS
    watchHouseAdFrame(frame, target);
  }
  trackHouseAdEvent(ad.id, 'impression');
}
// Which ad each slot is showing (sticky across re-renders) and its rotation timer.
var houseAdSlotState = {};
var HOUSE_AD_ROTATE_MS = 15000;
function houseAdSlotClear(target) { target.hidden = true; target.innerHTML = ''; target.removeAttribute('data-ad-id'); }
export function renderHouseAdSlot(targetId, placement, slot, avoidId) {
  var target = document.getElementById(targetId);
  if (!target) return;
  var state = houseAdSlotState[targetId] || (houseAdSlotState[targetId] = {});
  if (state.timer) { clearTimeout(state.timer); state.timer = 0; }
  if (placement === 'candidates' && (!poolLoaded || !poolCache.length)) { houseAdSlotClear(target); return; }
  var matches = orderHouseAdsForRotation((houseAdsCache || []).filter(function(item){
    return houseAdPlacementMatches(item, placement, slot || 'top') && safeHouseAdUrl(item.image_url) && safeHouseAdUrl(item.target_url);
  }));
  if (!matches.length) { state.id = ''; houseAdSlotClear(target); return; }
  // Several ads for one slot take turns. Re-renders keep the current ad; only a rotation tick
  // (avoidId) or a first view picks a different one.
  var ad = null;
  if (!avoidId && state.id) ad = matches.filter(function(item){ return item.id === state.id; })[0] || null;
  if (!ad) ad = avoidId ? nextHouseAdInRotation(matches, avoidId) : matches[0];
  state.id = ad.id;
  if (target.getAttribute('data-ad-id') === String(ad.id) && target.firstChild && !target.hidden) {
    scheduleHouseAdRotation(targetId, placement, slot, target, matches.length);
    return; // already showing this ad: do not restart its animation
  }
  mountHouseAd(target, ad);
  scheduleHouseAdRotation(targetId, placement, slot, target, matches.length);
}
function scheduleHouseAdRotation(targetId, placement, slot, target, count) {
  var state = houseAdSlotState[targetId];
  if (!state || count < 2) return;
  state.timer = setTimeout(function() {
    var visible = !document.hidden && target.isConnected && target.offsetParent !== null;
    if (visible) renderHouseAdSlot(targetId, placement, slot, state.id);
    else scheduleHouseAdRotation(targetId, placement, slot, target, count);
  }, HOUSE_AD_ROTATE_MS);
}
// ===== Ads section (its own screen, like Agencies) =====
function eligibleHouseAds() {
  return (houseAdsCache || []).filter(function(item){ return item && safeHouseAdUrl(item.image_url) && safeHouseAdUrl(item.target_url); });
}
export function updateAdsStat() {
  var el = document.getElementById('stat-ads');
  if (el) { var n = eligibleHouseAds().length; el.textContent = n; el.setAttribute('data-count', n); }
  var screen = document.getElementById('screen-allads');
  if (screen && screen.classList.contains('active')) renderAllAdsList();
}
export function renderAllAdsList() {
  var el = document.getElementById('allads-list');
  if (!el) return;
  var q = ((document.getElementById('allads-search') || {}).value || '').trim().toLowerCase();
  var list = eligibleHouseAds();
  if (q) {
    list = list.filter(function(ad){
      return ((ad.advertiser_name || '') + ' ' + (ad.title || '') + ' ' + (ad.message || '')).toLowerCase().indexOf(q) !== -1;
    });
  }
  // The FREE advertising ad (it links to the application form) always leads the list.
  function leads(ad) { return /\/advertise\/?(\?|#|$)/.test(String(ad.target_url || '')) ? 0 : 1; }
  list.sort(function(a, b){ return (leads(a) - leads(b)) || ((a.sort_order || 0) - (b.sort_order || 0)); });
  if (!list.length) {
    el.innerHTML = '<div class="empty-state"><h3>' + (q ? 'No ads found' : 'No ads yet') + '</h3><p>' + (q ? 'Try a different search term.' : 'Be the first to advertise your business for free.') + '</p></div>';
    return;
  }
  el.innerHTML = '';
  list.forEach(function(ad){
    var holder = document.createElement('div');
    holder.className = 'house-ad-slot allads-item';
    el.appendChild(holder);
    mountHouseAd(holder, ad);
  });
}

export function renderHouseAdSlots() {
  renderHouseAdSlot('house-ad-home-middle', 'home', 'middle');
  renderHouseAdSlot('house-ad-home-bottom', 'home', 'bottom');
  renderHouseAdSlot('house-ad-agencies-top', 'agencies', 'top');
  renderHouseAdSlot('house-ad-agencies-middle', 'agencies', 'middle');
  renderHouseAdSlot('house-ad-agencies-bottom', 'agencies', 'bottom');
  renderHouseAdSlot('house-ad-employers-top', 'employers', 'top');
  renderHouseAdSlot('house-ad-employers-middle', 'employers', 'middle');
  renderHouseAdSlot('house-ad-employers-bottom', 'employers', 'bottom');
  renderHouseAdSlot('house-ad-candidates-top', 'candidates', 'top');
  renderHouseAdSlot('house-ad-candidates-middle', 'candidates', 'middle');
  renderHouseAdSlot('house-ad-candidates-bottom', 'candidates', 'bottom');
  renderHouseAdInlineSlots();
}
// Directory lists place a fresh house ad after each tenth record. These
// holders intentionally have no fixed IDs because filtered lists vary in size.
export function renderHouseAdInlineSlots() {
  document.querySelectorAll('.house-ad-inline').forEach(function(target) {
    var placement = target.getAttribute('data-house-ad-placement') || 'directories';
    var index = Number(target.getAttribute('data-house-ad-index') || 0);
    var matches = orderHouseAdsForRotation((houseAdsCache || []).filter(function(item) {
      return houseAdPlacementMatches(item, placement, 'middle') && safeHouseAdUrl(item.image_url) && safeHouseAdUrl(item.target_url);
    }));
    if (!matches.length) { houseAdSlotClear(target); return; }
    var ad = houseAdForRotationIndex(matches, index);
    if (target.getAttribute('data-ad-id') !== String(ad.id) || !target.firstChild || target.hidden) mountHouseAd(target, ad);
  });
}
var houseAdsLoadedAt = 0;
export async function loadHouseAds() {
  // Served by the Cloudflare Worker (edge-cached), never a direct browser
  // read of Supabase. Failures leave the slots hidden. loadAll() runs on boot,
  // on every return to the app and after saves, so reuse a recent successful
  // load instead of spending a Worker request each time.
  if (houseAdsLoadedAt && Date.now() - houseAdsLoadedAt < 10 * 60 * 1000) { renderHouseAdSlots(); updateAdsStat(); return; }
  try {
    var response = await fetch(R2_WORKER_URL + '/api/house-ads', { headers: { Accept: 'application/json' } });
    var data = response.ok ? await response.json() : null;
    houseAdsCache = data && Array.isArray(data.ads) ? data.ads : [];
    if (data && Array.isArray(data.ads)) houseAdsLoadedAt = Date.now();
  } catch (e) {
    houseAdsCache = [];
  }
  renderHouseAdSlots();
  updateAdsStat();
}
export function trackHouseAdEvent(id, eventName) {
  if (!id || ['impression','click'].indexOf(eventName) === -1) return;
  var key = 'sa_house_ad_' + eventName + '_' + id;
  if (eventName === 'impression') {
    try { if (sessionStorage.getItem(key) === '1') return; sessionStorage.setItem(key, '1'); } catch(e) {}
  }
  try {
    fetch(R2_WORKER_URL + '/api/house-ads/event', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: id, event: eventName }), keepalive: true
    }).catch(function(){});
  } catch(e) {}
}

// CV Box is deliberately loaded from a live endpoint, never from startup.json,
// the startup R2 snapshot, or the D1 mirror. This ensures deleted profiles do
// not reappear from stale public snapshots.
export async function getPublicPoolCandidatesFromWorker() {
  // `cache: 'no-store'` already prevents reuse. Do not add a custom
  // Cache-Control request header: it forces a CORS preflight on browsers.
  var response = await fetch(R2_WORKER_URL + '/api/cv-box', {
    method: 'GET', cache: 'no-store', headers: { Accept: 'application/json' }
  });
  if (!response.ok) throw new Error('CV Box live request failed (' + response.status + ')');
  var payload = await response.json();
  if (!payload || !Array.isArray(payload.candidates)) throw new Error('CV Box response was invalid');
  return payload;
}
export async function upsertEmployer(e) {
  try {
    var mutation = supabaseClient.from('employers').upsert(e);
    var result = isAdmin ? await mutation.select('*').single() : await mutation;
    if (!result.error) {
      if (isAdmin) await writeThroughD1Mirror('employers', Object.assign({}, e, result.data || {}));
      return true;
    }
    console.error('employer upsert', result.error);
  } catch(err){ console.error('employer upsert', err); }
  var arr = readLocal('employers');
  var i = arr.findIndex(function(x){ return x.id === e.id; });
  if (i >= 0) arr[i] = Object.assign({}, arr[i], e); else arr.push(e);
  writeLocal('employers', arr);
  return false;
}
export async function removeEmployer(id) {
  try {
    var result = await supabaseClient.from('employers').delete().eq('id', id);
    if (result.error) { console.error('employer delete', result.error); return false; }
    if (isAdmin) await writeThroughD1Mirror('employers', id, 'delete');
    return true;
  } catch(err){ console.error('employer delete', err); return false; }
}
/* ── Data: BRANCHES & VACANCIES ─────────────────────────
   The `branches` table now EXISTS in Supabase (verified).
   The `vacancies` table was NOT yet created — run CREATE_VACANCIES_TABLE.sql
   in the Supabase SQL Editor, otherwise every vacancy save silently falls
   back to THIS device's localStorage and other users will not see it.
   To keep the features fully functional in the meantime we:
     1) TRY to read/write Supabase (so the moment the table exists it works)
     2) FALL BACK to localStorage so nothing is ever lost and the UX works.
   When a save is NOT live, saveVacancy()/saveGeneralVacancy() now show a
   clear warning toast.                                              */
export function localKey(kind) { return 'sa_' + kind + '_local'; }
export function readLocal(kind) {
  try { return JSON.parse(localStorage.getItem(localKey(kind)) || '[]'); } catch(e){ return []; }
}
export function writeLocal(kind, arr) {
  try { localStorage.setItem(localKey(kind), JSON.stringify(arr)); } catch(e){ console.warn('storage full', e); }
}

// ----- Branches -----
export async function getBranches() {
  var startup = await getStartupData();
  if (startup && Array.isArray(startup.branches)) return startup.branches;
  return markLoadError([]);
}
export async function upsertBranch(b) {
  try {
    var mutation = supabaseClient.from('branches').upsert(b);
    var result = isAdmin ? await mutation.select('*').single() : await mutation;
    if (!result.error) {
      if (isAdmin) await writeThroughD1Mirror('branches', Object.assign({}, b, result.data || {}));
      return true;
    }
    console.error('branch upsert', result.error);
  } catch(e){ console.error('branch upsert', e); }
  var arr = readLocal('branches');
  var i = arr.findIndex(function(x){ return x.id === b.id; });
  if (i >= 0) arr[i] = Object.assign({}, arr[i], b); else arr.push(b);
  writeLocal('branches', arr);
  return false;
}
export async function removeBranch(id) {
  try {
    var result = await supabaseClient.from('branches').delete().eq('id', id);
    if (result.error) { console.error('branch delete', result.error); return false; }
    if (isAdmin) await writeThroughD1Mirror('branches', id, 'delete');
    return true;
  } catch(e){ console.error('branch delete', e); return false; }
}
// ----- App settings used for public media and social links. -----
export async function getAppSetting(key, fallback) {
  try {
    var startup = await getStartupData();
    var settings = startup && startup.settings;
    return settings && Object.prototype.hasOwnProperty.call(settings, key) ? settings[key] : fallback;
  } catch(e) { return fallback; }
}
export async function setAppSetting(key, value) {
  try {
    var mutation = supabaseClient.from('app_settings').upsert({ key: key, value: value, updated_at: new Date().toISOString() });
    var result = isAdmin ? await mutation.select('key,value').single() : await mutation;
    if (result.error) return false;
    if (isAdmin) await writeThroughD1Mirror('app_settings', Object.assign({ key: key, value: value }, result.data || {}));
    return true;
  } catch(e) { return false; }
}


/* ===== Home Media ===== */
// Keep the established live video visible when no admin override exists.
// An explicitly saved empty setting still disables the video.
export var DEFAULT_MEDIA_YOUTUBE_URL = 'https://youtu.be/HV64XG91tE4';
export var mediaYoutubeUrl = DEFAULT_MEDIA_YOUTUBE_URL;

export function youtubeEmbedUrl(value) {
  var raw = String(value || '').trim();
  if (!raw) return '';
  try {
    var url = new URL(raw);
    var id = '';
    if (url.hostname === 'youtu.be') id = url.pathname.replace(/^\//, '').split('/')[0];
    else if (url.hostname === 'youtube.com' || url.hostname === 'www.youtube.com' || url.hostname === 'm.youtube.com') {
      id = url.searchParams.get('v') || (url.pathname.indexOf('/shorts/') === 0 ? url.pathname.split('/')[2] : '');
    }
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(id || '')) return '';
    return 'https://www.youtube.com/embed/' + id + '?rel=0';
  } catch (e) { return ''; }
}

export function renderHomeMediaSection() {
  var section = document.getElementById('home-media-section');
  var frame = document.getElementById('home-media-video');
  if (!section || !frame) return;
  var embed = youtubeEmbedUrl(mediaYoutubeUrl);
  var videoWrap = document.getElementById('home-media-video-wrap');
  var trackRow = document.getElementById('home-media-track');
  var hasTrack = !!todayTrack;
  if (videoWrap) videoWrap.hidden = !embed;
  if (trackRow) trackRow.hidden = !hasTrack;
  section.hidden = !embed && !hasTrack;
  if (embed) {
    if (frame.getAttribute('src') !== embed) frame.setAttribute('src', embed);
  } else {
    frame.removeAttribute('src');
  }
}

export async function loadMediaSetting() {
  var value = await getAppSetting('media_youtube_url', DEFAULT_MEDIA_YOUTUBE_URL);
  mediaYoutubeUrl = youtubeEmbedUrl(value) ? String(value).trim() : '';
  renderHomeMediaSection();
}

/* ===== Track of the Day =====
   Reads the newest track published within the seven-day retention window from
   the `daily_tracks` table (Supabase). This keeps an uploaded track available
   to visitors for at least seven days instead of showing it only on its upload
   date. The audio file is served from Cloudflare R2; Supabase stores its metadata. */
export var TRACKS_PUBLIC_BASE_URL = 'https://media.sa-recruiters.co.za';
export var todayTrack = null;       // {id,title,artist,track_date,file_url,spotify_url}
export var trackAudio = null;       // <audio> element
export var trackIsPlaying = false;
var trackAutoplayAttempted = false;

function setTrackAutoplayHint(message) {
  var hint = document.getElementById('home-media-track-status');
  if (!hint) return;
  hint.textContent = message || '';
  hint.hidden = !message;
}

export function todayISO() {
  var d = new Date();
  var y = d.getFullYear();
  var m = String(d.getMonth() + 1).padStart(2, '0');
  var day = String(d.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

export async function loadTodayTrack() {
  try {
    var today = todayISO();
    var cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setDate(cutoff.getDate() - 7);
    var cutoffISO = cutoff.getFullYear() + '-' + String(cutoff.getMonth() + 1).padStart(2, '0') + '-' + String(cutoff.getDate()).padStart(2, '0');
    var { data, error } = await supabaseClient
      .from('daily_tracks')
      .select('id,title,artist,track_date,file_url,file_path,spotify_url')
      .gte('track_date', cutoffISO)
      .lte('track_date', today)
      .order('track_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(1);
    if (error) { renderTrackEmpty(); return; }
    if (data && data.length > 0) {
      todayTrack = data[0];
      // Older MP3 rows may have a file_path but no file_url. Derive the public
      // URL for audio tracks, but don't invent an MP3 URL for Spotify-only rows.
      if (!todayTrack.file_url && (todayTrack.file_path || !todayTrack.spotify_url)) {
        var trackPath = todayTrack.file_path || ('daily-tracks/' + todayTrack.id + '.mp3');
        todayTrack.file_url = TRACKS_PUBLIC_BASE_URL + '/' + trackPath.replace(/^\/+/, '');
      }
      renderTrackReady();
      attemptTrackAutoplay();
    } else {
      // No track has been published in the current seven-day window.
      todayTrack = null;
      renderTrackEmpty();
    }
  } catch(e) {
    todayTrack = null;
    renderTrackEmpty();
  }
}

export function renderTrackEmpty() {
  todayTrack = null;
  var card = document.getElementById('track-card');
  var info = document.getElementById('track-info');
  var btn = document.getElementById('track-play');
  var homeBtn = document.getElementById('home-media-track-play');
  var spotifyBtn = document.getElementById('track-spotify');
  var homeSpotifyBtn = document.getElementById('home-media-track-spotify');
  if (card) card.classList.remove('has-track', 'playing');
  if (info) info.classList.add('track-empty');
  var t = document.getElementById('track-title');
  var a = document.getElementById('track-artist');
  if (t) t.textContent = 'No track today';
  if (a) a.textContent = 'Check back tomorrow for a fresh pick';
  if (btn) btn.disabled = true;
  var homeTitle = document.getElementById('home-media-track-title');
  var homeArtist = document.getElementById('home-media-track-artist');
  if (homeTitle) homeTitle.textContent = 'No track today';
  if (homeArtist) homeArtist.textContent = 'Check back tomorrow for a fresh pick';
  setTrackAutoplayHint('');
  if (homeBtn) { homeBtn.disabled = true; homeBtn.setAttribute('aria-label', 'Play Track of the Day'); }
  if (spotifyBtn) spotifyBtn.hidden = true;
  if (homeSpotifyBtn) homeSpotifyBtn.hidden = true;
  var prog = document.getElementById('track-progress');
  if (prog) prog.style.display = 'none';
  renderHomeMediaSection();
}

export function renderTrackReady() {
  if (!todayTrack) { renderTrackEmpty(); return; }
  var card = document.getElementById('track-card');
  var info = document.getElementById('track-info');
  var btn = document.getElementById('track-play');
  var homeBtn = document.getElementById('home-media-track-play');
  var spotifyBtn = document.getElementById('track-spotify');
  var homeSpotifyBtn = document.getElementById('home-media-track-spotify');
  if (card) card.classList.add('has-track');
  if (info) info.classList.remove('track-empty');
  var t = document.getElementById('track-title');
  var a = document.getElementById('track-artist');
  if (t) t.textContent = todayTrack.title || 'Today\'s track';
  if (a) a.textContent = todayTrack.artist || '';
  if (btn) btn.disabled = false;
  var homeTitle = document.getElementById('home-media-track-title');
  var homeArtist = document.getElementById('home-media-track-artist');
  if (homeTitle) homeTitle.textContent = todayTrack.title || 'Today\'s track';
  if (homeArtist) homeArtist.textContent = todayTrack.artist || '';
  setTrackAutoplayHint(todayTrack.file_url ? '' : (todayTrack.spotify_url ? 'Open Spotify to listen to this track.' : ''));
  if (homeBtn) homeBtn.disabled = !todayTrack.file_url;
  if (spotifyBtn) { spotifyBtn.hidden = !todayTrack.spotify_url; if (todayTrack.spotify_url) spotifyBtn.href = todayTrack.spotify_url; }
  if (homeSpotifyBtn) { homeSpotifyBtn.hidden = !todayTrack.spotify_url; if (todayTrack.spotify_url) homeSpotifyBtn.href = todayTrack.spotify_url; }
  trackAudio = document.getElementById('track-audio');
  renderHomeMediaSection();
}

function attemptTrackAutoplay() {
  if (trackAutoplayAttempted || !todayTrack || !todayTrack.file_url) return;
  var homeScreen = document.getElementById('screen-home');
  if (homeScreen && !homeScreen.classList.contains('active')) return;
  trackAudio = document.getElementById('track-audio');
  if (!trackAudio) return;
  trackAutoplayAttempted = true;
  trackAudio.src = todayTrack.file_url;
  trackAudio.load();
  var playRequest;
  try { playRequest = trackAudio.play(); }
  catch (error) {
    setTrackAutoplayHint('Autoplay was blocked. Tap play to listen.');
    return;
  }
  if (playRequest && typeof playRequest.then === 'function') {
    playRequest.then(function() {
      setTrackAutoplayHint('');
    }).catch(function() {
      // Browsers commonly block audible autoplay until the visitor taps play.
      setTrackAutoplayHint('Autoplay was blocked. Tap play to listen.');
    });
  }
}

export function toggleTrackPlay() {
  if (!todayTrack || !trackAudio || !todayTrack.file_url) return;
  if (trackIsPlaying) {
    trackAudio.pause();
  } else {
    if (!trackAudio.src && todayTrack.file_url) {
      trackAudio.src = todayTrack.file_url;
      trackAudio.load();
    }
    trackAudio.play().catch(function(){ /* autoplay blocked or load error */ });
  }
}

export function updateTrackPlayButtons() {
  var iconPath = trackIsPlaying ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M8 5v14l11-7z';
  var label = trackIsPlaying ? 'Pause Track of the Day' : 'Play Track of the Day';
  ['track-play', 'home-media-track-play'].forEach(function(id) {
    var button = document.getElementById(id);
    if (!button) return;
    button.setAttribute('aria-label', label);
    var svg = button.querySelector('svg');
    if (svg) svg.innerHTML = '<path d="' + iconPath + '"/>';
  });
}

export function onTrackLoaded() {
  // metadata loaded — nothing needed yet
}

export function updateTrackProgress() {
  if (!trackAudio) return;
  var prog = document.getElementById('track-progress');
  var fill = document.getElementById('track-progress-fill');
  if (!prog || !fill) return;
  prog.style.display = 'block';
  var pct = 0;
  if (trackAudio.duration && isFinite(trackAudio.duration)) {
    pct = (trackAudio.currentTime / trackAudio.duration) * 100;
  }
  fill.style.width = pct + '%';
}

export function onTrackEnded() {
  trackIsPlaying = false;
  var card = document.getElementById('track-card');
  var icon = document.getElementById('track-play-icon');
  if (card) card.classList.remove('playing');
  if (icon) icon.innerHTML = '<path d="M8 5v14l11-7z"/>';
  updateTrackPlayButtons();
  var fill = document.getElementById('track-progress-fill');
  if (fill) fill.style.width = '0%';
}

// Update play/pause icon + state on play & pause events
document.addEventListener('play', function(e){
  if (e.target && e.target.id === 'track-audio') {
    setTrackAutoplayHint('');
    trackIsPlaying = true;
    var card = document.getElementById('track-card');
    var icon = document.getElementById('track-play-icon');
    if (card) card.classList.add('playing');
    if (icon) icon.innerHTML = '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>';
    updateTrackPlayButtons();
  }
}, true);
document.addEventListener('pause', function(e){
  if (e.target && e.target.id === 'track-audio') {
    trackIsPlaying = false;
    var card = document.getElementById('track-card');
    var icon = document.getElementById('track-play-icon');
    if (card) card.classList.remove('playing');
    if (icon) icon.innerHTML = '<path d="M8 5v14l11-7z"/>';
    updateTrackPlayButtons();
  }
}, true);

// Direct vacancy posting and employer registration stay closed, but visitors
// can still contact the team through the always-open form — see
// openPostJobSheet() in app-sheets.js, which opens the always-open
// "Post a job" enquiry form (post-job-overlay, FirstJobly-style lead form).
// WhatsApp stays available as a secondary link inside that sheet.
export function openVacancyLockedSheet() { openPostJobSheet(); }
export function openEmployerLockedSheet() { openPostJobSheet(); }


// ----- Vacancies -----
export function parseVacancyClosingDate(value) {
  if (!value) return null;
  var s = String(value).trim(), m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if ((m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/))) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  m = s.match(/^(\d{1,2})\s+([A-Za-z]{3,9})\.?\s+(\d{4})/);
  if (m) {
    var months = { jan:0, january:0, feb:1, february:1, mar:2, march:2, apr:3, april:3, may:4, jun:5, june:5, jul:6, july:6, aug:7, august:7, sep:8, sept:8, september:8, oct:9, october:9, nov:10, november:10, dec:11, december:11 };
    var month = months[m[2].toLowerCase()];
    if (month !== undefined) return new Date(Date.UTC(+m[3], month, +m[1]));
  }
  return null;
}
export function isVacancyExpired(v) {
  var closing = parseVacancyClosingDate(v && v.closing_date);
  if (!closing || isNaN(closing.getTime())) return false;
  var today = new Date();
  var todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return closing.getTime() < todayUtc;
}
export function filterExpiredVacancies(rows) {
  return (rows || []).filter(function(v) { return !isVacancyExpired(v); });
}
export async function getVacancies() {
  var columns = 'id,agency_id,employer_id,title,company,company_photo,location,closing_date,notes,link,email,phone,remote,experience_level,employment_type,contract_type,work_schedule,hours,salary,start_date,created_at,source_type,is_featured,featured_until,featured_order';
  var pageSize = 1000;
  var rows = [];
  // Public vacancy reads are served by the Cloudflare Worker (R2 snapshot).
  // If startup is unavailable, still fetch a current bounded page rather than
  // presenting an old local cache as if it were the live directory.
  try {
    var live = await fetchVacancyPageFromWorker({ limit: 100, cursor: '' });
    if (live && Array.isArray(live.vacancies)) return filterExpiredVacancies(live.vacancies);
  } catch (error) { console.warn('live vacancy fallback', error); }
  return filterExpiredVacancies(markLoadError([]));
}
export async function getEmployerVacancies() {
  var columns = 'id,agency_id,employer_id,title,company,company_photo,location,closing_date,notes,link,email,phone,remote,experience_level,employment_type,contract_type,work_schedule,hours,salary,start_date,created_at,source_type';
  var pageSize = 1000;
  // Employer vacancy browsing is public and must stay on the bounded Worker
  // API; do not reintroduce a direct PostgREST table scan here.
  return [];
}
export async function getAgencyAdzunaVacancies() {
  var columns = 'id,agency_id,employer_id,title,company,company_photo,location,closing_date,notes,link,email,phone,remote,experience_level,employment_type,contract_type,work_schedule,hours,salary,start_date,created_at,source_type';
  // Public source pages use fetchVacancyPageFromWorker() below.
  return [];
}
export async function getGeneralVacancyCount() {
  // Counts come from /api/startup, backed by D1. A failed Worker request must
  // not turn into a public PostgREST count request.
  return null;
}
// Fallback for when /api/startup is unreachable and loadAll() falls back to
// direct Supabase reads — mirrors the worker's per-folder counts (see
// DEDICATED_FOLDERS in Cloudflare-worker/worker.js) with 5 small indexed
// count queries instead of one big row fetch.
export async function getDedicatedVacancyCounts() {
  var folders = { himalayas: ['himalayas'], adzuna: ['adzuna'], retail: ['retail','shoprite','picknpay','woolworths','truworths','spar'], bizcommunity: ['bizcommunity'], remotive: ['remotive','realworkfromanywhere','himalayas-rss','weworkremotely','remote'] };
  var out = { himalayas: 0, adzuna: 0, retail: 0, bizcommunity: 0, remotive: 0 };
  return null;
}
export function isDedicatedVacancySource(sourceType) {
  return ['himalayas', 'adzuna', 'retail', 'shoprite', 'picknpay', 'woolworths', 'truworths', 'spar', 'career_board', 'bizcommunity', 'remotive', 'realworkfromanywhere', 'himalayas-rss', 'weworkremotely', 'remote'].indexOf(String(sourceType || '').toLowerCase()) !== -1;
}
export function isGeneralDirectoryVacancy(v) {
  // Job-board ATS feeds (TopJob Seeker, GovPosts, MyJobMag...) are General vacancies. They used to be
  // excluded here by agency id and by the 'ats_' id prefix although no folder existed for them, so
  // they were counted but never listed anywhere. Remote feeds are dedicated and live in Remote jobs.
  // ATS feed rows have their own ATS folder and agency-owned rows their own Agency folder, so neither is General.
  return !!v && !v.employer_id && !isDedicatedVacancySource(v.source_type) && !isDedicatedVacancySource(v.ats_feed_id) &&
    String(v.source_type || '').toLowerCase() !== 'ats' && !hasAssignedAgency(v);
}
export function hasAssignedAgency(v) {
  // Dedicated external sources (Himalayas, Adzuna, retail feeds) must
  // only ever appear in their own folder, never counted or listed as an
  // agency vacancy, even if agency_id was ever set on the row.
  return !!v && !!v.agency_id && v.agency_id !== 'general' && v.agency_id !== 'employer' && !v.employer_id &&
    String(v.source_type || '').toLowerCase() !== 'ats' && !v.ats_feed_id &&
    !isDedicatedVacancySource(v.source_type);
}
export function normalizeAgencyMatchText(value) {
  return String(value || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}
export function matchVacanciesToEmployers(rows, employers) {
  var list = rows || [];
  var directory = Array.isArray(employers) ? employers : (Array.isArray(employersCache) ? employersCache : []);
  var prepared = directory.map(function(e) {
    return { employer: e, name: normalizeAgencyMatchText(e.name) };
  }).filter(function(x){ return x.name.length >= 6 && !/^(recruitment|recruitment agency|staffing|staffing solutions|solutions|group|company|employer|jobs|careers|human resources|hr)$/.test(x.name); }).sort(function(a,b){ return b.name.length - a.name.length; });
  list.forEach(function(v) {
    // Preserve explicit ownership and keep dedicated/ATS feeds in their own
    // source folders. Only unallocated directory rows are eligible here.
    if (!v || v.employer_id || v.agency_id && v.agency_id !== 'general' && v.agency_id !== 'employer' ||
        isDedicatedVacancySource(v.source_type) || String(v.source_type || '').toLowerCase() === 'ats' || v.ats_feed_id) return;
    var company = normalizeAgencyMatchText(v.company || v.employer_name);
    if (!company || company.length < 6) return;
    var matches = prepared.filter(function(x){
      return company === x.name || company.indexOf(x.name) === 0 || x.name.indexOf(company) === 0;
    });
    var match = matches.length && matches[0].name === (matches[1] || {}).name ? null : matches[0];
    if (match) {
      v.employer_id = match.employer.id;
      v.agency_id = 'employer';
      if (match.employer.photo) v.company_photo = match.employer.photo;
    }
  });
  return list;
}
export function matchVacanciesToAgencies(rows, agencies) {
  var list = rows || [];
  var directory = agencies || agenciesCache || [];
  var prepared = directory.map(function(a) {
    return { agency: a, name: normalizeAgencyMatchText(a.name) };
  }).filter(function(x){ return x.name.length >= 6; });
  list.forEach(function(v) {
    // Dedicated external sources (Himalayas, Adzuna, retail feeds) keep
    // their own folder as the single source of truth and must never be
    // re-tagged with an agency_id, or they leak into that agency's hub page
    // and the Agency Vacancies folder in addition to their own folder.
    if (!v || v.employer_id || v.agency_id && v.agency_id !== 'general' || isDedicatedVacancySource(v.source_type)) return;
    var company = normalizeAgencyMatchText(v.company);
    if (!company || company.length < 6) return;
    // Only an exact name match, or one name being a clean prefix of the other
    // (e.g. "ABC Recruitment" vs "ABC Recruitment Pty Ltd"), counts as a match.
    // A plain "contains anywhere" substring test used to match any agency whose
    // name merely shared a short generic word (e.g. "Recruitment", "Group",
    // "Solutions") with the vacancy's company field -- silently re-tagging
    // unrelated general or scraped vacancies with that agency's agency_id and
    // pulling them into that agency's page.
    var match = prepared.find(function(x){
      return company === x.name || company.indexOf(x.name) === 0 || x.name.indexOf(company) === 0;
    });
    if (match) {
      v.agency_id = match.agency.id;
      if (match.agency.photo) v.company_photo = match.agency.photo;
    }
  });
  return list;
}
export function generalVacancyQueryState() {
  return {
    q: ((document.getElementById('allvacancies-search')||{}).value || '').trim(),
    remote: ((document.getElementById('allvacancies-remote')||{}).value || ''),
    exp: ((document.getElementById('allvacancies-exp')||{}).value || '')
  };
}
export function generalVacancyQueryKeyFor(state) {
  return [state.q, state.remote, state.exp].join('|').toLowerCase();
}
/* Vacancy page transport shared by EVERY vacancy folder (General, Agency counts, ATS, Retail,
   Himalayas, Adzuna, Bizcommunity, Remote). Previously a single un-timed fetch: a slow or hung
   Worker request left "Loading vacancies..." on screen forever and any failure was swallowed
   into an empty list. Now: per-attempt timeout, one retry, in-flight de-duplication, a short
   in-memory page cache (instant re-opens + prefetch hits) and a stale-copy fallback. */
var VACANCY_FETCH_TIMEOUT_MS = 8000;
var VACANCY_FETCH_RETRY_TIMEOUT_MS = 12000;
var VACANCY_PAGE_CACHE_TTL_MS = 120000;
var vacancyPageCache = {};
var vacancyPageInflight = {};
function vacancyPageKey(params) {
  return Object.keys(params || {}).filter(function(k) {
    return params[k] !== undefined && params[k] !== null && params[k] !== '';
  }).sort().map(function(k) { return k + '=' + String(params[k]); }).join('&');
}
function qualityFilteredVacancyPage(payload) {
  if (!payload || !Array.isArray(payload.vacancies)) return payload;
  return Object.assign({}, payload, { vacancies: filterVacanciesByQuality(payload.vacancies) });
}
async function fetchVacancyPageOnce(url, timeoutMs) {
  var controller = typeof AbortController === 'function' ? new AbortController() : null;
  var timer = controller ? setTimeout(function() { controller.abort(); }, timeoutMs) : null;
  try {
    var response = await fetch(url, { method: 'GET', headers: { Accept: 'application/json' }, signal: controller ? controller.signal : undefined });
    if (!response.ok) throw new Error('vacancies ' + response.status);
    var payload = await response.json();
    if (!payload || !Array.isArray(payload.vacancies)) throw new Error('vacancies bad payload');
    return payload;
  } finally { if (timer) clearTimeout(timer); }
}
async function fetchVacancyPageFromNetwork(params) {
  var url = new URL(R2_WORKER_URL + '/api/vacancies');
  Object.keys(params || {}).forEach(function(key) {
    var value = params[key];
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  });
  try {
    return await fetchVacancyPageOnce(url.toString(), VACANCY_FETCH_TIMEOUT_MS);
  } catch (first) {
    // One retry covers a cold Worker isolate / flaky mobile connection. Skip it when offline.
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw first;
    await new Promise(function(resolve) { setTimeout(resolve, 400); });
    return await fetchVacancyPageOnce(url.toString(), VACANCY_FETCH_RETRY_TIMEOUT_MS);
  }
}
export async function fetchVacancyPageFromWorker(params) {
  if (R2_WORKER_URL) {
    var key = vacancyPageKey(params);
    var hit = vacancyPageCache[key];
    if (hit && Date.now() - hit.at < VACANCY_PAGE_CACHE_TTL_MS) return qualityFilteredVacancyPage(hit.payload);
    try {
      if (!vacancyPageInflight[key]) {
        vacancyPageInflight[key] = fetchVacancyPageFromNetwork(params).then(function(payload) {
          payload = qualityFilteredVacancyPage(payload);
          vacancyPageCache[key] = { at: Date.now(), payload: payload };
          return payload;
        }).finally(function() { delete vacancyPageInflight[key]; });
      }
      return await vacancyPageInflight[key];
    } catch(e) {
      // A stale copy beats a spinner or an error when the network is slow or down.
      if (hit) return qualityFilteredVacancyPage(hit.payload);
      console.warn('vacancy page unavailable', e && e.message);
    }
  }
  if (window.__saStaticData) {
    var sourceNames = params && params.source ? String(params.source).split(',') : null;
    var rows = (staticVacanciesCache || []).filter(function(v) {
      if (!filterVacanciesByQuality([v]).length) return false;
      if (params.employer_id && String(v.employer_id || '') !== String(params.employer_id)) return false;
      if (sourceNames && sourceNames.length && sourceNames.indexOf(String(v.source_type || '')) === -1) return false;
      if (params.scope === 'general' && !isGeneralDirectoryVacancy(v)) return false;
      if (params.location && String(v.location || '').toLowerCase().indexOf(String(params.location).toLowerCase()) === -1) return false;
      if (params.remote && String(v.remote || '') !== String(params.remote)) return false;
      if (params.experience && String(v.experience_level || '') !== String(params.experience)) return false;
      if (params.q && [v.title, v.company, v.location, v.notes].join(' ').toLowerCase().indexOf(String(params.q).toLowerCase()) === -1) return false;
      return !isVacancyExpired(v);
    });
    rows.sort(function(a, b) { return new Date(b.created_at || 0) - new Date(a.created_at || 0) || String(b.id).localeCompare(String(a.id)); });
    var limit = Number(params.limit) || 30;
    var offset = Number(params.cursor) || 0;
    return { vacancies: rows.slice(offset * limit, (offset + 1) * limit), next_cursor: (offset + 1) * limit < rows.length ? String(offset + 1) : null, total: rows.length };
  }
  return null;
}
/* Warm the first page of every folder while the user is on the overview, so tapping a folder
   is instant. Staggered on idle time, one at a time, and skipped on Data Saver / slow links. */
var vacancyFoldersPrefetched = false;
export function prefetchVacancyFolders() {
  if (vacancyFoldersPrefetched) return;
  try {
    var conn = navigator.connection || {};
    if (conn.saveData || /(^|-)2g$/.test(String(conn.effectiveType || ''))) return;
  } catch(e) {}
  vacancyFoldersPrefetched = true;
  var jobs = [{ scope: 'general', limit: generalVacancyPageSize }];
  Object.keys(DEDICATED_VACANCY_FOLDER_SOURCES).forEach(function(folder) {
    jobs.push({ source: DEDICATED_VACANCY_FOLDER_SOURCES[folder].join(','), limit: dedicatedVacancyPageSize });
  });
  var idle = window.requestIdleCallback || function(fn) { return setTimeout(fn, 400); };
  (function next() {
    var params = jobs.shift();
    if (!params) return;
    idle(function() {
      Promise.resolve(fetchVacancyPageFromWorker(params)).catch(function() {}).then(next);
    });
  })();
}
export function prefetchVacancyFolder(folder) {
  var params = folder === 'general' ? { scope: 'general', limit: generalVacancyPageSize }
    : DEDICATED_VACANCY_FOLDER_SOURCES[folder] ? { source: DEDICATED_VACANCY_FOLDER_SOURCES[folder].join(','), limit: dedicatedVacancyPageSize } : null;
  if (params) Promise.resolve(fetchVacancyPageFromWorker(params)).catch(function() {});
}
export async function fetchGeneralVacancyPage(state, page) {
  var workerPage = await fetchVacancyPageFromWorker({
    scope: 'general', q: state.q, remote: state.remote, experience: state.exp,
    limit: generalVacancyPageSize, cursor: page > 0 ? generalVacancyNextCursor : ''
  });
  if (workerPage) {
    // Keep the category badge aligned with the same filtered inventory that
    // feeds the folder. This also repairs an older startup snapshot whose
    // aggregate count was zero even though the public General endpoint has
    // live rows.
    if (typeof workerPage.total === 'number') {
      set_generalVacancyCount(workerPage.total);
      set_generalVacancyCountLoaded(true);
    }
    set_generalVacancyNextCursor( workerPage.next_cursor || null);
    return workerPage.vacancies;
  }
  // The Worker owns public vacancy serving and caps each response. Do not fall back to a
  // direct PostgREST page. Throw so the folder shows "Could not load" + Try again instead of
  // a misleading empty list or an endless spinner.
  throw new Error('General vacancies unavailable');
}
export async function fetchProfessionVacancyPage(profession, state, page) {
  var workerPage = await fetchVacancyPageFromWorker({
    profession: profession, q: state.q, remote: state.remote, experience: state.exp,
    limit: dedicatedVacancyPageSize, cursor: page > 0 ? dedicatedVacancyNextCursor : ''
  });
  if (!workerPage) throw new Error('Profession vacancies unavailable');
  if (typeof workerPage.total === 'number') dedicatedVacancyCounts[profession] = workerPage.total;
  set_dedicatedVacancyNextCursor(workerPage.next_cursor || null);
  return workerPage.vacancies;
}
// Source-type groupings for the 5 dedicated-source folders, mirroring the
// classifier functions in renderAllVacanciesList() (isHimalayasVacancy etc.)
// and DEDICATED_FOLDERS in Cloudflare-worker/worker.js.
export var DEDICATED_VACANCY_FOLDER_SOURCES = {
  himalayas: ['himalayas'],
  adzuna: ['adzuna'],
  retail: ['retail', 'shoprite', 'picknpay', 'woolworths', 'truworths', 'spar'],
  bizcommunity: ['bizcommunity'],
  remotive: ['remotive', 'realworkfromanywhere', 'himalayas-rss', 'weworkremotely', 'remote'],
  ats: ['ats']
};
// Each dedicated folder (Himalayas, Adzuna, Government, Retail,
// Learnerships) used to be a client-side filter over the fully-preloaded
// vacanciesCache. That cache no longer carries these ~8,700 rows (see
// worker.js loadStartupData), so each folder now fetches its own page
// directly, the same way fetchGeneralVacancyPage() already does.
export async function fetchDedicatedVacancyPage(folder, state, page) {
  var sources = DEDICATED_VACANCY_FOLDER_SOURCES[folder];
  if (!sources) return [];
  var workerPage = await fetchVacancyPageFromWorker({
    source: sources.join(','), q: state.q, remote: state.remote, experience: state.exp,
    limit: dedicatedVacancyPageSize, cursor: page > 0 ? dedicatedVacancyNextCursor : ''
  });
  if (workerPage) {
    set_dedicatedVacancyNextCursor( workerPage.next_cursor || null);
    return workerPage.vacancies;
  }
  throw new Error('Vacancies unavailable');
}
export async function upsertVacancy(v) {
  try {
    var mutation = supabaseClient.from('vacancies').upsert(v);
    var result = isAdmin ? await mutation.select('*').single() : await mutation;
    if (!result.error) {
      if (isAdmin) await writeThroughD1Mirror('vacancies', Object.assign({}, v, result.data || {}));
      return true;
    }
    console.error('vacancy upsert', result.error);
    if (result.error.message && result.error.message.indexOf('column') > -1) {
      var safe = { id:v.id, agency_id:v.agency_id||'general', title:v.title||'', company:v.company||'', location:v.location||'', closing_date:v.closing_date||'', notes:v.notes||'', link:v.link||'', email:v.email||'', phone:v.phone||'' };
      var retryMutation = supabaseClient.from('vacancies').upsert(safe);
      var retry = isAdmin ? await retryMutation.select('*').single() : await retryMutation;
      if (!retry.error) {
        if (isAdmin) await writeThroughD1Mirror('vacancies', Object.assign({}, safe, retry.data || {}));
        return true;
      }
    }
  } catch(e) { console.error('vacancy upsert', e); }
  var arr = readLocal('vacancies');
  var i = arr.findIndex(function(x){ return x.id === v.id; });
  if (i >= 0) arr[i] = Object.assign({}, arr[i], v); else arr.push(v);
  writeLocal('vacancies', arr);
  return false;
}
export async function removeVacancy(id) {
  try {
    var result = await supabaseClient.from('vacancies').delete().eq('id', id);
    if (result.error) { console.error('vacancy delete', result.error); return false; }
    if (isAdmin) await writeThroughD1Mirror('vacancies', id, 'delete');
    return true;
  } catch(e){ console.error('vacancy delete', e); return false; }
}
// Elapsed-time TTL expiry was removed: a vacancy is only ever considered
// gone once something has actually verified it's gone (currently
// scripts/verify-jobmail.mjs for Job Mail, which fetches each listing's
// own link and deletes on a real dead signal — 404/410, a redirect to a
// generic listing page, or matching "closed/filled/expired" wording).
// isVacancyExpired()/purgeExpiredVacancies() and the daily
// delete_expired_vacancies() Postgres job (see supabase/migrations) have
// both been retired — neither ever checked whether a listing was actually
// still live, only how old it was, which is exactly the guessing this
// removes. Sources with no real verification pass yet (manually-posted
// agency vacancies, Adzuna, Himalayas, retail) are
// currently never auto-removed at all as a result — see the chat reply
// this shipped with for what that means and the options for closing that
// gap per source.

/* ── Data: REPORTS ───────────────────────────────────
   `reports` table exists but RLS blocks anonymous inserts. We try the
   live insert first; if RLS blocks it we store locally AND offer to send
   via the support WhatsApp/email so the report always reaches the admin. */
export function readLocalReports() {
  try { return JSON.parse(localStorage.getItem('sa_reports_local') || '[]'); } catch(e){ return []; }
}
export function writeLocalReports(arr) {
  try { localStorage.setItem('sa_reports_local', JSON.stringify(arr)); } catch(e){}
}
export async function submitReportToSupabase(payload) {
  // Use same pattern as suggestions: insert without .select()
  // (.select() requires SELECT RLS permission which anon users don't have)
  var safePayload = {
    agency_name: payload.agency_name || null,
    reason: payload.reason || null,
    details: payload.details || null,
    status: payload.status || 'open'
  };
  // Only include agency_id if it's a valid value (avoid FK errors)
  if (payload.agency_id) safePayload.agency_id = payload.agency_id;
  if (payload.user_id) safePayload.user_id = payload.user_id;
  var { error } = await supabaseClient.from('reports').insert([safePayload]);
  if (error) { console.error('report insert', error); return { ok: false, error: error }; }
  return { ok: true };
}

// Marks an array result as having come from a failed fetch (network error,
// Supabase error, etc.) without changing its shape — callers elsewhere just
// see a plain array. loadAll() checks this flag to decide whether to (a)
// keep showing the last good cached data instead of wiping it to empty, and
// (b) surface the retry banner. See initIdleResumeRefresh/retryLoadAll.
export function markLoadError(arr) { try { arr.__loadError = true; } catch(e) {} return arr; }

// ----- Local data cache: lets the app paint instantly from the last
// successful load while fresh data streams in behind the scenes, instead
// of showing a blank screen every time while Supabase responds. -----
//
// This holds the FULL dataset (every agency, branch, vacancy, employer) —
// easily hundreds of KB of JSON on an active install. localStorage's
// getItem/setItem are synchronous, so stringifying/parsing a payload that
// size blocks the main thread and can visibly jank the UI, especially on
// low-end phones. IndexedDB does the same job asynchronously, off the
// main thread, so it never blocks a render. We keep a tiny hand-rolled
// promise wrapper here rather than pulling in idb/Dexie as a dependency,
// since this is the only place in the app that needs it.
export var DATA_CACHE_DB = 'sa_data_cache_db';
export var DATA_CACHE_STORE = 'kv';
export var DATA_CACHE_KEY = 'sa_data_cache_v1';
export var lastDataRefreshAt = null;
export var cachedVacancyTotal = null;

export function openDataCacheDB() {
  return new Promise(function(resolve, reject) {
    if (!window.indexedDB) { reject(new Error('IndexedDB unavailable')); return; }
    var req = indexedDB.open(DATA_CACHE_DB, 1);
    req.onupgradeneeded = function() {
      if (!req.result.objectStoreNames.contains(DATA_CACHE_STORE)) req.result.createObjectStore(DATA_CACHE_STORE);
    };
    req.onsuccess = function() { resolve(req.result); };
    req.onerror = function() { reject(req.error); };
  });
}
export async function idbGet(key) {
  var db = await openDataCacheDB();
  return new Promise(function(resolve, reject) {
    var req = db.transaction(DATA_CACHE_STORE, 'readonly').objectStore(DATA_CACHE_STORE).get(key);
    req.onsuccess = function() { resolve(req.result); };
    req.onerror = function() { reject(req.error); };
  });
}
export async function idbSet(key, value) {
  var db = await openDataCacheDB();
  return new Promise(function(resolve, reject) {
    var tx = db.transaction(DATA_CACHE_STORE, 'readwrite');
    tx.objectStore(DATA_CACHE_STORE).put(value, key);
    tx.oncomplete = function() { resolve(); };
    tx.onerror = function() { reject(tx.error); };
  });
}

export function formatDataAge(timestamp) {
  if (!timestamp) return '';
  var age = Math.max(0, Date.now() - timestamp);
  if (age < 60000) return 'just now';
  var minutes = Math.floor(age / 60000);
  if (minutes < 60) return minutes + ' min ago';
  var hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + ' hr ago';
  return Math.floor(hours / 24) + ' days ago';
}
export function vacancyScreenStateMarkup(screen, hasRows, hasQuery) {
  if (hasRows) return '';
  var message = 'New listings will appear here once they are posted.';
  if (screen === 'search') message = hasQuery ? 'Try a different agency name, trade, role, or location.' : 'Find agencies, vacancies, trades, or locations.';
  else if (screen === 'saved') message = 'Use the star on a vacancy card to keep it here for later.';
  else if (screen === 'employer') message = 'New employer listings will appear here after they are saved.';
  else if (screen === 'manager') message = 'No vacancies added yet.';
  else if (screen === 'all') message = hasQuery ? 'Try a different search or adjust your filters.' : message;
  return '<div class="screen-state" data-screen="' + screen + '" data-vacancy-state="empty">' + message + '</div>';
}

export function connectionStatusLabel(state, timestamp, isOnline) {
  var isOffline = state === 'offline' || !isOnline;
  if (state === 'loading') return 'Updating listings…';
  if (isOffline) return timestamp ? 'Offline · showing saved listings from ' + formatDataAge(timestamp) : 'Offline · saved listings only';
  if (state === 'cached') return timestamp ? 'Saved listings · last checked ' + formatDataAge(timestamp) : 'Saved listings · waiting for connection';
  if (state === 'error') return timestamp ? 'Could not refresh · showing listings from ' + formatDataAge(timestamp) : 'Could not refresh the latest listings';
  if (state === 'live') return 'Live listings · updated ' + formatDataAge(timestamp || Date.now());
  return '';
}
export function setConnectionStatus(state, timestamp) {
  var el = document.getElementById('connection-status');
  if (!el) return;
  var isOffline = state === 'offline' || !navigator.onLine;
  var label = connectionStatusLabel(state, timestamp, navigator.onLine);
  el.textContent = label;
  el.dataset.state = state;
  el.classList.toggle('show', !!label);
  el.title = timestamp ? 'Last successful listing refresh: ' + new Date(timestamp).toLocaleString() : '';
}

export function initConnectionStatus() {
  window.addEventListener('offline', function() { setConnectionStatus('offline', lastDataRefreshAt); try { trackEvent('offline_detected', 'pwa', null); } catch(e) {} });
  window.addEventListener('online', function() {
    setConnectionStatus('loading', lastDataRefreshAt);
    loadAll();
  });
  setConnectionStatus(navigator.onLine ? (lastDataRefreshAt ? 'cached' : 'loading') : 'offline', lastDataRefreshAt);
}
export async function saveDataCache() {
  var payload = {
    agencies: agenciesCache,
    branches: branchesCache,
    vacancies: vacanciesCache,
    allVacancies: staticVacanciesCache.length ? staticVacanciesCache : vacanciesCache,
    generalVacancyCount: generalVacancyCount,
    vacancyTotal: (generalVacancyCountLoaded && dedicatedVacancyCountsLoaded)
      ? generalVacancyCount + vacanciesCache.length + dedicatedVacancyGrandTotal()
      : cachedVacancyTotal,
    employers: employersCache,
    poolCount: poolCandidateCount,
    savedAt: Date.now()
  };
  try {
    await idbSet(DATA_CACHE_KEY, payload);
  } catch(e) {
    // IndexedDB unavailable (private-browsing lockdown, disabled, old
    // browser) — fall back to localStorage so nothing is lost, same as
    // the rest of this file's offline-write functions do.
    try { localStorage.setItem(DATA_CACHE_KEY, JSON.stringify(payload)); } catch(e2) { /* storage full or unavailable — safe to skip */ }
  }
}
export async function loadDataCache() {
  var d = null;
  try { d = await idbGet(DATA_CACHE_KEY); } catch(e) { /* IndexedDB unavailable — fall through */ }
  if (!d) {
    // One-time migration: older installs of this app have the cache in
    // localStorage. Pick it up once, move it into IndexedDB, and stop
    // touching localStorage for this key from then on.
    try {
      var raw = localStorage.getItem(DATA_CACHE_KEY);
      if (raw) {
        d = JSON.parse(raw);
        if (d) { idbSet(DATA_CACHE_KEY, d).catch(function(){}); localStorage.removeItem(DATA_CACHE_KEY); }
      }
    } catch(e) {}
  }
  if (!d || !Array.isArray(d.agencies)) return false;
  set_agenciesCache( d.agencies || []);
  set_branchesCache( d.branches || []);
  set_vacanciesCache( d.vacancies || []);
  set_staticVacanciesCache( d.allVacancies || d.vacancies || []);
  set_generalVacancyCount( (typeof d.generalVacancyCount === 'number') ? d.generalVacancyCount : 0);
  cachedVacancyTotal = (typeof d.vacancyTotal === 'number') ? d.vacancyTotal : null;
  set_employersCache( d.employers || []);
  set_poolCandidateCount( (typeof d.poolCount === 'number') ? d.poolCount : 0);
  lastDataRefreshAt = (typeof d.savedAt === 'number') ? d.savedAt : null;
  return true;
}

export var startupDataPromise = null;
export var startupDataSource = '';
export var startupDataResolved = false;
export async function fetchStartupDataOnce() {
  startupDataSource = '';
  var earlyStartup = window.__saStartupEarly;
  window.__saStartupEarly = null;
  function validStartup(payload) {
    return !!(payload && Array.isArray(payload.agencies) && Array.isArray(payload.branches) && Array.isArray(payload.vacancies) && Array.isArray(payload.employers) && payload.counts && payload.settings);
  }
  var workerPayload = null;
  if (earlyStartup) {
    var earlyTimer = null;
    try {
      var timeoutPromise = new Promise(function(resolve){ earlyTimer = setTimeout(function(){ resolve(null); }, 7000); });
      workerPayload = await Promise.race([earlyStartup, timeoutPromise]);
    } catch(e) { workerPayload = null; }
    if (earlyTimer) clearTimeout(earlyTimer);
  }
  for (var workerAttempt = 0; workerAttempt < 2 && !validStartup(workerPayload); workerAttempt++) {
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timeout = controller ? setTimeout(function(){ controller.abort(); }, 7000) : null;
    try {
      var response = await fetch(STARTUP_DATA_URL, { method:'GET', headers:{ Accept:'application/json' }, signal:controller ? controller.signal : undefined });
      if (timeout) clearTimeout(timeout);
      workerPayload = response.ok ? await response.json() : null;
    } catch(e) {
      if (timeout) clearTimeout(timeout);
      workerPayload = null;
      console.warn('Worker startup data load attempt ' + (workerAttempt + 1), e);
    }
  }
  if (validStartup(workerPayload)) { startupDataSource = 'worker'; return workerPayload; }
  if (staticDataEnabled) {
    try {
      var staticUrl = STATIC_DATA_URL + (STATIC_DATA_URL.indexOf('?') === -1 ? '?' : '&') + 'v=' + Date.now();
      var staticResponse = await fetch(staticUrl, { method:'GET', cache:'no-store', headers:{ Accept:'application/json' } });
      var staticPayload = staticResponse.ok ? await staticResponse.json() : null;
      if (validStartup(staticPayload)) { startupDataSource = 'static'; return staticPayload; }
    } catch(e) { console.warn('static data load', e); }
  }
  return null;
}
// ----- Deferred job descriptions -----
// data/startup.json ships vacancies WITHOUT their `notes` (about half of its bytes) so the first
// screen can render sooner. The descriptions live in data/vacancy-notes.json ({ id: notes }); we
// fetch that at idle after first render and merge it into every in-memory vacancy list.
export var deferredNotesStarted = false;
export function applyDeferredVacancyNotes(map) {
  var payload = window.__saStartupPayload;
  var lists = [
    payload && payload.vacancies,
    typeof staticVacanciesCache !== 'undefined' ? staticVacanciesCache : null,
    typeof vacanciesCache !== 'undefined' ? vacanciesCache : null,
    typeof vacancyOverviewExtraRows !== 'undefined' ? vacancyOverviewExtraRows : null
  ];
  lists.forEach(function(list) {
    (list || []).forEach(function(v) {
      if (v && v.id != null && !v.notes && map[v.id]) v.notes = map[v.id];
    });
  });
}
export function scheduleDeferredVacancyNotes(startup) {
  if (!startup || !startup.notes_url || deferredNotesStarted) return;
  deferredNotesStarted = true;
  var refresh = function(attempt) {
    // Re-rendering the vacancy list would collapse a card the user is reading, so wait for it to close.
    var openCard = document.querySelector('#screen-allvacancies .vac-card.open');
    if (openCard && attempt < 6) { setTimeout(function() { refresh(attempt + 1); }, 2000); return; }
    if (typeof filterAndRenderCached === 'function') filterAndRenderCached();
    var screen = document.getElementById('screen-allvacancies');
    if (screen && screen.classList.contains('active') && !openCard && typeof window.renderAllVacanciesList === 'function') window.renderAllVacanciesList();
  };
  var run = function() {
    fetch(startup.notes_url, { method: 'GET', cache: 'no-cache', headers: { Accept: 'application/json' } })
      .then(function(r) { return r.ok ? r.json() : null; })
      .then(function(map) {
        if (!map || typeof map !== 'object') { deferredNotesStarted = false; return; }
        applyDeferredVacancyNotes(map);
        window.__saVacancyNotesReady = true;
        refresh(0);
        if (typeof saveDataCache === 'function') saveDataCache();
      })
      .catch(function() { deferredNotesStarted = false; });
  };
  setTimeout(function() {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 4000 });
    else run();
  }, 300);
}

export function getStartupData(forceFresh) {
  if (forceFresh) {
    startupDataPromise = null;
    startupDataSource = '';
    startupDataResolved = false;
  }
  if (startupDataPromise) return startupDataPromise;
  startupDataResolved = false;
  startupDataPromise = fetchStartupDataOnce();
  startupDataPromise.then(function(payload){
    startupDataResolved = true;
    if (!payload) startupDataPromise = null;
  }, function(){ startupDataResolved = true; startupDataPromise = null; });
  return startupDataPromise;
}
export async function refreshLiveVacancyPreview(startup) {
  if (!startup || !R2_WORKER_URL) return startup;
  try {
    var live = await fetchVacancyPageFromWorker({ limit: 100, cursor: '' });
    if (!live || !Array.isArray(live.vacancies) || !live.vacancies.length) return startup;
    var byId = {};
    (startup.vacancies || []).concat(live.vacancies).forEach(function(row) {
      if (row && row.id && !byId[row.id]) byId[row.id] = row;
    });
    startup.vacancies = Object.keys(byId).map(function(id){ return byId[id]; });
    if (typeof live.total === 'number') startup.counts = Object.assign({}, startup.counts, { vacancies: live.total });
    if (live.generated_at) startup.generated_at = live.generated_at;
    return startup;
  } catch (error) {
    console.warn('live vacancy preview refresh', error);
    return startup;
  }
}
export async function refreshSecondaryStartupData() {
  try {
    var employerRows = await getEmployerVacancies();
    var adzunaAgencyRows = await getAgencyAdzunaVacancies();
    var merged = (vacanciesCache || []).concat(employerRows || [], adzunaAgencyRows || []);
    matchVacanciesToEmployers(merged, employersCache);
    matchVacanciesToAgencies(merged, agenciesCache);
    var seen = {};
    set_vacanciesCache( sortVacancies(merged.filter(function(v) {
      if (!v || !v.id || seen[v.id]) return false;
      seen[v.id] = true;
      return !isGeneralDirectoryVacancy(v);
    })));
    filterAndRenderCached();
    saveDataCache();
  } catch(e) { console.warn('secondary startup refresh', e); }
  try {
    var liveGeneralCount = await getGeneralVacancyCount();
    if (typeof liveGeneralCount === 'number') {
      set_generalVacancyCount( liveGeneralCount);
      set_generalVacancyCountLoaded( true);
      updateStats();
      saveDataCache();
    }
  } catch(e) {}
}

export var loadAllRequestId = 0;
export async function loadAll(options) {
  var requestId = ++loadAllRequestId;
  var forceFresh = !!(options && options.fresh);
  setConnectionStatus(navigator.onLine ? 'loading' : 'offline', lastDataRefreshAt);
  if (navigator.onLine === false) {
    try { trackEvent('offline_launch', 'pwa', null); } catch(e) {}
    if (await loadDataCache()) {
      updateStats();
      filterAndRenderCached();
      if (typeof renderRestoredScreenContent === 'function') renderRestoredScreenContent();
    }
    setConnectionStatus('offline', lastDataRefreshAt);
    return;
  }
  // Prefer the edge-cached aggregate. If it is unavailable, preserve the
  // original independent Supabase reads so launch remains resilient.
  var startup = await getStartupData(forceFresh);
  // The aggregate is enough to render the first screen. Refresh the homepage
  // preview from the same Worker inventory in parallel, then reconcile it
  // after the first render rather than making users wait for a second request.
  var livePreviewRequest = null;
  var startupVacancyCount = 0;
  var startupVacancyTotal = null;
  if (startup) {
    startupVacancyCount = startup.vacancies.length;
    startupVacancyTotal = startup.counts && typeof startup.counts.vacancies === 'number'
      ? startup.counts.vacancies : null;
    livePreviewRequest = refreshLiveVacancyPreview(startup);
  }
  if (startup && Array.isArray(startup.vacancies)) startup = Object.assign({}, startup, {
    vacancies: filterVacanciesByQuality(startup.vacancies)
  });
  window.__saStartupPayload = startup;
  window.__saStaticData = (startup && startup.schema === 1 && Array.isArray(startup.vacancies)) ? startup : null;
  if (window.__saStaticData) set_staticVacanciesCache( filterExpiredVacancies(startup.vacancies || []));
  var authoritativeStartupVacancyTotal = startup && startup.counts && typeof startup.counts.vacancies === 'number'
    ? startup.counts.vacancies : null;
  if (authoritativeStartupVacancyTotal !== null) cachedVacancyTotal = authoritativeStartupVacancyTotal;
  var results = startup ? [
    startup.agencies, startup.branches, startup.vacancies, startup.employers,
    typeof startup.counts.general === 'number'
      ? startup.counts.general
      : (typeof startup.counts.vacancies === 'number'
          ? Math.max(0, startup.counts.vacancies - startup.vacancies.length) : null),
    typeof startup.counts.candidates === 'number' ? startup.counts.candidates : null,
    startup.counts.dedicated || null
  ] : await Promise.all([
    getAgencies(), getBranches(), getVacancies(), getEmployers(), getGeneralVacancyCount(),
    getPoolCandidateCount(), getDedicatedVacancyCounts()
  ]);
  // If a fetch failed, keep whatever was already on screen (last good cache)
  // instead of wiping it to an empty list — a failed refresh should never
  // make the directory look emptier than it did a moment ago. Track whether
  // anything failed so we can surface the retry banner below.
  var hadLoadError = false;
  if (results[0].__loadError) { hadLoadError = true; } else { set_agenciesCache( results[0]); }
  if (results[1].__loadError) { hadLoadError = true; } else { set_branchesCache( results[1]); }
  if (results[2].__loadError) { hadLoadError = true; } else {
    // Resolve imported/general records against the agency directory before
    // splitting the startup cache from the lazy General Vacancies feed.
    results[2] = filterExpiredVacancies(results[2]);
    matchVacanciesToEmployers(results[2], results[3]);
    matchVacanciesToAgencies(results[2], agenciesCache);
    set_vacanciesCache( sortVacancies((window.__saStaticData ? results[2] : results[2].filter(function(v){
      // General-folder rows are loaded lazily. Do not retain them here or
      // updateStats() would add them a second time to generalVacancyCount.
      return !isGeneralDirectoryVacancy(v);
    }))));
  }
  if (results[3].__loadError) { hadLoadError = true; } else { set_employersCache( results[3]); }
  if (typeof results[4] === 'number') { set_generalVacancyCount( results[4]); set_generalVacancyCountLoaded( true); }
  else if (results[4] === null) hadLoadError = true;
  // Not treated as a load error: the dedicated folder count badges are
  // cosmetic (they just label the folder cards), so a miss here shouldn't
  // trigger the retry banner the way a core data fetch failing would.
  if (results[6] && typeof results[6] === 'object') { set_dedicatedVacancyCounts( results[6]); set_dedicatedVacancyCountsLoaded( true); }
  if (authoritativeStartupVacancyTotal === null && generalVacancyCountLoaded && dedicatedVacancyCountsLoaded) {
    cachedVacancyTotal = generalVacancyCount + vacanciesCache.length + dedicatedVacancyGrandTotal();
  }
  setRetryBanner(hadLoadError);
  if (hadLoadError) { try { trackEvent('data_refresh_failed', 'data', null, { online: navigator.onLine !== false }); } catch(e) {} }
  if (!hadLoadError) lastDataRefreshAt = Date.now();
  setConnectionStatus(!navigator.onLine ? 'offline' : (hadLoadError ? 'error' : 'live'), lastDataRefreshAt);
  // Only overwrite the count if the query succeeded — a failed count fetch
  // should leave the last-known number on screen rather than dropping to 0.
  if (typeof results[5] === 'number') set_poolCandidateCount( results[5]);
  // Sort employers: verified first, then alphabetical
  employersCache.sort(function(a,b){
    if ((a.verified?1:0) !== (b.verified?1:0)) return (b.verified?1:0) - (a.verified?1:0);
    return (a.name||'').localeCompare(b.name||'');
  });
  // Sort agencies: verified first, then alphabetical by name
  agenciesCache.sort(function(a,b){
    var av = a.verified ? 1 : 0, bv = b.verified ? 1 : 0;
    if (av !== bv) return bv - av;            // verified sinks to top
    return (a.name||'').localeCompare(b.name||'');           // alphabetical tie-break
  });
  // SECURITY: the old token backfill ("generate a token for every agency
  // without one") was removed. Anonymous browsers can no longer write
  // manage_token values, and public reads never see them — new tokens are
  // generated by the admin console (admin.html → Regenerate ALL tokens),
  // which uses the authenticated admin_set_manager_token RPC.
  rebuildPublicListingSlugs();
  updateStats();
  loadMediaSetting();
  // Candidate totals are refreshed from the live CV Box endpoint. The startup
  // payload and its static fallback intentionally carry no candidate rows.
  getPoolCandidateCount().then(function (n) {
    if (typeof n === 'number') { set_poolCandidateCount(n); updateStats(); }
  }).catch(function () {});
  filterAndRenderCached();
  if (typeof renderRestoredScreenContent === 'function') renderRestoredScreenContent();
  if (livePreviewRequest) {
    livePreviewRequest.then(function(refreshedStartup) {
      if (requestId !== loadAllRequestId || !refreshedStartup || !Array.isArray(refreshedStartup.vacancies)) return;
      var gotNewVacancies = refreshedStartup.vacancies.length !== startupVacancyCount;
      var refreshedVacancyTotal = refreshedStartup.counts && typeof refreshedStartup.counts.vacancies === 'number'
        ? refreshedStartup.counts.vacancies : null;
      var totalChanged = refreshedVacancyTotal !== null && refreshedVacancyTotal !== startupVacancyTotal;
      if (!gotNewVacancies && !totalChanged) return;

      var filteredStartup = Object.assign({}, refreshedStartup, {
        vacancies: filterVacanciesByQuality(refreshedStartup.vacancies)
      });
      window.__saStartupPayload = filteredStartup;
      var refreshedRows = filterExpiredVacancies(filteredStartup.vacancies);
      if (window.__saStaticData) {
        window.__saStaticData = filteredStartup;
        set_staticVacanciesCache(refreshedRows);
      }
      if (gotNewVacancies) {
        matchVacanciesToEmployers(refreshedRows, employersCache);
        matchVacanciesToAgencies(refreshedRows, agenciesCache);
        set_vacanciesCache(sortVacancies(window.__saStaticData ? refreshedRows : refreshedRows.filter(function(v) {
          return !isGeneralDirectoryVacancy(v);
        })));
        rebuildPublicListingSlugs();
        filterAndRenderCached();
        var refreshedVacancyScreen = document.getElementById('screen-allvacancies');
        if (refreshedVacancyScreen && refreshedVacancyScreen.classList.contains('active') && typeof window.renderAllVacanciesList === 'function') {
          window.renderAllVacanciesList();
        }
      }
      if (refreshedVacancyTotal !== null) cachedVacancyTotal = refreshedVacancyTotal;
      updateStats();
      saveDataCache();
    }).catch(function(error) { console.warn('live vacancy preview refresh', error); });
  }
  // The user may already be viewing Vacancies while startup counts are
  // loading. Refresh that screen after the counts arrive so count-based
  // category ordering is applied instead of leaving the initial fixed order.
  var activeVacancyScreen = document.getElementById('screen-allvacancies');
  if (activeVacancyScreen && activeVacancyScreen.classList.contains('active') && typeof window.renderAllVacanciesList === 'function') {
    window.renderAllVacanciesList();
  }
  if (startup && !window.__saStaticData) refreshSecondaryStartupData();
  // First-party ads are non-critical to the first render.
  loadHouseAds();
  saveDataCache();
  scheduleDeferredVacancyNotes(startup);
  if (managerMode) renderManagerMode();
  if (employerManagerMode) renderEmployerManagerMode();
  if (managerPendingToken) {
    var tok = managerPendingToken;
    set_managerPendingToken(null);
    enterManagerMode(tok);
  }
  if (employerManagerPendingToken) {
    var etok = employerManagerPendingToken;
    set_employerManagerPendingToken( null);
    enterEmployerManagerMode(etok);
  }
  // If admin is viewing SMART MANAGER section, re-render it
  if (typeof renderSmartManager === 'function' && document.getElementById('screen-smartmanager') && document.getElementById('screen-smartmanager').classList.contains('active')) {
    renderSmartManager();
  }
}

export function dedicatedVacancyGrandTotal() {
  var c = dedicatedVacancyCounts || {};
  return (c.himalayas||0) + (c.adzuna||0) + (c.retail||0) + (c.bizcommunity||0) + (c.remotive||0) + (c.ats||0);
}
// Compact display for big totals: 16861 -> "16k", 1530 -> "1.5k". Rounds DOWN so the label never
// overstates the real total. (To round to the nearest thousand instead, change Math.floor to Math.round.)
export function formatCompactCount(n) {
  n = Number(n) || 0;
  if (n < 1000) return String(n);
  if (n < 10000) return (Math.floor(n / 100) / 10) + 'k';
  return Math.floor(n / 1000) + 'k';
}
window.formatCompactCount = formatCompactCount;

export function setVacancyStat(el, total) {
  el.textContent = formatCompactCount(total);
  el.setAttribute('data-count', total);          // exact number kept for card sorting
  el.title = Number(total).toLocaleString() + ' vacancies';
}

export function updateStats() {
  updateAdsStat();
  var agencyStat = document.getElementById('stat-agencies');
  if (agencyStat) {
    agencyStat.textContent = agenciesCache.length;
    agencyStat.setAttribute('data-count', agenciesCache.length);
  }
  var vacancyStat = document.getElementById('stat-vacancies');
  if (vacancyStat) {
    if (window.__saStaticData && window.__saStaticData.counts && typeof window.__saStaticData.counts.vacancies === 'number') {
      setVacancyStat(vacancyStat, window.__saStaticData.counts.vacancies);
    } else if (typeof cachedVacancyTotal === 'number') {
      setVacancyStat(vacancyStat, cachedVacancyTotal);
    } else if (generalVacancyCountLoaded && dedicatedVacancyCountsLoaded) {
      setVacancyStat(vacancyStat, generalVacancyCount + vacanciesCache.length + dedicatedVacancyGrandTotal());
    }
  }
  var statEmployers = document.getElementById('stat-employers');
  if (statEmployers) {
    statEmployers.textContent = employersCache.length;
    statEmployers.setAttribute('data-count', employersCache.length);
  }
  var statPool = document.getElementById('stat-pool');
  if (statPool) {
    var poolCount = poolLoaded ? poolCache.filter(function(c){ return (c.status || 'pending') === 'active'; }).length : poolCandidateCount;
    statPool.textContent = poolCount;
    statPool.setAttribute('data-count', typeof poolCount === 'number' ? poolCount : '');
  }
  var provinceCounts = window.__saStartupPayload && window.__saStartupPayload.counts && window.__saStartupPayload.counts.provinces;
  document.querySelectorAll('[data-province-count]').forEach(function (node) {
    var key = node.getAttribute('data-province-count');
    var count = provinceCounts && typeof provinceCounts[key] === 'number' ? provinceCounts[key] : null;
    if (count !== null) node.textContent = count.toLocaleString();
  });
  reorderStatCardsByCount();
}

// Keeps the home-screen stat cards (Agencies / Vacancies /
// Employers / Candidates) sorted so the highest count always leads,
// lowest trails — re-run every time updateStats() refreshes the numbers.
// Uses a lightweight FLIP animation (record position -> reorder the DOM ->
// offset back to the old spot -> animate to zero) so cards visibly glide
// into their new place instead of jumping.
export function reorderStatCardsByCount() {
  var container = document.getElementById('home-stats');
  if (!container) return;
  var cards = Array.prototype.slice.call(container.querySelectorAll('.stat-card'));
  if (cards.length < 2) return;

  // FIRST: record where every card sits right now.
  var firstRects = cards.map(function(card) { return card.getBoundingClientRect(); });

  // Sort by count descending; ties keep their current relative order
  // (stable sort) so cards don't jitter on every refresh when unchanged.
  var withCounts = cards.map(function(card, i) {
    var valueEl = card.querySelector('.stat-value');
    var n = valueEl ? parseInt(valueEl.getAttribute('data-count') || valueEl.textContent, 10) : NaN;
    if (card.hasAttribute('data-pin-first')) return { card: card, count: Number.MAX_SAFE_INTEGER, i: i };
    return { card: card, count: isNaN(n) ? -1 : n, i: i };
  });
  withCounts.sort(function(a, b) { return b.count - a.count || a.i - b.i; });

  // LAST: apply the new order to the real DOM.
  withCounts.forEach(function(entry) { container.appendChild(entry.card); });

  // INVERT + PLAY: nudge each moved card back to its old screen position
  // with no transition, then release it into a transitioned move to 0 —
  // the browser animates the slide for us.
  withCounts.forEach(function(entry) {
    var card = entry.card;
    var oldRect = firstRects[entry.i];
    var newRect = card.getBoundingClientRect();
    var dx = oldRect.left - newRect.left;
    if (Math.abs(dx) < 1) return; // didn't actually move — nothing to animate
    card.style.transition = 'none';
    card.style.transform = 'translateX(' + dx + 'px)';
    card.offsetWidth; // force a reflow so the browser registers the start position
    requestAnimationFrame(function() {
      card.style.transition = 'transform .45s cubic-bezier(.22,1,.36,1)';
      card.style.transform = '';
    });
    card.addEventListener('transitionend', function cleanup(e) {
      if (e.propertyName !== 'transform') return;
      card.style.transition = '';
      card.removeEventListener('transitionend', cleanup);
    });
  });
}

// ===== Live network stats (pre-paint) =====
// The home stat cards should show real figures as early as possible — the
// Worker's public /api/startup aggregate is fetched before the full data
// pipeline finishes and funnelled into the same cards updateStats() owns,
// so guests and signed-in users alike see live totals (the retired sign-in
// gate used to own this fetch; the open app now does).
export function gateVacancyTotal(agencies, vacancies, counts) {
  // Platform-wide total: general pool + agency-attributed +
  // dedicated-source (retail/Adzuna/…) rows. counts.vacancies is
  // exactly that, computed server-side; fall back to the general count,
  // then to counting non-general rows locally.
  if (counts && typeof counts.vacancies === 'number') return counts.vacancies;
  if (counts && typeof counts.general === 'number') return counts.general;
  var list = Array.isArray(vacancies) ? vacancies : [];
  var total = 0;
  for (var i = 0; i < list.length; i++) {
    if (typeof isGeneralDirectoryVacancy === 'function' && !isGeneralDirectoryVacancy(list[i])) total++;
  }
  return total;
}


export function branchesFor(agencyId) { return branchesCache.filter(function(b){ return b.agency_id === agencyId; }); }
export function vacanciesFor(agencyId) {
  // Adzuna rows explicitly assigned to an agency belong in that agency's
  // section as well as the Adzuna folder. Other dedicated feeds remain in
  // their dedicated folders unless explicitly handled by their own section.
  return sortVacancies(vacanciesCache.filter(function(v){
    return v.agency_id === agencyId && (String(v.source_type || '').toLowerCase() === 'adzuna' || !isDedicatedVacancySource(v.source_type));
  }));
}
export function vacanciesForEmployer(employerId) { return sortVacancies(vacanciesCache.filter(function(v){ return v.employer_id === employerId; })); }

// Best-effort parse of the free-text closing_date field (e.g. "26 August
// 2026", "2026-08-26") into a timestamp. Returns null when it can't be
// parsed (blank, "ASAP", etc.) so callers can push those to the end
// instead of mis-sorting them.
export function parseClosingDate(str) {
  if (!str) return null;
  var t = Date.parse(str);
  return isNaN(t) ? null : t;
}

// Newest posting first (most recently added), then — for vacancies added
// in the same batch/moment, where created_at ties — soonest closing date
// first, so deadlines run in order rather than appearing scrambled.
// Vacancies with no parseable closing date sort after ones that have one.
export function sortVacancies(list) {
  return list.slice().sort(function(a, b) {
    var ca = new Date(a.created_at || 0).getTime();
    var cb = new Date(b.created_at || 0).getTime();
    if (cb !== ca) return cb - ca;
    var da = parseClosingDate(a.closing_date);
    var db = parseClosingDate(b.closing_date);
    if (da === null && db === null) return 0;
    if (da === null) return 1;
    if (db === null) return -1;
    return da - db;
  });
}


// ===== window bridge (generated by the ES-module migration) =====
// Inline onclick=""/oninput="" handlers in index.html, string-built handlers in the
// templates above, and the classic scripts (app-vacancy-v2.js, app-alerts.js,
// content*.js) look these names up on window, exactly like they did when every
// file shared one global scope. Remove an entry only after checking nothing
// outside the module graph reads it.
Object.assign(window, {
  getAgencies,
  saveManagerTokenToSupabase,
  writeThroughD1Mirror,
  upsertAgency,
  removeAgency,
  getEmployers,
  safeHouseAdUrl,
  houseAdPlacementMatches,
  renderHouseAdSlot,
  renderHouseAdSlots,
  renderAllAdsList,
  updateAdsStat,
  mountHouseAd,
  loadHouseAds,
  trackHouseAdEvent,
  getPublicPoolCandidatesFromWorker,
  upsertEmployer,
  removeEmployer,
  localKey,
  readLocal,
  writeLocal,
  getBranches,
  upsertBranch,
  removeBranch,
  getAppSetting,
  setAppSetting,
  youtubeEmbedUrl,
  renderHomeMediaSection,
  loadMediaSetting,
  todayISO,
  loadTodayTrack,
  renderTrackEmpty,
  renderTrackReady,
  toggleTrackPlay,
  updateTrackPlayButtons,
  onTrackLoaded,
  updateTrackProgress,
  onTrackEnded,
  openVacancyLockedSheet,
  openEmployerLockedSheet,
  parseVacancyClosingDate,
  isVacancyExpired,
  filterExpiredVacancies,
  getVacancies,
  getEmployerVacancies,
  getAgencyAdzunaVacancies,
  getGeneralVacancyCount,
  getDedicatedVacancyCounts,
  isDedicatedVacancySource,
  isGeneralDirectoryVacancy,
  hasAssignedAgency,
  normalizeAgencyMatchText,
  matchVacanciesToEmployers,
  matchVacanciesToAgencies,
  generalVacancyQueryState,
  generalVacancyQueryKeyFor,
  fetchVacancyPageFromWorker,
  prefetchVacancyFolders,
  prefetchVacancyFolder,
  fetchGeneralVacancyPage,
  fetchDedicatedVacancyPage,
  upsertVacancy,
  removeVacancy,
  readLocalReports,
  writeLocalReports,
  submitReportToSupabase,
  markLoadError,
  openDataCacheDB,
  idbGet,
  idbSet,
  formatDataAge,
  vacancyScreenStateMarkup,
  connectionStatusLabel,
  setConnectionStatus,
  initConnectionStatus,
  saveDataCache,
  loadDataCache,
  fetchStartupDataOnce,
  applyDeferredVacancyNotes,
  scheduleDeferredVacancyNotes,
  getStartupData,
  refreshSecondaryStartupData,
  loadAll,
  dedicatedVacancyGrandTotal,
  formatCompactCount,
  setVacancyStat,
  updateStats,
  reorderStatCardsByCount,
  gateVacancyTotal,
  branchesFor,
  vacanciesFor,
  vacanciesForEmployer,
  parseClosingDate,
  sortVacancies,
});
Object.defineProperties(window, {
  D1_WRITE_THROUGH_COLUMNS: { get: () => D1_WRITE_THROUGH_COLUMNS, set: (v) => { D1_WRITE_THROUGH_COLUMNS = v; }, configurable: true, enumerable: true },
  houseAdsCache: { get: () => houseAdsCache, set: (v) => { houseAdsCache = v; }, configurable: true, enumerable: true },
  DEFAULT_MEDIA_YOUTUBE_URL: { get: () => DEFAULT_MEDIA_YOUTUBE_URL, set: (v) => { DEFAULT_MEDIA_YOUTUBE_URL = v; }, configurable: true, enumerable: true },
  mediaYoutubeUrl: { get: () => mediaYoutubeUrl, set: (v) => { mediaYoutubeUrl = v; }, configurable: true, enumerable: true },
  TRACKS_PUBLIC_BASE_URL: { get: () => TRACKS_PUBLIC_BASE_URL, set: (v) => { TRACKS_PUBLIC_BASE_URL = v; }, configurable: true, enumerable: true },
  todayTrack: { get: () => todayTrack, set: (v) => { todayTrack = v; }, configurable: true, enumerable: true },
  trackAudio: { get: () => trackAudio, set: (v) => { trackAudio = v; }, configurable: true, enumerable: true },
  trackIsPlaying: { get: () => trackIsPlaying, set: (v) => { trackIsPlaying = v; }, configurable: true, enumerable: true },
  DEDICATED_VACANCY_FOLDER_SOURCES: { get: () => DEDICATED_VACANCY_FOLDER_SOURCES, set: (v) => { DEDICATED_VACANCY_FOLDER_SOURCES = v; }, configurable: true, enumerable: true },
  DATA_CACHE_DB: { get: () => DATA_CACHE_DB, set: (v) => { DATA_CACHE_DB = v; }, configurable: true, enumerable: true },
  DATA_CACHE_STORE: { get: () => DATA_CACHE_STORE, set: (v) => { DATA_CACHE_STORE = v; }, configurable: true, enumerable: true },
  DATA_CACHE_KEY: { get: () => DATA_CACHE_KEY, set: (v) => { DATA_CACHE_KEY = v; }, configurable: true, enumerable: true },
  lastDataRefreshAt: { get: () => lastDataRefreshAt, set: (v) => { lastDataRefreshAt = v; }, configurable: true, enumerable: true },
  cachedVacancyTotal: { get: () => cachedVacancyTotal, set: (v) => { cachedVacancyTotal = v; }, configurable: true, enumerable: true },
  startupDataPromise: { get: () => startupDataPromise, set: (v) => { startupDataPromise = v; }, configurable: true, enumerable: true },
  startupDataSource: { get: () => startupDataSource, set: (v) => { startupDataSource = v; }, configurable: true, enumerable: true },
  startupDataResolved: { get: () => startupDataResolved, set: (v) => { startupDataResolved = v; }, configurable: true, enumerable: true },
  deferredNotesStarted: { get: () => deferredNotesStarted, set: (v) => { deferredNotesStarted = v; }, configurable: true, enumerable: true },
  loadAllRequestId: { get: () => loadAllRequestId, set: (v) => { loadAllRequestId = v; }, configurable: true, enumerable: true },
});
