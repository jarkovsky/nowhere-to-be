// Small drawings for the garage's roof items and the bikes.

/** Pictures of the roof items and the bikes. */
const ROOF_ART = {
  flag: '<path d="M15 6v36" stroke="#737e73" stroke-width="3" stroke-linecap="round"/><path d="M17 7 40 14 17 21z" fill="#e5bb56"/>',
  teddy:
    '<circle cx="14" cy="14" r="6" fill="#bd9368"/><circle cx="34" cy="14" r="6" fill="#bd9368"/><circle cx="24" cy="26" r="14" fill="#bd9368"/><ellipse cx="24" cy="31" rx="6.5" ry="5" fill="#dcbb93"/><circle cx="18.5" cy="22.5" r="2" fill="#343c32"/><circle cx="29.5" cy="22.5" r="2" fill="#343c32"/><ellipse cx="24" cy="29" rx="2.4" ry="1.8" fill="#343c32"/>',
  tent: '<rect x="5" y="34" width="38" height="6" rx="1.5" fill="#3f4541"/><path d="M8 34 24 11l16 23z" fill="#d9893b"/><path d="M19 34l5-9 5 9z" fill="#5b4632"/><path d="M24 11v-3" stroke="#6b5a45" stroke-width="2.5" stroke-linecap="round"/>',
  // A grown-up's bike, and a child's in front of it with a basket on its handlebar.
  bikes:
    '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="25" r="7.5" stroke="#2b302d" stroke-width="2.4"/><circle cx="31" cy="25" r="7.5" stroke="#2b302d" stroke-width="2.4"/><path d="M10 25 18 26 15.5 14 M18 26 27 15 15.5 15.5 M10 25 15.5 15.5 M27 15 31 25 M27 15 26 11" stroke="#3f6272" stroke-width="2.4"/><path d="M12.5 12.5h5.5 M24 10.5h4.5" stroke="#4a3a2c" stroke-width="2.6"/><circle cx="20" cy="38" r="5" stroke="#2b302d" stroke-width="2.2"/><circle cx="37" cy="38" r="5" stroke="#2b302d" stroke-width="2.2"/><path d="M20 38 27 38.5 26 31 M27 38.5 33.5 31 26 32 M33.5 31 37 38 M33.5 31 33 27" stroke="#c05b50" stroke-width="2.2"/><path d="M24 29.5h4 M31 26.5h4" stroke="#3a3f3b" stroke-width="2.4"/></g><rect x="35" y="26.5" width="6" height="4.5" rx="1" fill="#d2b47a"/>',
};

export function roofArt(name) {
  return `<svg viewBox="0 0 48 48" aria-hidden="true">${ROOF_ART[name]}</svg>`;
}
