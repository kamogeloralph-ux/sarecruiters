import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyProfession, professionGroupByKey, PROFESSION_GROUPS } from '../profession-taxonomy.js';

test('profession taxonomy contains required groups', () => {
  assert.ok(PROFESSION_GROUPS.some((group) => group.key === 'drivers'));
  assert.ok(PROFESSION_GROUPS.some((group) => group.key === 'engineering'));
});

test('classifies representative title-first roles', () => {
  assert.equal(classifyProfession({ title: 'Code 10 Delivery Driver' }), 'drivers');
  assert.equal(classifyProfession({ title: 'Senior Mechanical Engineer' }), 'engineering');
  assert.equal(classifyProfession({ title: 'Full Stack Developer' }), 'information-technology');
  assert.equal(classifyProfession({ title: 'Registered Nurse' }), 'healthcare-social-services');
  assert.equal(classifyProfession({ title: 'Warehouse and Logistics Coordinator' }), 'logistics-supply-chain');
  assert.equal(classifyProfession({ title: 'Electrician' }), 'engineering');
});

test('uses structured metadata for generic titles and has an explicit fallback', () => {
  assert.equal(classifyProfession({ title: 'Specialist', industry: 'Accounting and Finance' }), 'accounting-finance');
  assert.equal(classifyProfession({ title: 'General Assistant', notes: 'Office administration and reception support' }), 'administration-office-support');
  assert.equal(classifyProfession({ title: 'Unspecified Opportunity' }), 'other');
  assert.equal(professionGroupByKey('missing').key, 'other');
});
