/*
 * SA Recruiters -- app.js split 6/8: app-ui.js
 * Admin stubs, bottom nav, toast, force-update, retry banner, version badge, ripple, submissions + all-list views, vacancy folder rendering
 *
 * Part of the original monolithic app.js. Now an ES module: it imports what it
 * uses from the other app-*.js files and exports its top-level declarations.
 * A window bridge at the bottom keeps inline onclick="" handlers and the
 * classic scripts (app-vacancy-v2.js, app-alerts.js, content*.js) working.
 * Bundled by Vite via app-entry.js (see scripts/bundle-app.js).
 */

import { R2_WORKER_URL, VAC_PAGE_SIZE, agenciesCache, agencyFolderDisplayPage, branchesCache, dedicatedVacancyCounts, dedicatedVacancyCountsLoaded, dedicatedVacancyDisplayPage, dedicatedVacancyError, dedicatedVacancyFolder, dedicatedVacancyHasMore, dedicatedVacancyLoading, dedicatedVacancyPage, dedicatedVacancyPageSize, dedicatedVacancyQueryKey, dedicatedVacancyRequestId, dedicatedVacancyRows, employerManagerMode, employersCache, escapeHtml, generalVacancyCount, generalVacancyCountLoaded, generalVacancyDisplayPage, generalVacancyError, generalVacancyHasMore, generalVacancyLoading, generalVacancyPage, generalVacancyPageSize, generalVacancyQueryKey, generalVacancyRequestId, generalVacancyRows, guestQuotaState, isAdmin, managerMode, renderAuthUser, saAuthUser, set_agencyFolderDisplayPage, set_dedicatedVacancyDisplayPage, set_dedicatedVacancyError, set_dedicatedVacancyFolder, set_dedicatedVacancyHasMore, set_dedicatedVacancyLoading, set_dedicatedVacancyNextCursor, set_dedicatedVacancyPage, set_dedicatedVacancyQueryKey, set_dedicatedVacancyRequestId, set_dedicatedVacancyRows, set_generalVacancyDisplayPage, set_generalVacancyError, set_generalVacancyHasMore, set_generalVacancyLoading, set_generalVacancyNextCursor, set_generalVacancyPage, set_generalVacancyQueryKey, set_generalVacancyRequestId, set_generalVacancyRows, set_saAuthUser, signOutSaRecruiters, staticDataEnabled, staticVacanciesCache, supabaseClient, trackEvent, vacanciesCache } from './app-core.js';
import { DEDICATED_VACANCY_FOLDER_SOURCES, prefetchVacancyFolder, fetchDedicatedVacancyPage, fetchProfessionVacancyPage, fetchGeneralVacancyPage, fetchVacancyPageFromWorker, filterExpiredVacancies, generalVacancyQueryKeyFor, generalVacancyQueryState, getStartupData, hasAssignedAgency, isGeneralDirectoryVacancy, isVacancyExpired, loadAll, matchVacanciesToAgencies, readLocalReports, removeBranch, renderHomeMediaSection, renderHouseAdSlots, renderTrackEmpty, renderTrackReady, sortVacancies, startupDataResolved, startupDataSource, todayTrack, vacancyScreenStateMarkup, writeLocalReports } from './app-data.js';
import { ICON_CHEVRON, VAC_ICONS, directoryReturnScreen, filterAndRenderCached, hubCard, mailLink, mapsLink, renderAllEmployersList, renderSaved, set_directoryReturnScreen, shortLocation, showAllEmployers, telLink } from './app-cards.js';
import { closeSheet, copyText, getTurnstileResponse, goPool, loadPoolCandidates, openMyCvBoxProfile, openPoolRegisterSheet, openSuggestionSheet, poolReturnNavTab, poolReturnScreen, renderPoolList, renderTurnstile, resetTurnstile, turnstileConfigured } from './app-sheets.js';
import { exitManagerMode } from './app-manager.js';
import { exitEmployerManagerMode } from './app-manager-employer.js';
import { PROFESSION_GROUPS, professionGroupByKey } from './profession-taxonomy.js';
import { houseAdInlineSlotMarkup } from './house-ad-rotation.mjs';
window.saProfessionGroups = PROFESSION_GROUPS;


// ===== ADMIN (removed from public app — admin console now lives in admin.html) =====
// isAdmin is permanently false in the public app. All admin-only UI is hidden.
// The ?manage=TOKEN agency self-service flow (managerMode) remains fully functional.
export var ADMIN_PIN = '';          // PIN removed — no longer used
export var pinVerified = false;     // kept for backward-compat references
export function getPinAttempts() { return 0; }
export function setPinAttempts() {}
export function getPinLockTime() { return 0; }
export function setPinLockTime() {}
export function isPinLocked() { return 0; }
export function formatRemainingTime() { return ''; }
export function verifyPin() {}
export function showPinLockMsg() {}

export function openAdminSheet() {
  // Admin access has moved to the separate admin.html console.
  alert('Admin access has moved.\n\nPlease use the separate admin console URL (admin.html).');
}
export async function adminLogin() {}
export async function adminLogout() {}
export function updateAdminUI() {
  // No admin UI in public app — keep as no-op for any callers.
  var fabAdmin = document.getElementById('fab-admin');
  if (fabAdmin) fabAdmin.style.display = 'none';
}
// Do NOT auto-restore an admin session in the public app.
// (Supabase session restore + admin console handled in admin.html.)

// ===== Bottom nav =====
export var SA_ACTIVE_SCREEN_KEY = 'sa_active_screen_v1';
export var SA_RESTORABLE_SCREENS = {
  home: true, account: true, saved: true, menu: true,
  allagencies: true, allbranches: true, allvacancies: true,
  allemployers: true, scamcheck: true, allads: true, pool: true
};
export function isRestorableScreen(name) {
  return !!SA_RESTORABLE_SCREENS[name];
}
export function persistActiveScreen(name) {
  if (!isRestorableScreen(name)) return;
  try { sessionStorage.setItem(SA_ACTIVE_SCREEN_KEY, name); } catch(e) {}
}
export function restoredScreenName() {
  try {
    var name = sessionStorage.getItem(SA_ACTIVE_SCREEN_KEY);
    return isRestorableScreen(name) ? name : 'home';
  } catch(e) { return 'home'; }
}
export function closeTransientOutsideUi() {
  document.querySelectorAll('.sheet-scrim.open').forEach(function (overlay) {
    if (overlay.id === 'pool-register-overlay' && overlay.classList.contains('gate-mandatory')) return;
    overlay.classList.remove('open');
  });
  var notes = document.getElementById('my-notes-accordion');
  if (notes) notes.open = false;
  var toast = document.getElementById('toast');
  if (toast) toast.classList.remove('show');
  var drawer = document.getElementById('site-menu-drawer');
  var backdrop = document.getElementById('site-menu-backdrop');
  if (drawer) { drawer.classList.remove('is-open'); drawer.setAttribute('aria-hidden', 'true'); }
  if (backdrop) { backdrop.classList.remove('is-visible'); backdrop.setAttribute('aria-hidden', 'true'); }
  document.body.classList.remove('site-menu-open');
}
window.__saCloseTransientOutsideUi = closeTransientOutsideUi;
window.addEventListener('pagehide', closeTransientOutsideUi);
// How this page load started. A refresh / pull-to-refresh / history restore
// must land on the home screen; only a fresh open of a shared link may go
// straight to its section.
var SA_STARTUP_IS_RELOAD = (function () {
  try {
    var nav = performance.getEntriesByType('navigation')[0];
    if (nav) return nav.type === 'reload' || nav.type === 'back_forward';
    return !!(performance.navigation && performance.navigation.type === 2 || performance.navigation && performance.navigation.type === 1);
  } catch (e) { return false; }
})();
export function normalizeStartupScreen() {
  var params = new URLSearchParams(window.location.search);
  closeTransientOutsideUi();
  // On refresh, drop the section/tab deep link from the address bar so the app
  // opens on Home instead of re-opening the last shared section (e.g. CV Box).
  // Payment returns and token-based manager links are never stripped.
  if (SA_STARTUP_IS_RELOAD && (params.has('section') || params.has('tab')) && !params.has('cvPayment') && !params.has('manage') && !params.has('manage_employer') && !params.has('action')) {
    params.delete('section'); params.delete('tab'); params.delete('cvbox');
    var qs = params.toString();
    try { window.history.replaceState(window.history.state, '', window.location.pathname + (qs ? '?' + qs : '') + window.location.hash); } catch (e) {}
  }
  // Explicit manager/action/deep-link URLs are intentional entry points.
  if (params.has('manage') || params.has('manage_employer') || params.has('action') || params.has('tab') || params.has('section')) return;
  try { sessionStorage.setItem(SA_ACTIVE_SCREEN_KEY, 'home'); } catch(e) {}
  // Normalize every screen, not just the previously observed Menu
  // route. This is called both before boot and immediately before reveal.
  document.querySelectorAll('.screen').forEach(function (screen) { screen.classList.remove('active'); });
  var home = document.getElementById('screen-home');
  if (home) home.classList.add('active');
  document.querySelectorAll('.navbtn').forEach(function (button) {
    button.classList.toggle('active', button.dataset.tab === 'home');
  });
  window.__saRestoredScreen = 'home';
}
window.__saNormalizeStartupScreen = normalizeStartupScreen;
export function restoreActiveScreenBeforeReveal() {
  normalizeStartupScreen();
}
restoreActiveScreenBeforeReveal();

// ===== Vacancy-first home feed =====
export var homeLocationFilter = '';
export var HOME_VACANCY_CARD_LIMIT = 8;
if (!Array.isArray(window.retailPriorityPreviewRows)) window.retailPriorityPreviewRows = [];
export var retailPriorityPreviewPromise = null;
export var retailPriorityPreviewLoaded = false;

export function setHomeLocationFilter(filter) {
  filter = filter || '';
  homeLocationFilter = homeLocationFilter === filter && filter ? '' : filter;
  filterAndRenderCached();
}

export function clearHomeFeedFilters() {
  homeLocationFilter = '';
  var search = document.getElementById('home-search');
  if (search) search.value = '';
  filterAndRenderCached();
}

export function openCvBoxApplication() {
  if (typeof saAuthUser !== 'undefined' && saAuthUser) {
    openMyCvBoxProfile();
    return;
  }
  openPoolRegisterSheet();
}

export function openHomeCvBoxProfile() {
  openCvBoxApplication();
}

export function homeSourceVacancies() {
  var rows = [], seen = {};
  function add(list) {
    if (!Array.isArray(list)) return;
    list.forEach(function (v) {
      if (!v || !v.id || seen[v.id]) return;
      if (typeof isVacancyExpired === 'function' && isVacancyExpired(v)) return;
      seen[v.id] = true;
      rows.push(v);
    });
  }
  add(typeof vacanciesCache !== 'undefined' ? vacanciesCache : null);
  add(typeof staticVacanciesCache !== 'undefined' ? staticVacanciesCache : null);
  add(typeof vacancyOverviewExtraRows !== 'undefined' ? vacancyOverviewExtraRows : null);
  add(window.retailPriorityPreviewRows);
  return rows;
}

