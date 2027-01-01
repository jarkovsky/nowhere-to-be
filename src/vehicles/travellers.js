// More of the other travellers, as the first ones in traffic.js are: a recovery truck
// carrying a car on its flat bed with an amber lamp on the cab, a timber lorry with logs on its
// bunks, a tractor that pulls a trailer of hay bales, a small yellow post van, a horse box with a
// horse looking out of a hatch on either side, and for the foothills a little country bus and a
// farm pickup with milk churns and a sheepdog in the back.
import { trailerModel, traveller } from './modelledtraveller.js';

/** A recovery truck: a cab-over in mustard with an amber lamp on its roof, carrying a car on its flat steel bed. */
export function recoveryTruck() {
  return traveller('recoverytruck', { amber: true });
}

/** A timber lorry in forest green: three axles, a folded crane behind the cab and a stack of logs between the stakes of its bunks. */
export function timberLorry() {
  return traveller('timberlorry');
}

/**
 * A tractor in red with a glass cab, small wheels in front and big ones at the back, which pulls
 * a trailer of hay bales on its hitch.
 */
export function tractor() {
  return traveller('tractor', { paint: '#b8452f', trailer: trailerModel('haytrailer') });
}

/** A small post van in yellow with a dark blue band along its sides. */
export function postVan() {
  return traveller('postvan');
}

/** A horse box: a small lorry with a cream cab and a maroon box, a horse looking out of a hatch on either side. */
export function horseBox() {
  return traveller('horsebox');
}

/** A little country bus for the foothills, red below and cream above. */
export function countryBus() {
  return traveller('countrybus');
}

/** An old farm pickup in muted green, with milk churns and a sheepdog in the back. */
export function farmPickup() {
  return traveller('farmpickup');
}
