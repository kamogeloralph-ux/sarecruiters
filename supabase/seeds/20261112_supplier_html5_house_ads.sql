-- Point the two supplied supplier banners at self-contained HTML5 creatives.
-- Existing destinations are preserved; both ads are enabled in every app section's inline rotation.
UPDATE public.house_ads
SET image_url = 'https://media.sa-recruiters.co.za/assets/house-ads/jw-aluminium-1200x400.html',
    ad_format = 'auto',
    target_screens = ARRAY['agencies','employers','candidates','vacancies','posters','home','public']::text[],
    ad_slot = 'middle',
    updated_at = now()
WHERE lower(coalesce(advertiser_name, '')) LIKE '%jw%aluminium%';

UPDATE public.house_ads
SET image_url = 'https://media.sa-recruiters.co.za/assets/house-ads/rolaz-electrical-1200x400.html',
    ad_format = 'auto',
    target_screens = ARRAY['agencies','employers','candidates','vacancies','posters','home','public']::text[],
    ad_slot = 'middle',
    updated_at = now()
WHERE lower(coalesce(advertiser_name, '')) LIKE '%rolaz%electrical%';