export function isRetailPriorityVacancy(v) {
  if (!v) return false;
  var source = String(v.source_type || '').toLowerCase();
  var id = String(v.id || '').toLowerCase();
  if (['retail', 'shoprite', 'picknpay', 'woolworths', 'truworths', 'spar'].indexOf(source) !== -1 || /^(retail|shoprite|picknpay|woolworths|truworths|spar)-/.test(id)) return true;
  var agency = v.agency_id && v.agency_id !== 'general' && typeof agenciesCache !== 'undefined'
    ? (agenciesCache.find(function (a) { return a.id === v.agency_id; }) || {}) : {};
  var employer = v.employer_id && typeof employersCache !== 'undefined'
    ? (employersCache.find(function (e) { return e.id === v.employer_id; }) || {}) : {};
  var brandText = [v.company, v.employer_name, employer.name, agency.name].join(' ');
  if (/\b(shoprite|checkers|pick\s*'?n?\s*pay|woolworths|spar|boxer|truworths|pep\b|clicks|dis[\s-]?chem|mr\s*price|makro|game\b|cashbuild|ackermans|builders\s*warehouse|food\s*lover)/i.test(brandText)) return true;
  var roleText = [v.title, v.category, v.industry, v.sector, agency.trades].join(' ');
  return /\b(retail|cashier|till operator|store manager|store supervisor|shop assistant|sales assistant|merchandiser|stock controller|stockroom assistant|shelf packer|grocery|supermarket)\b/i.test(roleText);
}
window.isRetailPriorityVacancy = isRetailPriorityVacancy;

export function ensureRetailPriorityVacancies() {
  if (retailPriorityPreviewLoaded) return Promise.resolve(window.retailPriorityPreviewRows || []);
  if (retailPriorityPreviewPromise) return retailPriorityPreviewPromise;
  // The committed Pages snapshot already contains the full live vacancy set,
  // including dedicated retail sources. Do not download the same 60 wide rows
  // (with long descriptions) from PostgREST again on every Home/overview visit.
  if (typeof staticDataEnabled !== 'undefined' && staticDataEnabled &&
      typeof startupDataResolved !== 'undefined' && !startupDataResolved &&
      typeof getStartupData === 'function') {
    return getStartupData().then(function () { return ensureRetailPriorityVacancies(); });
  }
  if (typeof startupDataSource !== 'undefined' && startupDataSource === 'static') {
    retailPriorityPreviewLoaded = true;
    window.retailPriorityPreviewRows = [];
    return Promise.resolve(window.retailPriorityPreviewRows);
  }
  var retailSources = ['retail', 'shoprite', 'picknpay', 'woolworths', 'truworths', 'spar'];
  var workerRead = typeof fetchVacancyPageFromWorker === 'function'
    ? fetchVacancyPageFromWorker({ source: retailSources.join(','), limit: 50 })
    : Promise.resolve(null);
  retailPriorityPreviewPromise = Promise.resolve(workerRead).catch(function () { return null; })
    .then(function (page) {
      // A Worker outage must not send the browser to PostgREST. The next
      // refresh can retry the bounded Worker request.
      return page && Array.isArray(page.vacancies) ? page.vacancies : [];
    })
    .then(function (rows) {
      window.retailPriorityPreviewRows = filterExpiredVacancies(rows || []);
      retailPriorityPreviewLoaded = true;
      retailPriorityPreviewPromise = null;
      var home = document.getElementById('screen-home');
      if (home && home.classList.contains('active') && typeof filterAndRenderCached === 'function') filterAndRenderCached();
      var vacancies = document.getElementById('screen-allvacancies');
      if (vacancies && vacancies.classList.contains('active') && typeof window.renderAllVacanciesList === 'function') window.renderAllVacanciesList();
      return window.retailPriorityPreviewRows;
    })
    .catch(function (error) {
      console.warn('retail vacancy preview', error);
      retailPriorityPreviewPromise = null;
      return [];
    });
  return retailPriorityPreviewPromise;
}
window.ensureRetailPriorityVacancies = ensureRetailPriorityVacancies;

export function homeVacancyText(v) {
  var agency = v.agency_id && v.agency_id !== 'general' && typeof agenciesCache !== 'undefined'
    ? (agenciesCache.find(function (a) { return a.id === v.agency_id; }) || {}) : {};
  var employer = v.employer_id && typeof employersCache !== 'undefined'
    ? (employersCache.find(function (e) { return e.id === v.employer_id; }) || {}) : {};
  return [v.title, v.notes, v.location, v.address, v.province, v.company, v.category, v.industry,
    v.sector, v.remote, v.employment_type, agency.name, agency.trades, employer.name, employer.industry]
    .join(' ').toLowerCase();
}

export function homeVacancyMatchesLocation(v, filter) {
  if (!filter) return true;
  var text = [v.location, v.address, v.province, v.remote, v.work_arrangement].join(' ').toLowerCase();
  var patterns = {
    gauteng: /gauteng|johannesburg|joburg|pretoria|centurion|sandton|randburg|midrand|benoni|kempton park|eastrand|roodepoort|krugersdorp/i,
    'western-cape': /western[\s-]?cape|cape town|stellenbosch|paarl|george|mossel bay|bellville|worcester/i,
    'kwazulu-natal': /kwazulu[\s-]?natal|durban|pietermaritzburg|richards bay|newcastle|ballito/i,
    'eastern-cape': /eastern[\s-]?cape|gqeberha|port elizabeth|east london|mthatha|uitenhage|komani|queenstown|bhisho|king william'?s town/i,
    'free-state': /free[\s-]?state|bloemfontein|welkom|bethlehem|kroonstad|sasolburg|harrismith/i,
    limpopo: /limpopo|polokwane|thohoyandou|mokopane|tzaneen|lephalale|musina/i,
    mpumalanga: /mpumalanga|mbombela|nelspruit|witbank|emalahleni|middelburg|secunda|ermelo/i,
    'north-west': /north[\s-]?west|rustenburg|mahikeng|mafikeng|klerksdorp|potchefstroom|brits|vryburg/i,
    'northern-cape': /northern[\s-]?cape|kimberley|upington|kuruman|de aar|springbok|kathu/i,
    remote: /remote|hybrid|work[ -]from[ -]home|anywhere|distributed/i
  };
  return !!(patterns[filter] && patterns[filter].test(text));
}

export function openCompanyFeatureInquiry() {
  if (typeof openSuggestionSheet !== 'function') return;
  openSuggestionSheet();
  var type = document.getElementById('s-type');
  if (type) type.value = 'Feature request';
}

export function openFeaturedCompanyWebsite(event) {
  if (event && event.target && event.target.closest && event.target.closest('button')) return;
  var url = 'https://jwprojects.co.za/';
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function openExternalJobs() {
  window.location.assign('/find-jobs/');
}

export function homeVacancySourceMarkup() {
  var summary = typeof window.vacancySourceSummary === 'function' ? window.vacancySourceSummary() : null;
  var order = summary && summary.order ? summary.order : ['agency', 'ats', 'retail', 'himalayas', 'adzuna', 'bizcommunity', 'remotive'];
  var labels = summary && summary.labels ? summary.labels : {
    general: 'General', agency: 'Agency', ats: 'ATS', retail: 'Retail',
    himalayas: 'Himalayas Remote', adzuna: 'Adzuna', bizcommunity: 'Bizcommunity', remotive: 'Remote jobs'
  };
  var icons = summary && summary.icons ? summary.icons : { general: '⌕', agency: '▦', ats: '⇄', retail: '▤', himalayas: '↗', adzuna: 'A', bizcommunity: 'B', remotive: '↗' };
  var counts = summary && summary.counts ? summary.counts : {};
  var ready = !!(summary && summary.ready);
  // Short names so all eight source cards fit one compact grid on the home screen (full names stay in aria-label).
  var shortLabels = { himalayas: 'Himalayas', bizcommunity: 'Bizcomm.', remotive: 'Remote' };
  var fmt = function (n) { return typeof window.formatCompactCount === 'function' ? window.formatCompactCount(n) : Number(n).toLocaleString(); };
  return '<section class="home-sources-section" aria-label="Browse jobs by source"><div class="vx-src-row" role="group" aria-label="Browse jobs by source">' +
    order.map(function (source) {
      var count = Number(counts[source]) || 0;
      return '<button type="button" class="vx-src" onclick="openVacancyFolder(\'' + source + '\')" aria-label="Open ' + escapeHtml(labels[source]) + ' vacancies"><span class="vx-src-ic" aria-hidden="true">' + escapeHtml(icons[source]) + '</span>' + '<span class="vx-src-name">' + escapeHtml(shortLabels[source] || labels[source]) + '</span><small>' + (ready ? escapeHtml(fmt(count)) : '…') + '</small></button>';
    }).join('') + '</div></section>';
}

export var HOME_WEEKLY_PROVINCES = [
  { key: 'gauteng', label: 'Gauteng', pattern: /gauteng|johannesburg|joburg|pretoria|centurion|sandton|randburg|midrand|benoni|kempton park|eastrand|roodepoort|krugersdorp/i },
  { key: 'western-cape', label: 'Western Cape', pattern: /western[\s-]?cape|cape town|stellenbosch|paarl|george|mossel bay|bellville|worcester/i },
  { key: 'kwazulu-natal', label: 'KwaZulu-Natal', pattern: /kwazulu[\s-]?natal|durban|pietermaritzburg|richards bay|newcastle|ballito/i },
  { key: 'eastern-cape', label: 'Eastern Cape', pattern: /eastern[\s-]?cape|gqeberha|port elizabeth|east london|mthatha|uitenhage|komani|queenstown|bhisho|king william'?s town/i },
  { key: 'free-state', label: 'Free State', pattern: /free[\s-]?state|bloemfontein|welkom|bethlehem|kroonstad|sasolburg|harrismith/i },
  { key: 'limpopo', label: 'Limpopo', pattern: /limpopo|polokwane|thohoyandou|mokopane|tzaneen|lephalale|musina/i },
  { key: 'mpumalanga', label: 'Mpumalanga', pattern: /mpumalanga|mbombela|nelspruit|witbank|emalahleni|middelburg|secunda|ermelo/i },
  { key: 'north-west', label: 'North West', pattern: /north[\s-]?west|rustenburg|mahikeng|mafikeng|klerksdorp|potchefstroom|brits|vryburg/i },
  { key: 'northern-cape', label: 'Northern Cape', pattern: /northern[\s-]?cape|kimberley|upington|kuruman|de aar|springbok|kathu/i }
];
export function homeWeeklyProvince(v) {
  var text = [v && v.province, v && v.province_name, v && v.state, v && v.region, v && v.location, v && v.address].filter(Boolean).join(' ');
  for (var i = 0; i < HOME_WEEKLY_PROVINCES.length; i++) if (HOME_WEEKLY_PROVINCES[i].pattern.test(text)) return HOME_WEEKLY_PROVINCES[i];
  return null;
}
export function homeWeeklyRows() {
  var now = Date.now(), week = 7 * 864e5, rows = [], seen = {};
  homeSourceVacancies().forEach(function (v) {
    if (!v || seen[v.id]) return;
    var posted = new Date(v.created_at || v.posted_at || v.updated_at || 0).getTime();
    var province = homeWeeklyProvince(v);
    if (!province || !posted || now - posted < 0 || now - posted > week) return;
    seen[v.id] = true;
    rows.push({ vacancy: v, province: province, score: (v.is_featured ? 100000000000 : 0) + posted });
  });
  var byProvince = {};
  rows.forEach(function (item) { (byProvince[item.province.key] || (byProvince[item.province.key] = [])).push(item); });
  return HOME_WEEKLY_PROVINCES.map(function (province) {
    var items = (byProvince[province.key] || []).sort(function (a, b) { return b.score - a.score; });
    return { province: province, items: items.slice(0, 5), total: items.length };
  }).filter(function (group) { return group.total > 0; }).sort(function (a, b) { return b.total - a.total || b.items[0].score - a.items[0].score; }).slice(0, 3);
}
export function homeWeeklyTopJobsMarkup() {
  var groups = homeWeeklyRows();
  if (!groups.length) return '<section class="home-weekly-section" aria-labelledby="home-weekly-title"><div class="home-section-heading"><h2 id="home-weekly-title">Top Jobs This Week</h2></div><div class="home-weekly-empty">No new provincial highlights are available yet.</div></section>';
  return '<section class="home-weekly-section" aria-labelledby="home-weekly-title"><div class="home-section-heading"><h2 id="home-weekly-title">Top Jobs This Week</h2><button type="button" class="home-view-all" onclick="showAllVacancies(\'home\')">View all<span aria-hidden="true"> →</span></button></div><div class="home-weekly-grid">' + groups.map(function (group) {
    return '<article class="home-weekly-province"><header class="home-weekly-province-head"><div class="home-weekly-province-title"><span class="home-weekly-pin" aria-hidden="true">●</span><div><strong>' + escapeHtml(group.province.label) + '</strong><small>' + group.total + ' new role' + (group.total === 1 ? '' : 's') + '</small></div></div><a href="/jobs/' + group.province.key + '/" aria-label="View all ' + escapeHtml(group.province.label) + ' jobs">See province</a></header><div class="home-weekly-table" role="list" aria-label="Top jobs in ' + escapeHtml(group.province.label) + '">' + group.items.map(function (item, index) {
      var v = item.vacancy;
      var agency = v.agency_id && v.agency_id !== 'general' && typeof agenciesCache !== 'undefined' ? (agenciesCache.find(function (a) { return a.id === v.agency_id; }) || {}) : {};
      var company = v.company || agency.name || 'SA Recruiters listing';
      return '<button type="button" class="home-weekly-row" role="listitem" onclick="openHomeWeeklyVacancy(\'' + String(v.id).replace(/[\\']/g, '\\$&') + '\')"><span class="home-weekly-rank">' + String(index + 1).padStart(2, '0') + '</span><span class="home-weekly-job"><strong>' + escapeHtml(v.title || 'Untitled role') + '</strong><small>' + escapeHtml(company) + (v.location ? ' · ' + escapeHtml(v.location) : '') + '</small></span><span class="home-weekly-arrow" aria-hidden="true">›</span></button>';
    }).join('') + '</div></article>';
  }).join('') + '</div></section>';
}
window.openHomeWeeklyVacancy = function (id) {
  var source = homeSourceVacancies().find(function (v) { return String(v.id) === String(id); });
  showAllVacancies('home');
  setTimeout(function () {
    var card = Array.prototype.find.call(document.querySelectorAll('#screen-allvacancies [data-vacancy-id]'), function (node) { return String(node.getAttribute('data-vacancy-id')) === String(id); });
    if (card) { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); var head = card.querySelector('.vx-head'); if (head) head.click(); return; }
    var search = document.getElementById('allvacancies-search');
    if (search && source) { search.value = source.title || ''; if (typeof window.renderAllVacanciesList === 'function') window.renderAllVacanciesList(); }
  }, 120);
};
export function homeAvailableRolesMarkup(rows) {
  var list = (rows || []).slice(0, 5);
  if (!list.length || typeof window.vacancyCard !== 'function') return '<div class="home-feed-empty" role="status"><strong>No roles match yet.</strong><p>Try another search or browse all live roles.</p><button type="button" onclick="clearHomeFeedFilters()">Clear filters</button></div>';
  return '<div class="vx-feed">' + list.map(function (v) {
    var agency = v.agency_id && v.agency_id !== 'general' && typeof agenciesCache !== 'undefined' ? (agenciesCache.find(function (a) { return a.id === v.agency_id; }) || {}) : {};
    return window.vacancyCard(v, agency);
  }).join('') + '</div>';
}
export function renderHomeFeed() {
  var target = document.getElementById('home-feed');
  if (!target) return;
  ensureRetailPriorityVacancies();
  var previouslyOpen = target.querySelector('.vac-card.open');
  var previouslyOpenId = previouslyOpen && previouslyOpen.getAttribute('data-vacancy-id');
  var searchInput = document.getElementById('home-search');
  var query = searchInput ? searchInput.value.trim().toLowerCase() : '';
  var matchingRows = homeSourceVacancies().filter(function (v) {
    return (!query || homeVacancyText(v).indexOf(query) !== -1) &&
      homeVacancyMatchesLocation(v, homeLocationFilter);
  });
  var rows = matchingRows;
  rows.sort(function (a, b) {
    var retailOrder = Number(isRetailPriorityVacancy(b)) - Number(isRetailPriorityVacancy(a));
    return retailOrder || new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
  });

  var totalNode = document.getElementById('stat-vacancies');
  var totalLabel = totalNode && totalNode.textContent.trim() && totalNode.textContent.trim() !== '…'
    ? totalNode.textContent.trim() : 'all';
  var filtering = !!(query || homeLocationFilter);
  var empty = rows.length ? '' : '<div class="home-feed-empty" role="status"><strong>' +
    (filtering ? 'No vacancies match those filters yet.' : 'The latest vacancies are loading or none are available right now.') +
    '</strong><p>Try another search or browse all live roles.</p><button type="button" onclick="clearHomeFeedFilters()">Clear filters</button></div>';

  target.innerHTML = '<section class="home-media-section" id="home-media-section" aria-labelledby="home-media-title" hidden>' +
      '<div class="home-section-heading home-section-heading--compact"><div><span class="home-section-kicker">Watch &amp; listen</span><h2 id="home-media-title">Media</h2><p>Useful recruitment content and the Track of the Day.</p></div></div>' +
      '<div class="home-media-video-wrap" id="home-media-video-wrap" hidden><iframe id="home-media-video" title="SA Recruiters media video" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>' +
      '<div class="home-media-track" id="home-media-track" hidden><div class="home-media-track-art" aria-hidden="true">♫</div><div class="home-media-track-copy"><span>Track of the Day</span><strong id="home-media-track-title">Loading…</strong><small id="home-media-track-artist"></small><small id="home-media-track-status" role="status" aria-live="polite" hidden></small></div><a class="home-media-track-spotify" id="home-media-track-spotify" hidden target="_blank" rel="noopener" aria-label="Open Track of the Day on Spotify" href="">Spotify</a><button type="button" class="home-media-track-play" id="home-media-track-play" disabled onclick="toggleTrackPlay()" aria-label="Play Track of the Day"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></button></div>' +
      '<audio id="track-audio" preload="none" ontimeupdate="updateTrackProgress()" onended="onTrackEnded()" onloadedmetadata="onTrackLoaded()"></audio>' +
    '</section>' +
    homeVacancySourceMarkup() +
    homeWeeklyTopJobsMarkup() +
    '<section class="home-jobs-section" aria-labelledby="home-jobs-title">' +
      '<div class="home-section-heading"><h2 id="home-jobs-title">Latest roles</h2></div>' +
      '<div class="home-available-roles-wrap" aria-live="polite">' + (rows.length ? homeAvailableRolesMarkup(rows) : empty) + '</div>' +
      '<button type="button" class="home-more-btn" onclick="showAllVacancies(\'home\')">View all ' + escapeHtml(totalLabel) + ' roles<span aria-hidden="true"> →</span></button>' +
    '</section>' +
    '<div id="house-ad-home-middle" class="house-ad-slot" hidden></div>' +
    '<section class="home-tools-section" aria-labelledby="home-tools-title"><div class="home-section-heading home-section-heading--compact"><div><span class="home-section-kicker">Start here</span><h2 id="home-tools-title">Take your next step</h2><p>Whether you’re looking for work or hiring talent, start here.</p></div></div>' +
      '<a class="home-find-jobs-card" href="/find-jobs/" data-ripple onclick="openExternalJobs();return false" aria-label="Find jobs: search thousands of jobs across South Africa">' +
        '<span class="home-find-jobs-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg></span>' +
        '<span class="home-find-jobs-copy"><strong>Find jobs</strong><small>Search thousands of jobs across South Africa</small></span>' +
        '<span class="home-find-jobs-go" aria-hidden="true">›</span>' +
      '</a>' +
      '<div class="home-tools-grid">' +
        '<article class="quick-card quick-card-candidates home-tool-card"><div class="quick-card-head"><span class="quick-card-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 20c.5-3.2 2.4-5 6-5s5.5 1.8 6 5M19 8v6M16 11h6"/></svg></span><div><strong>Candidates</strong><small>Find jobs or upload a CV</small></div></div><div class="quick-card-actions"><button type="button" data-ripple onclick="showAllVacancies(\'profile\')">Browse jobs</button><button type="button" data-ripple onclick="openCvBoxApplication()">Upload a CV</button></div></article>' +
        '<article class="quick-card quick-card-employers home-tool-card"><div class="quick-card-head"><span class="quick-card-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></span><div><strong>Employers</strong><small>Find candidates or post a vacancy</small></div></div><div class="quick-card-actions"><button type="button" data-ripple onclick="goPool(\'profile\')">Browse CV Box</button><button type="button" data-ripple onclick="openGeneralVacancySheet()">Post vacancy</button></div></article>' +
      '</div></section>';

  target.setAttribute('aria-busy', 'false');
  if (typeof renderHomeMediaSection === 'function') renderHomeMediaSection();
  if (typeof renderHouseAdSlots === 'function') renderHouseAdSlots();
  if (typeof todayTrack !== 'undefined' && todayTrack) renderTrackReady();
  else if (typeof renderTrackEmpty === 'function') renderTrackEmpty();
  if (previouslyOpenId) {
    target.querySelectorAll('.vac-card').forEach(function (card) {
      if (card.getAttribute('data-vacancy-id') === previouslyOpenId) {
        card.classList.add('open');
        card.setAttribute('aria-expanded', 'true');
        var trigger = card.querySelector('[aria-controls]');
        if (trigger) trigger.setAttribute('aria-expanded', 'true');
      }
    });
  }
  document.querySelectorAll('.home-filter-chip[data-home-location]').forEach(function (button) {
    var value = button.getAttribute('data-home-location') || '';
    if (value === 'all') value = '';
    var active = value === (homeLocationFilter || '');
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

// Public section links are intentionally query-based so Cloudflare Pages can
// serve the normal PWA shell while the link remains stable and easy to share:
// /?section=vacancies, /?section=agencies, /?section=candidates,
// /?section=scam-check and /?section=employers.
export var SA_SECTION_LINKS = {
  vacancies: { label: 'Vacancies', title: 'SA Recruiters — Vacancies' },
  agencies: { label: 'Recruitment agencies', title: 'SA Recruiters — Recruitment Agencies' },
  candidates: { label: 'Upload to the CV Box', title: 'SA Recruiters — Upload to the CV Box', shareKey: 'candidates' },
  'scam-check': { label: 'Scam check', title: 'SA Recruiters — Scam Check', shareText: 'Is that job real? Check it for scam warning signs on SA Recruiters.' },
  employers: { label: 'Employers', title: 'SA Recruiters — Employers' },
  ads: { label: 'Ads', title: 'SA Recruiters — Ads' }
};
export function getSectionLink(section) {
  if (!SA_SECTION_LINKS[section]) return '';
  var key = SA_SECTION_LINKS[section].shareKey || section;
  return window.location.origin + '/?section=' + encodeURIComponent(key);
}
export function shareSectionLink(section) {
  var meta = SA_SECTION_LINKS[section];
  var link = getSectionLink(section);
  if (!meta || !link) return;
  var shareLabel = section === 'candidates' ? 'Upload to the CV Box' : meta.label;
  // The link goes ONLY in `url`. Share targets (WhatsApp, Messages, etc.) append
  // `url` to `text`, so putting the link in both made it show up twice.
  var text = meta.shareText || ((section === 'candidates' ? shareLabel : 'Explore ' + shareLabel.toLowerCase()) + ' on SA Recruiters');
  if (navigator.share) {
    navigator.share({ title: meta.title, text: text, url: link }).catch(function() {});
  } else {
    copyText(link, null);
    showToast(meta.label + ' link copied');
  }
}
export function openDeepLinkedSection() {
  var params = new URLSearchParams(window.location.search);
  var section = params.get('section');
  var paymentReturn = params.get('cvPayment');
  if (section === 'talent-pool') section = 'candidates';
  if (!SA_SECTION_LINKS[section]) return;
  // Treat a promoted URL like a restored screen. loadAll() calls
  // renderRestoredScreenContent() after IndexedDB/live data hydration, which
  // prevents the destination from staying on an early loading/count state.
  var screenBySection = {
    vacancies: 'allvacancies', agencies: 'allagencies', candidates: 'pool',
    'scam-check': 'scamcheck', employers: 'allemployers', ads: 'allads'
  };
  window.__saRestoredScreen = screenBySection[section];
  if (section === 'vacancies') showAllVacancies('home');
  else if (section === 'agencies') showAllAgencies('home');
  else if (section === 'candidates') goPool('home');
  else if (section === 'scam-check') showScamCheck('home');
  else if (section === 'employers') showAllEmployers('home');
  else if (section === 'ads') showAllAds('home');
  if (paymentReturn) {
    params.delete('cvPayment');
    var cleanQuery = params.toString();
    window.history.replaceState({}, '', window.location.pathname + (cleanQuery ? '?' + cleanQuery : '') + window.location.hash);
    window.setTimeout(function(){
      if (paymentReturn === 'returned') showToast('If your payment succeeded, we’ll email your private CV download link after Yoco confirms it.');
      else if (paymentReturn === 'cancelled') showToast('Checkout was cancelled. No CV download was sent.');
      else if (paymentReturn === 'failed') showToast('Yoco did not complete the checkout. You can try again or contact us for help.');
    }, 500);
  }
}
// Wait until the normal boot has painted the shell; the destination functions
// then render from IndexedDB immediately and refresh from the network normally.

// All navigation paths in this app eventually toggle a screen's `active`
// class. Observing that single state change keeps refresh restoration in sync
// without relying on every individual menu/card handler remembering to call a
// second persistence helper.
if (window.MutationObserver) {
  new MutationObserver(function(mutations) {
    mutations.forEach(function(m) {
      if (m.type !== 'attributes' || m.attributeName !== 'class') return;
      var el = m.target;
      if (!el.classList.contains('screen') || !el.classList.contains('active')) return;
      persistActiveScreen(el.id.replace(/^screen-/, ''));
    });
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
}
export function openSiteMenu() {
  var drawer = document.getElementById('site-menu-drawer');
  var backdrop = document.getElementById('site-menu-backdrop');
  var trigger = document.getElementById('site-menu-trigger');
  if (!drawer || !backdrop) return;
  drawer.classList.add('is-open');
  backdrop.classList.add('is-visible');
  drawer.setAttribute('aria-hidden', 'false');
  backdrop.setAttribute('aria-hidden', 'false');
  document.querySelectorAll('.site-menu-trigger').forEach(function(btn) { btn.setAttribute('aria-expanded', 'true'); });
  document.body.classList.add('site-menu-open');
}
export function closeSiteMenu() {
  var drawer = document.getElementById('site-menu-drawer');
  var backdrop = document.getElementById('site-menu-backdrop');
  var trigger = document.getElementById('site-menu-trigger');
  if (drawer) { drawer.classList.remove('is-open'); drawer.setAttribute('aria-hidden', 'true'); }
  if (backdrop) { backdrop.classList.remove('is-visible'); backdrop.setAttribute('aria-hidden', 'true'); }
  // The trigger exists in every screen's header (the iOS-style site menu update);
  // return focus to the one on the screen the user is actually viewing.
  var activeTrigger = document.querySelector('.screen.active .site-menu-trigger') || trigger;
  document.querySelectorAll('.site-menu-trigger').forEach(function(btn) { btn.setAttribute('aria-expanded', 'false'); });
  if (activeTrigger) activeTrigger.focus();
  document.body.classList.remove('site-menu-open');
}
document.addEventListener('keydown', function(event) {
  if (event.key === 'Escape') closeSiteMenu();
});

// Treat app navigation like a native Android stack. Every meaningful open
// state gets a same-URL history entry, so the device Back button can close the
// topmost card/sheet or return from a full-screen section without leaving the
// site. Direct close buttons and Cancel actions still work normally; they do
// not create extra history entries.
function saUiSnapshot() {
  return {
    screen: (document.querySelector('.screen.active') || {}).id || 'screen-home',
    vacancyFolder: document.getElementById('screen-allvacancies') && document.getElementById('screen-allvacancies').classList.contains('active') ? (allVacanciesFolder || null) : null,
    sheets: Array.prototype.map.call(document.querySelectorAll('.sheet-scrim.open'), function(el) { return el.id; }),
    menu: !!document.querySelector('.site-menu-drawer.is-open'),
    cards: Array.prototype.map.call(document.querySelectorAll('.vac-card.open,.hub-card.open,.branch-block.open,.contact-card.open'), function(el) { return el.id; })
  };
}
function saUiSnapshotKey(snapshot) {
  return JSON.stringify(snapshot || {});
}
function saRestoreSnapshot(snapshot) {
  snapshot = snapshot || {};
  document.querySelectorAll('.sheet-scrim.open').forEach(function(el) { el.classList.remove('open'); });
  document.querySelectorAll('.vac-card.open,.hub-card.open,.branch-block.open,.contact-card.open').forEach(function(el) { el.classList.remove('open'); el.setAttribute('aria-expanded', 'false'); });
  closeSiteMenu();
  document.querySelectorAll('.screen').forEach(function(el) { el.classList.remove('active'); });
  var screen = document.getElementById(snapshot.screen || 'screen-home');
  if (screen) screen.classList.add('active');
  if (snapshot.screen === 'screen-allvacancies') {
    allVacanciesFolder = snapshot.vacancyFolder || null;
    if (typeof window.renderAllVacanciesList === 'function') window.renderAllVacanciesList();
  }
  (snapshot.sheets || []).forEach(function(id) {
    var sheet = document.getElementById(id);
    if (sheet) sheet.classList.add('open');
  });
  (snapshot.report || []).forEach(function(id) {
    var report = document.getElementById(id);
    if (report) report.hidden = false;
  });
  (snapshot.cards || []).forEach(function(id) {
    var card = document.getElementById(id);
    if (card) { card.classList.add('open'); card.setAttribute('aria-expanded', 'true'); }
  });
  if (snapshot.menu) openSiteMenu();
}
(function initNativeBackNavigation() {
  if (!window.history || !window.history.replaceState || !window.history.pushState) return;
  var initial = saUiSnapshot();
  window.history.replaceState({ saUi: true, saSnapshot: initial }, document.title, window.location.href);
  var previousKey = saUiSnapshotKey(initial);
  var restoring = false;
  var ready = false;
  var syncTimer = null;
  function syncUiHistory() {
    if (!ready || restoring) return;
    var next = saUiSnapshot();
    var nextKey = saUiSnapshotKey(next);
    if (nextKey === previousKey) return;
    var previous = JSON.parse(previousKey);
    previousKey = nextKey;
    // Opening a sheet/menu or moving to another screen is a new native-style
    // navigation step. Closing is left alone so Cancel buttons stay instant.
    var openingVacancyFolder = next.screen === 'screen-allvacancies' && !!next.vacancyFolder && next.vacancyFolder !== previous.vacancyFolder;
    var opened = next.sheets.length > previous.sheets.length || next.cards.length > previous.cards.length || next.menu || next.screen !== previous.screen || openingVacancyFolder;
    if (opened) {
      var state = { saUi: true, saSnapshot: next };
      if (openingVacancyFolder) state.saParentSnapshot = previous;
      window.history.pushState(state, document.title, window.location.href);
    }
  }
  window.addEventListener('sa-ui-history-sync', syncUiHistory);
  var observer = new MutationObserver(function() { clearTimeout(syncTimer); syncTimer = setTimeout(syncUiHistory, 0); });
  observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  var vacancyList = document.getElementById('allvacancies-list');
  if (vacancyList) observer.observe(vacancyList, { childList: true });
  setTimeout(function() { ready = true; previousKey = saUiSnapshotKey(saUiSnapshot()); }, 0);
  window.addEventListener('popstate', function(event) {
    if (!event.state || !event.state.saUi) {
      saRestoreSnapshot({ screen: 'screen-home' });
      previousKey = saUiSnapshotKey(saUiSnapshot());
      return;
    }
    restoring = true;
    saRestoreSnapshot(event.state.saSnapshot);
    previousKey = saUiSnapshotKey(saUiSnapshot());
    setTimeout(function() { restoring = false; }, 0);
  });
})();

document.querySelectorAll('.navbtn').forEach(function(btn) {
  btn.addEventListener('click', function() {
    if (!btn.dataset.tab) return; // action buttons (e.g. Feedback) handle their own click
    document.querySelectorAll('.navbtn').forEach(function(b){ b.classList.toggle('active', b===btn); });
    document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); });
    document.getElementById('screen-' + btn.dataset.tab).classList.add('active');
    window.scrollTo({ top: 0 });
    if (btn.dataset.tab === 'saved') renderSaved();
    if (btn.dataset.tab === 'account') renderAccountDetails();
  });
});

export function renderRestoredScreenContent() {
  var name = window.__saRestoredScreen;
  if (!name) return;
  if (name === 'account' && typeof renderAccountDetails === 'function') renderAccountDetails();
  else if (name === 'saved' && typeof renderSaved === 'function') renderSaved();
  else if (name === 'allagencies' && typeof renderAllAgenciesList === 'function') renderAllAgenciesList();
  else if (name === 'allbranches' && typeof renderAllBranchesList === 'function') renderAllBranchesList();
  else if (name === 'allads' && typeof renderAllAdsList === 'function') renderAllAdsList();
  else if (name === 'allemployers' && typeof renderAllEmployersList === 'function') renderAllEmployersList();
  else if (name === 'allvacancies' && typeof window.renderAllVacanciesList === 'function') window.renderAllVacanciesList();
  else if (name === 'scamcheck') {
    renderScamCheckTurnstile();
  } else if (name === 'pool' && typeof loadPoolCandidates === 'function') {
    loadPoolCandidates();
  }
}
window.renderRestoredScreenContent = renderRestoredScreenContent;

// ===== Home horizontal navigation =====
export function scrollStats(direction) {
  var row = document.getElementById('home-stats');
  if (!row) return;
  var card = row.querySelector('.stat-card');
  var amount = card ? card.getBoundingClientRect().width + 8 : row.clientWidth * 0.8;
  row.scrollBy({ left: direction * amount, behavior: 'smooth' });
}
export function updateCtaDots() {
  var carousel = document.getElementById('cta-carousel');
  var dots = document.querySelectorAll('.cta-swipe-dots button');
  if (!carousel || !dots.length) return;
  var index = Math.round(carousel.scrollLeft / Math.max(1, carousel.clientWidth));
  index = Math.max(0, Math.min(dots.length - 1, index));
  dots.forEach(function(dot, i) {
    dot.classList.toggle('active', i === index);
    dot.setAttribute('aria-selected', i === index ? 'true' : 'false');
  });
}
export function scrollCtaPanel(direction) {
  var carousel = document.getElementById('cta-carousel');
  if (!carousel) return;
  carousel.scrollBy({ left: direction * carousel.clientWidth, behavior: 'smooth' });
  setTimeout(updateCtaDots, 220);
}
export function setCtaPanel(index) {
  var carousel = document.getElementById('cta-carousel');
  if (!carousel) return;
  carousel.scrollTo({ left: Math.max(0, Math.min(2, index)) * carousel.clientWidth, behavior: 'smooth' });
  setTimeout(updateCtaDots, 220);
}
(function initHomeHorizontalNavigation() {
  var carousel = document.getElementById('cta-carousel');
  if (carousel) carousel.addEventListener('scroll', updateCtaDots, { passive: true });
})();
export function refreshHome() {
  // Home is already hydrated; returning here must not refetch or rebuild the app.
  if (typeof goBackToHome === 'function') goBackToHome();
}

// ===== Toast =====
export var toastTimer;
export function showToast(msg) {
  var t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ t.classList.remove('show'); }, 2200);
}

// ===== Force update: activate the waiting production worker safely =====
export function forceUpdate() {
  showToast('Updating SA Recruiters…');
  if (!('serviceWorker' in navigator)) { window.location.reload(); return; }
  var reloaded = false;
  function reloadOnce() {
    if (reloaded) return;
    reloaded = true;
    window.location.reload();
  }
  navigator.serviceWorker.addEventListener('controllerchange', reloadOnce, { once: true });
  navigator.serviceWorker.getRegistration('/').then(function(registration) {
    if (!registration) { reloadOnce(); return; }
    if (registration.waiting) {
      registration.waiting.postMessage({ type: 'SKIP_WAITING' });
    } else {
      registration.update().then(reloadOnce).catch(reloadOnce);
    }
  }).catch(reloadOnce);
}

export function dismissUpdateBanner() {
  var banner = document.getElementById('update-banner');
  if (banner) { banner.classList.remove('show'); banner.hidden = true; }
  try { sessionStorage.setItem('sa_update_dismissed', '1'); } catch (e) {}
  try { trackEvent('service_worker_update_dismissed', 'pwa', null); } catch (e) {}
}
export function forceUpdateReload() {
  var banner = document.getElementById('update-banner');
  if (banner) { banner.classList.remove('show'); banner.hidden = true; }
  try { sessionStorage.removeItem('sa_update_dismissed'); } catch (e) {}
  try { trackEvent('service_worker_update_accepted', 'pwa', null); } catch (e) {}
  forceUpdate();
}

// ===== Retry banner: shown when a data refresh genuinely fails =====
// Unlike the offline.html fallback (which is the service worker's last
// resort for a broken navigation), this is an honest, in-app signal that
// the *data* refresh failed while the app itself is fine — the person can
// see it happened and tap to try again, instead of the screen silently
// staying frozen or looking emptier than it should.
export function setRetryBanner(show) {
  var el = document.getElementById('retry-banner');
  if (!el) return;
  el.classList.toggle('show', !!show);
}
export function retryLoadAll() {
  var btn = document.querySelector('#retry-banner button');
  if (btn) { btn.disabled = true; btn.textContent = 'Retrying…'; }
  loadAll({ fresh: true }).finally(function() {
    if (btn) { btn.disabled = false; btn.textContent = 'Retry'; }
  });
}

// ===== Ripple =====
document.addEventListener('pointerdown', function(e) {
  var el = e.target.closest('[data-ripple]');
  if (!el) return;
  var rect = el.getBoundingClientRect();
  var size = Math.max(rect.width, rect.height) * 1.4;
  var span = document.createElement('span');
  span.className = 'ripple-el';
  span.style.width = span.style.height = size + 'px';
  span.style.left = (e.clientX - rect.left - size/2) + 'px';
  span.style.top = (e.clientY - rect.top - size/2) + 'px';
  el.appendChild(span);
  span.addEventListener('animationend', function(){ span.remove(); });
});

// ===== SUBMISSIONS (admin section — reports & suggestions) =====
export var subCurrentTab = 'reports';
export var subReportsCache = [];
export var subSuggestionsCache = [];

export function goSubmissions() {
  if (!isAdmin) return;
  document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); });
  document.getElementById('screen-submissions').classList.add('active');
  document.querySelectorAll('.navbtn').forEach(function(b){ b.classList.remove('active'); });
  window.scrollTo({ top: 0 });
  subCurrentTab = 'reports';
  switchSubTab('reports');
}

export function closeCvBox() {
  document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); });
  var targetId = document.getElementById(poolReturnScreen) && poolReturnScreen !== 'screen-pool' ? poolReturnScreen : 'screen-home';
  var target = document.getElementById(targetId);
  if (target) target.classList.add('active');
  document.querySelectorAll('.navbtn').forEach(function(b){ b.classList.toggle('active', b.dataset.tab === poolReturnNavTab); });
  resetActiveScreenScroll(targetId);
}
window.closeCvBox = closeCvBox;
export function goBackFromPool() {
  closeCvBox();
}
export function goBackToProfile() {
  document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); });
  document.getElementById('screen-account').classList.add('active');
  document.querySelectorAll('.navbtn').forEach(function(b){ b.classList.toggle('active', b.dataset.tab === 'account'); });
  resetActiveScreenScroll('screen-account');
}

