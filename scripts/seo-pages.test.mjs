import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const generator = readFileSync(new URL('../generate-pages.js', import.meta.url), 'utf8');
const publicAds = readFileSync(new URL('../public-ads.js', import.meta.url), 'utf8');
const homepage = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const advertisePage = readFileSync(new URL('../advertise/index.html', import.meta.url), 'utf8');
const cards = readFileSync(new URL('../app-cards.js', import.meta.url), 'utf8');
const appData = readFileSync(new URL('../app-data.js', import.meta.url), 'utf8');
const appSheets = readFileSync(new URL('../app-sheets.js', import.meta.url), 'utf8');
const privacy = readFileSync(new URL('../privacy/index.html', import.meta.url), 'utf8');
const certificateViewer = readFileSync(new URL('../popia-certificate/index.html', import.meta.url), 'utf8');
const legacyPrivacy = readFileSync(new URL('../privacy.html', import.meta.url), 'utf8');
const faq = readFileSync(new URL('../faq/index.html', import.meta.url), 'utf8');
const terms = readFileSync(new URL('../terms/index.html', import.meta.url), 'utf8');
const rights = readFileSync(new URL('../know-your-rights/index.html', import.meta.url), 'utf8');
const content = readFileSync(new URL('../content.js', import.meta.url), 'utf8');
const contentManager = readFileSync(new URL('../content-manager.js', import.meta.url), 'utf8');
const appForms = readFileSync(new URL('../app-forms.js', import.meta.url), 'utf8');
const appUi = readFileSync(new URL('../app-ui.js', import.meta.url), 'utf8');
const appCore = readFileSync(new URL('../app-core.js', import.meta.url), 'utf8');
const appManagerEmployer = readFileSync(new URL('../app-manager-employer.js', import.meta.url), 'utf8');
const styles = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const staticPagesCss = readFileSync(new URL('../static-pages.css', import.meta.url), 'utf8');
const pages = ['careers', 'apply', 'contact', 'register', 'candidates', 'about'];

test('main app and advertising form have separate directory entry points', () => {
  assert.match(homepage, /<title>SA Recruiters/);
  assert.match(homepage, /app\.bundle\.min\.js/);
  assert.doesNotMatch(homepage, /id="adForm"/);
  assert.match(advertisePage, /rel="canonical" href="https:\/\/sa-recruiters\.co\.za\/advertise\/"/);
  assert.match(advertisePage, /id="adForm"/);
  assert.doesNotMatch(advertisePage, /app\.bundle\.min\.js/);
});

