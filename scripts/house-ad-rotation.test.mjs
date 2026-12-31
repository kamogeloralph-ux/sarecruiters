import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { houseAdForRotationIndex, houseAdInlineSlotMarkup, houseAdSequenceIndex, nextHouseAdInRotation, orderHouseAdsForRotation } from '../house-ad-rotation.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

const sixAds = [6, 2, 5, 1, 4, 3].map((sort_order) => ({ id: `ad-${sort_order}`, sort_order }));

test('inline ad breaks occur only after each tenth content item and repeat by break index', () => {
  assert.equal(houseAdSequenceIndex(8), -1);
  assert.equal(houseAdSequenceIndex(9), 0);
  assert.equal(houseAdSequenceIndex(19), 1);
  assert.equal(houseAdSequenceIndex(59), 5);
  assert.equal(houseAdSequenceIndex(69), 6);
  assert.equal(houseAdInlineSlotMarkup('vacancies', 8), '');
  assert.match(houseAdInlineSlotMarkup('vacancies', 9), /data-house-ad-placement="vacancies" data-house-ad-index="0"/);
  assert.equal(houseAdInlineSlotMarkup('other', 9), '');
});

test('the complete ordered ad set takes turns and repeats after the sixth ad', () => {
  const order = orderHouseAdsForRotation(sixAds).map((ad) => ad.id);
  assert.deepEqual(order, ['ad-1', 'ad-2', 'ad-3', 'ad-4', 'ad-5', 'ad-6']);
  assert.deepEqual(Array.from({ length: 13 }, (_, i) => houseAdForRotationIndex(sixAds, i).id), [
    'ad-1', 'ad-2', 'ad-3', 'ad-4', 'ad-5', 'ad-6',
    'ad-1', 'ad-2', 'ad-3', 'ad-4', 'ad-5', 'ad-6', 'ad-1'
  ]);
  assert.equal(nextHouseAdInRotation(sixAds, 'ad-6').id, 'ad-1');
  assert.equal(houseAdForRotationIndex([], 0), null);
});

test('agencies, hiring companies, CV Box and vacancies all use the shared after-ten helper', () => {
  for (const file of ['app-ui.js', 'app-cards.js', 'app-sheets.js']) {
    assert.match(read(file), /houseAdInlineSlotMarkup\(/, `${file} should use the shared insertion helper`);
  }
  for (const placement of ['agencies', 'employers', 'candidates', 'vacancies']) {
    assert.ok(houseAdInlineSlotMarkup(placement, 9).includes(`data-house-ad-placement="${placement}"`));
  }
  assert.match(read('app-ui.js'), /renderDedicatedVacancyCards[\s\S]*?houseAdInlineSlotMarkup\('vacancies'/);
  assert.match(read('app-ui.js'), /renderGeneralVacancyCards[\s\S]*?houseAdInlineSlotMarkup\('vacancies'/);
});

test('admin can target all four app sections and defaults new ads to the inline middle slot', () => {
  const admin = read('admin.html');
  for (const value of ['agencies', 'employers', 'candidates', 'vacancies']) {
    assert.match(admin, new RegExp(`type="checkbox" value="${value}"`));
  }
  assert.match(admin, /ha-slot[^>]*>[\s\S]*?option value="middle" selected/);
  assert.match(admin, /\['agencies','employers','candidates','vacancies','home','public'\]/);
});

test('supplier seed and rollout migration include vacancy targeting and inline ad slot', () => {
  const supplierSeed = read('supabase/seeds/20261112_supplier_html5_house_ads.sql');
  assert.equal((supplierSeed.match(/'vacancies'/g) || []).length, 2);
  assert.equal((supplierSeed.match(/ad_slot = 'middle'/g) || []).length, 2);
  const migration = read('supabase/migrations/20261231_house_ads_all_sections_rotation.sql');
  for (const target of ['agencies', 'employers', 'candidates', 'vacancies']) assert.ok(migration.includes(`'${target}'`));
  assert.match(migration, /ad_slot = 'middle'/);
});
