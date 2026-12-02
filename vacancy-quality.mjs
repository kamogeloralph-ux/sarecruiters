// Shared, deterministic quality gate for vacancies from every first- and third-party source.
// Invalid rows are held from publication, not deleted, so admins can inspect and correct them.

export const DEFAULT_MIN_VACANCY_DESCRIPTION_CHARS = 100;

const PLACEHOLDER_TITLES = new Set([
  '', 'job', 'jobs', 'vacancy', 'vacancies', 'position', 'role', 'opportunity',
  'job opportunity', 'job vacancy', 'position available', 'about the job',
  'about the role', 'unknown', 'undefined', 'null', '[object object]', 'n/a', 'na'
]);
const PLACEHOLDER_COMPANIES = new Set([
  '', 'company', 'company name', 'employer', 'unknown', 'undefined', 'null',
  'n/a', 'na', 'not specified', 'not disclosed', 'undisclosed', 'various',
  'jobs', '[object object]'
]);
const CORRUPT_FIELD_VALUES = new Set(['r', '1.0', 'undefined', 'null', 'nan', '[object object]']);
const REMOTE_VALUES = new Set(['remote', 'on-site', 'hybrid']);

function text(value) {
  return String(value == null ? '' : value).normalize('NFKC')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, ' ')
    .replace(/<br\s*\/?>|<\/p\s*>|<\/li\s*>|<\/div\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&quot;|&#34;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

function key(value) {
  return text(value).toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
}

export function normalizeVacancyForQuality(row = {}) {
  return {
    ...row,
    title: row.title,
    company: row.company || row.employer_name || row.agency_name || '',
    location: row.location || [row.city, row.province].filter(Boolean).join(', '),
    notes: row.notes || row.description || row.job_description || '',
    link: row.link || row.apply_url || row.application_url || row.url || '',
    email: row.email || row.contact_email || '',
    phone: row.phone || row.contact_phone || ''
  };
}

function meaningfulDescription(value) {
  let result = text(value)
    .replace(/\babout (?:the|this) (?:job|role|position)\b\s*[:—–-]?/gi, ' ')
    .replace(/\bmercor connects elite creative and technical talent with leading ai research labs\.?/gi, ' ')
    .replace(/\bposted\s+\d{4}-\d{1,2}-\d{1,2}\b/gi, ' ')
    .replace(/\b(?:full[ _-]?time|part[ _-]?time|contractor|contract|temporary|internship)\b/gi, ' ')
    .replace(/\b(?:usd|zar)\s*[$R]?\s*[\d,.]+\s*(?:-|to)\s*[$R]?\s*[\d,.]+\s*(?:per\s*)?(?:hour|hr|year|month|week)?\b/gi, ' ')
    .replace(/[|·•]+/g, ' ')
    .replace(/\s+/g, ' ').trim();
  return result;
}

function hasApplyRoute(row) {
  const link = text(row.link);
  if (link) {
    try {
      const parsed = new URL(link);
      if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && parsed.hostname.includes('.')) return true;
    } catch (_) { /* A non-URL link does not count as an application route. */ }
  }
  const email = text(row.email);
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return true;
  const digits = text(row.phone).replace(/\D/g, '');
  return digits.length >= 8;
}

function hasEmployerIdentity(row, company) {
  if (company && !PLACEHOLDER_COMPANIES.has(key(company)) && !/^about (?:the|this) (?:job|role|position)\b/i.test(text(company))) return true;
  if (text(row.employer_id)) return true;
  const agencyId = key(row.agency_id);
  return !!agencyId && agencyId !== 'general' && agencyId !== 'employer' && agencyId !== 'null';
}

export function evaluateVacancyQuality(input, options = {}) {
  const row = normalizeVacancyForQuality(input || {});
  const minDescriptionChars = Number.isFinite(Number(options.minDescriptionChars))
    ? Math.max(0, Number(options.minDescriptionChars))
    : DEFAULT_MIN_VACANCY_DESCRIPTION_CHARS;
  const flags = [];
  const title = text(row.title);
  const company = text(row.company);
  const location = text(row.location);
  const remote = key(row.remote);
  const remoteFlag = ['0', '1', 'false', 'true'].includes(remote);
  const remoteMeansRemote = remote === '1' || remote === 'true';
  const description = meaningfulDescription(row.notes);

  if (PLACEHOLDER_TITLES.has(key(title)) || title.length < 3 || !/[\p{L}\p{N}]/u.test(title)) {
    flags.push('missing_or_invalid_title');
  }
  if (!hasEmployerIdentity(row, company)) flags.push('missing_or_invalid_employer');
  if (company && (/^about (?:the|this) (?:job|role|position)\b/i.test(company) ||
      (key(company).startsWith('about ') && key(company).includes('job')))) {
    flags.push('employer_field_contains_description');
  }
  if (!location && remote !== 'remote' && !remoteMeansRemote) flags.push('missing_location');
  if (row.remote !== null && row.remote !== undefined && String(row.remote).trim() && !REMOTE_VALUES.has(remote) && !remoteFlag) flags.push('invalid_work_mode');

  const descriptionChars = (description.match(/[\p{L}\p{N}]/gu) || []).length;
  const descriptionWords = (description.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) || []).length;
  if (descriptionChars < minDescriptionChars || descriptionWords < 12) flags.push('missing_or_insufficient_role_details');

  if (!hasApplyRoute(row)) flags.push('missing_application_route');
  for (const field of ['salary', 'hours', 'work_schedule', 'employment_type', 'contract_type', 'experience_level']) {
    const value = key(row[field]);
    if (value && CORRUPT_FIELD_VALUES.has(value)) flags.push('invalid_' + field);
  }

  const uniqueFlags = [...new Set(flags)];
  return {
    eligible: uniqueFlags.length === 0,
    status: uniqueFlags.length === 0 ? 'publishable' : 'held',
    flags: uniqueFlags,
    flag_labels: uniqueFlags.map(vacancyQualityLabel),
    description_chars: descriptionChars,
    description_words: descriptionWords
  };
}

export function isVacancyQualityEligible(row, options) {
  return evaluateVacancyQuality(row, options).eligible;
}

export function filterVacanciesByQuality(rows, options) {
  return (rows || []).filter((row) => isVacancyQualityEligible(row, options));
}

export function vacancyQualityLabel(flag) {
  const labels = {
    missing_or_invalid_title: 'Missing or invalid job title',
    missing_or_invalid_employer: 'Missing employer or recruiter identity',
    employer_field_contains_description: 'Employer field contains description text',
    missing_location: 'Missing location or remote-work designation',
    invalid_work_mode: 'Invalid work mode value',
    missing_or_insufficient_role_details: 'Job description is missing, boilerplate, or too brief',
    missing_application_route: 'No valid application link, email, or phone number',
    invalid_salary: 'Invalid salary value',
    invalid_hours: 'Invalid hours value',
    invalid_work_schedule: 'Invalid work-schedule value',
    invalid_employment_type: 'Invalid employment-type value',
    invalid_contract_type: 'Invalid contract-type value',
    invalid_experience_level: 'Invalid experience-level value'
  };
  return labels[flag] || String(flag || 'Quality check required');
}
