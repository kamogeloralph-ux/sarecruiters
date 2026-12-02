# Vacancy quality audit — 2 December 2026

## Scope and sources

Read-only audit of the current public vacancy API and the connected SA.Recruiters Supabase project `ythznnktswgymerdcxky`. The public endpoint checked was `https://sarecruiters-uploader.kamogeloralph.workers.dev/api/vacancies`; the database project is `https://supabase.com/dashboard/project/ythznnktswgymerdcxky`. No database rows were deleted or updated during the audit.

## Screenshot listing confirmed live

A public API search for `Retail Investment Research Specialist` returned one listing:

- ID: `ats_himalayas-rss_https___himalayas_app_companies_mercor_jobs_retail-investment-research-specialist-upto-200-hr`
- Title: `Retail Investment Research Specialist | Upto $200/hr`
- Source: `remote` / `himalayas-rss` ATS feed
- Employer field: `About the job Mercor connects elite creative and technical talent with leading AI research labs.`
- Location: empty
- Description: same generic Mercor boilerplate as the employer field
- Salary: `r`
- Work mode: `1.0`
- Apply URL: valid Himalayas URL

A search for Mercor returned 138 listings; 70 of those returned records had the same visible corruption pattern (invalid salary/work-mode values and/or generic boilerplate in the company field). This confirms a recurring RSS feed mapping problem, not a one-off visual issue.

## Supabase inventory observed

The `public.vacancies` table reported 10,742 rows. Source counts at audit time:

| Source | Rows | Notable quality signals from read-only aggregate |
|---|---:|---|
| Adzuna | 9,244 | 507 blank company fields |
| Himalayas | 816 | 33 descriptions under 80 characters |
| Retail | 482 | 7 descriptions under 80 characters |
| Bizcommunity | 77 | 2 blank company fields |
| Takealot | 47 | no signal in the selected checks |
| Manager | 25 | all blank company fields, but all 25 link to recruiter agency `6db348fd-def9-438a-b04f-6d7354ebc00a` and have substantial descriptions and apply URLs |
| Agency | 1 | 1 row missing location and with a short description |

The manager records demonstrate why a valid `agency_id` or `employer_id` must count as employer identity; a rule that insists on a non-empty `company` field would incorrectly suppress those agency-posted jobs.

## Publication policy rationale

The quality gate is deterministic and source-agnostic: require a usable role title, identifiable employer/recruiter, a location or explicit Remote designation, meaningful role details, and a valid apply route; reject malformed enum-like values such as salary `r` or remote/work-mode `1.0`. Do not require salary or a closing date, since those can legitimately be undisclosed. Invalid records are held from public release and retained for admin review rather than physically deleted.

The screenshot listing can be independently rechecked with:

`https://sarecruiters-uploader.kamogeloralph.workers.dev/api/vacancies?q=Retail%20Investment%20Research%20Specialist&limit=50`

## Source-code audit findings

A read-only audit of source mappings and posting routes confirmed that freshness windows and basic title/link checks were present, but they did not enforce complete vacancy content.

- **Adzuna sync and live search:** importer checks only title, redirect URL truthiness, and freshness; company, location, and meaningful role detail could be absent. Invalid salary bounds could produce `RNaN` in notes. The live `/api/jobs/adzuna` search proxy also needed a final quality filter.
- **Himalayas:** missing company fell back to generic employer text, location was hardcoded Remote, and there was no meaningful-description check. Salary formatting could emit `NaN`; source work-mode/one-letter salary values could be malformed.
- **Retail feeds:** Pick n Pay, Boxer, and Cashbuild can accept absent location/details; Jonsson does not require notes and passes Greenhouse URLs without full URL validation. Oracle maps work mode through a small allowlist. Some empty/all-filtered-feed paths can reach stale-row cleanup, so destructive cleanup must be guarded against an empty or invalid source response.
- **Bizcommunity:** title/link and age are checked, but placeholder title/employer, missing location, metadata-only descriptions, and arbitrary `guid` HTTP(S) destinations could pass.
- **Takealot:** nonempty title/link/ID and freshness are checked, but placeholder text, weak details, missing location, and unsafe URLs could pass. Empty/all-filtered results can reach cleanup of existing rows.
- **Jooble:** its mapper requires an ID, non-empty link/title, age, and (usually) a South African location, but it does not validate the link as a URL or require a company or substantive snippet. Its location-only acceptance on the South African domain intentionally may retain blank-location rows; the shared publication gate holds those from public channels. The importer has no stale-row deletion path.
- **ATS Worker feeds:** parser can store optional descriptions, locations, and links without quality checks; unknown work-mode values can be lost. Public snapshot building previously filtered only by closing date. The admin endpoint can retain and annotate rows for review.
- **Agency/employer manager posts:** Worker routes can validate before RPC writes, but `app-forms.js` previously treated any non-403 response as an exception and could fall back to direct Supabase upsert, bypassing a quality-specific 422 rejection.

The shared gate intentionally allows blank salary and closing dates. It requires a usable title, identifiable employer/recruiter, location or recognized explicit remote status, substantive role details (default minimum 100 alphanumeric characters and 12 words), and a valid HTTP(S) application URL or valid contact route. It rejects malformed enum-like values such as salary `r` and work-mode `1.0`. Agency-linked manager rows use their `agency_id` for employer identity. Publicly ineligible rows are held rather than physically deleted so administrators can inspect and correct them.

## Changes made and verification status

The shared evaluator is applied to Worker public snapshots/API payloads, static snapshots and SEO pages, browser-side fallback caches, and first-party manager post routes. ATS pulls retain ineligible rows for admin review and report a `quality_held` count; ATS push responses also return `status: held` plus quality flags, while public snapshots filter those rows. Admin vacancy reads attach quality status and readable flag labels; the list renders a “Quality hold” badge and flag reasons. Cache schema keys were bumped to prevent old unfiltered entries being reused. Live Adzuna results, scheduled saved-search email and push alerts, and the daily poster are filtered by the same gate. A manager form receiving HTTP 422 now shows the nested quality reasons and returns without direct-write fallback; Worker/network errors retain the legacy fallback.

Verification completed: `npm test` passes **434/434**; `npm run build:app` succeeds with the repository's esbuild fallback; JavaScript syntax checks and `git diff --check` pass; and `npx wrangler deploy --dry-run` successfully bundles the Worker (906.69 KiB upload, 208.05 KiB gzip) and exits without deploying. The standalone snapshot validator does not pass because the checked-in `data/startup.json` was generated at `2026-11-19T12:00:20.741Z`, older than its 72-hour freshness limit. A fresh snapshot must be generated and validated before a production release; it was not regenerated during this code-only task.

No Supabase rows have been deleted or updated, no repository commit/push was made, and no production deployment has been made. Thus the live service has not yet received this gate. The gate is a deterministic content-quality heuristic; its 100-character/12-word threshold should be monitored after deployment to ensure it does not suppress legitimate short-form listings. The independent source audit was read-only and did not invoke source feeds.
