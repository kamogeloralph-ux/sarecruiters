/*
 * Pure display-only vacancy identity lookup.
 * This deliberately never rewrites agency_id, employer_id, source_type, or
 * company. Dedicated feed ownership/foldering remains the data layer's job.
 */

const PROFILE_NAME_ALIASES = Object.freeze({
  'pick n pay': ['pick n pay stores', 'pick n pay holdings', 'pnp'],
  'tfg the foschini group': ['tfg', 'the foschini group', 'tfg limited', 'the foschini group limited'],
  'cashbuild': ['cashbuild limited'],
  'mr price group': ['mr price', 'mr price limited'],
  'arrie nel pharmacy group': ['arrie nel', 'arrie nel pharmacy', 'arrie nel pharmacies'],
  'hire resolve': ['hire resolve sa', 'hire resolve top recruitment agency', 'hireresolve']
});

// One ATS importer uses this stable source slug rather than the UUID from the
// agencies table. Resolve it visually to the known profile; never persist it.
const AGENCY_IDENTITY_ALIASES = Object.freeze({
  'hire resolve sa': 'hire resolve'
});

export function normalizeCompanyIdentity(value) {
  return String(value == null ? '' : value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(?:pty|proprietary|limited|ltd|inc|incorporated|llc|plc|cc|co|company)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function records(list) {
  return Array.isArray(list) ? list : [];
}

function photoOf(record) {
  return record && typeof record.photo === 'string' ? record.photo.trim() : '';
}

function findByName(list, inputName, type) {
  const key = normalizeCompanyIdentity(inputName);
  if (!key) return null;
  const candidates = records(list).filter(function(record) {
    return record && photoOf(record);
  });
  const exact = candidates.filter(function(record) {
    return normalizeCompanyIdentity(record.name) === key;
  });
  if (exact.length === 1) return { profile: exact[0], type: type, matchedBy: 'name' };
  // Duplicate exact profiles are ambiguous; do not guess between them.
  if (exact.length > 1) return null;

  const aliasMatches = candidates.filter(function(record) {
    const canonical = normalizeCompanyIdentity(record.name);
    const aliases = PROFILE_NAME_ALIASES[canonical] || [];
    return aliases.some(function(alias) {
      return normalizeCompanyIdentity(alias) === key;
    });
  });
  if (aliasMatches.length === 1) return { profile: aliasMatches[0], type: type, matchedBy: 'alias' };
  return null;
}

function result(profile, type, matchedBy) {
  const photo = photoOf(profile);
  return photo ? { profile: profile, photo: photo, type: type, matchedBy: matchedBy } : null;
}

/**
 * Find the best existing profile image for a vacancy.
 * Precedence: explicit employer ID, linked agency ID/known feed slug, a supplied
 * company_photo, then a unique exact/curated alias match by displayed company.
 */
export function resolveVacancyProfile(vacancy, agencies, employers, agencyHint) {
  const v = vacancy || {};
  const agencyList = records(agencies);
  const employerList = records(employers);
  const employerId = String(v.employer_id || '').trim();
  const agencyId = String(v.agency_id || '').trim();
  const companyName = String(v.company || '').trim();

  if (employerId) {
    const employer = employerList.find(function(item) { return item && String(item.id) === employerId; });
    const match = result(employer, 'employer', 'employer_id');
    if (match) return match;
  }

  if (agencyId && agencyId !== 'general' && agencyId !== 'employer') {
    const linkedAgency = agencyList.find(function(item) { return item && String(item.id) === agencyId; });
    const linkedMatch = result(linkedAgency, 'agency', 'agency_id');
    if (linkedMatch) return linkedMatch;

    const linkedSlugName = AGENCY_IDENTITY_ALIASES[normalizeCompanyIdentity(agencyId)];
    if (linkedSlugName) {
      const slugMatch = findByName(agencyList, linkedSlugName, 'agency');
      const match = slugMatch && result(slugMatch.profile, slugMatch.type, 'agency_slug');
      if (match) return match;
    }

    // A caller may already have resolved a trustworthy agency object. Only use
    // that hint when its ID is the row's ID; never let a different agency win.
    if (agencyHint && String(agencyHint.id || '') === agencyId) {
      const hintMatch = result(agencyHint, 'agency', 'agency_hint');
      if (hintMatch) return hintMatch;
    }
  }

  const explicitPhoto = typeof v.company_photo === 'string' ? v.company_photo.trim() : '';
  if (explicitPhoto) return { profile: null, photo: explicitPhoto, type: 'vacancy', matchedBy: 'company_photo' };

  // When a feed uses a non-UUID agency slug with no matching agency record,
  // the company field can still safely identify a known profile. Matching is
  // exact after normalization or one of the explicit aliases above—never fuzzy.
  const employerMatch = findByName(employerList, companyName, 'employer');
  if (employerMatch) return result(employerMatch.profile, employerMatch.type, employerMatch.matchedBy);
  const agencyMatch = findByName(agencyList, companyName, 'agency');
  if (agencyMatch) return result(agencyMatch.profile, agencyMatch.type, agencyMatch.matchedBy);

  return null;
}
