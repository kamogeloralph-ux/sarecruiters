const supabaseUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceKey) {
  throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
}

const rows = [
  {
    id: '8f24e8a1-4e62-4d4e-b7d5-9e55a1e0f101',
    advertiser_name: 'Leo Writes & Ranks',
    title: 'BE FOUND. BE TRUSTED. BE CHOSEN.',
    message: 'Make your business easier to find online with Leo Writes & Ranks™.',
    image_url: 'https://sa-recruiters.co.za/ads/leo-writes-ranks.html',
    target_url: 'https://www.leowritesandranks.co.za',
    placement: 'directories',
    target_screens: ['agencies', 'employers', 'candidates'],
    ad_slot: 'middle',
    ad_format: 'html5',
    ad_details: '0636798656 | leo@leowritesandranks.com | https://www.leowritesandranks.co.za',
    cta_text: 'Explore Leo Writes & Ranks',
    starts_at: '2026-12-31T00:00:00.000Z',
    ends_at: null,
    is_active: true,
    sort_order: 20
  },
  {
    id: '8f24e8a1-4e62-4d4e-b7d5-9e55a1e0f102',
    advertiser_name: 'Lip Sync',
    title: 'Make your training videos speak another language.',
    message: 'Lip Sync matches the presenter to your new voice track. Try it at www.lip-sync.net.',
    image_url: 'https://sa-recruiters.co.za/ads/lip-sync.html',
    target_url: 'https://www.lip-sync.net/',
    placement: 'directories',
    target_screens: ['agencies', 'employers', 'candidates'],
    ad_slot: 'middle',
    ad_format: 'html5',
    ad_details: '+1 971-236-6726 | support@lip-sync.net | https://www.lip-sync.net/',
    cta_text: 'Try Lip Sync',
    starts_at: '2026-12-31T00:00:00.000Z',
    ends_at: null,
    is_active: true,
    sort_order: 21
  }
];

const response = await fetch(`${supabaseUrl}/rest/v1/house_ads?on_conflict=id`, {
  method: 'POST',
  headers: {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates,return=representation'
  },
  body: JSON.stringify(rows)
});

const body = await response.text();
if (!response.ok) {
  throw new Error(`house_ads provisioning failed (${response.status}): ${body.slice(0, 600)}`);
}

const saved = JSON.parse(body);
if (!Array.isArray(saved) || saved.length !== rows.length) {
  throw new Error(`house_ads provisioning returned ${Array.isArray(saved) ? saved.length : 0} rows; expected ${rows.length}`);
}

console.log(JSON.stringify({ ok: true, ids: saved.map((row) => row.id), advertisers: saved.map((row) => row.advertiser_name) }));
