import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const active = readFileSync(new URL('../app-vacancy-v2.js', import.meta.url), 'utf8');
const legacy = readFileSync(new URL('../app-ui.js', import.meta.url), 'utf8');
const styles = readFileSync(new URL('../vacancy-v2.css', import.meta.url), 'utf8');

test('active vacancy overview uses one shared sentence-case section heading renderer', () => {
  assert.match(active, /function sectionHeading\(id, label\)/);
  for (const [id, label] of [
    ['vx-sources-title', 'Browse by source'],
    ['vx-professions-title', 'Browse by profession'],
    ['vx-available-roles-title', 'Available vacancies']
  ]) {
    assert.ok(active.includes(`sectionHeading('${id}', '${label}')`), `${label} should use the shared heading renderer`);
  }
  assert.doesNotMatch(active, /<h2 class="sr-only" id="vx-(sources|available-roles)-title"/);
  assert.match(styles, /#screen-allvacancies \.vx-section-heading h2\{[^}]*font-size:14px[^}]*font-weight:750/);
});

test('vacancy source labels use the same sentence case in both render paths', () => {
  for (const label of [
    'General vacancies',
    'Agency vacancies',
    'Retail vacancies',
    'Himalayas remote jobs',
    'Adzuna vacancies',
    'Bizcommunity jobs',
    'Remote jobs',
    'ATS jobs'
  ]) {
    assert.ok(active.includes(`'${label}'`), `active renderer should use ${label}`);
    assert.ok(legacy.includes(`label:'${label}'`), `legacy renderer should use ${label}`);
  }
  assert.match(legacy, /Browse by profession/);
  assert.match(legacy, /Browse vacancies/);
});
