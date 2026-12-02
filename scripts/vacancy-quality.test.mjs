import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateVacancyQuality, isVacancyQualityEligible } from '../vacancy-quality.mjs';

const detailedNotes = 'The successful candidate will manage daily retail investment research, prepare clear reports for client teams, analyse market data, meet agreed deadlines, collaborate with research analysts, and communicate findings. Applicants should have relevant experience, strong written communication skills, sound judgement, and the ability to work independently while meeting quality standards.';

const complete = {
  id: 'good-1', title: 'Research Analyst', company: 'Example Capital',
  location: 'Johannesburg, Gauteng', notes: detailedNotes,
  link: 'https://example.org/jobs/research-analyst', salary: '', hours: '', remote: null
};

test('complete vacancy with an application URL is publishable even without salary or closing date', () => {
  assert.equal(isVacancyQualityEligible(complete), true);
});

test('explicit remote location is valid when the location string is otherwise empty', () => {
  assert.equal(isVacancyQualityEligible({ ...complete, location: '', remote: 'Remote' }), true);
});

test('legacy ATS boolean remote flags are accepted, but decimal-string values remain invalid', () => {
  assert.equal(isVacancyQualityEligible({ ...complete, location: '', remote: 1 }), true);
  assert.equal(isVacancyQualityEligible({ ...complete, location: '', remote: '1' }), true);
  const malformed = evaluateVacancyQuality({ ...complete, remote: '1.0' });
  assert.ok(malformed.flags.includes('invalid_work_mode'));
});

test('agency-linked first-party vacancy may resolve employer identity through its recruiter', () => {
  const result = evaluateVacancyQuality({ ...complete, company: '', agency_id: 'named-agency-123', source_type: 'manager' });
  assert.equal(result.eligible, true);
});

test('screenshot-style Himalayas RSS record is held for corrupted and missing information', () => {
  const result = evaluateVacancyQuality({
    id: 'ats_himalayas-rss_bad', title: 'Retail Investment Research Specialist | Upto $200/hr',
    company: 'About the job Mercor connects elite creative and technical talent with leading AI research labs.',
    location: null,
    notes: 'About the job Mercor connects elite creative and technical talent with leading AI research labs.',
    link: 'https://himalayas.app/companies/mercor/jobs/retail-investment-research-specialist-upto-200-hr',
    salary: 'r', remote: '1.0', source_type: 'remote'
  });
  assert.equal(result.eligible, false);
  assert.ok(result.flags.includes('missing_or_invalid_employer'));
  assert.ok(result.flags.includes('employer_field_contains_description'));
  assert.ok(result.flags.includes('missing_location'));
  assert.ok(result.flags.includes('invalid_work_mode'));
  assert.ok(result.flags.includes('missing_or_insufficient_role_details'));
  assert.ok(result.flags.includes('invalid_salary'));
});

test('missing title, employer, location, role details, and application route are all flagged', () => {
  const result = evaluateVacancyQuality({ title: 'Job', company: '', location: '', notes: '', link: '' });
  assert.equal(result.eligible, false);
  for (const reason of ['missing_or_invalid_title', 'missing_or_invalid_employer', 'missing_location', 'missing_or_insufficient_role_details', 'missing_application_route']) {
    assert.ok(result.flags.includes(reason), reason);
  }
});

test('malformed work and employment metadata are held, while ordinary blank optional fields pass', () => {
  const result = evaluateVacancyQuality({ ...complete, work_schedule: '1.0', contract_type: 'r' });
  assert.ok(result.flags.includes('invalid_work_schedule'));
  assert.ok(result.flags.includes('invalid_contract_type'));
  assert.equal(isVacancyQualityEligible({ ...complete, salary: '', hours: '', work_schedule: '', contract_type: '' }), true);
});

test('invalid application destinations do not count as an application route', () => {
  const result = evaluateVacancyQuality({ ...complete, link: 'javascript:alert(1)', email: '', phone: '' });
  assert.ok(result.flags.includes('missing_application_route'));
});

test('a named recruiter agency supplies identity when an internal manager leaves company blank', () => {
  assert.equal(isVacancyQualityEligible({
    ...complete, company: '', agency_id: '6db348fd-def9-438a-b04f-6d7354ebc00a',
    title: 'Administrative Manager', source_type: 'manager'
  }), true);
});
