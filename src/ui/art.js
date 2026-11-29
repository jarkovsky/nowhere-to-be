// Small drawings for the garage's roof items.

/** Pictures of the roof items. */
const ROOF_ART = {
  flag: '<path d="M15 6v36" stroke="#737e73" stroke-width="3" stroke-linecap="round"/><path d="M17 7 40 14 17 21z" fill="#e5bb56"/>',
  teddy:
    '<circle cx="14" cy="14" r="6" fill="#bd9368"/><circle cx="34" cy="14" r="6" fill="#bd9368"/><circle cx="24" cy="26" r="14" fill="#bd9368"/><ellipse cx="24" cy="31" rx="6.5" ry="5" fill="#dcbb93"/><circle cx="18.5" cy="22.5" r="2" fill="#343c32"/><circle cx="29.5" cy="22.5" r="2" fill="#343c32"/><ellipse cx="24" cy="29" rx="2.4" ry="1.8" fill="#343c32"/>',
  tent: '<rect x="5" y="34" width="38" height="6" rx="1.5" fill="#3f4541"/><path d="M8 34 24 11l16 23z" fill="#d9893b"/><path d="M19 34l5-9 5 9z" fill="#5b4632"/><path d="M24 11v-3" stroke="#6b5a45" stroke-width="2.5" stroke-linecap="round"/>',
};

export function roofArt(name) {
  return `<svg viewBox="0 0 48 48" aria-hidden="true">${ROOF_ART[name]}</svg>`;
}
