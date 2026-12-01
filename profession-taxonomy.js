/*
 * SA Recruiters vacancy profession taxonomy.
 *
 * This module intentionally has no browser or Worker dependencies so the same
 * assignment is used when rows are published by the Worker and when they are
 * rendered or filtered in the browser. Rules are title-first: descriptions are
 * used only when a title is too generic to identify a profession.
 */
export const PROFESSION_GROUPS = [
  { key: 'drivers', label: 'Drivers', description: 'Driving, courier and fleet roles', icon: '▣' },
  { key: 'engineering', label: 'Engineering', description: 'Engineering, technical and maintenance roles', icon: '⚙' },
  { key: 'information-technology', label: 'Information Technology', description: 'Software, data, systems and digital roles', icon: '⌘' },
  { key: 'healthcare-social-services', label: 'Healthcare and Social Services', description: 'Medical, care and community-support roles', icon: '✚' },
  { key: 'accounting-finance', label: 'Accounting and Finance', description: 'Accounting, audit, banking and finance roles', icon: 'R' },
  { key: 'sales-business-development', label: 'Sales and Business Development', description: 'Sales, commercial and growth roles', icon: '↗' },
  { key: 'administration-office-support', label: 'Administration and Office Support', description: 'Administration, coordination and office roles', icon: '▤' },
  { key: 'logistics-supply-chain', label: 'Logistics, Warehousing and Supply Chain', description: 'Warehousing, procurement and stock roles', icon: '▥' },
  { key: 'construction-skilled-trades', label: 'Construction and Skilled Trades', description: 'Construction, building and artisan roles', icon: '⌂' },
  { key: 'retail-customer-service', label: 'Retail and Customer Service', description: 'Retail, stores, call-centre and service roles', icon: '◎' },
  { key: 'marketing-communications', label: 'Marketing and Communications', description: 'Marketing, media, design and communications roles', icon: '✦' },
  { key: 'education-training', label: 'Education and Training', description: 'Teaching, learning and training roles', icon: '◇' },
  { key: 'human-resources-recruitment', label: 'Human Resources and Recruitment', description: 'People, talent and recruitment roles', icon: '♙' },
  { key: 'legal-compliance', label: 'Legal and Compliance', description: 'Legal, contracts, risk and compliance roles', icon: '§' },
  { key: 'security-protection', label: 'Security and Protection', description: 'Security, guarding and protection roles', icon: '⬟' },
  { key: 'hospitality-food-services', label: 'Hospitality and Food Services', description: 'Hotels, food, events and guest-service roles', icon: '◇' },
  { key: 'government-public-sector', label: 'Government and Public Sector', description: 'Public administration and government roles', icon: '🏛' },
  { key: 'agriculture-environmental', label: 'Agriculture and Environmental', description: 'Agriculture, conservation and environmental roles', icon: '⌁' },
  { key: 'manufacturing-production', label: 'Manufacturing and Production', description: 'Factory, production and process roles', icon: '▦' },
  { key: 'property-real-estate', label: 'Property and Real Estate', description: 'Property, facilities and real-estate roles', icon: '⌂' },
  { key: 'graduate-internship-learnership', label: 'Graduate, Internship and Learnership', description: 'Graduate, intern, apprentice and trainee roles', icon: '◇' },
  { key: 'other', label: 'Other / Unclassified', description: 'Roles needing a broader or manual classification', icon: '•' }
];

