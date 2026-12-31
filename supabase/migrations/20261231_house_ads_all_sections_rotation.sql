-- Allow the new vacancy section key while retaining existing supported targets.
ALTER TABLE public.house_ads DROP CONSTRAINT IF EXISTS house_ads_target_screens_check;
ALTER TABLE public.house_ads ADD CONSTRAINT house_ads_target_screens_check
  CHECK (
    target_screens <@ ARRAY['agencies', 'employers', 'candidates', 'cvpics', 'home', 'public', 'vacancies']::text[]
    AND cardinality(target_screens) > 0
  );

-- Make every existing house ad eligible for the same after-ten rotation
-- across Agencies, Hiring Companies, CV Box profiles and Vacancies. Preserve
-- additional screen targets such as Home/Public, and replace the legacy
-- `cvpics` alias with the app's canonical `candidates` key.
WITH normalized AS (
  SELECT id,
         ARRAY(
           SELECT DISTINCT target
           FROM unnest(
             COALESCE(array_remove(target_screens, 'cvpics'), ARRAY[]::text[])
             || ARRAY['agencies', 'employers', 'candidates', 'vacancies']::text[]
           ) AS screens(target)
           ORDER BY target
         ) AS screens
  FROM public.house_ads
)
UPDATE public.house_ads AS ads
SET target_screens = normalized.screens,
    ad_slot = 'middle',
    updated_at = now()
FROM normalized
WHERE ads.id = normalized.id
  AND (
    ads.target_screens IS DISTINCT FROM normalized.screens
    OR COALESCE(ads.ad_slot, 'top') <> 'middle'
  );
