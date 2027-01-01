// More of the other travellers, out for the day: a camper van with a canoe on its roof, an old
// bonneted coach, a motorcycle whose sidecar has a dog in it, a small open car with two people in
// it, an old pickup stacked with hay, and a lorry with a rally car on its bed. They are built as
// the ones in traffic.js and travellers.js are, and take turns with those on the roads (see
// `kinds` there).
import { traveller } from './modelledtraveller.js';

/** A motorhome: a small van's cab under a big pale box with a sage band, a canoe upside down on its roof and a bench of windows. */
export function canoeCamper() {
  return traveller('canoecamper');
}

/** An old coach, its bonnet out in front between round wings, cream over deep red, with a rack of cases on the roof. */
export function oldCoach() {
  return traveller('oldcoach');
}

/** A small open car from the 1960s in pale yellow, two people in it unless it is `parked`, and a picnic basket behind them. */
export function convertible({ parked = false } = {}) {
  return traveller('convertible', { without: parked ? ['people'] : [] });
}

/** A rounded old pickup in faded blue, its bed stacked with bales of hay. */
export function hayPickup() {
  return traveller('haypickup');
}

/**
 * A motorcycle with a sidecar, both in dark green: a rider in a cream helmet, unless it is `parked`,
 * and a dog sitting up in the sidecar.
 */
export function sidecar({ parked = false } = {}) {
  return traveller('sidecar', { without: parked ? ['rider'] : [] });
}

/** A lorry in deep blue with a pale stripe, taking a rally car somewhere on its bed. */
export function racingTransporter() {
  return traveller('racingtransporter', { carrying: { file: 'rallycar', paint: '#b8452f' } });
}
