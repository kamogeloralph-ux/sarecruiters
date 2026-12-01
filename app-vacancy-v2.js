/* SA Recruiters — Vacancy section v2.
   Replaces vacancyCard + the overview layout, and adds quick filters, active-filter
   pills, posted-date / salary / saved filters, more sorts, list/grid layouts and recent
   searches. Data loading, pagination, save/share/apply and guest limits stay in the bundle. */
(function () {
  'use strict';

  var baseRender = window.renderAllVacanciesList;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return typeof escapeHtml === 'function' ? escapeHtml(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var jsq = function (s) { return esc(String(s).replace(/[\\']/g, '\\$&')); };
  var DAY = 864e5;
  var S = { sort: 'newest', fresh: false, salary: false };

  var LABELS = { general: 'General vacancies', agency: 'Agency vacancies', ats: 'ATS jobs', retail: 'Retail vacancies', himalayas: 'Himalayas remote jobs', adzuna: 'Adzuna vacancies', bizcommunity: 'Bizcommunity jobs', remotive: 'Remote jobs' };
  var SRC_ICON = { general: '⌕', agency: '▦', ats: '⇄', retail: '▤', himalayas: '↗', adzuna: 'A', bizcommunity: 'B', remotive: '↗' };
  var I = {
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-5.3-7-11a7 7 0 0 1 14 0c0 5.7-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.9L12 17.8l-6.2 3.3L7 14.2 2 9.3l6.9-1z"/></svg>',
    share: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 10.51 6.83-3.98M8.59 13.49l6.83 3.98"/></svg>',
    briefcase: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/></svg>',
    bookmark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18l-6-4-6 4z"/></svg>',
    arrow: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    mail: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>'
  };

  /* ---------- helpers ---------- */
  function srcOf(v) {
    var t = String(v.source_type || '').toLowerCase(), id = String(v.id || '');
    if (t === 'himalayas' || /^himalayas-/.test(id)) return 'himalayas';
    if (t === 'adzuna' || /^adzuna-/.test(id)) return 'adzuna';
    if (['retail', 'shoprite', 'picknpay', 'woolworths', 'truworths', 'spar'].indexOf(t) > -1 || /^(retail|shoprite|picknpay|woolworths|truworths|spar)-/.test(id)) return 'retail';
    if (t === 'bizcommunity' || /^bizcommunity-/.test(id)) return 'bizcommunity';
    if (['remotive', 'remote', 'realworkfromanywhere', 'himalayas-rss', 'weworkremotely'].indexOf(t) > -1 || ['remotive', 'realworkfromanywhere', 'himalayas-rss', 'weworkremotely'].indexOf(String(v.ats_feed_id || '')) > -1) return 'remotive';
    if (t === 'ats') return 'ats';
    return v.agency_id === 'general' ? 'general' : (v.employer_id ? 'employer' : 'agency');
  }
  function ts(d) { var t = d ? new Date(d).getTime() : 0; return isNaN(t) ? 0 : t; }
  function closingIn(v) { var t = ts(v.closing_date); return t ? Math.ceil((t - Date.now()) / DAY) : null; }
  function postedLabel(v) { var t = ts(v.created_at || v.posted_at || v.updated_at); return t ? new Date(t).toLocaleDateString('en-ZA', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Recently'; }
  function relPosted(v) {
    var t = ts(v.created_at || v.posted_at || v.updated_at); if (!t) return '';
    var m = Math.floor((Date.now() - t) / 6e4); if (m < 60) return m <= 1 ? 'Just now' : m + ' minutes ago';
    var h = Math.floor(m / 60); if (h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago');
    var d = Math.floor(h / 24); if (d < 7) return d + (d === 1 ? ' day ago' : ' days ago');
    if (d < 30) { var w = Math.floor(d / 7); return w + (w === 1 ? ' week ago' : ' weeks ago'); }
    if (d < 365) { var mo = Math.floor(d / 30); return mo + (mo === 1 ? ' month ago' : ' months ago'); }
    return postedLabel(v);
  }
  function salaryNum(v) { var m = String(v.salary || '').replace(/\s/g, '').match(/\d[\d,.]*/g); return m ? Math.max.apply(null, m.map(function (x) { return parseFloat(x.replace(/,/g, '')) || 0; })) : 0; }
  function agencyOf(v) { return v.agency_id && v.agency_id !== 'general' ? (agenciesCache.find(function (a) { return a.id === v.agency_id; }) || {}) : {}; }
  function fact(label, val) { return val ? '<div class="vx-fact"><small>' + esc(label) + '</small><b>' + val + '</b></div>' : ''; }

  /* ---------- card ---------- */
  function card(v, agency, o) {
    o = o || {}; agency = agency || {};
    var key = v.id, saved = savedSet.has(key), isGeneral = v.agency_id === 'general';
    var employer = v.employer_id ? (employersCache.find(function (e) { return e.id === v.employer_id; }) || null) : null;
    var org = employer ? (employer.name || 'Employer') : isGeneral ? (v.company || 'General vacancy') : (agency.name || v.company || '');
    var src = srcOf(v), verified = (employer && employer.verified) || (!employer && !isGeneral && agency.verified);
    var resolvedPhoto = typeof window.getVacancyBrandPhoto === 'function' ? window.getVacancyBrandPhoto(v, agency) : '';
    var photo = resolvedPhoto || employer && employer.photo || (isGeneral && v.company_photo) || (!employer && !isGeneral && agency.photo) || '';
    var logo = photo
      ? '<div class="vx-logo"><img src="' + esc(photo) + '" alt="" loading="lazy" decoding="async" width="52" height="52" onerror="this.remove()"></div>'
      : '<div class="vx-logo ' + vacGradFor(org) + '">' + esc(initials(org)) + '</div>';
    var left = closingIn(v);
    var isGov = src === 'government', isAdz = src === 'adzuna', isHim = src === 'himalayas';

    /* detail */
    var facts = fact('Location', esc(v.location)) + fact('Work mode', esc(v.remote)) + fact('Experience', esc(v.experience_level)) +
      fact('Type', esc((v.employment_type || '') + (v.contract_type ? ' — ' + v.contract_type : ''))) + fact('Salary', esc(v.salary)) + fact('Hours', esc(v.hours)) +
      fact('Schedule', esc(v.work_schedule)) + fact('Start date', esc(v.start_date)) + fact('Closing date', esc(v.closing_date)) +
      fact(employer ? 'Employer' : isGeneral ? 'Company' : 'Agency', esc(org) + (verified ? verifiedBadge(employer ? 'Verified employer' : 'Verified agency') : '')) +
      fact('Email', v.email ? mailLink(v.email) : '') + fact('Phone', v.phone ? telLink(v.phone) : '');
    var desc = v.notes ? '<div class="vx-desc"><h4>About the role</h4><p>' + esc(v.notes) + '</p></div>' : '';
    var attr = '';
    if (!isHim && !isAdz && (isGov || isGeneral || (!employer && !isGeneral && agency.id))) attr = '<div class="vx-attr"><a href="vacancy/' + publicVacancySlug(v) + '/" target="_blank" rel="noopener" onclick="event.stopPropagation()"><img src="/icons/v2-icon-192.png" alt="" width="18" height="18" loading="lazy" decoding="async">Jobs by SA Recruiters</a></div>';
    if (isAdz) attr = '<div class="vx-attr adzuna-attribution">Jobs by <a href="https://www.adzuna.co.za/" target="_blank" rel="noopener">Adzuna</a></div>';
    if (isHim) attr = '<div class="vx-attr himalayas-attribution"><a href="https://himalayas.app/" target="_blank" rel="noopener">Remote jobs by Himalayas</a></div>';

    var track = 'onclick="event.stopPropagation();trackEvent(&#39;vacancy_click&#39;,&#39;vacancy&#39;,this.closest(&#39;.vac-card&#39;).dataset.vacancyId)"';
    var cta = '';
    if (v.link) cta = '<a class="vx-btn vx-btn--primary" href="' + esc(v.link) + '" target="_blank" rel="noopener" ' + track + '>Apply now ' + I.arrow + '</a>';
    else if (v.email || v.phone) {
      if (v.email) cta += '<a class="vx-btn vx-btn--primary" href="mailto:' + esc(v.email) + '" ' + track + '>' + I.mail + ' Email to apply</a>';
      if (v.phone) cta += '<a class="vx-btn' + (v.email ? '' : ' vx-btn--primary') + '" href="tel:' + esc(String(v.phone).replace(/\s/g, '')) + '" ' + track + '>' + I.phone + ' Call</a>';
    } else if (employer && (employer.website || employer.email || employer.contact)) cta = '<a class="vx-btn vx-btn--primary" href="' + esc(employer.website || '#') + '" target="_blank" rel="noopener" ' + track + '>Contact employer</a>';
    else if (agency.id && (agency.website || agency.email || agency.contact)) cta = '<a class="vx-btn vx-btn--primary" href="' + esc(agency.website || '#') + '" target="_blank" rel="noopener" ' + track + '>Contact agency</a>';
    else cta = '<button type="button" class="vx-btn vx-btn--primary" onclick="event.stopPropagation();trackEvent(&#39;vacancy_click&#39;,&#39;vacancy&#39;,this.closest(&#39;.vac-card&#39;).dataset.vacancyId);showToast(&#39;Contact the agency or company directly to apply.&#39;)">Contact to apply</button>';
    cta += '<a class="vx-btn" href="vacancy/' + publicVacancySlug(v) + '/" target="_blank" rel="noopener" ' + track + '>Public listing ↗</a>';
    cta += '<button type="button" class="vx-btn" onclick="event.stopPropagation();shareVacancy(\'' + jsq(key) + '\')">' + I.share + ' Share</button>';
    cta += '<button type="button" class="vx-btn vx-btn--ghost" onclick="event.stopPropagation();closeVac(this)">Close</button>';

    var admin = (isAdmin && (isGeneral || employer))
      ? '<div class="vx-admin"><button type="button" class="vx-btn" onclick="event.stopPropagation();openEditGeneralVacancySheet(\'' + jsq(v.id) + '\')">' + VAC_ICONS.edit + ' Edit</button><button type="button" class="vx-btn" onclick="event.stopPropagation();deleteGeneralVacancy(\'' + jsq(v.id) + '\')">' + VAC_ICONS.trash + ' Delete</button></div>' : '';

    var homePreviewMarkup = '';
    if (o.homePreview) {
      var homeApplyHref, homeApplyLabel, homeApplyTarget = '';
      if (v.link) { homeApplyHref = esc(v.link); homeApplyLabel = 'Apply now'; homeApplyTarget = 'target="_blank" rel="noopener"'; }
      else if (v.email) { homeApplyHref = 'mailto:' + esc(v.email); homeApplyLabel = 'Email to apply'; }
      else if (v.phone) { homeApplyHref = 'tel:' + esc(String(v.phone).replace(/\s/g, '')); homeApplyLabel = 'Call to apply'; }
      else { homeApplyHref = 'vacancy/' + publicVacancySlug(v) + '/'; homeApplyLabel = 'View vacancy'; homeApplyTarget = 'target="_blank" rel="noopener"'; }
      homePreviewMarkup = '<div class="home-vacancy-footer"><a class="home-vacancy-apply" href="' + homeApplyHref + '" ' + homeApplyTarget + ' ' + track + ' aria-label="' + homeApplyLabel + ' for ' + esc(v.title || 'this vacancy') + '">' + homeApplyLabel + '</a></div>';
    }

    var loc = v.location ? shortLocation(v.location) : '';
    var posted = relPosted(v), jobType = v.employment_type || v.contract_type || '';
    var items = '';
    if (posted) items += '<span class="vx-m">' + I.clock + esc(posted) + '</span>';
    if (jobType) items += '<span class="vx-m">' + I.briefcase + esc(jobType) + '</span>';
    items += '<span class="vx-m vx-location-meta">' + I.pin + '<b class="vx-location-text">' + esc(loc || 'South Africa') + '</b></span>';
    if (v.salary) items += '<span class="vx-m vx-m--money">' + esc(String(v.salary).slice(0, 34)) + '</span>';
    if (left !== null && left >= 0 && left <= 7) items += '<span class="vx-m vx-m--warn">' + (left === 0 ? 'Closes today' : 'Closes in ' + left + 'd') + '</span>';
    var featured = o.featured || v.is_featured;
    return '<article class="vx-card vac-card' + (featured ? ' vx-card--feat' : '') + '" id="vc-' + esc(key) + '" data-vacancy-id="' + esc(v.id) + '" data-posted="' + ts(v.created_at) + '" data-closing="' + ts(v.closing_date) + '" data-salary="' + salaryNum(v) + '" data-title="' + esc(String(v.title || '').toLowerCase()) + '" data-loc="' + esc(String(v.location || v.province || '').toLowerCase()) + '">' +
      '<div class="vx-top">' +
        '<button type="button" class="vx-head" aria-expanded="false" aria-controls="vd-' + esc(key) + '" onclick="toggleVac(this)">' + logo +
          '<span class="vx-main">' + (featured ? '<span class="vx-feat">★ Featured</span>' : '') +
            '<span class="vx-title">' + esc(v.title || 'Untitled role') + '</span>' +
            '<span class="vx-org"><span>' + esc(org) + '</span>' + (verified ? verifiedBadge(employer ? 'Verified employer' : 'Verified agency') : '') + '</span>' +
            '<span class="vx-card-meta">' + items + '</span>' +
          '</span></button>' +
        '<button type="button" class="vx-tool vac-save' + (saved ? ' saved' : '') + '" onclick="event.stopPropagation();toggleSave(this,\'' + jsq(key) + '\')" aria-label="Save vacancy">' + I.bookmark + '</button>' +
      '</div>' +
      homePreviewMarkup +
      '<div class="vx-detail" id="vd-' + esc(key) + '"><div><div class="vx-detail-in"><div class="vx-facts">' + facts + '</div>' + desc + attr + '<div class="vx-cta">' + cta + '</div>' + admin + '</div></div></div>' +
    '</article>';
  }
  // The bundle's toggleSave swaps the button's icon for a star; keep the bookmark on vx cards.
  var baseToggleSave = window.toggleSave;
  if (typeof baseToggleSave === 'function') window.toggleSave = function (btn) {
    var r = baseToggleSave.apply(this, arguments);
    if (btn && btn.classList && btn.classList.contains('vx-tool')) btn.innerHTML = I.bookmark;
    return r;
  };
  window.vacancyCard = card;

  /* ---------- filter state ---------- */
  function val(id) { var el = $(id); return el ? String(el.value || '').trim() : ''; }
  function vacancyText(v, fields) { return fields.map(function (key) { return v && v[key] || ''; }).join(' ').toLowerCase(); }
  function matchesWorkMode(v, wanted) {
    if (!wanted) return true;
    var text = vacancyText(v, ['remote', 'work_arrangement', 'work_schedule', 'notes']);
    if (wanted === 'remote') return /remote|telecommute|work[ -]?from[ -]?home|anywhere|distributed/.test(text);
    if (wanted === 'hybrid') return /hybrid/.test(text);
    if (wanted === 'onsite') return /on[ -]?site|office|in[ -]?person/.test(text) && !/remote|hybrid/.test(text);
    return text.indexOf(String(wanted).toLowerCase()) !== -1;
  }
  function matchesExperience(v, wanted) {
    if (!wanted) return true;
    var text = vacancyText(v, ['experience_level', 'notes', 'title']);
    if (wanted === 'entry') return /entry|junior|graduate|intern|learnership|trainee|no experience/.test(text);
    if (wanted === 'mid') return /mid|intermediate|experienced/.test(text) && !/senior|lead|principal|manager|executive/.test(text);
    if (wanted === 'senior') return /senior|lead|principal|manager|executive|head of/.test(text);
    return text.indexOf(String(wanted).toLowerCase()) !== -1;
  }
  function hasSalary(v) {
    return /\d/.test(String(v && (v.salary || v.min_salary || v.max_salary) || ''));
  }
  function postedWithin(v, days) {
    if (!days) return true;
    var posted = new Date(v && (v.created_at || v.posted_at || v.updated_at) || '').getTime();
    return !!posted && Date.now() - posted <= days * DAY;
  }
  function activeList() {
    var a = [], q = val('allvacancies-search'), l = val('allvacancies-location');
    if (q) a.push(['search', '“' + q + '”']);
    if (l) a.push(['location', l]);
    if (val('allvacancies-industry')) a.push(['industry', val('allvacancies-industry')]);
    if (val('allvacancies-remote')) a.push(['remote', { remote: 'Remote', hybrid: 'Hybrid', onsite: 'On-site' }[val('allvacancies-remote')] || val('allvacancies-remote')]);
    if (val('allvacancies-exp')) a.push(['exp', { entry: 'Entry level', mid: 'Mid level', senior: 'Senior level' }[val('allvacancies-exp')] || val('allvacancies-exp')]);
    if (val('vx-posted')) a.push(['posted', 'Last ' + val('vx-posted') + (val('vx-posted') === '1' ? ' day' : ' days')]);
    if (S.fresh) a.push(['fresh', 'New this week']);
    if (S.salary) a.push(['salary', 'Salary shown']);
    return a;
  }
  function clearOne(k) {
    var map = { search: 'allvacancies-search', location: 'allvacancies-location', industry: 'allvacancies-industry', remote: 'allvacancies-remote', exp: 'allvacancies-exp', posted: 'vx-posted' };
    if (map[k]) { var el = $(map[k]); if (el) el.value = ''; if (k === 'location' && window.preciseLocationState && preciseLocationState.allvacancies) { try { resetPreciseLocationChipVisual('allvacancies'); } catch (e) {} } }
    else S[k] = false;
  }
  function syncUI() {
    var act = activeList(), filterKeys = ['industry', 'remote', 'exp', 'posted'];
    var n = act.filter(function (a) { return filterKeys.indexOf(a[0]) > -1; }).length;
    var cnt = $('vx-filter-count'); if (cnt) { cnt.textContent = n; cnt.hidden = !n; }
    var chips = { fresh: S.fresh, salary: S.salary, remote: val('allvacancies-remote') === 'remote' };
    document.querySelectorAll('.vx-quick [data-vx]').forEach(function (b) {
      var k = b.dataset.vx, on = k === 'near' ? !!(window.preciseLocationState && preciseLocationState.allvacancies && preciseLocationState.allvacancies.active) : !!chips[k];
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    });
    var box = $('vx-active');
    if (box) box.innerHTML = act.length > 1 || (act.length === 1 && act[0][0] !== 'search')
      ? act.map(function (a) { return '<button type="button" class="vx-pill" data-clear="' + a[0] + '" aria-label="Remove filter ' + esc(a[1]) + '">' + esc(a[1]) + ' <i>×</i></button>'; }).join('') : '';
    var vs = $('allvacancies-sort'); if (vs) vs.value = S.sort;
    var list = $('allvacancies-list'); if (list) list.classList.toggle('vx-folder', !!window.allVacanciesFolder);
    var t = $('vacancy-market-title'), c = $('vx-crumb'), f = window.allVacanciesFolder;
    var professionKey = f && String(f).indexOf('profession:') === 0 ? String(f).slice(11) : '';
    var professionLabel = professionKey && window.saProfessionGroups ? ((window.saProfessionGroups.find(function (g) { return g.key === professionKey; }) || {}).label || professionKey) : '';
    if (t) t.textContent = f ? (professionLabel || LABELS[f] || 'Vacancies') : 'Vacancies';
    if (c) c.textContent = f ? 'All sources › ' + (professionLabel || LABELS[f] || f) : totalLabel();
  }
  function totalLabel() {
    if (!generalVacancyCountLoaded || !dedicatedVacancyCountsLoaded) return 'Loading live roles…';
    // Total = exactly the sum of the source cards, so the headline can never disagree with them.
    var sum = sourceSummary(), n = 0;
    sum.order.forEach(function (k) { n += sum.counts[k] || 0; });
    return (window.formatCompactCount ? window.formatCompactCount(n) : Number(n).toLocaleString()) + ' live roles across ' + sum.order.length + ' sources';
  }

  /* ---------- overview ---------- */
  function poolFiltered() {
    var pool = vacanciesCache.slice();
    (vacancyOverviewExtraRows || []).forEach(function (v) { if (v && !pool.some(function (x) { return x.id === v.id; })) pool.push(v); });
    (window.retailPriorityPreviewRows || []).forEach(function (v) { if (v && !pool.some(function (x) { return x.id === v.id; })) pool.push(v); });
    var q = val('allvacancies-search').toLowerCase(), loc = val('allvacancies-location').toLowerCase(), rem = val('allvacancies-remote'), ex = val('allvacancies-exp'), ind = val('allvacancies-industry').toLowerCase(), posted = Number(val('vx-posted')) || (S.fresh ? 7 : 0);
    return pool.filter(function (v) {
      if (isVacancyExpired(v)) return false;
      var a = agencyOf(v);
      if (loc && ((v.location || '') + ' ' + (v.address || '') + ' ' + (v.province || '')).toLowerCase().indexOf(loc) < 0) return false;
      if (!matchesWorkMode(v, rem)) return false;
      if (!matchesExperience(v, ex)) return false;
      if (ind && [a.trades, v.industry, v.sector, v.category, v.notes].join(' ').toLowerCase().indexOf(ind) < 0) return false;
      if (q && [v.title, v.notes, v.location, v.company, a.name, a.trades].join(' ').toLowerCase().indexOf(q) < 0) return false;
      if (posted && !postedWithin(v, posted)) return false;
      if (S.salary && !hasSalary(v)) return false;
      if (vacancyOverviewFilter !== 'all' && !vacancyMatchesOverviewFilter(v)) return false;
      return true;
    });
  }
  function fillIndustries() {
    var sel = $('allvacancies-industry'); if (!sel || window.allVacanciesFolder) return;
    var seen = {}; vacanciesCache.forEach(function (v) { [v.industry, v.sector, v.category, agencyOf(v).trades].filter(Boolean).join(',').split(/[,|;/]+/).forEach(function (t) { t = t.trim(); if (t) seen[t] = 1; }); });
    var cur = sel.value, names = Object.keys(seen).sort();
    sel.innerHTML = '<option value="">Any industry</option>' + names.map(function (n) { return '<option>' + esc(n) + '</option>'; }).join('');
    sel.value = names.indexOf(cur) > -1 ? cur : '';
  }
  /* Older startup snapshots (R2 / data/startup.json) predate the ATS, Remote and Bizcommunity folders, so
     their counts.dedicated has no number for them and the source cards read 0 / stale. For any folder the
     snapshot has no number for, ask the Worker for the live total (same filter as the folder list). */
  var LIVE_FOLDERS = {
    ats: 'ats', remotive: 'remotive,realworkfromanywhere,himalayas-rss,weworkremotely,remote', bizcommunity: 'bizcommunity',
    retail: 'retail,shoprite,picknpay,woolworths,truworths,spar', himalayas: 'himalayas', adzuna: 'adzuna'
  };
  var live = { started: false, counts: {}, general: null, agency: null };
  function ensureLiveCounts() {
    if (live.started || !dedicatedVacancyCountsLoaded || typeof window.fetchVacancyPageFromWorker !== 'function') return;
    var snap = ((window.__saStartupPayload || {}).counts || {}).dedicated || {};
    var missing = Object.keys(LIVE_FOLDERS).filter(function (k) { return typeof snap[k] !== 'number'; });
    // A snapshot with no agency number predates the current General/Agency split, so its General figure
    // is stale too (it still includes ATS rows) - take both from the same filter their lists use.
    var stale = typeof (((window.__saStartupPayload || {}).counts || {}).agency) !== 'number';
    live.started = true;
    if (!missing.length && !stale) return;
    var jobs = missing.map(function (k) {
      return window.fetchVacancyPageFromWorker({ source: LIVE_FOLDERS[k], limit: 1 }).then(function (page) {
        if (page && typeof page.total === 'number') live.counts[k] = page.total;
      }).catch(function () {});
    });
    if (stale) {
      jobs.push(window.fetchVacancyPageFromWorker({ scope: 'general', limit: 1 }).then(function (page) {
        if (page && page.scope === 'general' && typeof page.total === 'number') live.general = page.total;
      }).catch(function () {}));
      jobs.push(window.fetchVacancyPageFromWorker({ scope: 'agency', limit: 1 }).then(function (page) {
        // Only trust it when the Worker echoes the scope (an older Worker would ignore it and return everything).
        if (page && page.scope === 'agency' && typeof page.total === 'number') live.agency = page.total;
      }).catch(function () {}));
    }
    Promise.all(jobs).then(function () {
      if (!Object.keys(live.counts).length && live.general === null && live.agency === null) return;
      try { window.dedicatedVacancyCounts = Object.assign({}, window.dedicatedVacancyCounts || {}, live.counts); } catch (e) {}
      if (typeof window.renderHomeFeed === 'function') window.renderHomeFeed();
      var sc = $('screen-allvacancies');
      if (sc && sc.classList.contains('active') && !window.allVacanciesFolder) render();
      if (typeof window.updateStats === 'function') window.updateStats();
    });
  }
  function sourceSummary() {
    ensureLiveCounts();
    var d = Object.assign({}, dedicatedVacancyCounts || {});
    var snapDedicated = ((window.__saStartupPayload || {}).counts || {}).dedicated || {};
    Object.keys(live.counts).forEach(function (k) { if (typeof snapDedicated[k] !== 'number') d[k] = live.counts[k]; });
    // The Worker counts live agency rows server-side; fall back to the loaded cache for older snapshots.
    var sc = (window.__saStartupPayload && window.__saStartupPayload.counts) || {};
    var agencyCount = typeof sc.agency === 'number' ? sc.agency : (live.agency !== null ? live.agency : vacanciesCache.filter(hasAssignedAgency).length);
    var generalCount = (typeof sc.agency !== 'number' && live.general !== null) ? live.general : (generalVacancyCount || 0);
    return {
      ready: !!(generalVacancyCountLoaded && dedicatedVacancyCountsLoaded),
      order: ['general', 'agency', 'ats', 'retail', 'himalayas', 'adzuna', 'bizcommunity', 'remotive'],
      labels: LABELS, icons: SRC_ICON,
      counts: { general: generalCount, agency: agencyCount, ats: d.ats || 0, retail: d.retail || 0, himalayas: d.himalayas || 0, adzuna: d.adzuna || 0, bizcommunity: d.bizcommunity || 0, remotive: d.remotive || 0 }
    };
  }
  window.vacancySourceSummary = sourceSummary;
  function sectionHeading(id, label) {
    return '<div class="vx-section-heading"><h2 id="' + esc(id) + '">' + esc(label) + '</h2></div>';
  }
  var professionLiveStarted = false;
  function ensureProfessionCounts() {
    if (professionLiveStarted || typeof window.fetchVacancyPageFromWorker !== 'function') return;
    professionLiveStarted = true;
    window.fetchVacancyPageFromWorker({ limit: 1 }).then(function (page) {
      if (!page || !page.profession_counts) return;
      var merged = Object.assign({}, window.dedicatedVacancyCounts || {});
      Object.keys(page.profession_counts).forEach(function (key) { merged[key] = Number(page.profession_counts[key]) || 0; });
      window.dedicatedVacancyCounts = merged;
      if (!window.allVacanciesFolder) renderOverview();
    }).catch(function () {});
  }
  function renderOverview() {
    var el = $('allvacancies-list'); if (!el) return;
    el.dataset.state = 'ready';
    if (typeof window.ensureRetailPriorityVacancies === 'function') window.ensureRetailPriorityVacancies();
    var lm = $('allvacancies-loadmore'); if (lm) lm.style.display = 'none';
    fillIndustries();
    var sum = sourceSummary(), counts = sum.counts, ready = sum.ready, order = sum.order;
    ensureProfessionCounts();
    if (typeof window.prefetchVacancyFolders === 'function') window.prefetchVacancyFolders();
    var searching = !!(val('allvacancies-search') || val('allvacancies-location') || activeList().length);
    var list = poolFiltered();
    list.sort(function (a, b) {
      var isRetail = window.isRetailPriorityVacancy;
      var retailOrder = Number(typeof isRetail === 'function' && isRetail(b)) - Number(typeof isRetail === 'function' && isRetail(a));
      if (retailOrder) return retailOrder;
      if (S.sort === 'title') return String(a.title || '').localeCompare(String(b.title || ''));
      if (S.sort === 'salary') return (Number(String(b.salary || '').replace(/[^0-9.]/g, '')) || 0) - (Number(String(a.salary || '').replace(/[^0-9.]/g, '')) || 0);
      if (S.sort === 'closing') return (new Date(a.closing_date || '9999-12-31').getTime() || 9e15) - (new Date(b.closing_date || '9999-12-31').getTime() || 9e15);
      var aDate = new Date(a.created_at || 0).getTime() || 0, bDate = new Date(b.created_at || 0).getTime() || 0;
      return bDate - aDate;
    });
    var html = '';
    if (searching) html += '<p class="vx-search-note" role="status">Showing loaded matches. Choose a source above to browse more.</p>';
    var fmt = function (n) { return window.formatCompactCount ? window.formatCompactCount(n) : Number(n).toLocaleString(); };
    var sourcesMarkup = '<section class="vx-block vx-source-section" aria-labelledby="vx-sources-title">' + sectionHeading('vx-sources-title', 'Browse by source') + '<div class="vx-src-row" role="group" aria-label="Browse jobs by source">' +
      order.map(function (t) { return '<button type="button" class="vx-src" data-open="' + t + '"><span class="vx-src-ic" aria-hidden="true">' + SRC_ICON[t] + '</span>' + esc(LABELS[t]) + '<small>' + (ready ? fmt(counts[t]) : '…') + '</small></button>'; }).join('') + '</div></section>';
    var professionGroups = window.saProfessionGroups || [];
    var professionCounts = window.dedicatedVacancyCounts || {};
    var professionMarkup = '<section class="vx-block vx-profession-section" aria-labelledby="vx-professions-title">' + sectionHeading('vx-professions-title', 'Browse by profession') + '<div class="vx-src-row vx-profession-row" role="group" aria-label="Browse jobs by profession">' +
      professionGroups.map(function (group) { return '<button type="button" class="vx-src vx-profession-src" data-open="profession:' + esc(group.key) + '"><span class="vx-src-ic" aria-hidden="true">' + esc(group.icon || '•') + '</span>' + esc(group.label) + '<small>' + (typeof professionCounts[group.key] === 'number' ? fmt(professionCounts[group.key]) : '…') + '</small></button>'; }).join('') +
      '</div></section>';
    var rolesMarkup = '<section class="vx-block vx-available-roles" aria-labelledby="vx-available-roles-title">' + sectionHeading('vx-available-roles-title', 'Available vacancies') +
      '<div class="vx-feed"><div class="vx-list-slot" aria-live="polite" style="display:contents">' + (vacancyOverviewLoading ? '<div class="empty-state"><p>Loading matching vacancies…</p></div>' :
        list.length ? list.slice(0, 24).map(function (v) { return card(v, agencyOf(v)); }).join('') : '<div class="empty-state"><h3>No vacancies match yet</h3><p>Try widening your filters or choose another source above.</p></div>') + '</div></div></section>';
    html += sourcesMarkup + professionMarkup + rolesMarkup;
    el.innerHTML = '<div class="vx-block" style="display:contents">' + html + '</div>';
    var rc = $('allvacancies-result-count'); if (rc) rc.textContent = searching ? list.length + ' match' + (list.length === 1 ? '' : 'es') + ' in loaded vacancies' : Math.min(list.length, 24).toLocaleString() + ' vacancies shown';
  }

  /* ---------- folder post-processing (works after async page loads too) ---------- */
  var busy = false, raf = 0, obs;
  function post() {
    var list = $('allvacancies-list'); if (!list) return;
    busy = true; if (obs) obs.disconnect();
    try {
      var cards = Array.prototype.slice.call(list.querySelectorAll(':scope > .vx-card'));
      if (cards.length && window.allVacanciesFolder) {
        var loc = val('allvacancies-location').toLowerCase(), days = Number(val('vx-posted')) || (S.fresh ? 7 : 0), hidden = 0;
        cards.forEach(function (c) {
          var hide = false, id = c.dataset.vacancyId;
          if (days && Date.now() - Number(c.dataset.posted) > days * DAY) hide = true;
          if (S.salary && !Number(c.dataset.salary)) hide = true;
          if (loc && c.dataset.loc.indexOf(loc) < 0 && !(window.preciseLocationState && preciseLocationState.allvacancies && preciseLocationState.allvacancies.active)) hide = true;
          c.hidden = hide; if (hide) hidden++;
        });
        var by = { newest: function (a, b) { return b.dataset.posted - a.dataset.posted; }, title: function (a, b) { return a.dataset.title.localeCompare(b.dataset.title); }, salary: function (a, b) { return b.dataset.salary - a.dataset.salary || b.dataset.posted - a.dataset.posted; }, closing: function (a, b) { var x = Number(a.dataset.closing) || 9e15, y = Number(b.dataset.closing) || 9e15; return x - y; } }[S.sort];
        var anchor = list.querySelector(':scope > .vac-pagination');
        cards.sort(by).forEach(function (c) { list.insertBefore(c, anchor); });
        var n = $('vx-hidden-note'); if (n) n.textContent = hidden ? '· ' + hidden + ' hidden by filters' : '';
        if (hidden === cards.length) { if (!list.querySelector('.vx-none')) { var e = document.createElement('div'); e.className = 'empty-state vx-none'; e.innerHTML = '<h3>Nothing on this page matches</h3><p>Reset a filter or move to another page.</p>'; list.insertBefore(e, cards[0]); } }
        else { var old = list.querySelector('.vx-none'); if (old) old.remove(); }
      } else { var nn = $('vx-hidden-note'); if (nn) nn.textContent = ''; }
    } finally { busy = false; if (obs && list) obs.observe(list, { childList: true }); }
  }
  function schedulePost() { if (busy) return; cancelAnimationFrame(raf); raf = requestAnimationFrame(post); }

  /* ---------- render entry ---------- */
  function render() {
    if (window.allVacanciesFolder) { if (typeof baseRender === 'function') baseRender(); }
    else { if (typeof updateVacanciesBackButton === 'function') updateVacanciesBackButton(); renderOverview(); }
    syncUI(); post();
  }
  window.renderAllVacanciesList = render;
  window.clearVacancyFilters = function () {
    ['allvacancies-search', 'allvacancies-location', 'allvacancies-industry', 'allvacancies-remote', 'allvacancies-exp', 'vx-posted'].forEach(function (id) { var el = $(id); if (el) el.value = ''; });
    S.fresh = S.salary = false; S.sort = 'newest'; vacancyOverviewFilter = 'all'; vacancyOverviewExtraRows = []; render();
  };
  window.setVacancySort = function (v) { S.sort = v || 'newest'; render(); };

  document.addEventListener('DOMContentLoaded', function () {
    var screen = $('screen-allvacancies'); if (!screen) return;
    var t; var debounced = function () { clearTimeout(t); t = setTimeout(render, 280); };
    ['allvacancies-search', 'allvacancies-location'].forEach(function (id) {
      var el = $(id); if (!el) return;
      el.addEventListener('input', debounced);
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); el.blur(); clearTimeout(t); render(); } });
    });
    ['allvacancies-industry', 'allvacancies-remote', 'allvacancies-exp', 'vx-posted', 'allvacancies-sort'].forEach(function (id) {
      var el = $(id); if (el) el.addEventListener('change', function () { if (id === 'allvacancies-sort') S.sort = el.value; render(); });
    });
    var list = $('allvacancies-list');
    if (list && 'MutationObserver' in window) { obs = new MutationObserver(schedulePost); obs.observe(list, { childList: true }); }
    screen.addEventListener('click', function (e) {
      var b = e.target.closest('button,a'); if (!b) return;
      if (b.classList.contains('vx-head')) { var c = b.closest('.vac-card'); b.setAttribute('aria-expanded', c && c.classList.contains('open') ? 'true' : 'false'); return; }
      if (b.id === 'vx-filter-toggle') { var p = $('vx-filters'), o = p.hidden; p.hidden = !o; b.setAttribute('aria-expanded', o); return; }
      if (b.id === 'vacancy-clear-filters') return window.clearVacancyFilters();
      if (b.dataset.clear) { clearOne(b.dataset.clear); return render(); }
      if (b.dataset.open) { return openVacancyFolder(b.dataset.open); }
      var k = b.dataset.vx; if (!k) return;
      if (k === 'near') return usePreciseLocation('allvacancies');
      if (k === 'remote') { var r = $('allvacancies-remote'); r.value = r.value === 'remote' ? '' : 'remote'; return render(); }
      S[k] = !S[k]; render();
    });
    syncUI();
  });
})();
