// The minimap in the corner: the map round the car, turned so the way the car faces is always
// up. Places a little beyond its edge are pinned to the rim the way they lie. Each draw is one
// turned copy of a piece of the map's picture and a few stamped badges, about thirty times a
// second and only when the car has moved.
import { FAR_LANDS, farFrom } from '../world/farlands.js';
import {
  ARROW,
  FIRE_MARKS,
  FIRE_PICTURE,
  BASE_MARKS,
  BASE_PICTURES,
  HELP_PICTURES,
  JOB_MARKS,
  JOB_PICTURES,
  LORRY_MARKS,
  LORRY_PICTURE,
  MAP_EXTENT,
  MAP_PLACES,
  PAPER,
  SCRAPYARD_PICTURE,
  STRANDED_MARK,
  TOW_MARK,
  TOW_PICTURES,
  WORKSHOP_MARK,
  badgeImage,
  baseAt,
  drawOpenSea,
} from './mapart.js';

/** How far the map reaches from the car to the minimap's edge, in metres. */
const REACH = 320;
/** Places beyond the edge but closer than this, in metres, are pinned to the rim. */
const AROUND = 900;
/** The car sits this far below the middle, as a share of the radius, so more shows ahead of it. */
const BEHIND = 0.22;
/** The badges and the arrow, in CSS pixels. */
const BADGE = 20;
const PIN = 15;
const ARROW_SIZE = 24;
/** The least time between draws, in milliseconds. */
const EVERY = 30;

/**
 * `button` holds the minimap's canvas and `car` is the car's live state.
 */
export function createMinimap(button, picture, car) {
  const canvas = button.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const arrow = new Path2D(ARROW);
  let shown = false;
  let size = 0;
  let ratio = 1;
  let badges = null;
  let last = null;
  let lastDraw = -Infinity;
  let draws = 0;
  /** Whether the far lands' pictures have been asked for. */
  let far = false;

  function measure() {
    size = button.clientWidth;
    ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = canvas.height = Math.round(size * ratio);
    badges = new Map(
      [
        ...MAP_PLACES,
        ...Object.values(HELP_PICTURES),
        WORKSHOP_MARK,
        ...Object.values(TOW_PICTURES),
        LORRY_PICTURE,
        ...Object.values(JOB_PICTURES),
        SCRAPYARD_PICTURE,
        FIRE_PICTURE,
        ...Object.values(BASE_PICTURES),
      ].map(place => [place.id, badgeImage(place, BADGE * ratio)]),
    );
    last = null;
  }

  function draw() {
    // Hidden (at camp, say), it has no size, and is measured again when it shows.
    if (!size) return;
    const r = size / 2;
    const s = r / REACH;
    const cx = r;
    const cy = r * (1 + BEHIND);
    const { x, z, heading } = car;
    const cos = Math.cos(heading);
    const sin = Math.sin(heading);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, size, size);
    if (picture.canvas) {
      // Turned by the heading, the car's forward, (-sin, -cos), comes out straight up.
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(heading);
      ctx.scale(s, s);
      ctx.translate(-x, -z);
      drawOpenSea(ctx, s);
      ctx.drawImage(picture.canvas, -MAP_EXTENT, -MAP_EXTENT, 2 * MAP_EXTENT, 2 * MAP_EXTENT);
      for (const inset of picture.insets) ctx.drawImage(inset.canvas, inset.x0, inset.z0, inset.size, inset.size);
      ctx.restore();
      // The badges stay upright as the map turns under them. Where they would crowd each
      // other, the more important ones show.
      const shown = [];
      // The traveller who needs help, while it waits, the workshop to tow it to, the place the
      // trailer on the hitch is for, the lorries stuck in the snow, the cars for the tow truck and
      // the first responder's base go with the places. The fires for the fire engine come before
      // them all, as on the map, so one by a place (the fishing hut's, say) isn't lost under it.
      const marks = [STRANDED_MARK, WORKSHOP_MARK, TOW_MARK, ...LORRY_MARKS, ...JOB_MARKS, ...BASE_MARKS];
      const burning = FIRE_MARKS.filter(mark => mark.shown);
      // The picture of a first responder's base at a place stands in for the place's while it shows.
      const places = [
        ...burning,
        ...MAP_PLACES.map(place => baseAt(place.id) ?? place),
        ...marks.filter(mark => mark.shown && !mark.place),
      ];
      for (const place of places) {
        const dx = place.x - x;
        const dz = place.z - z;
        let px = cx + (dx * cos - dz * sin) * s;
        let py = cy + (dx * sin + dz * cos) * s;
        let badge = BADGE;
        if (Math.hypot(px - r, py - r) > r - badge / 2) {
          if (Math.hypot(dx, dz) > AROUND) continue;
          // Out of reach: on the rim, where the line from the car towards it crosses it.
          badge = PIN;
          const length = Math.hypot(px - cx, py - cy) || 1;
          const [ux, uy] = [(px - cx) / length, (py - cy) / length];
          const [ox, oy] = [cx - r, cy - r];
          const along = ox * ux + oy * uy;
          const rim = r - badge / 2 - 1;
          const t = -along + Math.sqrt(Math.max(0, along * along - (ox * ox + oy * oy) + rim * rim));
          [px, py] = [cx + ux * t, cy + uy * t];
        }
        if (shown.some(other => Math.hypot(other.px - px, other.py - py) < (other.badge + badge) * 0.45)) continue;
        shown.push({ place, px, py, badge });
      }
      for (const { place, px, py, badge } of shown.reverse()) {
        ctx.drawImage(badges.get(place.id), px - badge / 2, py - badge / 2, badge, badge);
      }
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(ARROW_SIZE / 24, ARROW_SIZE / 24);
    ctx.translate(-12, -12);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#fffdf4';
    ctx.fillStyle = '#e8813a';
    ctx.shadowColor = 'rgba(30, 50, 40, 0.35)';
    ctx.shadowBlur = 3 * ratio;
    ctx.stroke(arrow);
    ctx.shadowColor = 'transparent';
    ctx.fill(arrow);
    ctx.restore();
    last = picture.canvas ? { x, z, heading } : null;
    draws++;
  }

  new ResizeObserver(() => {
    if (!shown) return;
    measure();
    draw();
  }).observe(button);

  return {
    /** Shows or hides it. The map's picture is painted, a little each frame, the first time it shows. */
    setVisible(on) {
      shown = on;
      button.hidden = !on;
      if (!on) return;
      measure();
      draw();
      if (!picture.canvas) picture.prepare(4).then(() => shown && draw());
    },
    /** Called every frame; it draws when it's due and the car has moved or turned. */
    update(now) {
      if (!shown || !size || now - lastDraw < EVERY) return;
      // On the way to a far land its picture is painted, before the edge of it comes on to the map.
      if (!far && FAR_LANDS.some(land => farFrom(land, car.x, car.z) < AROUND)) {
        far = true;
        picture.prepareFar(3).then(() => (last = null));
      }
      if (last && last.x === car.x && last.z === car.z && last.heading === car.heading) return;
      lastDraw = now;
      draw();
    },
    getState: () => ({ shown, ready: Boolean(picture.canvas), draws, size }),
  };
}