test('Pages generation uses committed public data and does not scan Supabase on deploy', () => {
  assert.match(generator, /function fetchAll\(\)/);
  assert.match(generator, /path\.join\(dataDir, 'startup\.json'\)/);
  assert.match(generator, /path\.join\(dataDir, 'vacancy-notes\.json'\)/);
  assert.match(generator, /notes\[String\(vacancy\.id\)\]/);
  assert.doesNotMatch(generator, /supabase\.from\(/, 'deploy builds must not read public tables through PostgREST');
  assert.doesNotMatch(generator, /api\/posters/, 'CV pictures are in-app only and must not be pulled into static pages');
});

test('public SEO pages expose managed sponsored ad slots', () => {
  assert.match(generator, /function publicAdSlot\(slot\)/);
  assert.match(generator, /publicAdSlot\('top'\)/);
  assert.match(generator, /publicAdSlot\('middle'\)/);
  assert.match(generator, /publicAdSlot\('bottom'\)/);
  assert.match(generator, /public-ads\.js\?v=\$\{DEPLOY_VERSION\}/);
  assert.match(publicAds, /\/api\/house-ads/);
  assert.match(publicAds, /\/api\/house-ads\/event/);
  assert.doesNotMatch(publicAds, /supabase\.co/);
  assert.match(publicAds, /rel=\"sponsored noopener noreferrer\"/);
  assert.match(generator, /function buildLocationHubPage/);
  assert.match(generator, /LOCATION_HUBS\.forEach/);
  assert.match(generator, /return pageShell\(\{ title, description, canonical, bodyHtml: body, jsonLd, hero, active: 'careers' \}\)/);
});
test('generator defines stable crawlable landing pages', () => {
  for (const slug of pages) {
    assert.match(generator, new RegExp(`slug: '${slug}'`));
    assert.match(generator, new RegExp(`\\$\\{SITE_URL\\}/\\$\\{page\\.slug\\}/`));
  }
  assert.match(generator, /SEO_LANDING_PAGES\.forEach/);
  assert.match(generator, /sitemapUrls\.push\(`\$\{SITE_URL\}\/\$\{page\.slug\}\/`\)/);
});

test('static shell exposes the same primary navigation on every generated page', () => {
  for (const slug of pages) {
    assert.match(generator, new RegExp(`href="/${slug}/"`));
  }
  assert.match(generator, /class="sp-nav"/);
  assert.match(generator, /class="sp-footer-links"/);
});

test('vacancy cards expose a local open and close toggle', () => {
  assert.match(cards, /aria-expanded=\"false\" aria-controls=\"vd-' \+ key/);
  assert.match(cards, /c\.setAttribute\('aria-expanded', opening \? 'true' : 'false'\)/);
  assert.match(cards, /window\.closeVac = function\(target\)/);
  assert.match(cards, /scrollIntoView\(\{ block: 'nearest'/);
});
test('vacancy overview uses consistent sentence-case source labels', () => {
  for (const source of ['General vacancies', 'Agency vacancies', 'Retail vacancies', 'Himalayas remote jobs', 'Adzuna vacancies', 'Bizcommunity jobs']) {
    assert.match(appUi, new RegExp(source.replace(/[&]/g, '&amp;')));
  }
  assert.match(appUi, /career-source-grid/);
  assert.doesNotMatch(appUi, /career-featured-section|featured-vacancies-rail/);
  assert.match(appUi, /career-recent-section/);
  assert.match(appUi, /setVacancyOverviewSource/);
  assert.match(appUi, /vacancyMatchesOverviewSource/);
  assert.doesNotMatch(appUi, /vacancy-source-rail/);
  assert.match(appUi, /sourceCards = \[/);
  // Remote jobs is pinned first; every other tile is ordered by live count.
  assert.match(appUi, /sourceCards\.sort\(function\(a, b\) \{[\s\S]*?a\.type === 'remotive'\) return -1;[\s\S]*?\(Number\(b\.count\) \|\| 0\) - \(Number\(a\.count\) \|\| 0\);[\s\S]*?\}\)/);
  assert.doesNotMatch(appUi, /vacancy-group-grid/);
});
test('vacancy overview filters are wired to live recent listings', () => {
  assert.match(appUi, /setVacancyOverviewFilter/);
  for (const filter of ['All Roles', 'Private Sector', 'Remote']) {
    assert.match(appUi, new RegExp(filter));
  }
  assert.match(appUi, /vacancyMatchesOverviewFilter/);
  assert.match(appUi, /career-recent-results/);
  assert.match(appUi, /vacancyOverviewExtraRows/);
  assert.match(appUi, /remote\|work\[ -\]\?from\[ -\]\?home\|telecommute/);
  assert.match(appUi, /if \(vacancyOverviewFilter === 'remote'\)/);
  assert.doesNotMatch(appUi, /career-category-section/);
  assert.doesNotMatch(cards, /vac-featured-icon/);
});
test('live count loading rerenders the active vacancy category rail', () => {
  assert.match(appData, /activeVacancyScreen = document\.getElementById\('screen-allvacancies'\)/);
  assert.match(appData, /activeVacancyScreen\.classList\.contains\('active'\)[\s\S]*?window\.renderAllVacanciesList\(\)/);
});
test('the dedicated featured-vacancy carousel is removed', () => {
  assert.doesNotMatch(appUi, /featured-vacancies-rail|scrollFeaturedVacancies/);
  assert.doesNotMatch(styles, /featured-vacancies-rail/);
});
test('homepage exposes normal anchor links for Google discovery', () => {
  for (const slug of pages) {
    assert.match(homepage, new RegExp(`href="${slug}/"`));
  }
  assert.match(homepage, /class="seo-site-footer"/);
  assert.match(homepage, /rel="canonical" href="https:\/\/sa-recruiters\.co\.za\/"/);
  assert.match(homepage, /application\/ld\+json/);
  assert.match(homepage, /"@type": "Organization"/);
  assert.match(homepage, /<h1 class="sr-only">South African recruitment agencies and job vacancies<\/h1>/);
  assert.ok(homepage.indexOf('<footer class="seo-site-footer"') < homepage.indexOf('</body>'));
});

test('Google sign-in and Profile Terms links use the current legal pages', () => {
  assert.doesNotMatch(homepage, /docs\/SA-Recruiters-Terms-and-Conditions\.pdf/);
  assert.match(homepage, /window\.open\('terms\/',\s*'_blank',\s*'noopener'\)/);
  assert.match(homepage, /window\.open\('privacy\/',\s*'_blank',\s*'noopener'\)/);
  assert.match(homepage, /Read the current platform terms/);
});

test('landing pages link into existing vacancy and employer journeys', () => {
  assert.match(generator, /\/post-a-job\//);
  assert.match(generator, /\/browse\/category\/remote\//);
  assert.match(generator, /\/browse\/category\/government\//);
  assert.match(generator, /\/browse\/category\/internship\//);
});
test('public category vacancy entries link to generated vacancy pages', () => {
  assert.match(generator, /buildCategoryHubPage\(\{ category, vacancies, vacancySlugById \}\)/);
  assert.match(generator, /<a href="\/vacancy\/\$\{slug\}\/">/);
  assert.match(generator, /url: `\$\{SITE_URL\}\/vacancy\/\$\{vacancySlugById/);
});

test('generated listing output treats database values as untrusted', () => {
  assert.match(generator, /serializeJsonLd/);
  assert.match(generator, /replace\(\/<\//);
  assert.match(generator, /safeHttpUrl\(vacancy\.link\)/);
  assert.match(generator, /applicantLocationRequirements/);
});

test('generated vacancy pages provide complete JobPosting metadata', () => {
  assert.match(generator, /buildJobDescriptionHtml/);
  assert.match(generator, /dateModified: vacancy\.updated_at \|\| vacancy\.created_at/);
  assert.match(generator, /directApply: Boolean/);
  assert.match(generator, /hiringOrganization/);
  assert.match(generator, /meta name="robots" content="index,follow,max-image-preview:large"/);
  assert.match(generator, /View agency profile/);
});

test('JobPosting schema supplies validThrough and addressLocality fallbacks', () => {
  assert.match(generator, /SCHEMA_MAX_AGE_DAYS/);
  assert.match(generator, /created\.setUTCDate\(created\.getUTCDate\(\) \+ days\)/);
  assert.match(generator, /addressLocality: inferAddressLocality\(vacancy\.location\)/);
  assert.match(generator, /return 'South Africa';/);
});

test('homepage search debounces keystroke renders', () => {
  assert.match(homepage, /oninput="scheduleCachedSearch\(\)"/);
  assert.match(cards, /function scheduleCachedSearch\(\)/);
  assert.match(cards, /setTimeout\(function\(\)/);
  assert.match(cards, /filterAndRenderCached\(\);/);
});

test('About page contains original SA Recruiters information sections', () => {
  assert.match(generator, /A better way to start your job search/);
  assert.match(generator, /For employers and hiring teams/);
  assert.match(generator, /For candidates/);
  assert.match(generator, /Quality, clarity and responsible browsing/);
  assert.match(generator, /page\.about \? 'AboutPage' : 'WebPage'/);
  assert.match(generator, /class="about-section"/);
});

test('privacy policy matches the guest app and current data providers', () => {
  assert.match(privacy, /you can browse public listings as a guest/i);
  assert.match(privacy, /IndexedDB/);
  assert.match(privacy, /Google sign-in/);
  assert.match(privacy, /CV Box/);
  assert.match(privacy, /Cloudflare/);
  assert.match(privacy, /BigDataCloud/);
  assert.match(privacy, /Resend/);
  assert.match(privacy, /Community posts, comments and reports/);
  assert.match(privacy, /pseudonymous, not untraceable/);
  assert.match(privacy, /Ask us to access, correct or delete/i);
  assert.match(privacy, /Last updated: 16 November 2026/);
  assert.match(privacy, /canonical.*privacy\//i);
  assert.match(legacyPrivacy, /location\.replace\('\/privacy\/'\)/);
  assert.match(homepage, /href="\/privacy\/"[^>]*>Privacy Policy/);
  assert.doesNotMatch(homepage, /href="privacy\.html"/);
});

test('POPIA certificate links use a mobile-friendly viewer with a PDF fallback', () => {
  assert.match(homepage, /\/popia-certificate\//);
  assert.doesNotMatch(homepage, /window\.open\(['"]\/popia-certificate\//);
  assert.doesNotMatch(homepage, /href="\/popia-certificate\/"[^>]*target="_blank"/);
  assert.match(privacy, /href="\/popia-certificate\//);
  assert.match(certificateViewer, /information-regulator-certificate-preview\.webp/);
  assert.match(certificateViewer, /SA-Recruiters-Information-Officer-Registration-Certificate\.pdf/);
  assert.match(certificateViewer, /href="#certificate-preview">View original certificate/);
  assert.match(certificateViewer, /Download original PDF/);
  assert.match(certificateViewer, /id="certificate-preview"/);
  assert.doesNotMatch(certificateViewer, /<iframe/);
});

test('FAQ and privacy are crawlable HTML routes', () => {
  assert.match(faq, /<h1>Frequently Asked Questions<\/h1>/);
  assert.match(faq, /Does the app work offline\?/);
  assert.match(faq, /href="\/privacy\/"/);
  assert.match(generator, /SITE_URL}\/privacy\//);
  assert.match(generator, /SITE_URL}\/faq\//);
});

test('Know Your Rights is a crawlable HTML resource page', () => {
  assert.match(rights, /<h1>Know Your Rights<\/h1>/);
  assert.match(rights, /Basic Conditions of Employment Act/);
  assert.match(rights, /Unemployment Insurance Fund/);
  assert.match(rights, /CCMA/);
  assert.match(homepage, /window.open\('\/know-your-rights\/',?'_blank',?'noopener'\)/);
  assert.match(generator, /SITE_URL}\/know-your-rights\//);
});

test('Terms page shares the standard legal-page visual system', () => {
  assert.match(terms, /<h1>Terms and Conditions<\/h1>/);
  assert.match(terms, /background:#ffffff/);
  assert.match(terms, /canonical.*terms\//i);
  assert.match(terms, /href="\/privacy\/">Privacy Policy/);
});

test('public listings, contact pages, terms, and privacy stay white and preserve logo colors', () => {
  assert.match(staticPagesCss, /color-scheme:light/);
  assert.match(staticPagesCss, /--bg:#fff/);
  assert.match(staticPagesCss, /--mono-photo-filter:none/);
  assert.match(staticPagesCss, /\.sp-hero,\.hero\{background:#fff/);
  assert.match(staticPagesCss, /\.sp-footer\{background:#fff/);
  assert.doesNotMatch(staticPagesCss, /grayscale\(1\)/);
  assert.match(generator, /icons\/sa-recruiters-icon-color\.png/);
  assert.match(generator, /theme-color" content="#ffffff"/);
  assert.match(generator, /color-scheme" content="light"/);
  for (const doc of [terms, privacy, faq, rights]) {
    assert.match(doc, /html body\{background:#fff!important/);
    assert.match(doc, /legal-light-surface/);
    assert.match(doc, /color-scheme:light/);
    assert.match(doc, /icons\/sa-recruiters-icon-color\.png/);
    assert.match(doc, /class="back legal-brand"/);
    assert.doesNotMatch(doc, /grayscale\(1\)/);
    assert.doesNotMatch(doc, /@media\s*\(prefers-color-scheme:dark\)\s*\{\s*:root\{\s*--pbg:#000/);
  }
});

test('FAQ gives original safety, offline, CV Box and privacy guidance', () => {
  assert.match(content, /South African recruitment directory and jobs platform/);
  assert.match(content, /never pay someone just to apply/);
  assert.match(content, /Offline mode cannot fetch new vacancies/);
  assert.match(content, /What is the CV Box\?/);
  assert.match(content, /Privacy Policy/);
  assert.match(contentManager, /official-faq-v2/);
  assert.match(contentManager, /store\.faq = JSON\.parse/);
});

test('Learning Hub includes the official gov.za job-search guide', () => {
  assert.match(content, /lh-govza-finding-job/);
  assert.match(content, /https:\/\/www\.gov\.za\/issues\/finding-job-0/);
  assert.match(contentManager, /official-learning-hub-v1/);
  assert.match(contentManager, /store\['learning-hub'\] = learningArticles/);
});

test('app accent tokens follow the monochrome brand theme', () => {
  assert.match(styles, /--brand-blue:\s*var\(--m-ink\)/);
  assert.match(styles, /--brand-green:\s*var\(--m-ink\)/);
  assert.match(styles, /--brand-red:\s*var\(--m-ink\)/);
  assert.match(styles, /--brand-gold:\s*var\(--m-ink\)/);
  assert.match(styles, /--accent:\s*var\(--brand-blue\)/);
  assert.match(styles, /--success:\s*var\(--brand-green\)/);
  assert.match(styles, /--danger:\s*var\(--brand-red\)/);
});

test('public directory sections expose stable share links and deep-link routing', () => {
  for (const section of ['vacancies', 'agencies', 'candidates', 'scam-check', 'employers']) {
    assert.match(appUi, new RegExp(section));
  }
  assert.match(appUi, /getSectionLink/);
  assert.match(appUi, /shareSectionLink/);
  assert.match(appUi, /section=' \+ encodeURIComponent\(key\)/);
  assert.match(appUi, /openDeepLinkedSection/);
  assert.match(appUi, /window\.__saRestoredScreen = screenBySection\[section\]/);
  assert.match(appUi, /screenBySection = \{/);
  assert.match(appManagerEmployer, /setTimeout\(openDeepLinkedSection, 120\)/);
  for (const section of ['vacancies', 'agencies', 'candidates', 'scam-check', 'employers']) {
    assert.ok(homepage.includes(`shareSectionLink('${section}')`), `missing ${section} share control`);
  }
});

test('candidate share copy promotes joining the CV Box', () => {
  assert.match(appUi, /shareLabel = section === 'candidates' \? 'Upload to the CV Box'/);
  assert.match(appUi, /section === 'talent-pool'/);
  assert.match(appUi, /shareKey: 'candidates'/);
});

test('Menu exposes an About action outside the bottom navigation', () => {
  assert.doesNotMatch(homepage, /navbtn-about/);
  assert.match(homepage, /class="pgroup-label">Resources<\/div>[\s\S]*About SA Recruiters/);
  assert.match(homepage, /window\.open\('about\/',?'_blank',?'noopener'\)/);
  assert.match(homepage, />About SA Recruiters<span class="mi-sub">/);
});

test('Interview Tips includes the supplied YouTube video for listening', () => {
  assert.match(content, /id: 'iv-video-job-questions'/);
  assert.match(content, /youtube-nocookie\.com\/embed\/XShx_KTJSB8/);
  assert.match(content, /https:\/\/youtu\.be\/XShx_KTJSB8/);
  assert.match(content, /allowfullscreen/);
  assert.match(contentManager, /official-interview-video-v1/);
  assert.match(contentManager, /iv-video-job-questions/);
});

test('CV preparation includes the supplied first-CV video', () => {
  assert.match(content, /id: 'cv-video-first-cv'/);
  assert.match(content, /youtube-nocookie\.com\/embed\/JmWohrRhh-8/);
  assert.match(content, /https:\/\/youtu\.be\/JmWohrRhh-8/);
  assert.match(content, /How to Write Your First CV/);
  assert.match(contentManager, /official-cv-video-v1/);
  assert.match(contentManager, /cv-video-first-cv/);
});

test('vacancy statistic uses the shared startup count path', () => {
  assert.doesNotMatch(appData, /fetchLiveVacancyTotal/);
  assert.doesNotMatch(appData, /loadGateStats\(\);/);
  assert.match(appData, /cachedVacancyTotal/);
  assert.match(appData, /vacancyTotal:/);
});

test('offline launch bypasses network-only startup work', () => {
  assert.match(appData, /if \(navigator\.onLine === false\)/);
  assert.doesNotMatch(homepage, /<script\b[^>]*src="https:\/\/challenges\.cloudflare\.com\/turnstile/);
  assert.match(appSheets, /export function loadTurnstile\(\)/);
  assert.match(appSheets, /script\.src = 'https:\/\/challenges\.cloudflare\.com\/turnstile\/v0\/api\.js/);
});

test('CV Builder offers selectable templates without regenerating the CV', () => {
  for (const template of ['ats', 'modern', 'graduate', 'trade', 'executive']) {
    assert.match(homepage, new RegExp(`value="${template}"`));
    assert.match(appForms, new RegExp(`${template}: true`));
    assert.match(styles, template === 'ats' ? /\.cvb-preview/ : new RegExp(`cvb-template-${template}`));
  }
  assert.match(homepage, /cvBuilderTemplateChanged/);
  assert.match(appForms, /renderCvBuilderResult\(window\.__cvBuilderLast\)/);
  assert.match(appForms, /template: normaliseCvTemplate/);
  assert.match(appForms, /provider: 'gemini'/);
});

// ---- full-coverage indexing: companies, directories, CV submission, images ----
const robots = readFileSync(new URL('../robots.txt', import.meta.url), 'utf8');
const deployWorkflow = readFileSync(new URL('../.github/workflows/deploy-pages.yml', import.meta.url), 'utf8');

test('hiring companies get their own crawlable pages and directory', () => {
  assert.match(generator, /function buildCompanies\(/);
  assert.match(generator, /function buildCompanyPage\(/);
  assert.match(generator, /\$\{SITE_URL\}\/company\/\$\{company\.slug\}\//);
  assert.match(generator, /base: '\/companies'/);
  assert.match(generator, /'@type': 'Organization'/);
  // vacancy cards and vacancy pages link into the company page
  assert.match(generator, /\/company\/\$\{companyRef\.slug\}\//);
  assert.match(generator, /More jobs at/);
});

test('every vacancy and agency is reachable from a crawlable directory page', () => {
  assert.match(generator, /base: '\/vacancies'/);
  assert.match(generator, /base: '\/agencies'/);
  assert.doesNotMatch(generator, /base: '\/posters'/);
  assert.match(generator, /function pagerHtml\(/);
  assert.match(generator, /function writePaginated\(/);
  for (const slug of ['vacancies', 'agencies', 'companies', 'submit-cv']) {
    assert.match(generator, new RegExp(`href="/${slug}/"`));
    assert.ok(homepage.includes(`href="${slug}/"`), `homepage should link to ${slug}/`);
  }
  assert.ok(!homepage.includes('href="posters/"'));
});

test('every agency CV submission redirects to the CV Box upload form', () => {
  assert.match(generator, /function agencyCvMethods\(/);
  assert.match(generator, /function cvCardHtml\(/);
  assert.match(generator, /function buildSubmitCvPage\(/);
  assert.match(generator, /const CVBOX_SUBMIT_HREF = '\/\?section=candidates&cvbox=submit'/);
  // no direct-to-agency CV routes any more
  assert.doesNotMatch(generator, /Email your CV|WhatsApp your CV|Upload your CV online/);
  assert.doesNotMatch(generator, /Good day \$\{agency\.name\}/);
  assert.doesNotMatch(generator, /Apply by sending your CV to/);
  assert.match(generator, /Apply by submitting your CV through the CV Box/);
  // the app opens the upload form for ?cvbox=submit
  assert.match(homepage, /get\('cvbox'\) !== 'submit'/);
  assert.match(homepage, /openPoolRegisterSheet\(\)/);
});

test('candidate CVs and photos are never put on public static pages', () => {
  assert.doesNotMatch(generator, /cv-box|cv_box|\/api\/cv-box|candidates\b.*snapshot\./i);
  assert.match(generator, /never from candidate\/CV Box data/);
});

test('photos are crawlable: alt text, image sitemap and structured data', () => {
  assert.match(generator, /alt="\$\{escapeHtml\(name \? `\$\{name\} logo` : 'Logo'\)\}"/);
  assert.match(generator, /xmlns:image="http:\/\/www\.google\.com\/schemas\/sitemap-image\/1\.1"/);
  assert.match(generator, /<image:image><image:loc>/);
  assert.match(generator, /images: imagesOf\(agency\.photo\)/);
  assert.match(generator, /images: imagesOf\(vacancy\.company_photo\)/);
  assert.match(generator, /images: imagesOf\(company\.photo\)/);
  assert.match(generator, /'@type': 'EmploymentAgency'/);
  assert.match(generator, /'@type': 'BreadcrumbList'/);
  assert.match(generator, /og:image:alt/);
});

test('robots.txt keeps private token URLs out of search and allows image crawling', () => {
  assert.match(robots, /^Allow: \/$/m);
  for (const rule of ['/admin.html', '/*?manage=', '/*?manage_employer=', '/*?unsub_search=', '/*?unsubscribe=', '/*?cvPayment=']) {
    assert.ok(robots.includes(`Disallow: ${rule}`), `robots.txt should disallow ${rule}`);
  }
  assert.match(robots, /User-agent: Googlebot-Image\s+Allow: \//);
  assert.match(robots, /Sitemap: https:\/\/sa-recruiters\.co\.za\/sitemap\.xml/);
});

test('deploy workflow rebuilds when SEO-only files change', () => {
  assert.match(deployWorkflow, /"robots\.txt"/);
  assert.match(deployWorkflow, /"static-pages\.css"/);
});
