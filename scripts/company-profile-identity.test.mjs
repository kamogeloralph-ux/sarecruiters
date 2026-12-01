import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolveVacancyProfile } from '../app-company-identity.mjs';

const employerPhoto = 'https://media.example.test/employer.jpg';
const agencyPhoto = 'https://media.example.test/agency.webp';
const employers = [
  { id: 'employer-pnp', name: 'Pick n Pay', photo: 'https://media.example.test/pnp.jpg' },
  { id: 'employer-tfg', name: 'TFG (The Foschini Group)', photo: 'https://media.example.test/tfg.jpg' },
  { id: 'employer-cashbuild', name: 'Cashbuild', photo: 'https://media.example.test/cashbuild.jpg' },
  { id: 'employer-mrp', name: 'Mr Price Group', photo: employerPhoto }
];
const agencies = [
  { id: 'agency-hire-resolve-uuid', name: 'Hire Resolve', photo: agencyPhoto },
  { id: 'agency-network', name: 'Network Finance', photo: 'https://media.example.test/network.jpg' }
];

test('linked employer and agency IDs remain the authoritative photo source', () => {
  assert.equal(resolveVacancyProfile({ employer_id: 'employer-pnp', agency_id: 'general', company: 'Other' }, agencies, employers).photo, employers[0].photo);
  assert.equal(resolveVacancyProfile({ agency_id: 'agency-network', company: 'Unrelated' }, agencies, employers).photo, agencies[1].photo);
});

test('registered employer profiles resolve exact normalized names and curated aliases', () => {
  assert.equal(resolveVacancyProfile({ agency_id: 'general', company: 'Pick \'n Pay Holdings Ltd' }, agencies, employers).photo, employers[0].photo);
  assert.equal(resolveVacancyProfile({ agency_id: 'general', company: 'The Foschini Group' }, agencies, employers).photo, employers[1].photo);
  assert.equal(resolveVacancyProfile({ agency_id: 'general', company: 'TFG Limited' }, agencies, employers).photo, employers[1].photo);
  assert.equal(resolveVacancyProfile({ agency_id: 'general', company: 'Cashbuild Limited' }, agencies, employers).photo, employers[2].photo);
  assert.equal(resolveVacancyProfile({ agency_id: 'general', company: 'Mr Price' }, agencies, employers).photo, employers[3].photo);
});

test('Hire Resolve general Adzuna company-name rows use the existing agency profile photo', () => {
  const row = Object.freeze({ id: 'adzuna-123', company: 'Hire Resolve', agency_id: 'general', employer_id: null, company_photo: null, source_type: 'adzuna' });
  const match = resolveVacancyProfile(row, agencies, employers);
  assert.equal(match.photo, agencyPhoto);
  assert.equal(match.type, 'agency');
  assert.equal(row.agency_id, 'general');
  assert.equal(row.source_type, 'adzuna');
  assert.equal(row.employer_id, null);
});

test('Hire Resolve ATS feed slug and company title resolve visually without changing the slug', () => {
  const row = Object.freeze({ id: 'ats-123', company: 'Hire Resolve – Top Recruitment Agency', agency_id: 'hire-resolve-sa', employer_id: null, source_type: 'ats' });
  const match = resolveVacancyProfile(row, agencies, employers);
  assert.equal(match.photo, agencyPhoto);
  assert.equal(match.matchedBy, 'agency_slug');
  assert.equal(row.agency_id, 'hire-resolve-sa');
  assert.equal(row.source_type, 'ats');
});

test('an explicit vacancy company_photo remains the fallback for unmatched companies', () => {
  const explicitPhoto = 'https://media.example.test/explicit.png';
  const match = resolveVacancyProfile({ agency_id: 'general', company: 'Unknown Retailer', company_photo: explicitPhoto }, agencies, employers);
  assert.equal(match.photo, explicitPhoto);
  assert.equal(match.matchedBy, 'company_photo');
});

test('unmatched and ambiguous company names do not receive a guessed profile image', () => {
  assert.equal(resolveVacancyProfile({ agency_id: 'general', company: 'Some Other Network' }, agencies, employers), null);
  const duplicateAgencies = [
    { id: 'agency-one', name: 'Shared Name', photo: 'https://media.example.test/one.jpg' },
    { id: 'agency-two', name: 'Shared Name', photo: 'https://media.example.test/two.jpg' }
  ];
  assert.equal(resolveVacancyProfile({ agency_id: 'general', company: 'Shared Name' }, duplicateAgencies, []), null);
});

test('both legacy and active vacancy-card renderers use the shared photo resolver', () => {
  const cards = fs.readFileSync(new URL('../app-cards.js', import.meta.url), 'utf8');
  const active = fs.readFileSync(new URL('../app-vacancy-v2.js', import.meta.url), 'utf8');
  assert.match(cards, /resolveVacancyProfile/);
  assert.match(active, /window\.getVacancyBrandPhoto/);
});
