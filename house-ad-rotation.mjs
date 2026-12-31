export const HOUSE_AD_INSERTION_INTERVAL = 10;
export const HOUSE_AD_SECTION_TARGETS = Object.freeze(['agencies', 'employers', 'candidates', 'vacancies']);

export function houseAdSequenceIndex(contentIndex) {
  var index = Number(contentIndex);
  if (!Number.isInteger(index) || index < 0 || (index + 1) % HOUSE_AD_INSERTION_INTERVAL !== 0) return -1;
  return Math.floor(index / HOUSE_AD_INSERTION_INTERVAL);
}

export function houseAdInlineSlotMarkup(placement, contentIndex) {
  var adIndex = houseAdSequenceIndex(contentIndex);
  if (adIndex < 0 || HOUSE_AD_SECTION_TARGETS.indexOf(placement) === -1) return '';
  return '<div class="house-ad-slot house-ad-inline" data-house-ad-placement="' + placement + '" data-house-ad-index="' + adIndex + '" hidden></div>';
}

export function orderHouseAdsForRotation(ads) {
  return (Array.isArray(ads) ? ads : []).filter(function(ad) { return !!ad; }).slice().sort(function(a, b) {
    var orderA = Number(a.sort_order), orderB = Number(b.sort_order);
    orderA = Number.isFinite(orderA) ? orderA : 0;
    orderB = Number.isFinite(orderB) ? orderB : 0;
    if (orderA !== orderB) return orderA - orderB;
    var createdA = String(a.created_at || ''), createdB = String(b.created_at || '');
    if (createdA !== createdB) return createdA.localeCompare(createdB);
    return String(a.id || '').localeCompare(String(b.id || ''));
  });
}

export function houseAdForRotationIndex(ads, sequenceIndex) {
  var ordered = orderHouseAdsForRotation(ads);
  if (!ordered.length) return null;
  var index = Number(sequenceIndex);
  index = Number.isFinite(index) ? Math.floor(index) : 0;
  index = ((index % ordered.length) + ordered.length) % ordered.length;
  return ordered[index];
}

export function nextHouseAdInRotation(ads, currentId) {
  var ordered = orderHouseAdsForRotation(ads);
  if (!ordered.length) return null;
  var currentIndex = ordered.findIndex(function(ad) { return String(ad.id) === String(currentId); });
  return ordered[(currentIndex + 1) % ordered.length];
}