// ===== MY ACCOUNT (general signed-in profile) =====
// A general account view — Google identity, preferences and activity — that is
// deliberately separate from the CV Box product. The CV Box listing
// stays a scoped section inside it ("Your listing"), not the account itself.
export var accountReturnScreen = 'profile';

export function openAccountScreen() {
  var active = document.querySelector('.screen.active');
  accountReturnScreen = active && active.id !== 'screen-account' ? active.id.replace(/^screen-/, '') : accountReturnScreen || 'profile';
  document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); });
  document.getElementById('screen-account').classList.add('active');
  document.querySelectorAll('.navbtn').forEach(function(b){ b.classList.toggle('active', b.dataset.tab === 'account'); });
  resetActiveScreenScroll('screen-account');
  renderAccountDetails();
}
window.openAccountScreen = openAccountScreen;

// Keyboard activation for the drawer's account card (role="button" div):
// Enter/Space opens the account screen, other keys are ignored. Clicks are
// handled by the card's own onclick.
export function activateAccountFromMenu(e) {
  if (!e || (e.key !== 'Enter' && e.key !== ' ')) return;
  e.preventDefault();
  closeSiteMenu();
  openAccountScreen();
}
window.activateAccountFromMenu = activateAccountFromMenu;

// Composite cards are retained for the mobile visual design, but they must
// behave like native controls for keyboard and switch-device users.
document.addEventListener('keydown', function(e) {
  var el = e.target;
  if (!el || !el.classList) return;
  if ((el.classList.contains('stat-card') || el.classList.contains('vac-card')) &&
      (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    el.click();
  }
});

export function goBackFromAccount() {
  var targetId = 'screen-' + (accountReturnScreen || 'profile');
  if (!document.getElementById(targetId)) targetId = 'screen-account';
  document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); });
  document.getElementById(targetId).classList.add('active');
  var tab = targetId.replace(/^screen-/, '');
  document.querySelectorAll('.navbtn').forEach(function(b){ b.classList.toggle('active', b.dataset.tab === tab); });
  resetActiveScreenScroll(targetId);
}
window.goBackFromAccount = goBackFromAccount;

// Mirrors the identity (renderAuthUser) into the account hero card and
// switches the screen between guest mode (sign-in card + daily quota) and
// signed-in mode (Google identity + sign-out group).
export function renderAccountIdentity(user) {
  var name = user && (user.user_metadata && (user.user_metadata.full_name || user.user_metadata.name) || user.email) || 'Guest';
  var avatar = user && user.user_metadata && (user.user_metadata.profile_photo || user.user_metadata.avatar_url);
  var isGuest = !user;
  var nameEl = document.getElementById('account-name');
  var emailEl = document.getElementById('account-email');
  var avatarEl = document.getElementById('account-avatar');
  var providerEl = document.getElementById('account-provider');
  var heroEl = document.querySelector('#screen-account .account-hero');
  if (heroEl) heroEl.classList.toggle('account-hero--signed-in', !isGuest);
  if (nameEl) nameEl.textContent = user ? name : 'Guest';
  if (emailEl) emailEl.textContent = user ? (user.email || '—') : 'Browsing as a guest';
  if (avatarEl) {
    avatarEl.innerHTML = avatar ? '<img src="' + escapeHtml(avatar) + '" alt="" decoding="async" referrerpolicy="no-referrer">' : '<span>' + escapeHtml((name || 'A').charAt(0).toUpperCase()) + '</span>';
    avatarEl.disabled = isGuest;
    avatarEl.setAttribute('aria-label', isGuest ? 'Profile photo editing is available after sign-in' : 'Change profile photo');
    avatarEl.title = isGuest ? 'Sign in to change your profile photo' : 'Change profile photo';
  }
  if (providerEl) providerEl.style.display = user ? 'inline-flex' : 'none';
  // Guest chrome: sign-in card + quota meter. Signed-in chrome: sign-out.
  var signinCard = document.getElementById('account-signin-card');
  if (signinCard) {
    signinCard.hidden = !isGuest;
    signinCard.setAttribute('aria-hidden', isGuest ? 'false' : 'true');
  }
  var quotaCard = document.getElementById('account-quota-card');
  if (quotaCard) quotaCard.hidden = !isGuest;
  var settingsGroup = document.getElementById('account-settings-group');
  var settingsLabel = document.getElementById('account-settings-label');
  if (settingsGroup) settingsGroup.hidden = isGuest;
  if (settingsLabel) settingsLabel.hidden = isGuest;
  var signoutGroup = document.getElementById('account-signout-group');
  var signoutLabel = document.getElementById('account-signout-label');
  if (signoutGroup) signoutGroup.hidden = isGuest;
  if (signoutLabel) signoutLabel.hidden = isGuest;
  var guestTeaser = document.getElementById('guest-teaser');
  if (guestTeaser) guestTeaser.style.display = user ? 'none' : 'flex';
  var meta = document.getElementById('account-meta');
  if (meta) {
    var joined = user && user.created_at ? new Date(user.created_at) : null;
    meta.textContent = joined && !isNaN(joined) ? 'Member since ' + joined.toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' }) : '';
  }
  renderAccountQuota();
}