const RULES = [
  ['drivers', /\b(driver|chauffeur|courier|messenger|forklift|code\s*\d+|heavy\s*motor\s*vehicle|truck\s*driver|bus\s*(operator|driver)|tractor\s*operator|delivery\s*driver|driving\s*instructor)\b/i],
  ['engineering', /\b(engineer|engineering|technician|technical|maintenance|electrician|mechanic|millwright|artisan|refrigeration|boilermaker|fitter|welder|instrumentation|mechatronic|automation|control\s*systems?)\b/i],
  ['information-technology', /\b(software|developer|devops|data\s*(engineer|scientist|analyst)|cyber|information\s+technology|systems?\s*(administrator|engineer|analyst)|network|cloud|qa\s+(engineer|tester)|database|full[- ]stack|front[- ]end|back[- ]end|web\s+developer|programmer|solutions?\s+architect|product\s+designer|ux|ui\s+designer)\b/i],
  ['healthcare-social-services', /\b(nurse|doctor|medical|healthcare|health\s+care|pharmac|clinical|therap(ist|y)|social\s+worker|psycholog|radiograph|dentist|caregiver|midwi|occupational\s+health|case\s+worker|child\s+and\s+family\s+services)\b/i],
  ['accounting-finance', /\b(accountant|accounting|finance|financial|audit|auditor|bookkeep|actuar|treasur|cfo|payroll|tax\s+(?:consultant|manager|specialist)|investment|credit\s+analyst|controller)\b/i],
  ['legal-compliance', /\b(legal|lawyer|attorney|counsel|paralegal|compliance|contracts?|litigation|privacy\s+officer|regulatory)\b/i],
  ['construction-skilled-trades', /\b(construction|quantity\s+surveyor|town\s+planner|bim|revit|carpenter|plumb|bricklay|painter|scaffold|site\s+supervisor|building\s+(?:manager|inspector)|civil\s+engineer|architect(?:ural)?|estimator)\b/i],
  ['logistics-supply-chain', /\b(logistics|warehouse|supply\s+chain|procurement|buyer|planning\s+and\s+procurement|planner|inventory|stock\s+(?:controller|manager)|dispatch|fleet|transport|sourcing)\b/i],
  ['manufacturing-production', /\b(manufactur|production|factory|process\s+(?:operator|engineer|manager)|assembly|machine\s+operator|quality\s+(?:control|assurance)|lean\s+six\s+sigma)\b/i],
  ['agriculture-environmental', /\b(agricultur|farm|farming|crop|horticultur|environment|forestry|wildlife|conservation|geneticist|turf\s+superintendent)\b/i],
  ['education-training', /\b(teacher|teaching|educat|lecturer|tutor|trainer|training|school|academic|curriculum|facilitator|learning\s+designer|nanny|childminder)\b/i],
  ['human-resources-recruitment', /\b(recruit|talent\s+acquisition|human\s+resources|\bhr\b|people\s+(?:partner|operations)|labour\s+relations)\b/i],
  ['marketing-communications', /\b(marketing|social\s+media|communications?|graphic\s+designer|copywriter|content|video\s+(?:editor|producer)|public\s+relations|brand\s+manager|seo|ppc|journalist|writer|podcast)\b/i],
  ['sales-business-development', /\b(sales|business\s+development|account\s+manager|key\s+account|relationship\s+manager|business\s+developer|commercial|customer\s+success|fundrais|partnerships?|growth\s+manager)\b/i],
  ['retail-customer-service', /\b(retail|cashier|store|shop\s+(?:assistant|manager)|customer\s+service|call\s*(?:centre|center)|contact\s+centre|merchand|till\s+operator|front\s+of\s+house|customer\s+care)\b/i],
  ['security-protection', /\b(security|guard|protection|loss\s+prevention|firearm|safety\s+(?:officer|manager))\b/i],
  ['hospitality-food-services', /\b(hospitality|hotel|restaurant|chef|cook|waiter|housekeep|cleaner|cleaning\s+(?:supervisor|operator)|reservations?|events?\s+(?:coordinator|manager)|tourism|accommodation)\b/i],
  ['property-real-estate', /\b(real\s+estate|property|estate\s+agent|valuer|facilities|airbnb|short[- ]term\s+rental|acquisition\s+specialist)\b/i],
  ['government-public-sector', /\b(government|municipal|public\s+sector|department\s+of|parliament|provincial|magistrate)\b/i],
  ['graduate-internship-learnership', /\b(graduate|intern(ship)?|learnership|apprentice|trainee|entry[- ]level|stipend)\b/i],
  ['administration-office-support', /\b(admin|administrator|administration|reception|personal\s+assistant|executive\s+assistant|office\s+manager|secretary|data\s+captur|coordinator|virtual\s+assistant|general\s+assistant|chief\s+of\s+staff|operations?\s+(?:manager|lead|coordinator|specialist)|project\s+manager|chief\s+operating\s+officer)\b/i]
];

const GROUP_BY_KEY = Object.fromEntries(PROFESSION_GROUPS.map((group) => [group.key, group]));

export function professionGroupByKey(key) {
  return GROUP_BY_KEY[key] || GROUP_BY_KEY.other;
}

function textOf(value) {
  return String(value || '').replace(/&amp;/gi, ' and ').replace(/\s+/g, ' ').trim();
}

export function classifyProfession(vacancy) {
  const title = textOf(vacancy && vacancy.title);
  const structured = textOf([vacancy && vacancy.category, vacancy && vacancy.industry, vacancy && vacancy.sector].join(' '));
  const notes = textOf(vacancy && vacancy.notes);
  // A title is the strongest signal. Structured source metadata is the next
  // signal; descriptions are only a fallback for generic titles.
  for (const [key, pattern] of RULES) if (pattern.test(title)) return key;
  for (const [key, pattern] of RULES) if (pattern.test(structured)) return key;
  for (const [key, pattern] of RULES) if (pattern.test(notes.slice(0, 1200))) return key;
  return 'other';
}

export function classifyVacancy(vacancy) {
  const key = classifyProfession(vacancy);
  const group = professionGroupByKey(key);
  return { key: group.key, label: group.label };
}

export function professionCounts(rows) {
  const counts = Object.fromEntries(PROFESSION_GROUPS.map((group) => [group.key, 0]));
  (rows || []).forEach((row) => { counts[classifyProfession(row)] += 1; });
  return counts;
}
