import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../Cloudflare-worker/worker.js';

const workerSource = readFileSync(new URL('../Cloudflare-worker/worker.js', import.meta.url), 'utf8');

test('a fresh startup cache hit does not clone or parse the full cached JSON body', async () => {
  const originalCaches = globalThis.caches;
  const generatedAt = new Date().toISOString();
  const payload = { generated_at: generatedAt, data_version: 73, vacancies: [] };
  const cached = new Response(JSON.stringify(payload), {
    headers: {
      'Content-Type': 'application/json',
      'X-Data-Version': '73',
      'X-Snapshot-Generated-At': generatedAt
    }
  });
  Object.defineProperty(cached, 'clone', { value() { throw new Error('startup cache hit must not clone or parse its body'); } });
  globalThis.caches = { default: { match: async () => cached, put: async () => {}, delete: async () => true } };
  try {
    const response = await worker.fetch(new Request('https://w.test/api/startup'), {}, {
      waitUntil() {}
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('X-Data-Version'), '73');
    assert.deepEqual(await response.json(), payload);
  } finally {
    if (originalCaches === undefined) delete globalThis.caches;
    else globalThis.caches = originalCaches;
  }
});

test('startup freshness is read from metadata and background refreshes are single-flight and rate-limited', () => {
  const start = workerSource.indexOf('async function startupResponse(');
  const end = workerSource.indexOf('__name(startupResponse', start);
  assert.ok(start >= 0 && end > start);
  const handler = workerSource.slice(start, end);
  assert.match(handler, /X-Snapshot-Generated-At/);
  assert.match(handler, /Date\.parse\(generatedAt\)/);
  assert.doesNotMatch(handler, /cached\.clone\(\)\.json\(\)/);
  assert.match(handler, /sharedStartupRefresh\(refreshAndCache\)/);
  assert.match(workerSource, /STARTUP_REFRESH_RETRY_MS = 60 \* 1000/);
});

test('public vacancy filtering short-circuits source mismatches before quality evaluation', () => {
  const start = workerSource.indexOf('async function vacanciesResponse(');
  const end = workerSource.indexOf('__name(vacanciesResponse', start);
  assert.ok(start >= 0 && end > start);
  const handler = workerSource.slice(start, end);
  assert.ok(handler.indexOf('requestedSourceSet.size') < handler.indexOf('isVacancyQualityEligible(row)'), 'source folders should reject unrelated rows before text-heavy quality checks');
  assert.match(handler, /snapshot\.quality_filtered === true/);
  assert.match(handler, /if \(snapshot && !snapshot\.profession_counts\) snapshot\.profession_counts = professionCounts/);
  assert.match(workerSource, /quality_filtered: true/);
});