// Daily free-view meter shown to guests on the account screen.
export function renderAccountQuota() {
  var countEl = document.getElementById('account-quota-count');
  var fillEl = document.getElementById('account-quota-fill');
  var noteEl = document.getElementById('account-quota-note');
  if (saAuthUser) return; // signed-in users are unmetered; card is hidden
  if (typeof guestQuotaState !== 'function') return;
  var q = guestQuotaState();
  var left = Math.max(0, q.limit - q.used);
  if (countEl) countEl.textContent = left + ' of ' + q.limit + ' left';
  if (fillEl) {
    var pct = Math.round((left / q.limit) * 100);
    fillEl.style.width = pct + '%';
    fillEl.classList.toggle('low', left <= 1);
  }
  if (noteEl) noteEl.textContent = left > 0
    ? 'Sign in for unlimited views and to save jobs across devices.'
    : 'Create a free account to keep exploring vacancies without a daily limit.';
}

// "Your listing" status: reflects whether the signed-in user currently has a
// pool_candidates row linked, so the account view stays honest about the fact
// that the CV Box is a product scoped to pool_candidates — not the
// account itself.
export async function renderAccountPoolStatus() {
  var el = document.getElementById('account-pool-status');
  if (!el) return;
  if (!saAuthUser || !supabaseClient) { el.textContent = 'Join free — available after you create an account'; return; }
  try {
    var res = await supabaseClient.from('pool_candidates').select('id').eq('user_id', saAuthUser.id).limit(1).maybeSingle();
    if (el) el.textContent = (res && res.data) ? 'Listed — tap to update your CV' : 'Not listed yet — join free';
  } catch(e) { /* keep default copy on failure */ }
}

export function renderAccountDetails() {
  renderAccountIdentity(saAuthUser);
  renderAccountPoolStatus();
  renderProfileSettingsVisibility();
}
window.renderAccountDetails = renderAccountDetails;

// ===== PROFILE SETTINGS (edit name, photo, delete account) =====
// Available to signed-in users only. The name is stored on the Supabase auth
// user (user_metadata.full_name) and the photo is uploaded through the
// Worker's media endpoint (candidate-photos bucket, same pipeline as CV Box
// photos) with the URL kept in user_metadata.profile_photo.
export function renderProfileSettingsVisibility() {
  var visible = !!saAuthUser;
  var group = document.getElementById('account-settings-group');
  var label = document.getElementById('account-settings-label');
  if (group) group.hidden = !visible;
  if (label) label.hidden = !visible;
}
window.renderProfileSettingsVisibility = renderProfileSettingsVisibility;

export function setProfileSettingsStatus(id, msg) {
  var el = document.getElementById(id);
  if (el) el.textContent = msg || '';
}

export function profilePhotoUrl() {
  return saAuthUser && saAuthUser.user_metadata && saAuthUser.user_metadata.profile_photo || null;
}

export function openEditProfileSheet() {
  if (!saAuthUser) { showToast('Create your free account first — open sign-in below.'); return; }
  var nameEl = document.getElementById('ep-name');
  var emailEl = document.getElementById('ep-email');
  if (nameEl) nameEl.value = (saAuthUser.user_metadata && (saAuthUser.user_metadata.full_name || saAuthUser.user_metadata.name)) || '';
  if (emailEl) emailEl.value = saAuthUser.email || '';
  setProfileSettingsStatus('edit-profile-status', '');
  var overlay = document.getElementById('edit-profile-overlay');
  if (overlay) overlay.classList.add('open');
}
window.openEditProfileSheet = openEditProfileSheet;

export async function saveProfileEdits() {
  var nameEl = document.getElementById('ep-name');
  var btn = document.getElementById('edit-profile-save-btn');
  var name = (nameEl && nameEl.value || '').trim();
  if (!name) { setProfileSettingsStatus('edit-profile-status', 'Please enter a display name.'); return; }
  if (!supabaseClient || !saAuthUser) { setProfileSettingsStatus('edit-profile-status', 'You need to be signed in.'); return; }
  if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
  setProfileSettingsStatus('edit-profile-status', '');
  var meta = Object.assign({}, saAuthUser.user_metadata, { full_name: name });
  var res = await supabaseClient.auth.updateUser({ data: meta });
  if (btn) { btn.disabled = false; btn.textContent = 'Save changes'; }
  if (res && res.error) {
    setProfileSettingsStatus('edit-profile-status', 'Could not save — ' + res.error.message);
    return;
  }
  set_saAuthUser( res && res.user ? res.user : saAuthUser);
  renderAuthUser(saAuthUser);
  renderAccountDetails();
  closeSheet('edit-profile-overlay');
  showToast('Profile updated');
}
window.saveProfileEdits = saveProfileEdits;

export function openProfilePhotoSheet() {
  if (!saAuthUser) { showToast('Create your free account first — open sign-in below.'); return; }
  var url = profilePhotoUrl();
  var preview = document.getElementById('pp-preview');
  var fallback = document.getElementById('pp-fallback');
  var removeBtn = document.getElementById('profile-photo-remove-btn');
  window.pendingProfilePhotoBlob = null;
  if (preview) {
    if (url) { preview.src = url; preview.style.display = 'block'; if (fallback) fallback.style.display = 'none'; }
    else { preview.style.display = 'none'; if (fallback) fallback.style.display = 'flex'; }
  }
  if (removeBtn) removeBtn.style.display = url ? 'block' : 'none';
  setProfileSettingsStatus('profile-photo-status', '');
  var overlay = document.getElementById('profile-photo-overlay');
  if (overlay) overlay.classList.add('open');
}
window.openProfilePhotoSheet = openProfilePhotoSheet;

// Reuses the CV Box photo pipeline: centre-crop to a 512x512 square and
// keep the blob locally until Save, so nothing uploads until the user commits.
export function handleProfilePhoto(evt) {
  var file = evt.target.files && evt.target.files[0];
  if (!file) return;
  var img = new Image();
  var reader = new FileReader();
  reader.onload = function(e) {
    img.onload = function() {
      var SIZE = 512;
      var side = Math.min(img.width, img.height);
      var sx = (img.width - side) / 2;
      var sy = (img.height - side) / 2;
      var canvas = document.createElement('canvas');
      canvas.width = SIZE;
      canvas.height = SIZE;
      canvas.getContext('2d').drawImage(img, sx, sy, side, side, 0, 0, SIZE, SIZE);
      canvas.toBlob(function(blob) {
        window.pendingProfilePhotoBlob = blob;
        var preview = document.getElementById('pp-preview');
        var fallback = document.getElementById('pp-fallback');
        var url = URL.createObjectURL(blob);
        if (preview) { preview.src = url; preview.style.display = 'block'; }
        if (fallback) fallback.style.display = 'none';
      }, 'image/jpeg', 0.85);
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}
window.handleProfilePhoto = handleProfilePhoto;

export async function saveProfilePhoto() {
  var btn = document.getElementById('profile-photo-save-btn');
  if (!supabaseClient || !saAuthUser) { setProfileSettingsStatus('profile-photo-status', 'You need to be signed in.'); return; }
  var meta = Object.assign({}, saAuthUser.user_metadata);
  var existing = meta.profile_photo || null;
  if (window.pendingProfilePhotoBlob) {
    if (btn) { btn.disabled = true; btn.textContent = 'Uploading…'; }
    setProfileSettingsStatus('profile-photo-status', 'Uploading photo…');
    try {
      var res = await fetch(R2_WORKER_URL + '/api/upload/candidate-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'image/jpeg' },
        body: window.pendingProfilePhotoBlob
      });
      var data = await res.json().catch(function(){ return {}; });
      if (!res.ok || !data.url) throw new Error((data && data.error) || 'Upload failed');
      meta.profile_photo = data.url;
    } catch(e) {
      if (btn) { btn.disabled = false; btn.textContent = 'Save photo'; }
      setProfileSettingsStatus('profile-photo-status', 'Photo upload failed — please try again.');
      return;
    }
  } else if (!existing) {
    setProfileSettingsStatus('profile-photo-status', 'Choose a photo first.');
    return;
  }
  var upd = await supabaseClient.auth.updateUser({ data: meta });
  if (btn) { btn.disabled = false; btn.textContent = 'Save photo'; }
  if (upd && upd.error) {
    setProfileSettingsStatus('profile-photo-status', 'Could not save — ' + upd.error.message);
    return;
  }
  set_saAuthUser( upd && upd.user ? upd.user : saAuthUser);
  window.pendingProfilePhotoBlob = null;
  renderAuthUser(saAuthUser);
  renderAccountDetails();
  closeSheet('profile-photo-overlay');
  showToast('Profile photo saved');
}
window.saveProfilePhoto = saveProfilePhoto;

export async function removeProfilePhoto() {
  if (!supabaseClient || !saAuthUser) return;
  var meta = Object.assign({}, saAuthUser.user_metadata);
  delete meta.profile_photo;
  var btn = document.getElementById('profile-photo-remove-btn');
  if (btn) { btn.disabled = true; }
  var upd = await supabaseClient.auth.updateUser({ data: meta });
  if (btn) { btn.disabled = false; }
  if (upd && upd.error) {
    setProfileSettingsStatus('profile-photo-status', 'Could not remove the photo — please try again.');
    return;
  }
  set_saAuthUser( upd && upd.user ? upd.user : saAuthUser);
  window.pendingProfilePhotoBlob = null;
  renderAuthUser(saAuthUser);
  renderAccountDetails();
  var preview = document.getElementById('pp-preview');
  var fallback = document.getElementById('pp-fallback');
  var removeBtn = document.getElementById('profile-photo-remove-btn');
  if (preview) preview.style.display = 'none';
  if (fallback) fallback.style.display = 'flex';
  if (removeBtn) removeBtn.style.display = 'none';
  showToast('Profile photo removed');
}
window.removeProfilePhoto = removeProfilePhoto;

export function openDeleteAccountSheet() {
  if (!saAuthUser) { showToast('You are browsing as a guest — nothing to delete.'); return; }
  var confirmEl = document.getElementById('da-confirm');
  if (confirmEl) confirmEl.value = '';
  setProfileSettingsStatus('delete-account-status', '');
  var overlay = document.getElementById('delete-account-overlay');
  if (overlay) overlay.classList.add('open');
}
window.openDeleteAccountSheet = openDeleteAccountSheet;

export async function confirmDeleteAccount() {
  var confirmEl = document.getElementById('da-confirm');
  var btn = document.getElementById('delete-account-btn');
  if (!confirmEl || (confirmEl.value || '').trim().toUpperCase() !== 'DELETE') {
    setProfileSettingsStatus('delete-account-status', 'Type DELETE to confirm.');
    return;
  }
  if (!supabaseClient || !saAuthUser) return;
  if (btn) { btn.disabled = true; btn.textContent = 'Deleting…'; }
  setProfileSettingsStatus('delete-account-status', '');
  var authToken = null;
  try {
    var sessionResult = await supabaseClient.auth.getSession();
    authToken = sessionResult && sessionResult.data && sessionResult.data.session && sessionResult.data.session.access_token;
  } catch(e) {}
  if (!authToken) {
    if (btn) { btn.disabled = false; btn.textContent = 'Delete my account permanently'; }
    setProfileSettingsStatus('delete-account-status', 'Could not verify your session — please sign in again.');
    return;
  }
  var ok = false;
  try {
    var res = await fetch(R2_WORKER_URL + '/api/account/delete', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + authToken }
    });
    var data = await res.json().catch(function(){ return {}; });
    ok = res.ok && data && data.ok;
    if (!ok) console.error('account delete', data && data.error);
  } catch(e) { console.error('account delete', e); }
  if (btn) { btn.disabled = false; btn.textContent = 'Delete my account permanently'; }
  if (!ok) {
    setProfileSettingsStatus('delete-account-status', 'Could not delete right now — please try again or contact support.');
    return;
  }
  closeSheet('delete-account-overlay');
  await signOutSaRecruiters();
  showToast('Your account has been deleted.');
}
window.confirmDeleteAccount = confirmDeleteAccount;

export function goBackToHome() {
  // If we're leaving a manager/manager-status screen, restore the normal app
  // chrome (bottom nav + admin FAB) that those screens hide on entry.
  if (managerMode) { try { exitManagerMode(); return; } catch(e){} }
  if (employerManagerMode) { try { exitEmployerManagerMode(); return; } catch(e){} }
  // Also covers the manager-link STATUS screen (loading/invalid), which hides
  // the nav but doesn't set managerMode/employerManagerMode.
  var nav = document.querySelector('.bottom-nav');
  if (nav && nav.style.display === 'none') nav.style.display = '';
  var fabAdmin = document.getElementById('fab-admin');
  if (fabAdmin && fabAdmin.style.display === 'none') fabAdmin.style.display = isAdmin ? 'flex' : 'none';
  document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); });
  var home = document.getElementById('screen-home');
  if (home) home.classList.add('active');
  document.querySelectorAll('.navbtn').forEach(function(b){ b.classList.toggle('active', b.dataset.tab === 'home'); });
  resetActiveScreenScroll('screen-home');
}

// Show / hide a Contact Details card (accordion)
window.toggleContactCard = function(headEl) {
  var card = headEl.closest('.contact-card');
  if (!card) return;
  var open = card.classList.toggle('open');
  headEl.setAttribute('aria-expanded', open ? 'true' : 'false');
};

// ===== Stats bar: clickable list views =====
export function goBackHome() {
  set_directoryReturnScreen( 'home');
  document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); });
  document.getElementById('screen-home').classList.add('active');
  document.querySelectorAll('.navbtn').forEach(function(b){ b.classList.toggle('active', b.dataset.tab === 'home'); });
  resetActiveScreenScroll('screen-home');
}

export function resetActiveScreenScroll(screenId) {
  var screen = document.getElementById(screenId);
  if (!screen) return;
  var scroll = screen.querySelector('.screen-scroll');
  if (scroll) scroll.scrollTop = 0;
  window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
}

export function goBackFromDirectory() {
  var target = directoryReturnScreen || 'home';
  document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); });
  var targetScreen = document.getElementById('screen-' + target);
  if (!targetScreen) targetScreen = document.getElementById('screen-home');
  targetScreen.classList.add('active');
  document.querySelectorAll('.navbtn').forEach(function(b){ b.classList.toggle('active', b.dataset.tab === target); });
  resetActiveScreenScroll(targetScreen.id);
}

export function showAllAgencies() {
  set_directoryReturnScreen( arguments.length && arguments[0] ? arguments[0] : (document.getElementById('screen-account').classList.contains('active') ? 'account' : 'home'));
  document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); });
  document.getElementById('screen-allagencies').classList.add('active');
  document.querySelectorAll('.navbtn').forEach(function(b){ b.classList.remove('active'); });
  window.scrollTo({ top: 0 });
  renderAllAgenciesList();
}

export function showAllAds() {
  set_directoryReturnScreen( arguments.length && arguments[0] ? arguments[0] : (document.getElementById('screen-account').classList.contains('active') ? 'account' : (document.getElementById('screen-menu').classList.contains('active') ? 'menu' : 'home')));
  document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); });
  document.getElementById('screen-allads').classList.add('active');
  document.querySelectorAll('.navbtn').forEach(function(b){ b.classList.remove('active'); });
  window.scrollTo({ top: 0 });
  persistActiveScreen('allads');
  if (typeof renderAllAdsList === 'function') renderAllAdsList();
}

export function showAllBranches() {
  set_directoryReturnScreen( arguments.length && arguments[0] ? arguments[0] : (document.getElementById('screen-account').classList.contains('active') ? 'account' : 'home'));
  document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); });
  document.getElementById('screen-allbranches').classList.add('active');
  document.querySelectorAll('.navbtn').forEach(function(b){ b.classList.remove('active'); });
  window.scrollTo({ top: 0 });
  renderAllBranchesList();
}

export function showAllVacancies() {
  set_directoryReturnScreen( arguments.length && arguments[0] ? arguments[0] : (document.getElementById('screen-account').classList.contains('active') ? 'account' : 'home'));
  document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); });
  document.getElementById('screen-allvacancies').classList.add('active');
  document.querySelectorAll('.navbtn').forEach(function(b){ b.classList.remove('active'); });
  allVacanciesFolder = null;
  window.renderAllVacanciesList();
  resetActiveScreenScroll('screen-allvacancies');
}

// ===== Scam check ("Is this job real?") =====
// Sends what the person pasted to the Worker, which looks for known scam signs. The Worker
// keeps nothing of the text. Signed-in users also get an AI second opinion on unclear messages.
var scamCheckLast = null;

export function renderScamCheckTurnstile() {
  if (turnstileConfigured()) renderTurnstile('scamcheck-turnstile', 'screen-scamcheck');
}

export function showScamCheck() {
  set_directoryReturnScreen( arguments.length && arguments[0] ? arguments[0] : (document.getElementById('screen-account').classList.contains('active') ? 'account' : 'home'));
  document.querySelectorAll('.screen').forEach(function(s){ s.classList.remove('active'); });
  document.getElementById('screen-scamcheck').classList.add('active');
  document.querySelectorAll('.navbtn').forEach(function(b){ b.classList.remove('active'); });
  renderScamCheckTurnstile();
  resetActiveScreenScroll('screen-scamcheck');
  trackEvent('scamcheck_open', 'scamcheck', 'screen');
}

function scamSymbol(level) {
  return level === 'high' ? '✕' : level === 'medium' ? '!' : level === 'low' ? '✓' : '?';
}

function scamKnownLine(k) {
  var what = k.type === 'phone' ? 'This phone number' : k.type === 'email' ? 'This email address' : 'This website';
  var n = k.listings === 1 ? '1 listing' : k.listings + ' listings';
  return escapeHtml(what + ' (' + k.value + ') appears on ' + n + ' in SA Recruiters.');
}

function scamList(title, items, render) {
  if (!items.length) return '';
  return '<div class="scamcheck-section"><h4>' + title + '</h4><ul>' + items.map(function(i){ return '<li>' + render(i) + '</li>'; }).join('') + '</ul></div>';
}

export function renderScamResult(data) {
  var v = data.verdict || {};
  var level = ['high', 'medium', 'low', 'unknown'].indexOf(v.level) !== -1 ? v.level : 'unknown';
  var reasons = Array.isArray(data.reasons) ? data.reasons : [];
  var known = Array.isArray(data.known) ? data.known : [];
  var tips = Array.isArray(data.tips) ? data.tips : [];
  var html = '<div class="scamcheck-verdict scamcheck-verdict--' + level + '" role="status">' +
    '<span class="scamcheck-verdict-icon" aria-hidden="true">' + scamSymbol(level) + '</span>' +
    '<div><strong>' + escapeHtml(v.title || '') + '</strong><p>' + escapeHtml(v.summary || '') + '</p></div></div>';
  html += scamList(level === 'low' ? 'Worth noting' : 'What we noticed', reasons, escapeHtml);
  html += scamList('Contact details', known, scamKnownLine);
  if (known.length) html += '<p class="scamcheck-note">Being listed here does not prove an employer is genuine. Check them yourself.</p>';
  html += scamList('What to do', tips, escapeHtml);
  if (level === 'high' || level === 'medium') {
    html += '<div class="scamcheck-actions"><button type="button" class="scamcheck-btn" data-ripple onclick="shareScamResult()">Warn your friends</button></div>';
  }
  return html;
}

