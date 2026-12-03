// Regression guard for removing the dedicated featured-vacancy sections and
// their redundant live query from the public app.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (rel) => fs.readFileSync(new URL(rel, import.meta.url), 'utf8');
const appDataSrc = read('../app-data.js');
const cardsSrc = read('../app-cards.js');
const appCoreSrc = read('../app-core.js');
const uiSrc = read('../app-ui.js');
const alertsSrc = read('../app-alerts.js');
const vacancyCss = read('../vacancy-v2.css');
const sharedCss = read('../styles.css');
const vacancyRendererSrc = read('../app-vacancy-v2.js');
const indexSrc = read('../index.html');

function functionBody(src, name) {
  const start = src.indexOf('function ' + name + '(');
  if (start < 0) return '';
  let depth = 0;
  for (let j = src.indexOf('{', start); j < src.length; j++) {
    if (src[j] === '{') depth++;
    else if (src[j] === '}') {
      depth--;
      if (depth === 0) return src.slice(start, j + 1);
    }
  }
  return '';
}

test('dedicated featured-vacancy sections and their extra startup query are removed', () => {
  const home = functionBody(uiSrc, 'renderHomeFeed');
  assert.ok(home, 'the home vacancy renderer must remain present');
  assert.doesNotMatch(home, /Featured vacancies|featuredMarkup|homeVacancyIsFeatured/);
  assert.match(home, /target\.innerHTML = '[\s\S]*homeVacancySourceMarkup\(\) \+\s*homeWeeklyTopJobsMarkup\(\) \+\s*'<section class="home-jobs-section"/);
  assert.match(home, /var rows = matchingRows;/, 'featured listings remain eligible for normal retail-first role ordering');
  assert.match(home, /homeAvailableRolesMarkup\(rows\)/);

  assert.doesNotMatch(uiSrc, /career-featured-section|featured-vacancies-(?:heading|controls|rail|empty)|wireFeaturedRailGestures/);
  assert.doesNotMatch(sharedCss, /featured-vacancies-(?:heading|controls|rail|empty)/);
  assert.doesNotMatch(appDataSrc, /loadFeaturedVacancies|featuredVacanciesCache|featured_vacancies/);
  assert.doesNotMatch(appCoreSrc, /featuredVacanciesCache/);
});