export async function runScamCheck() {
  var input = document.getElementById('scamcheck-input');
  var out = document.getElementById('scamcheck-result');
  var btn = document.getElementById('scamcheck-submit');
  if (!input || !out || !btn) return;
  var text = (input.value || '').trim();
  if (text.length < 8) { showToast('Paste the job ad, message, email or phone number first.'); return; }
  var token = getTurnstileResponse('scamcheck-turnstile');
  if (turnstileConfigured() && !token) { showToast('Please complete the spam check first.'); return; }
  btn.disabled = true;
  btn.textContent = 'Checking…';
  out.innerHTML = '<div class="scamcheck-loading">Checking for warning signs…</div>';
  var headers = { 'Content-Type': 'application/json' };
  if (token) headers['cf-turnstile-response'] = token;
  try {
    var session = supabaseClient && supabaseClient.auth ? await supabaseClient.auth.getSession() : null;
    var accessToken = session && session.data && session.data.session && session.data.session.access_token;
    if (accessToken) headers['Authorization'] = 'Bearer ' + accessToken;
  } catch (e) {}
  try {
    var res = await fetch(R2_WORKER_URL + '/api/ai/scam-check', { method: 'POST', headers: headers, body: JSON.stringify({ text: text }) });
    var data = await res.json().catch(function(){ return {}; });
    if (!res.ok || !data || !data.verdict) {
      scamCheckLast = null;
      out.innerHTML = '<div class="scamcheck-error">' + escapeHtml((data && data.error) || 'The check could not be done. Please try again.') + '</div>';
      return;
    }
    scamCheckLast = data;
    out.innerHTML = renderScamResult(data);
    trackEvent('scamcheck_run', 'scamcheck', data.verdict.level);
    out.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) {
    scamCheckLast = null;
    out.innerHTML = '<div class="scamcheck-error">Could not reach SA Recruiters. Please check your connection and try again.</div>';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Check it';
    if (turnstileConfigured()) resetTurnstile('scamcheck-turnstile');
  }
}

export function resetScamCheck() {
  var input = document.getElementById('scamcheck-input');
  var out = document.getElementById('scamcheck-result');
  if (input) { input.value = ''; input.focus(); }
  if (out) out.innerHTML = '';
  scamCheckLast = null;
  renderScamCheckTurnstile();
}

export function shareScamResult() {
  if (!scamCheckLast || !scamCheckLast.verdict) return;
  var link = getSectionLink('scam-check');
  var text = 'I checked a job message on SA Recruiters and the result was "' + scamCheckLast.verdict.title + '". Check yours before you pay or share your documents.';
  trackEvent('scamcheck_share', 'scamcheck', scamCheckLast.verdict.level);
  // The link goes ONLY in `url` for the native share sheet, so it is not shown twice.
  if (navigator.share) {
    navigator.share({ title: 'SA Recruiters — Scam Check', text: text, url: link }).catch(function() {});
  } else {
    window.open('https://wa.me/?text=' + encodeURIComponent(text + ' ' + link), '_blank', 'noopener');
  }
}

// ---- Precise-location filter (Agencies / Branches / Employers / Vacancies / Pool) ----
// None of these records carry GPS coordinates, only a free-text location
// (e.g. "Durban, KZN"), so real distance sorting isn't possible without a
// backend change (geocoding every listing + storing lat/lng). This detects
// the device's area via the browser's geolocation + a no-key reverse-geocode
// lookup, then drives the same text search each list already filters on --
// same result as typing the area in. The reverse-geocode lookup resolves to
// the actual locality (e.g. "Wattville" rather than the wider "Benoni"),
// which is as precise as this text-matching approach can get.
export var PRECISE_LOCATION_SCREENS = {
  allagencies: { search: 'allagencies-search', chip: 'allagencies-geo-chip', text: 'allagencies-geo-text', render: function(){ renderAllAgenciesList(); } },
  allbranches: { search: 'allbranches-search', chip: 'allbranches-geo-chip', text: 'allbranches-geo-text', render: function(){ renderAllBranchesList(); } },
  allemployers: { search: 'allemployers-search', chip: 'allemployers-geo-chip', text: 'allemployers-geo-text', render: function(){ renderAllEmployersList(); } },
  allvacancies: { search: 'allvacancies-search', chip: 'allvacancies-geo-chip', text: 'allvacancies-geo-text', render: function(){ window.renderAllVacanciesList(); } },
  pool: { search: 'pool-search', chip: 'pool-geo-chip', text: 'pool-geo-text', render: function(){ renderPoolList(); } }
};
export var preciseLocationState = {};

export function resetPreciseLocationChipVisual(key) {
  var cfg = PRECISE_LOCATION_SCREENS[key];
  if (!cfg) return;
  var chip = document.getElementById(cfg.chip);
  var label = document.getElementById(cfg.text);
  if (chip) { chip.classList.remove('pl-loading'); chip.classList.remove('pl-active'); }
  if (label) label.textContent = 'Use precise location';
  preciseLocationState[key] = { active: false, query: '' };
}

// Called from each list's render function so the chip auto-reverts to idle
// if the person edits the search box by hand after applying a location.
export function syncPreciseLocationChip(key, currentQueryLower) {
  var state = preciseLocationState[key];
  if (state && state.active && currentQueryLower !== state.query) resetPreciseLocationChipVisual(key);
}

export function usePreciseLocation(key) {
  var cfg = PRECISE_LOCATION_SCREENS[key];
  if (!cfg) return;
  var chip = document.getElementById(cfg.chip);
  var label = document.getElementById(cfg.text);
  if (!chip || !label) return;
  var state = preciseLocationState[key] || {};

  // Tapping again while a location filter is applied clears it.
  if (state.active) {
    var input = document.getElementById(cfg.search);
    if (input) input.value = '';
    resetPreciseLocationChipVisual(key);
    cfg.render();
    return;
  }

  if (!('geolocation' in navigator)) {
    showToast("Location isn't available on this device");
    return;
  }

  chip.classList.add('pl-loading');
  label.textContent = 'Locating…';

  navigator.geolocation.getCurrentPosition(function(pos) {
    reverseGeocodeArea(key, pos.coords.latitude, pos.coords.longitude);
  }, function(err) {
    resetPreciseLocationChipVisual(key);
    var msg = "Couldn't get your location";
    if (err && err.code === err.PERMISSION_DENIED) msg = 'Location permission denied';
    else if (err && err.code === err.TIMEOUT) msg = 'Location request timed out';
    showToast(msg);
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 });
}

export function reverseGeocodeArea(key, lat, lon) {
  detectAreaFromCoords(lat, lon)
    .then(function(loc) { applyPreciseLocation(key, loc.query); })
    .catch(function() {
      resetPreciseLocationChipVisual(key);
      showToast("Couldn't detect your area — try searching manually");
    });
}

// Shared by the per-screen "Use precise location" chips.
export function detectAreaFromCoords(lat, lon) {
  return fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + lat + '&longitude=' + lon + '&localityLanguage=en')
    .then(function(r) { return r.json(); })
    .then(function(data) {
      var area = (data && (data.locality || data.city)) || '';
      var region = (data && data.principalSubdivision) || '';
      var query = [area, region].filter(Boolean).join(', ');
      if (!query) throw new Error('No area found');
      return { area: area, region: region, query: query };
    });
}

export function applyPreciseLocation(key, query) {
  var cfg = PRECISE_LOCATION_SCREENS[key];
  if (!cfg) return;
  var chip = document.getElementById(cfg.chip);
  var label = document.getElementById(cfg.text);
  var input = document.getElementById(cfg.search);
  if (input) input.value = query;
  preciseLocationState[key] = { active: true, query: query.toLowerCase() };
  if (chip) { chip.classList.remove('pl-loading'); chip.classList.add('pl-active'); }
  if (label) label.textContent = 'Near: ' + query;
  cfg.render();
  showToast('Showing results near ' + query);
}

export function renderAllAgenciesList() {
  var q = ((document.getElementById('allagencies-search')||{}).value || '').trim().toLowerCase();
  syncPreciseLocationChip('allagencies', q);
  var el = document.getElementById('allagencies-list');
  var list = agenciesCache.slice();
  if (q) {
    list = list.filter(function(a){
      var hay = ((a.name||'') + ' ' + (a.location||'') + ' ' + (a.address||'') + ' ' + (a.companies||'') + ' ' + (a.trades||'') + ' ' + (a.contact||'') + ' ' + (a.email||'')).toLowerCase();
      return hay.indexOf(q) !== -1;
    });
  }
  // Sort: verified first, then alphabetical
  list.sort(function(a,b){
    if ((a.verified?1:0) !== (b.verified?1:0)) return (b.verified?1:0) - (a.verified?1:0);
    return (a.name||'').localeCompare(b.name||'');
  });
  if (!list.length) { el.innerHTML = '<div class="empty-state"><h3>No agencies found</h3><p>Try a different search term.</p></div>'; return; }
  el.innerHTML = list.map(function(item, index){
    return hubCard(item) + houseAdInlineSlotMarkup('agencies', index);
  }).join('');
  renderHouseAdSlots();
}

export function renderAllBranchesList() {
  var q = ((document.getElementById('allbranches-search')||{}).value || '').trim().toLowerCase();
  syncPreciseLocationChip('allbranches', q);
  var el = document.getElementById('allbranches-list');
  var list = branchesCache.slice().map(function(b){
    var agency = agenciesCache.find(function(a){ return a.id === b.agency_id; });
    b._agencyName = agency ? agency.name : '';
    b._agencyTrades = agency ? (agency.trades||'') : '';
    return b;
  });
  if (q) {
    list = list.filter(function(b){
      var hay = ((b.name||'')+' '+(b.location||'')+' '+(b.phone||'')+' '+(b.email||'')+' '+(b._agencyName||'')+' '+(b._agencyTrades||'')).toLowerCase();
      return hay.indexOf(q) !== -1;
    });
  }
  if (!list.length) { el.innerHTML = '<div class="empty-state"><h3>No branches found</h3><p>Try a different search term.</p></div>'; return; }

  var groups = {};
  list.forEach(function(b){
    var key = b.agency_id || '__unknown__';
    if (!groups[key]) groups[key] = { name: b._agencyName || 'Other / Unassigned', items: [] };
    groups[key].items.push(b);
  });
  var keys = Object.keys(groups).sort(function(a,b){ return groups[a].name.localeCompare(groups[b].name); });
  el.innerHTML = keys.map(function(key){
    var group = groups[key];
    group.items.sort(function(a,b){ return (a.name||'').localeCompare(b.name||''); });
    var rows = group.items.map(function(b){
      var bid = 'ab-' + b.id;
      var head = '<div class="branch-block-head" onclick="toggleBranchBlock(\'' + bid + '\')">' +
        '<div class="hub-contact-body">' +
          '<div class="hub-contact-value">' + escapeHtml(b.name || 'Branch') + '</div>' +
          (b.location ? '<div class="branch-sub">' + VAC_ICONS.pin + escapeHtml(shortLocation(b.location)) + '</div>' : '') +
        '</div>' +
        '<span class="chevron">' + ICON_CHEVRON + '</span>' +
      '</div>';
      var body = '<div class="branch-detail"><div class="branch-detail-inner"><div class="det-plain">';
      body += '<div class="det-row"><span class="det-label">Agency:</span> ' + escapeHtml(group.name) + '</div>';
      if (b.location) body += '<div class="det-row"><span class="det-label">Address:</span> ' + mapsLink(b.location) + '</div>';
      if (b.phone) body += '<div class="det-row"><span class="det-label">Phone:</span> ' + telLink(b.phone) + '</div>';
      if (b.email) body += '<div class="det-row"><span class="det-label">Email:</span> ' + mailLink(b.email) + '</div>';
      body += '</div>';
      if (isAdmin) {
        body += '<div class="branch-detail-actions">' +
          '<button class="br-edit" data-ripple onclick="event.stopPropagation();openBranchSheet(\'' + (b.agency_id||'') + '\',\'' + b.id + '\')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg> Edit</button>' +
          '<button class="br-del" data-ripple onclick="event.stopPropagation();deleteBranchAllList(\'' + b.id + '\')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg> Delete</button>' +
        '</div>';
      }
      body += '</div></div>';
      return '<div class="branch-block" id="' + bid + '">' + head + body + '</div>';
    }).join('');
    return '<section class="directory-group" aria-label="' + escapeHtml(group.name) + '">' +
      '<div class="directory-group-head"><div><div class="directory-group-title">' + escapeHtml(group.name) + '</div><div class="directory-group-sub">' + group.items.length + ' branch' + (group.items.length===1?'':'es') + '</div></div></div>' + rows + '</section>';
  }).join('');
}

// Delete a branch from the All Branches list (admin). Looks up the branch
// name for the confirm dialog so branch names with apostrophes/quotes are
// safe, then reloads the data and re-renders the list.
export async function deleteBranchAllList(id) {
  var b = branchesCache.find(function(x){ return x.id === id; });
  var name = b ? (b.name || 'this branch') : 'this branch';
  if (!confirm('Delete "' + name + '"? This cannot be undone.')) return;
  await removeBranch(id);
  showToast('Branch deleted');
  await loadAll();
  renderAllBranchesList();
}

// Combined overview: null shows source folders; a folder value shows that
// source's complete filtered list.
export var allVacanciesFolder = null;
export var vacancyFolderDisplayLimit = 30;
export var vacancyFolderDisplayKey = '';
export function handleVacanciesBack() {
  if (allVacanciesFolder) {
    var historyState = window.history && window.history.state;
    var snapshot = historyState && historyState.saUi && historyState.saSnapshot;
    var parent = historyState && historyState.saUi && historyState.saParentSnapshot;
    if (snapshot && snapshot.screen === 'screen-allvacancies' && snapshot.vacancyFolder === allVacanciesFolder &&
        !(snapshot.cards || []).length && parent && parent.screen === 'screen-allvacancies' && !parent.vacancyFolder) {
      window.history.back();
      return;
    }
    closeVacancyFolder();
  } else goBackFromDirectory();
}
/* Numbered pagination bar shared by the General / Agency / dedicated-source
   vacancy folders. gotoFn is the name of a global function accepting a
   single 1-based page number (goToGeneralVacancyPage, etc). Shows at most
   5 page numbers centred on the current page, plus prev/next arrows. */