test('vacancy overview shows all seven public source cards before retail-prioritized roles', () => {
  const summaryStart = vacancyRendererSrc.indexOf('function sourceSummary()');
  const summaryEnd = vacancyRendererSrc.indexOf('function renderOverview()', summaryStart);
  const summary = vacancyRendererSrc.slice(summaryStart, summaryEnd);
  const orderMatch = summary.match(/order: \[([^\]]+)\]/);
  assert.ok(orderMatch, 'the shared source summary must define the source order');
  assert.equal(orderMatch[1].split(',').length, 7, 'the overview must offer exactly seven sources after retiring General');
  assert.doesNotMatch(orderMatch[1], /'general'/, 'the retired General source card must not be visible');
  assert.match(orderMatch[1], /'ats'/, 'the overview must include an ATS source card');

  const start = vacancyRendererSrc.indexOf('function renderOverview()');
  const end = vacancyRendererSrc.indexOf('/* ---------- folder post-processing', start);
  const overview = vacancyRendererSrc.slice(start, end);
  const sourcesAt = overview.indexOf('vx-source-section');
  const professionsAt = overview.indexOf('vx-profession-section');
  const rolesAt = overview.indexOf('vx-available-roles');
  assert.ok(rolesAt > professionsAt && professionsAt > sourcesAt, 'the overview must contain source, profession, and vacancy sections in order');
  assert.match(overview, /html \+= sourcesMarkup \+ professionMarkup \+ rolesMarkup;/, 'source and profession groups must render before available vacancies');
  assert.match(overview, /window\.ensureRetailPriorityVacancies\(\)/, 'the overview must load retail rows for prioritization');
  assert.match(overview, /isRetailPriorityVacancy/, 'retail roles must be sorted ahead of other roles');
  assert.match(vacancyRendererSrc, /window\.retailPriorityPreviewRows/);
  assert.match(overview, /Browse by source/);
  assert.match(overview, /Browse by profession/);
  assert.match(overview, /Available vacancies/);
  assert.match(overview, /list\.slice\(0, 24\)\.map\(function \(v\) \{ return card\(v, agencyOf\(v\)\); \}\)/, 'available vacancy cards must remain visible in the first overview section');
  assert.doesNotMatch(overview, /Featured vacancies|vx-rail/, 'the vacancy overview must not render a featured rail');

  assert.match(vacancyCss, /\.vx-src-row\{display:flex/, 'source shortcuts must be a single compact row');
  assert.match(vacancyCss, /\.vx-src\{flex:0 0 auto;display:inline-flex;align-items:center/, 'source shortcuts must be compact chips');
  assert.doesNotMatch(vacancyRendererSrc, /class="vx-preview"|class="vx-inline-apply"|Popular categories/, 'cards stay minimal and the overview has no categories block');
  assert.match(sharedCss, /#screen-allagencies #allagencies-list \.hub-summary/, 'agency typography and spacing should be scoped to the agency directory');
  assert.match(indexSrc, /styles\.css\?v=[^"]+/, 'the shared stylesheet cache key must be refreshed');
  assert.match(indexSrc, /vacancy-v2\.css\?v=vx-section-style-1/, 'the vacancy stylesheet cache key must be refreshed');
  assert.match(indexSrc, /app-vacancy-v2\.js\?v=vx-section-style-1/, 'the vacancy renderer cache key must be refreshed');
  assert.match(indexSrc, /app-alerts\.js\?v=al-8/, 'the saved-search and application-confirmation script cache key must be refreshed');
  assert.match(vacancyCss, /\.vx-head\{flex:1 1 auto;min-width:0;min-height:0;height:auto/, 'vacancy rows should size to their content rather than reserve a tall blank area');
  assert.match(vacancyCss, /\.vx-card-meta\{display:flex;flex-wrap:wrap/, 'vacancy metadata should scan as a compact inline row');
  assert.doesNotMatch(vacancyCss, /all:unset/, 'cards must not reset all properties');
});

test('Home does not render a retired daily featured vacancy poster', () => {
  assert.doesNotMatch(uiSrc, /getDailyFeaturedVacancy|renderHomeFeaturedVacancy|home-featured-poster-slot/);
  assert.doesNotMatch(cardsSrc, /renderHomeFeaturedVacancy/);
  assert.doesNotMatch(indexSrc, /home-featured-poster-slot|home-featured-vacancy/);
  assert.doesNotMatch(sharedCss, /home-featured-vacancy|hf-vacancy-apply/);
});

test('all vacancy filters are wired to the overview and folder render paths', () => {
  for (const id of ['allvacancies-search', 'allvacancies-location', 'allvacancies-industry', 'allvacancies-remote', 'allvacancies-exp', 'vx-posted', 'allvacancies-sort', 'vx-filter-toggle', 'vacancy-clear-filters']) {
    assert.match(indexSrc, new RegExp('id="' + id + '"'), id + ' control must exist');
  }
  for (const chip of ['fresh', 'remote', 'salary', 'near']) {
    assert.match(indexSrc, new RegExp('data-vx="' + chip + '"'), chip + ' quick filter must exist');
  }
  assert.match(vacancyRendererSrc, /function matchesWorkMode\(/);
  assert.match(vacancyRendererSrc, /function matchesExperience\(/);
  assert.match(vacancyRendererSrc, /function postedWithin\(/);
  assert.match(vacancyRendererSrc, /if \(S\.salary && !hasSalary\(v\)\)/);
  assert.match(vacancyRendererSrc, /S\.sort === 'closing'/);
  assert.match(uiSrc, /remote\|telecommute\|work\[ -\]\?from\[ -\]\?home/);
  assert.match(uiSrc, /expFilter === 'entry'/);
});

test('the saved-search CTA is the modern card, not a bare emoji button', () => {
  assert.match(alertsSrc, /className = 'sa-alert-cta'/, 'app-alerts.js must use the sa-alert-cta class');
  assert.match(alertsSrc, /list\.appendChild\(b\)/, 'the CTA must stay below the source-first overview');
  assert.match(alertsSrc, /sa-alert-cta-icon/, 'the CTA must render an icon badge');
  assert.match(alertsSrc, /sa-alert-cta-title[^]*Email me new jobs/, 'the CTA must render a titled label');
  assert.doesNotMatch(alertsSrc, /className = 'vx-more'/, 'the CTA must not reuse the plain load-more button class');
});

test('vacancy-v2.css styles the saved-search CTA for both themes', () => {
  assert.match(vacancyCss, /\.sa-alert-cta\{/);
  assert.match(vacancyCss, /\.sa-alert-cta-icon\{/);
  assert.match(vacancyCss, /\.sa-alert-cta:focus-visible/);
});


test('vacancy allocation matches registered employers conservatively before agencies', () => {
  const matcherStart = appDataSrc.indexOf('export function matchVacanciesToEmployers');
  const matcherEnd = appDataSrc.indexOf('export function matchVacanciesToAgencies', matcherStart);
  const matcher = appDataSrc.slice(matcherStart, matcherEnd);
  assert.ok(matcherStart >= 0 && matcherEnd > matcherStart, 'employer matcher must remain a named data-layer function');
  assert.match(matcher, /v\.employer_id/, 'explicit employer ownership must be preserved');
  assert.match(matcher, /v\.agency_id/, 'explicit agency ownership must be preserved');
  assert.match(matcher, /isDedicatedVacancySource\(v\.source_type\)/, 'dedicated feeds must not be reallocated');
  assert.match(matcher, /source_type.*ats|ats.*source_type/, 'ATS rows must remain in the ATS source folder');
  assert.match(matcher, /company\.indexOf\(x\.name\) === 0/, 'legal-suffix prefix matching must be supported');
  assert.match(appDataSrc, /matchVacanciesToEmployers\(results\[2\], results\[3\]\)/, 'employer matching must run before General filtering');
});