export var VAC_PAGE_PREV_SVG = '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>';
export var VAC_PAGE_NEXT_SVG = '<svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>';
export function vacPaginationBar(page, totalPages, gotoFn) {
  totalPages = Math.max(1, totalPages || 1);
  page = Math.max(1, Math.min(page || 1, totalPages));
  if (totalPages <= 1) return '';
  var windowSize = 5;
  var start = Math.max(1, Math.min(page - 2, totalPages - windowSize + 1));
  var end = Math.min(totalPages, start + windowSize - 1);
  var nums = '';
  for (var i = start; i <= end; i++) {
    nums += '<button class="vac-page-num' + (i === page ? ' active' : '') + '"' + (i === page ? ' aria-current="page"' : '') + ' onclick="event.stopPropagation();' + gotoFn + '(' + i + ')">' + i + '</button>';
  }
  return '<nav class="vac-pagination" aria-label="Vacancy pages" onclick="event.stopPropagation()">' +
    '<button class="vac-page-arrow" ' + (page <= 1 ? 'disabled' : '') + ' onclick="' + gotoFn + '(' + (page - 1) + ')" aria-label="Previous page">' + VAC_PAGE_PREV_SVG + '</button>' +
    '<div class="vac-page-nums">' + nums + '</div>' +
    '<button class="vac-page-arrow" ' + (page >= totalPages ? 'disabled' : '') + ' onclick="' + gotoFn + '(' + (page + 1) + ')" aria-label="Next page">' + VAC_PAGE_NEXT_SVG + '</button>' +
  '</nav>';
}
export function updateVacanciesBackButton() {
  var btn = document.getElementById('allvacancies-back');
  if (!btn) return;
  btn.setAttribute('aria-label', allVacanciesFolder ? 'Back to vacancy categories' : 'Back to home menu');
  btn.title = allVacanciesFolder ? 'Back to vacancy categories' : 'Back to home menu';
}
// Overview filter hooks are kept separate from folder filters so the home
// directory can add compact filter controls without changing folder state.
export var vacancyOverviewFilter = 'all';
export var vacancyOverviewSource = 'all';
export function vacancyMatchesOverviewSource(v) {
  if (vacancyOverviewSource === 'all') return true;
  return String(v.source_type || '').toLowerCase() === vacancyOverviewSource;
}
export function setVacancyOverviewSource(source) {
  vacancyOverviewSource = source || 'all';
  window.renderAllVacanciesList();
}
export function vacancyMatchesOverviewFilter(v) {
  var source = String(v.source_type || '').toLowerCase();
  var remote = /remote|work[ -]?from[ -]?home|telecommute/i.test(String(v.remote || '') + ' ' + source + ' ' + id);
  if (vacancyOverviewFilter === 'private') return !remote;
  if (vacancyOverviewFilter === 'remote') return remote;
  return true;
}
export var vacancyOverviewExtraRows = [];
export var vacancyOverviewLoading = false;
var professionCountsLoaded = false;
var professionCountsLoading = false;
function ensureProfessionCounts() {
  if (professionCountsLoaded || professionCountsLoading) return;
  professionCountsLoading = true;
  fetchVacancyPageFromWorker({ limit: 1 }).then(function(page) {
    var counts = page && page.profession_counts;
    if (counts) Object.keys(counts).forEach(function(key){ dedicatedVacancyCounts[key] = Number(counts[key]) || 0; });
    professionCountsLoaded = true;
  }).catch(function() {}).finally(function(){ professionCountsLoading = false; if (!allVacanciesFolder) window.renderAllVacanciesList(); });
}
export async function setVacancyOverviewFilter(filter) {
  vacancyOverviewFilter = filter || 'all';
  vacancyOverviewExtraRows = [];
  if (vacancyOverviewFilter === 'remote') {
    vacancyOverviewLoading = true;
    window.renderAllVacanciesList();
    try {
      var folder = 'himalayas';
      vacancyOverviewExtraRows = filterExpiredVacancies(await fetchDedicatedVacancyPage(folder, generalVacancyQueryState(), 0));
    } catch (e) {
      vacancyOverviewExtraRows = [];
    } finally {
      vacancyOverviewLoading = false;
    }
  }
  window.renderAllVacanciesList();
}
// Shared loading state for every vacancy folder: skeleton cards (the page feels alive while the
// first page streams in) plus a hint that fades in after ~5s so a slow connection never looks frozen.
// The fetch layer times out and retries on its own, then the folder shows "Try again".
export function vacancyLoadingMarkup() {
  var sk = '<div class="hub-card-skeleton" aria-hidden="true"><div class="sk-avatar"></div><div class="sk-lines"><div class="sk-line sk-title"></div><div class="sk-line sk-sub"></div></div></div>';
  return '<div class="empty-state vac-loading"><h3>Loading vacancies…</h3><p>Fetching the latest opportunities.</p></div>' +
    sk + sk + sk + '<p class="vac-slow-note" role="status">Still loading — this is taking longer than usual. Hang tight, we\'ll retry automatically.</p>';
}
export function openVacancyFolder(type) {
  // Add the vacancy overview to history before opening a folder so device Back
  // and the in-app arrow both return to the folder picker, wherever it opened.
  var vacancyScreen = document.getElementById('screen-allvacancies');
  var alreadyOnOverview = vacancyScreen && vacancyScreen.classList.contains('active') && !allVacanciesFolder;
  showAllVacancies('home');
  if (!alreadyOnOverview) window.dispatchEvent(new Event('sa-ui-history-sync'));
  allVacanciesFolder = type;
  try { prefetchVacancyFolder(type); } catch (e) {}
  vacancyFolderDisplayLimit = 30;
  vacancyFolderDisplayKey = '';
  set_generalVacancyDisplayPage( 1);
  set_dedicatedVacancyDisplayPage( 1);
  set_agencyFolderDisplayPage( 1);
  if (type === 'general') {
    set_generalVacancyQueryKey( '__open__');
    set_generalVacancyHasMore( true);
  } else if (DEDICATED_VACANCY_FOLDER_SOURCES[type] || type.indexOf('profession:') === 0) {
    // Switching to a different dedicated folder (or opening one fresh)
    // always needs a new fetch — force loadDedicatedVacancies() to reset.
    set_dedicatedVacancyFolder( type);
    set_dedicatedVacancyQueryKey( '__open__');
    set_dedicatedVacancyHasMore( true);
  }
  // Filters are shared by the folder picker and its listing view, so a user
  // can narrow the category before opening it and keep that context.
  window.renderAllVacanciesList();
  resetActiveScreenScroll('screen-allvacancies');
}
export function closeVacancyFolder() {
  allVacanciesFolder = null;
  vacancyFolderDisplayLimit = 30;
  vacancyFolderDisplayKey = '';
  set_generalVacancyDisplayPage( 1);
  set_dedicatedVacancyDisplayPage( 1);
  set_agencyFolderDisplayPage( 1);
  window.renderAllVacanciesList();
  resetActiveScreenScroll('screen-allvacancies');
}
export function renderGeneralVacancyCards(append) {
  var el = document.getElementById('allvacancies-list');
  var loadMore = document.getElementById('allvacancies-loadmore');
  var countLabel = document.getElementById('allvacancies-result-count');
  if (!el) return;
  if (generalVacancyError) {
    el.dataset.state = 'error';
    el.innerHTML = '<div class="empty-state"><h3>Could not load vacancies</h3><p>Check your connection and try again.</p><button class="vac-load-more" onclick="loadGeneralVacancies(true)">Try again</button></div>';
  } else if (generalVacancyLoading && !generalVacancyRows.length) {
    el.dataset.state = 'loading';
    el.innerHTML = vacancyLoadingMarkup();
  } else if (!generalVacancyRows.length) {
    el.dataset.state = 'empty';
    el.innerHTML = vacancyScreenStateMarkup('all', false, !!generalVacancyQueryKey);
  } else {
    el.dataset.state = 'ready';
    var totalPages = Math.max(1, Math.ceil((generalVacancyCount || generalVacancyRows.length) / VAC_PAGE_SIZE));
    if (generalVacancyDisplayPage > totalPages) set_generalVacancyDisplayPage( totalPages);
    var pageStart = (generalVacancyDisplayPage - 1) * VAC_PAGE_SIZE;
    var pageRows = generalVacancyRows.slice(pageStart, pageStart + VAC_PAGE_SIZE);
    var cards = pageRows.map(function(v, index){
      var agency = v.agency_id && v.agency_id !== 'general' ? (agenciesCache.find(function(a){ return a.id === v.agency_id; }) || {}) : {};
      return window.vacancyCard(v, agency, { hideBadges: true }) + houseAdInlineSlotMarkup('vacancies', pageStart + index);
    }).join('');
    el.innerHTML = '<div class="pgroup-label">General Vacancies</div>' + (pageRows.length ? cards : '<div class="empty-state"><h3>Loading vacancies…</h3></div>') + vacPaginationBar(generalVacancyDisplayPage, totalPages, 'goToGeneralVacancyPage');
  }
  if (countLabel) countLabel.textContent = generalVacancyCount ? generalVacancyRows.length + ' of ' + generalVacancyCount + ' loaded' : generalVacancyRows.length + ' loaded';
  if (loadMore) loadMore.style.display = 'none';
  renderHouseAdSlots();
}
export async function goToGeneralVacancyPage(n) {
  if (allVacanciesFolder !== 'general') return;
  n = Math.max(1, n);
  while (generalVacancyRows.length < n * VAC_PAGE_SIZE && generalVacancyHasMore && !generalVacancyLoading) {
    await loadGeneralVacancies(false);
  }
  var totalPages = Math.max(1, Math.ceil((generalVacancyCount || generalVacancyRows.length) / VAC_PAGE_SIZE));
  set_generalVacancyDisplayPage( Math.max(1, Math.min(n, totalPages)));
  renderGeneralVacancyCards(false);
  var listEl = document.getElementById('allvacancies-list');
  if (listEl && listEl.scrollIntoView) listEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
export async function loadGeneralVacancies(reset) {
  var state = generalVacancyQueryState();
  var key = generalVacancyQueryKeyFor(state);
  var queryChanged = reset || key !== generalVacancyQueryKey;
  if (queryChanged) {
    set_generalVacancyRequestId(generalVacancyRequestId + 1);
    set_generalVacancyQueryKey( key);
    set_generalVacancyPage( 0);
    set_generalVacancyNextCursor( null);
    set_generalVacancyRows( []);
    set_generalVacancyHasMore( true);
    set_generalVacancyLoading( false);
    set_generalVacancyError( false);
    set_generalVacancyDisplayPage( 1);
    var industrySel = document.getElementById('allvacancies-industry');
    if (industrySel) industrySel.style.display = 'none';
  }
  if (generalVacancyLoading || !generalVacancyHasMore) { renderGeneralVacancyCards(false); return; }
  var requestId = set_generalVacancyRequestId(generalVacancyRequestId + 1);
  set_generalVacancyLoading( true);
  renderGeneralVacancyCards(false);
  try {
    var page = await fetchGeneralVacancyPage(state, generalVacancyPage);
    if (requestId !== generalVacancyRequestId) return;
    set_generalVacancyError( false);
    var visiblePage = filterExpiredVacancies(page);
    matchVacanciesToAgencies(visiblePage, agenciesCache);
    visiblePage.forEach(function(v){
      if (v.agency_id && v.agency_id !== 'general' && !vacanciesCache.some(function(x){ return x.id === v.id; })) vacanciesCache.push(v);
    });
    // A matched record belongs in its agency section, not General Vacancies.
    set_generalVacancyRows( generalVacancyRows.concat(visiblePage.filter(isGeneralDirectoryVacancy)));
    set_generalVacancyHasMore( page.length === generalVacancyPageSize);
    set_generalVacancyPage(generalVacancyPage + ( 1));
    renderGeneralVacancyCards(true);
  } catch(e) {
    if (requestId !== generalVacancyRequestId) return;
    set_generalVacancyError( true);
    set_generalVacancyHasMore( true);
  } finally {
    if (requestId === generalVacancyRequestId) {
      set_generalVacancyLoading( false);
      renderGeneralVacancyCards(false);
    }
  }
}
export function loadMoreGeneralVacancies() {
  if (allVacanciesFolder === 'general') loadGeneralVacancies(false);
  else if (DEDICATED_VACANCY_FOLDER_SOURCES[allVacanciesFolder]) loadDedicatedVacancies(false);
  else {
    vacancyFolderDisplayLimit += 30;
    window.renderAllVacanciesList();
  }
}
// Mirrors renderGeneralVacancyCards()/loadGeneralVacancies() above for the
// 5 dedicated-source folders (Himalayas/Adzuna/Government/Retail/
// Learnerships). One shared state machine since only one folder is open at
// a time — see dedicatedVacancy* globals in app-core.js.
export var DEDICATED_VACANCY_FOLDER_LABELS = { himalayas: 'Himalayas Remote', adzuna: 'Adzuna Vacancies', retail: 'Retail Vacancies', bizcommunity: 'Bizcommunity Jobs', remotive: 'Remote jobs', ats: 'ATS jobs' };
export function professionFolderKey(folder) { return folder && folder.indexOf('profession:') === 0 ? folder.slice(11) : ''; }
export function isProfessionFolder(folder) { return !!professionFolderKey(folder); }
export function professionFolderLabel(folder) { return professionGroupByKey(professionFolderKey(folder)).label; }
export function renderDedicatedVacancyCards(append) {
  var el = document.getElementById('allvacancies-list');
  var loadMore = document.getElementById('allvacancies-loadmore');
  var countLabel = document.getElementById('allvacancies-result-count');
  if (!el) return;
  var folderLabel = isProfessionFolder(dedicatedVacancyFolder) ? professionFolderLabel(dedicatedVacancyFolder) : (DEDICATED_VACANCY_FOLDER_LABELS[dedicatedVacancyFolder] || 'Vacancies');
  var folderCount = (dedicatedVacancyCounts && dedicatedVacancyCounts[isProfessionFolder(dedicatedVacancyFolder) ? professionFolderKey(dedicatedVacancyFolder) : dedicatedVacancyFolder]) || 0;
  if (dedicatedVacancyError) {
    el.dataset.state = 'error';
    el.innerHTML = '<div class="empty-state"><h3>Could not load vacancies</h3><p>Check your connection and try again.</p><button class="vac-load-more" onclick="loadDedicatedVacancies(true)">Try again</button></div>';
  } else if (dedicatedVacancyLoading && !dedicatedVacancyRows.length) {
    el.dataset.state = 'loading';
    el.innerHTML = vacancyLoadingMarkup();
  } else if (!dedicatedVacancyRows.length) {
    el.dataset.state = 'empty';
    el.innerHTML = vacancyScreenStateMarkup('all', false, !!dedicatedVacancyQueryKey && dedicatedVacancyQueryKey !== '__open__');
  } else {
    el.dataset.state = 'ready';
    var totalPages = Math.max(1, Math.ceil((folderCount || dedicatedVacancyRows.length) / VAC_PAGE_SIZE));
    if (dedicatedVacancyDisplayPage > totalPages) set_dedicatedVacancyDisplayPage( totalPages);
    var pageStart = (dedicatedVacancyDisplayPage - 1) * VAC_PAGE_SIZE;
    var pageRows = dedicatedVacancyRows.slice(pageStart, pageStart + VAC_PAGE_SIZE);
    var cards = pageRows.map(function(v, index){ return window.vacancyCard(v, {}, { hideBadges: true }) + houseAdInlineSlotMarkup('vacancies', pageStart + index); }).join('');
    el.innerHTML = '<div class="pgroup-label">' + escapeHtml(folderLabel) + '</div>' + (pageRows.length ? cards : '<div class="empty-state"><h3>Loading vacancies…</h3></div>') + vacPaginationBar(dedicatedVacancyDisplayPage, totalPages, 'goToDedicatedVacancyPage');
  }
  if (countLabel) countLabel.textContent = folderCount ? dedicatedVacancyRows.length + ' of ' + folderCount + ' loaded' : dedicatedVacancyRows.length + ' loaded';
  if (loadMore) loadMore.style.display = 'none';
  renderHouseAdSlots();
}
export async function goToDedicatedVacancyPage(n) {
  var folder = allVacanciesFolder;
  if (!DEDICATED_VACANCY_FOLDER_SOURCES[folder]) return;
  n = Math.max(1, n);
  var folderCount = (dedicatedVacancyCounts && dedicatedVacancyCounts[isProfessionFolder(folder) ? professionFolderKey(folder) : folder]) || 0;
  while (dedicatedVacancyRows.length < n * VAC_PAGE_SIZE && dedicatedVacancyHasMore && !dedicatedVacancyLoading) {
    await loadDedicatedVacancies(false);
  }
  var totalPages = Math.max(1, Math.ceil((folderCount || dedicatedVacancyRows.length) / VAC_PAGE_SIZE));
  set_dedicatedVacancyDisplayPage( Math.max(1, Math.min(n, totalPages)));
  renderDedicatedVacancyCards(false);
  var listEl = document.getElementById('allvacancies-list');
  if (listEl && listEl.scrollIntoView) listEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
export async function loadDedicatedVacancies(reset) {
  var folder = allVacanciesFolder;
  var profession = professionFolderKey(folder);
  if (!DEDICATED_VACANCY_FOLDER_SOURCES[folder] && !profession) return;
  var state = generalVacancyQueryState();
  var key = folder + '|' + generalVacancyQueryKeyFor(state);
  var queryChanged = reset || folder !== dedicatedVacancyFolder || key !== dedicatedVacancyQueryKey;
  if (queryChanged) {
    set_dedicatedVacancyRequestId(dedicatedVacancyRequestId + 1);
    set_dedicatedVacancyFolder( folder);
    set_dedicatedVacancyQueryKey( key);
    set_dedicatedVacancyPage( 0);
    set_dedicatedVacancyNextCursor( null);
    set_dedicatedVacancyRows( []);
    set_dedicatedVacancyHasMore( true);
    set_dedicatedVacancyLoading( false);
    set_dedicatedVacancyError( false);
    set_dedicatedVacancyDisplayPage( 1);
  }
  if (dedicatedVacancyLoading || !dedicatedVacancyHasMore) { renderDedicatedVacancyCards(false); return; }
  var requestId = set_dedicatedVacancyRequestId(dedicatedVacancyRequestId + 1);
  set_dedicatedVacancyLoading( true);
  renderDedicatedVacancyCards(false);
  try {
    var page = profession
      ? await fetchProfessionVacancyPage(profession, state, dedicatedVacancyPage)
      : await fetchDedicatedVacancyPage(folder, state, dedicatedVacancyPage);
    if (requestId !== dedicatedVacancyRequestId) return;
    set_dedicatedVacancyError( false);
    set_dedicatedVacancyRows( dedicatedVacancyRows.concat(filterExpiredVacancies(page)));
    set_dedicatedVacancyHasMore( page.length === dedicatedVacancyPageSize);
    set_dedicatedVacancyPage(dedicatedVacancyPage + ( 1));
    renderDedicatedVacancyCards(true);
  } catch(e) {
    if (requestId !== dedicatedVacancyRequestId) return;
    set_dedicatedVacancyError( true);
    set_dedicatedVacancyHasMore( true);
  } finally {
    if (requestId === dedicatedVacancyRequestId) {
      set_dedicatedVacancyLoading( false);
      renderDedicatedVacancyCards(false);
    }
  }
}
export function renderAllVacanciesList() {
  updateVacanciesBackButton();

  if (allVacanciesFolder === 'general') {
    loadGeneralVacancies(false);
    return;
  }
  if (DEDICATED_VACANCY_FOLDER_SOURCES[allVacanciesFolder]) {
    loadDedicatedVacancies(false);
    return;
  }
  if (isProfessionFolder(allVacanciesFolder)) {
    loadDedicatedVacancies(false);
    return;
  }

  var el = document.getElementById('allvacancies-list');
  if (el) el.dataset.state = 'ready';
  // Employer-posted vacancies are exclusive to their employer's own hub card
  // (see employerHubVacancies) and are gated behind CV Box verification
  // there — they never appear in this general/public vacancies list.
  // Source folders are independent views: a vacancy may also belong to its
  // matched agency or employer. Keep source rows visible in Adzuna/Retail
  // even after they have been assigned to an organization.
  var visible = vacanciesCache.slice();
  (vacancyOverviewExtraRows || []).forEach(function(v) {
    if (v && !visible.some(function(existing) { return existing.id === v.id; })) visible.push(v);
  });
  var isHimalayasVacancy = function(v){ return v.source_type === 'himalayas' || String(v.id || '').indexOf('himalayas-') === 0; };
  var isAdzunaVacancy = function(v){ return v.source_type === 'adzuna' || String(v.id || '').indexOf('adzuna-') === 0; };
  var isRetailVacancy = function(v){ return ['retail','shoprite','picknpay','woolworths','truworths','spar'].indexOf(String(v.source_type || '').toLowerCase()) !== -1 || /^(retail|shoprite|picknpay|woolworths|truworths|spar)-/i.test(String(v.id || '')); };
  var isBizcommunityVacancy = function(v){ return v.source_type === 'bizcommunity' || String(v.id || '').indexOf('bizcommunity-') === 0; };
  var isRemotiveVacancy = function(v){ return ['remotive','remote','realworkfromanywhere','himalayas-rss'].indexOf(String(v.source_type || '').toLowerCase()) !== -1 || /ats_(remotive|realworkfromanywhere|himalayas-rss|weworkremotely)_/i.test(String(v.id || '')); };
  var isAtsVacancy = function(v){ return String(v.source_type || '').toLowerCase() === 'ats' && !isRemotiveVacancy(v) && ['himalayas-rss','weworkremotely','remotive','realworkfromanywhere'].indexOf(String(v.ats_feed_id || '')) === -1; };
  var isExternalVacancy = function(v){ return isHimalayasVacancy(v) || isAdzunaVacancy(v) || isRetailVacancy(v) || isBizcommunityVacancy(v) || isRemotiveVacancy(v); };

  var q = ((document.getElementById('allvacancies-search')||{}).value || '').trim().toLowerCase();
  var locationFilter = ((document.getElementById('allvacancies-location')||{}).value || '').trim().toLowerCase();
  var remoteFilter = ((document.getElementById('allvacancies-remote')||{}).value || '');
  var expFilter = ((document.getElementById('allvacancies-exp')||{}).value || '');
  var industryFilter = ((document.getElementById('allvacancies-industry')||{}).value || '');
  var displayKey = [allVacanciesFolder || 'overview', q, locationFilter, remoteFilter, expFilter, industryFilter].join('|').toLowerCase();
  if (displayKey !== vacancyFolderDisplayKey) {
    vacancyFolderDisplayKey = displayKey;
    vacancyFolderDisplayLimit = 30;
    set_agencyFolderDisplayPage( 1);
  }
  var list = allVacanciesFolder === 'agency'
    ? visible.filter(hasAssignedAgency)
    : allVacanciesFolder === 'general'
      ? visible.filter(isGeneralDirectoryVacancy)
      : allVacanciesFolder === 'himalayas'
        ? visible.filter(isHimalayasVacancy)
        : allVacanciesFolder === 'adzuna'
          ? visible.filter(isAdzunaVacancy)
                : allVacanciesFolder === 'retail'
                    ? visible.filter(isRetailVacancy)
                    : allVacanciesFolder === 'bizcommunity'
                          ? visible.filter(isBizcommunityVacancy)
                          : allVacanciesFolder === 'remotive'
                              ? visible.filter(isRemotiveVacancy)
                              : allVacanciesFolder === 'ats'
                                ? visible.filter(isAtsVacancy)
              : visible.slice();
  var industrySel = document.getElementById('allvacancies-industry');
  if (industrySel) {
    var industries = new Set();
    list.forEach(function(v){
      var agency = agenciesCache.find(function(a){ return a.id === v.agency_id; });
      if (agency && agency.trades) agency.trades.split(',').forEach(function(t){ t=t.trim(); if(t) industries.add(t); });
    });
    var sortedIndustries = Array.from(industries).sort();
    var current = industrySel.value;
    industrySel.innerHTML = '<option value="">Any industry</option>' + sortedIndustries.map(function(t){ return '<option value="'+escapeHtml(t)+'">'+escapeHtml(t)+'</option>'; }).join('');
    industrySel.value = sortedIndustries.indexOf(current) !== -1 ? current : '';
    industryFilter = industrySel.value;
  }
  if (locationFilter) list = list.filter(function(v){ return ((v.location||'') + ' ' + (v.address||'') + ' ' + (v.province||'')).toLowerCase().indexOf(locationFilter) !== -1; });
  if (remoteFilter) list = list.filter(function(v){
    var text = [v.remote, v.work_arrangement, v.work_schedule, v.notes].join(' ').toLowerCase();
    if (remoteFilter === 'remote') return /remote|telecommute|work[ -]?from[ -]?home|anywhere|distributed/.test(text);
    if (remoteFilter === 'hybrid') return /hybrid/.test(text);
    if (remoteFilter === 'onsite') return /on[ -]?site|office|in[ -]?person/.test(text) && !/remote|hybrid/.test(text);
    return text.indexOf(remoteFilter.toLowerCase()) !== -1;
  });
  if (expFilter) list = list.filter(function(v){
    var text = [v.experience_level, v.title, v.notes].join(' ').toLowerCase();
    if (expFilter === 'entry') return /entry|junior|graduate|intern|learnership|trainee|no experience/.test(text);
    if (expFilter === 'mid') return /mid|intermediate|experienced/.test(text) && !/senior|lead|principal|manager|executive/.test(text);
    if (expFilter === 'senior') return /senior|lead|principal|manager|executive|head of/.test(text);
    return text.indexOf(expFilter.toLowerCase()) !== -1;
  });
  if (industryFilter) {
    list = list.filter(function(v){
      var agency = agenciesCache.find(function(a){ return a.id === v.agency_id; });
      var hay = [(agency && agency.trades) || '', v.industry || '', v.sector || '', v.category || '', v.notes || ''].join(' ');
      return hay.toLowerCase().indexOf(industryFilter.toLowerCase()) !== -1;
    });
  }
  if (q) {
    list = list.filter(function(v){
      var agency = agenciesCache.find(function(a){ return a.id === v.agency_id; });
      var hay = ((v.title||'')+' '+(v.notes||'')+' '+(v.location||'')+' '+(v.company||'')+' '+(agency?(agency.name||''):'')+' '+(agency?(agency.trades||''):'')).toLowerCase();
      return hay.indexOf(q) !== -1;
    });
  }
  if (!allVacanciesFolder && vacancyOverviewFilter !== 'all') {
    list = list.filter(vacancyMatchesOverviewFilter);
  }
  if (!allVacanciesFolder && vacancyOverviewSource !== 'all') {
    list = list.filter(vacancyMatchesOverviewSource);
  }
  if (!allVacanciesFolder) {
    ensureProfessionCounts();
    // Keep the overview as a folder picker so new vacancy categories can be
    // added later without changing the listing screen. Counts still respond
    // to the shared search and filters above.
    var overviewLoadMore = document.getElementById('allvacancies-loadmore');
    if (overviewLoadMore) overviewLoadMore.style.display = 'none';
    var agencyCount = list.filter(hasAssignedAgency).length;
    // Older cached startup payloads reported zero for General even though
    // their bounded rows already contained generic ATS listings. Use those
    // visible rows as an immediate fallback until the refreshed aggregate
    // arrives from the Worker.
    var generalCount = generalVacancyCount || list.filter(isGeneralDirectoryVacancy).length;
    // These 5 folders no longer keep their rows in vacanciesCache (see
    // worker.js loadStartupData), so their counts come from the server-side
    // aggregate the same way generalCount does just above, rather than a
    // client-side filter that would now always read zero.
    var himalayasCount = dedicatedVacancyCounts.himalayas || 0;
    var adzunaCount = dedicatedVacancyCounts.adzuna || 0;
    var retailCount = dedicatedVacancyCounts.retail || 0;
    var bizcommunityCount = dedicatedVacancyCounts.bizcommunity || 0;
    var remotiveCount = dedicatedVacancyCounts.remotive || 0;
    var atsCount = dedicatedVacancyCounts.ats || 0;
    var folderCountLabel = function(count) {
      if (!generalVacancyCountLoaded || !dedicatedVacancyCountsLoaded) return 'Loading…';
      return count + ' vacanc' + (count === 1 ? 'y' : 'ies');
    };
    var sourceCards = [
      { type:'general', label:'General vacancies', short:'General', count:generalCount, icon:'⌕' },
      { type:'agency', label:'Agency vacancies', short:'Agency', count:agencyCount, icon:'▦' },
      { type:'retail', label:'Retail vacancies', short:'Retail', count:retailCount, icon:'▤' },
      { type:'himalayas', label:'Himalayas remote jobs', short:'Himalayas', count:himalayasCount, icon:'↗' },
      { type:'adzuna', label:'Adzuna vacancies', short:'Adzuna', count:adzunaCount, icon:'A' },
      { type:'bizcommunity', label:'Bizcommunity jobs', short:'Bizcommunity', count:bizcommunityCount, icon:'B' },
      { type:'remotive', label:'Remote jobs', short:'Remote', count:remotiveCount, icon:'↗' },
      { type:'ats', label:'ATS jobs', short:'ATS', count:atsCount, icon:'⇄' }
    ];
    // Keep Remote jobs immediately discoverable instead of placing it beyond
    // the horizontal category rail based on its current listing count.
    sourceCards.sort(function(a, b) {
      if (a.type === 'remotive') return -1;
      if (b.type === 'remotive') return 1;
      return (Number(b.count) || 0) - (Number(a.count) || 0);
    });
    var sourceRow = function(item) {
      return '<button class="vac-cat-row" data-ripple onclick="openVacancyFolder(\'' + item.type + '\')" aria-label="Open ' + escapeHtml(item.label) + '">' +
        '<span class="vac-cat-row-left">' +
          '<span class="vac-cat-icon" aria-hidden="true">' + item.icon + '</span>' +
          '<span class="vac-cat-label">' + escapeHtml(item.label) + '</span>' +
        '</span>' +
        '<span class="vac-cat-count">' + folderCountLabel(item.count) + '</span>' +
        '<span class="vac-cat-chevron" aria-hidden="true">' + ICON_CHEVRON + '</span>' +
      '</button>';
    };
    var remoteFeature =
      '<button type="button" class="remote-feature-card" data-ripple onclick="openVacancyFolder(\'remotive\')" aria-label="Open Remote jobs">' +
        '<span class="remote-feature-icon" aria-hidden="true">↗</span>' +
        '<span class="remote-feature-copy"><strong>Remote jobs</strong><small>Remotive, Real Work From Anywhere and Himalayas</small></span>' +
        '<span class="remote-feature-arrow" aria-hidden="true">' + ICON_CHEVRON + '</span>' +
      '</button>';
    var sourceRail =
      '<section class="vacancy-categories-card career-source-grid" aria-labelledby="vacancy-categories-title">' +
        '<div class="vacancy-categories-heading">' +
          '<span class="vacancy-categories-heading-icon" aria-hidden="true">' + VAC_ICONS.briefcase + '</span>' +
          '<h2 id="vacancy-categories-title">Vacancy categories</h2>' +
        '</div>' +
        remoteFeature +
        '<div class="vacancy-categories-list vacancy-swipe-rail" tabindex="0" aria-label="Vacancy categories, swipe left or right">' + sourceCards.map(sourceRow).join('') + '</div>' +
      '</section>';
    var professionCards = PROFESSION_GROUPS.map(function(group) {
      var count = Number(dedicatedVacancyCounts[group.key]) || 0;
      return '<button class="vac-cat-row" data-ripple onclick="openVacancyFolder(\'profession:' + group.key + '\')" aria-label="Open ' + escapeHtml(group.label) + '">' +
        '<span class="vac-cat-row-left"><span class="vac-cat-icon" aria-hidden="true">' + group.icon + '</span><span class="vac-cat-label">' + escapeHtml(group.label) + '</span></span>' +
        '<span class="vac-cat-count">' + (professionCountsLoaded ? folderCountLabel(count) : 'Loading…') + '</span><span class="vac-cat-chevron" aria-hidden="true">' + ICON_CHEVRON + '</span></button>';
    }).join('');
    var professionRail = '<section class="vacancy-categories-card career-source-grid" aria-labelledby="vacancy-professions-title"><div class="vacancy-categories-heading"><span class="vacancy-categories-heading-icon" aria-hidden="true">⚙</span><h2 id="vacancy-professions-title">Browse by profession</h2></div><div class="vacancy-categories-list vacancy-swipe-rail" tabindex="0" aria-label="Vacancy profession groups">' + professionCards + '</div></section>';
    var publicCategories = [
      ['government', 'Government', 'Public-sector roles'],
      ['learnership', 'Learnerships', 'Training opportunities'],
      ['internship', 'Internships', 'Student and graduate roles'],
      ['graduate_programme', 'Graduate programmes', 'Graduate and trainee roles'],
      ['bursary', 'Bursaries', 'Study funding opportunities'],
      ['apprenticeship', 'Apprenticeships', 'Skilled-trade training'],
      ['part_time', 'Part-time', 'Flexible roles'],
      ['remote', 'Remote jobs', 'Work-from-home roles'],
      ['permanent', 'Permanent roles', 'Long-term employment'],
      ['contract', 'Contract roles', 'Fixed-term opportunities']
    ];
    var categoryRail =
      '<section class="vacancy-category-section" aria-label="Public vacancy categories">' +
        '<div class="vacancy-category-rail" aria-label="Public vacancy categories">' +
          publicCategories.map(function(category){
            return '<a class="vacancy-category-card" href="/browse/category/' + category[0] + '/">' +
              '<strong>' + escapeHtml(category[1]) + '</strong><small>' + escapeHtml(category[2]) + '</small>' +
            '</a>';
          }).join('') +
        '</div>' +
      '</section>';
    var overviewFilters = '<section class="career-recent-section"><div class="vacancy-overview-filters" role="group" aria-label="Filter recent vacancies">' +
      [['all','All Roles'],['private','Private Sector'],['remote','Remote']].map(function(item){
        return '<button type="button" class="vacancy-overview-filter' + (vacancyOverviewFilter === item[0] ? ' active' : '') + '" onclick="setVacancyOverviewFilter(\'' + item[0] + '\')">' + item[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="career-recent-results vacancy-swipe-rail" tabindex="0" aria-label="Recent vacancies, swipe left or right" aria-live="polite">' +
        (vacancyOverviewLoading ? '<div class="empty-state"><p>Loading matching vacancies…</p></div>' :
          (list.length ? list.slice(0, 12).map(function(v, index) {
            var agency = v.agency_id && v.agency_id !== 'general' ? (agenciesCache.find(function(a){ return a.id === v.agency_id; }) || {}) : {};
            return window.vacancyCard(v, agency, { hideBadges: true }) + houseAdInlineSlotMarkup('vacancies', index);
          }).join('') : '<div class="empty-state"><p>No vacancies match this filter yet.</p></div>')) +
      '</div></section>';
    el.innerHTML = sourceRail + professionRail +
      overviewFilters +
      '<div class="vacancy-browse-heading"><h2>Browse vacancies</h2></div>' +
      categoryRail;
    renderHouseAdSlots();
    return;
  }
  if (!list.length) {
    var hasFilters = !!(q || locationFilter || remoteFilter || expFilter || industryFilter);
    el.dataset.state = 'empty';
    el.innerHTML = vacancyScreenStateMarkup('all', false, hasFilters);
    var emptyLoadMore = document.getElementById('allvacancies-loadmore');
    if (emptyLoadMore) emptyLoadMore.style.display = 'none';
    return;
  }

  var totalFolderRows = list.length;
  var agencyTotalPages = Math.max(1, Math.ceil(totalFolderRows / VAC_PAGE_SIZE));
  if (agencyFolderDisplayPage > agencyTotalPages) set_agencyFolderDisplayPage( agencyTotalPages);
  var agencyPageStart = (agencyFolderDisplayPage - 1) * VAC_PAGE_SIZE;
  var displayList = list.slice(agencyPageStart, agencyPageStart + VAC_PAGE_SIZE);
  var resultCount = document.getElementById('allvacancies-result-count');
  if (resultCount) resultCount.textContent = displayList.length + ' of ' + totalFolderRows + ' loaded';
  var folderLoadMore = document.getElementById('allvacancies-loadmore');
  if (folderLoadMore) folderLoadMore.style.display = 'none';

  var groups = {};
  displayList.forEach(function(v){
    if (allVacanciesFolder !== 'agency' && isHimalayasVacancy(v)) {
      var himalayasKey = 'himalayas';
      if (!groups[himalayasKey]) groups[himalayasKey] = { name:'Himalayas remote vacancies', type:'Himalayas Remote', agency:null, items:[] };
      groups[himalayasKey].items.push(v);
      return;
    }
    if (allVacanciesFolder !== 'agency' && isAdzunaVacancy(v)) {
      var adzunaKey = 'adzuna';
      if (!groups[adzunaKey]) groups[adzunaKey] = { name:'Adzuna vacancies', type:'Adzuna', agency:null, items:[] };
      groups[adzunaKey].items.push(v);
      return;
    }
    if (allVacanciesFolder !== 'agency' && isRetailVacancy(v)) {
      var retailKey = 'retail';
      if (!groups[retailKey]) groups[retailKey] = { name:'Retail vacancies', type:'Retail', agency:null, items:[] };
      groups[retailKey].items.push(v);
      return;
    }
    var agency = v.agency_id && v.agency_id !== 'general' ? agenciesCache.find(function(a){ return a.id === v.agency_id; }) : null;
    var key, name, type;
    if (agency) { key='agency:'+agency.id; name=agency.name||'Agency'; type='Agency'; }
    else { key='general'; name='General vacancies'; type='General'; }
    if (!groups[key]) groups[key] = { name:name, type:type, agency:agency || null, items:[] };
    groups[key].items.push(v);
  });
  // Already scoped to one folder (agency-only or general-only) by the
  // filter above, so groups here are either several agencies (sorted by
  // most recent posting) or the single general group.
  var keys = Object.keys(groups).sort(function(a,b){
    var newestA = Math.max.apply(null, groups[a].items.map(function(v){ return new Date(v.created_at || 0).getTime(); }));
    var newestB = Math.max.apply(null, groups[b].items.map(function(v){ return new Date(v.created_at || 0).getTime(); }));
    return newestB - newestA;
  });
  var sectionTitle = allVacanciesFolder === 'agency' ? 'Agency Vacancies' : allVacanciesFolder === 'general' ? 'General Vacancies' : allVacanciesFolder === 'himalayas' ? 'Himalayas Remote Vacancies' : allVacanciesFolder === 'adzuna' ? 'Adzuna Vacancies' : allVacanciesFolder === 'retail' ? 'Retail Vacancies' : allVacanciesFolder === 'bizcommunity' ? 'Bizcommunity Jobs' : allVacanciesFolder === 'remotive' ? 'Remote jobs' : allVacanciesFolder === 'ats' ? 'ATS Jobs' : 'Vacancies';
  var renderedVacancyIndex = agencyPageStart;
  var groupedCards = keys.map(function(key){
    var group = groups[key];
    group.items = sortVacancies(group.items);
    var agency = group.agency || {};
    // Plain cards only, no wrapping <section> — matches the flat General
    // Vacancies list exactly, so every folder's cards render identically
    // regardless of source.
    return group.items.map(function(v){
      var card = window.vacancyCard(v, agency, { hideBadges: true }) + houseAdInlineSlotMarkup('vacancies', renderedVacancyIndex);
      renderedVacancyIndex += 1;
      return card;
    }).join('');
  }).join('');
  el.innerHTML = '<div class="pgroup-label">' + sectionTitle + '</div>' + groupedCards + vacPaginationBar(agencyFolderDisplayPage, agencyTotalPages, 'goToAgencyFolderPage');
  renderHouseAdSlots();
}
export function goToAgencyFolderPage(n) {
  if (allVacanciesFolder !== 'agency') return;
  set_agencyFolderDisplayPage( Math.max(1, n));
  window.renderAllVacanciesList();
  var listEl = document.getElementById('allvacancies-list');
  if (listEl && listEl.scrollIntoView) listEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function switchSubTab(tab) {
  subCurrentTab = tab;
  document.getElementById('sub-tab-reports').classList.toggle('active', tab === 'reports');
  document.getElementById('sub-tab-suggestions').classList.toggle('active', tab === 'suggestions');
  renderSubmissionsList();
  // Load data if not yet loaded
  if (tab === 'reports' && subReportsCache.length === 0) loadReportsFromSupabase();
  if (tab === 'suggestions' && subSuggestionsCache.length === 0) loadSuggestionsFromSupabase();
}

export async function loadReportsFromSupabase() {
  var list = document.getElementById('submissions-list');
  if (list) list.innerHTML = '<div class="empty-state"><h3>Loading reports…</h3></div>';
  var supaReports = [];
  var supaOk = false;
  try {
    var { data, error } = await supabaseClient.from('reports').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    supaReports = data || [];
    supaOk = true;
  } catch(e) {
    console.error('load reports supabase', e);
  }
  // Always merge localStorage backups so reports that failed to insert to
  // Supabase (or were submitted before the fix) still appear in the panel.
  var localReports = readLocalReports().slice().reverse();
  var seenKeys = {};
  var merged = [];
  // Add Supabase reports first (they have real IDs for toggle/delete)
  supaReports.forEach(function(r){
    var key = (r.agency_name||'') + '|' + (r.reason||'') + '|' + (r.details||'') + '|' + (r.created_at||'');
    if (!seenKeys[key]) { seenKeys[key] = true; merged.push(r); }
  });
  // Then add local-only reports that aren't already in Supabase
  localReports.forEach(function(r){
    var key = (r.agency_name||'') + '|' + (r.reason||'') + '|' + (r.details||'') + '|' + (r.created_at||'');
    if (!seenKeys[key]) {
      seenKeys[key] = true;
      // Generate a pseudo-id for local-only items so toggle/delete can work locally
      r._localId = r._localId || ('local_' + Date.now() + '_' + Math.random().toString(36).slice(2,7));
      merged.push(r);
    }
  });
  subReportsCache = merged;
  updateSubBadges();
  renderSubmissionsList();
  if (!supaOk && subReportsCache.length === 0) {
    if (list) list.innerHTML = '<div class="empty-state"><h3>Could not load reports</h3><p>Check your Supabase setup or run the SQL script.</p></div>';
  }
}

export async function loadSuggestionsFromSupabase() {
  var list = document.getElementById('submissions-list');
  if (list) list.innerHTML = '<div class="empty-state"><h3>Loading suggestions…</h3></div>';
  var supaSugg = [];
  var supaOk = false;
  try {
    var { data, error } = await supabaseClient.from('suggestions').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    supaSugg = data || [];
    supaOk = true;
  } catch(e) {
    console.error('load suggestions supabase', e);
  }
  // Merge localStorage backups so locally-saved suggestions also appear
  var localSugg = [];
  try { localSugg = JSON.parse(localStorage.getItem('sa_suggestions_local') || '[]').slice().reverse(); } catch(e2){}
  var seenKeys = {};
  var merged = [];
  supaSugg.forEach(function(s){
    var key = (s.type||'') + '|' + (s.agency_name||'') + '|' + (s.details||'') + '|' + (s.created_at||'');
    if (!seenKeys[key]) { seenKeys[key] = true; merged.push(s); }
  });
  localSugg.forEach(function(s){
    var key = (s.type||'') + '|' + (s.agency_name||'') + '|' + (s.details||'') + '|' + (s.created_at||'');
    if (!seenKeys[key]) {
      seenKeys[key] = true;
      s._localId = s._localId || ('local_' + Date.now() + '_' + Math.random().toString(36).slice(2,7));
      merged.push(s);
    }
  });
  subSuggestionsCache = merged;
  updateSubBadges();
  renderSubmissionsList();
  if (!supaOk && subSuggestionsCache.length === 0) {
    if (list) list.innerHTML = '<div class="empty-state"><h3>Could not load suggestions</h3><p>Check your Supabase setup or run the SQL script.</p></div>';
  }
}

export function updateSubBadges() {
  var reportsOpen = subReportsCache.filter(function(r){ return (r.status || 'open') === 'open'; }).length;
  var suggOpen = subSuggestionsCache.filter(function(s){ return (s.status || 'open') === 'open'; }).length;
  var rb = document.getElementById('reports-badge');
  var sb = document.getElementById('suggestions-badge');
  if (reportsOpen > 0) { rb.textContent = reportsOpen; rb.style.display = 'inline-block'; }
  else { rb.style.display = 'none'; }
  if (suggOpen > 0) { sb.textContent = suggOpen; sb.style.display = 'inline-block'; }
  else { sb.style.display = 'none'; }
}

export function renderSubmissionsList() {
  var list = document.getElementById('submissions-list');
  if (!list) return;
  var items = subCurrentTab === 'reports' ? subReportsCache : subSuggestionsCache;
  if (!items || items.length === 0) {
    var label = subCurrentTab === 'reports' ? 'reports' : 'suggestions';
    list.innerHTML = '<div class="empty-state"><h3>No ' + label + ' yet</h3><p>When users submit ' + label + ', they will appear here.</p>' +
      '<button class="sheet-cancel" data-ripple onclick="' + (subCurrentTab === 'reports' ? 'loadReportsFromSupabase' : 'loadSuggestionsFromSupabase') + '()" style="margin-top:12px;">Refresh</button></div>';
    return;
  }
  var html = items.map(function(item) {
    var isReport = subCurrentTab === 'reports';
    var iconClass = isReport ? 'report' : 'suggestion';
    var iconEmoji = isReport ? '⚠️' : '💡';
    var title = isReport ? (item.reason || 'Report') : (item.type || 'Suggestion');
    var agency = item.agency_name ? escapeHtml(item.agency_name) : '';
    var details = escapeHtml(item.details || '');
    var dateStr = item.created_at ? new Date(item.created_at).toLocaleString('en-ZA', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' }) : '';
    var status = item.status || 'open';
    var statusClass = status === 'resolved' || status === 'closed' ? 'resolved' : 'open';
    var statusLabel = status === 'resolved' ? '✓ Resolved' : (status === 'closed' ? 'Closed' : 'Open');
    var id = item.id || item._localId || '';
    var metaLine = agency ? 'Agency: ' + agency : '';
    if (dateStr) metaLine += (metaLine ? ' · ' : '') + dateStr;
    return '<div class="sub-card">' +
      '<div class="sub-card-head">' +
        '<div class="sub-card-icon ' + iconClass + '">' + iconEmoji + '</div>' +
        '<div class="sub-card-title">' + escapeHtml(title) + (metaLine ? '<div class="sub-card-meta">' + metaLine + '</div>' : '') + '</div>' +
      '</div>' +
      (details ? '<div class="sub-card-body">' + details + '</div>' : '') +
      '<div class="sub-card-actions">' +
        '<button class="sub-status-pill ' + statusClass + '" data-ripple onclick="toggleSubStatus(\'' + (isReport ? 'reports' : 'suggestions') + '\',\'' + id + '\')">' + statusLabel + '</button>' +
        '<button class="sub-del-btn" data-ripple onclick="deleteSubmission(\'' + (isReport ? 'reports' : 'suggestions') + '\',\'' + id + '\')">Delete</button>' +
      '</div>' +
    '</div>';
  }).join('');
  html += '<button class="sheet-cancel" data-ripple onclick="' + (subCurrentTab === 'reports' ? 'loadReportsFromSupabase' : 'loadSuggestionsFromSupabase') + '()" style="margin:12px auto 20px;max-width:180px;">Refresh</button>';
  list.innerHTML = html;
}

export async function toggleSubStatus(table, id) {
  if (!id) { showToast('Cannot update — missing ID'); return; }
  var cache = table === 'reports' ? subReportsCache : subSuggestionsCache;
  // Support both real Supabase id and local _localId
  var item = cache.find(function(x){ return (x.id && x.id === id) || (x._localId && x._localId === id); });
  if (!item) return;
  var previousStatus = item.status;
  var newStatus = (item.status === 'resolved' || item.status === 'closed') ? 'open' : 'resolved';

  // Optimistic UI: apply and paint the change immediately rather than
  // waiting on the network, then reconcile with Supabase in the
  // background. If the write actually fails, revert the local state and
  // re-render so the toggle never silently drifts out of sync with the DB.
  item.status = newStatus;
  updateSubBadges();
  renderSubmissionsList();
  showToast(newStatus === 'resolved' ? 'Marked as resolved' : 'Reopened');

  // Only update Supabase if this is a real DB row (has numeric/uuid id, not _localId)
  if (item.id && !String(id).startsWith('local_')) {
    try {
      var res = await supabaseClient.from(table).update({ status: newStatus }).eq('id', id);
      if (res && res.error) throw res.error;
    } catch(e) {
      console.error('update status', e);
      item.status = previousStatus;
      updateSubBadges();
      renderSubmissionsList();
      showToast('Could not save — reverted');
    }
  } else {
    // Local-only item: update localStorage backup
    if (table === 'reports') {
      var local = readLocalReports();
      var li = local.findIndex(function(x){ return x._localId === id || ((x.agency_name||'')+'|'+(x.reason||'')+'|'+(x.details||'')+'|'+(x.created_at||'')) === ((item.agency_name||'')+'|'+(item.reason||'')+'|'+(item.details||'')+'|'+(item.created_at||'')); });
      if (li >= 0) { local[li].status = newStatus; writeLocalReports(local); }
    } else {
      try {
        var ls = JSON.parse(localStorage.getItem('sa_suggestions_local') || '[]');
        var si = ls.findIndex(function(x){ return x._localId === id; });
        if (si >= 0) { ls[si].status = newStatus; localStorage.setItem('sa_suggestions_local', JSON.stringify(ls)); }
      } catch(e2){}
    }
  }
}

export async function deleteSubmission(table, id) {
  if (!id) { showToast('Cannot delete — missing ID'); return; }
  if (!confirm('Delete this submission? This cannot be undone.')) return;
  // Delete from Supabase only if it's a real DB row
  if (!String(id).startsWith('local_')) {
    try {
      await supabaseClient.from(table).delete().eq('id', id);
    } catch(e) { console.error('delete submission', e); }
  }
  // Also remove from localStorage backup
  if (table === 'reports') {
    var local = readLocalReports();
    local = local.filter(function(x){ return (x.id !== id) && (x._localId !== id); });
    writeLocalReports(local);
  } else {
    try {
      var ls = JSON.parse(localStorage.getItem('sa_suggestions_local') || '[]');
      ls = ls.filter(function(x){ return (x.id !== id) && (x._localId !== id); });
      localStorage.setItem('sa_suggestions_local', JSON.stringify(ls));
    } catch(e2){}
  }
  // Remove from cache
  if (table === 'reports') subReportsCache = subReportsCache.filter(function(x){ return (x.id !== id) && (x._localId !== id); });
  else subSuggestionsCache = subSuggestionsCache.filter(function(x){ return (x.id !== id) && (x._localId !== id); });
  updateSubBadges();
  renderSubmissionsList();
  showToast('Deleted');
}

// Homepage source cards use inline actions in rendered markup. Export the
// handler explicitly because the bundled UI code has its own scope.
window.openVacancyFolder = openVacancyFolder;


// ===== window bridge (generated by the ES-module migration) =====
// Inline onclick=""/oninput="" handlers in index.html, string-built handlers in the
// templates above, and the classic scripts (app-vacancy-v2.js, app-alerts.js,
// content*.js) look these names up on window, exactly like they did when every
// file shared one global scope. Remove an entry only after checking nothing
// outside the module graph reads it.
Object.assign(window, {
  getPinAttempts,
  setPinAttempts,
  getPinLockTime,
  setPinLockTime,
  isPinLocked,
  formatRemainingTime,
  verifyPin,
  showPinLockMsg,
  openAdminSheet,
  adminLogin,
  adminLogout,
  updateAdminUI,
  isRestorableScreen,
  persistActiveScreen,
  restoredScreenName,
  closeTransientOutsideUi,
  normalizeStartupScreen,
  restoreActiveScreenBeforeReveal,
  setHomeLocationFilter,
  clearHomeFeedFilters,
  openCvBoxApplication,
  openHomeCvBoxProfile,
  homeSourceVacancies,
  isRetailPriorityVacancy,
  ensureRetailPriorityVacancies,
  homeVacancyText,
  homeVacancyMatchesLocation,
  openCompanyFeatureInquiry,
  openFeaturedCompanyWebsite,
  openExternalJobs,
  homeVacancySourceMarkup,
  homeWeeklyProvince,
  homeWeeklyRows,
  homeWeeklyTopJobsMarkup,
  homeAvailableRolesMarkup,
  renderHomeFeed,
  getSectionLink,
  shareSectionLink,
  openDeepLinkedSection,
  openSiteMenu,
  closeSiteMenu,
  renderRestoredScreenContent,
  scrollStats,
  updateCtaDots,
  scrollCtaPanel,
  setCtaPanel,
  refreshHome,
  showToast,
  forceUpdate,
  dismissUpdateBanner,
  forceUpdateReload,
  setRetryBanner,
  retryLoadAll,
  goSubmissions,
  closeCvBox,
  goBackFromPool,
  goBackToProfile,
  openAccountScreen,
  activateAccountFromMenu,
  goBackFromAccount,
  renderAccountIdentity,
  renderAccountQuota,
  renderAccountPoolStatus,
  renderAccountDetails,
  renderProfileSettingsVisibility,
  setProfileSettingsStatus,
  profilePhotoUrl,
  openEditProfileSheet,
  saveProfileEdits,
  openProfilePhotoSheet,
  handleProfilePhoto,
  saveProfilePhoto,
  removeProfilePhoto,
  openDeleteAccountSheet,
  confirmDeleteAccount,
  goBackToHome,
  goBackHome,
  resetActiveScreenScroll,
  goBackFromDirectory,
  showAllAgencies,
  showAllAds,
  showAllBranches,
  showAllVacancies,
  showScamCheck,
  runScamCheck,
  resetScamCheck,
  shareScamResult,
  renderScamCheckTurnstile,
  resetPreciseLocationChipVisual,
  syncPreciseLocationChip,
  usePreciseLocation,
  reverseGeocodeArea,
  detectAreaFromCoords,
  applyPreciseLocation,
  renderAllAgenciesList,
  renderAllBranchesList,
  deleteBranchAllList,
  handleVacanciesBack,
  vacPaginationBar,
  updateVacanciesBackButton,
  vacancyMatchesOverviewSource,
  setVacancyOverviewSource,
  vacancyMatchesOverviewFilter,
  setVacancyOverviewFilter,
  openVacancyFolder,
  vacancyLoadingMarkup,
  closeVacancyFolder,
  renderGeneralVacancyCards,
  goToGeneralVacancyPage,
  loadGeneralVacancies,
  loadMoreGeneralVacancies,
  renderDedicatedVacancyCards,
  goToDedicatedVacancyPage,
  loadDedicatedVacancies,
  renderAllVacanciesList,
  goToAgencyFolderPage,
  switchSubTab,
  loadReportsFromSupabase,
  loadSuggestionsFromSupabase,
  updateSubBadges,
  renderSubmissionsList,
  toggleSubStatus,
  deleteSubmission,
});
Object.defineProperties(window, {
  ADMIN_PIN: { get: () => ADMIN_PIN, set: (v) => { ADMIN_PIN = v; }, configurable: true, enumerable: true },
  pinVerified: { get: () => pinVerified, set: (v) => { pinVerified = v; }, configurable: true, enumerable: true },
  SA_ACTIVE_SCREEN_KEY: { get: () => SA_ACTIVE_SCREEN_KEY, set: (v) => { SA_ACTIVE_SCREEN_KEY = v; }, configurable: true, enumerable: true },
  SA_RESTORABLE_SCREENS: { get: () => SA_RESTORABLE_SCREENS, set: (v) => { SA_RESTORABLE_SCREENS = v; }, configurable: true, enumerable: true },
  homeLocationFilter: { get: () => homeLocationFilter, set: (v) => { homeLocationFilter = v; }, configurable: true, enumerable: true },
  HOME_VACANCY_CARD_LIMIT: { get: () => HOME_VACANCY_CARD_LIMIT, set: (v) => { HOME_VACANCY_CARD_LIMIT = v; }, configurable: true, enumerable: true },
  retailPriorityPreviewPromise: { get: () => retailPriorityPreviewPromise, set: (v) => { retailPriorityPreviewPromise = v; }, configurable: true, enumerable: true },
  retailPriorityPreviewLoaded: { get: () => retailPriorityPreviewLoaded, set: (v) => { retailPriorityPreviewLoaded = v; }, configurable: true, enumerable: true },
  HOME_WEEKLY_PROVINCES: { get: () => HOME_WEEKLY_PROVINCES, set: (v) => { HOME_WEEKLY_PROVINCES = v; }, configurable: true, enumerable: true },
  SA_SECTION_LINKS: { get: () => SA_SECTION_LINKS, set: (v) => { SA_SECTION_LINKS = v; }, configurable: true, enumerable: true },
  toastTimer: { get: () => toastTimer, set: (v) => { toastTimer = v; }, configurable: true, enumerable: true },
  subCurrentTab: { get: () => subCurrentTab, set: (v) => { subCurrentTab = v; }, configurable: true, enumerable: true },
  subReportsCache: { get: () => subReportsCache, set: (v) => { subReportsCache = v; }, configurable: true, enumerable: true },
  subSuggestionsCache: { get: () => subSuggestionsCache, set: (v) => { subSuggestionsCache = v; }, configurable: true, enumerable: true },
  accountReturnScreen: { get: () => accountReturnScreen, set: (v) => { accountReturnScreen = v; }, configurable: true, enumerable: true },
  PRECISE_LOCATION_SCREENS: { get: () => PRECISE_LOCATION_SCREENS, set: (v) => { PRECISE_LOCATION_SCREENS = v; }, configurable: true, enumerable: true },
  preciseLocationState: { get: () => preciseLocationState, set: (v) => { preciseLocationState = v; }, configurable: true, enumerable: true },
  allVacanciesFolder: { get: () => allVacanciesFolder, set: (v) => { allVacanciesFolder = v; }, configurable: true, enumerable: true },
  vacancyFolderDisplayLimit: { get: () => vacancyFolderDisplayLimit, set: (v) => { vacancyFolderDisplayLimit = v; }, configurable: true, enumerable: true },
  vacancyFolderDisplayKey: { get: () => vacancyFolderDisplayKey, set: (v) => { vacancyFolderDisplayKey = v; }, configurable: true, enumerable: true },
  VAC_PAGE_PREV_SVG: { get: () => VAC_PAGE_PREV_SVG, set: (v) => { VAC_PAGE_PREV_SVG = v; }, configurable: true, enumerable: true },
  VAC_PAGE_NEXT_SVG: { get: () => VAC_PAGE_NEXT_SVG, set: (v) => { VAC_PAGE_NEXT_SVG = v; }, configurable: true, enumerable: true },
  vacancyOverviewFilter: { get: () => vacancyOverviewFilter, set: (v) => { vacancyOverviewFilter = v; }, configurable: true, enumerable: true },
  vacancyOverviewSource: { get: () => vacancyOverviewSource, set: (v) => { vacancyOverviewSource = v; }, configurable: true, enumerable: true },
  vacancyOverviewExtraRows: { get: () => vacancyOverviewExtraRows, set: (v) => { vacancyOverviewExtraRows = v; }, configurable: true, enumerable: true },
  vacancyOverviewLoading: { get: () => vacancyOverviewLoading, set: (v) => { vacancyOverviewLoading = v; }, configurable: true, enumerable: true },
  DEDICATED_VACANCY_FOLDER_LABELS: { get: () => DEDICATED_VACANCY_FOLDER_LABELS, set: (v) => { DEDICATED_VACANCY_FOLDER_LABELS = v; }, configurable: true, enumerable: true },
});
