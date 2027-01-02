// The full-screen map in the menu: the valley from above, north up, with a picture for each
// place and an arrow for the car pointing the way it faces. It opens on the car and can be
// dragged about and zoomed with a finger, a mouse or the keys. Tapping a place's picture, or a fire's
// while the fire engine is driven, takes the car there: the map fades to paper, and `onTravel` is told
// which place.
import { clamp, smoothstep } from '../core/math.js';
import {
  FERRY_LANE,
  FOOTHILLS,
  FOREST,
  GORGE,
  NEWTOWN,
  BEACH,
  HARBOUR,
  FROZENSEA,
  HARBOUR_LANE,
  ISLAND,
  LAKELAND,
  LOFOTEN,
  MOUNTAINS,
  ROCKTOWN,
  VALLEY_RADIUS,
  FAR_LANDS,
} from '../world/layout.js';
import {
  MAP_PLACES,
  PAPER,
  STRANDED_MARK,
  WORKSHOP_MARK,
  TOW_MARK,
  LORRY_MARKS,
  JOB_MARKS,
  FIRE_MARKS,
  BASE_MARKS,
  arrowMarkup,
  badgeMarkup,
  baseAt,
  drawMapLines,
  drawOpenSea,
} from './mapart.js';

/** How many metres fit across the shorter side of the screen when the map opens. */
const OPENING_SPAN = 600;
/** And how many when it is zoomed out as far as it goes. */
const FARTHEST_SPAN =
  2 * Math.max(...FAR_LANDS.map(({ x, z, half }) => Math.max(Math.abs(x) + half.x, Math.abs(z) + half.z))) + 160;
/** The closest it zooms in, in CSS pixels to a metre. */
const CLOSEST = 2.6;
/** How far a press of a zoom button or key zooms. */
const ZOOM_STEP = 1.6;
/** How far an arrow key moves the map, in CSS pixels. */
const PAN_STEP = 80;
/** A touch that moves less than this, in CSS pixels, and lifts within `TAP_TIME` ms is a tap. */
const TAP_SLOP = 10;
const TAP_TIME = 500;
/** The map can be centred this far from the ferry's route along the fjord, in metres. */
const FJORD_REACH = 90;
/** How close to a picture, in CSS pixels, a tap picks it. */
const TAP_REACH = 30;
/** How much nearer than it is a fire's picture counts as: it lies over the places', so a tap where they meet is its. */
const OVER_PLACES = 8;
/** How long the map takes to fade to paper before the car is moved, in milliseconds. */
const FADE = 400;

/**
 * `page` is the map's page in the menu and `car` the car's live state, read each time the map
 * opens. `onTravel(place)` is called once a tapped place's picture has faded the map out.
 */
export function createMapView(page, picture, car, onTravel = () => {}) {
  const view = page.querySelector('.map-view');
  const canvas = view.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const layer = view.querySelector('.map-places');
  const you = view.querySelector('.map-you');
  const camera = { x: 0, z: 0, scale: 1 };
  const player = { x: 0, z: 0, heading: 0 };
  let markers = null;
  /** The stranded traveller's picture, shown while it waits. It can't be tapped. */
  let stranded = null;
  /** The workshop a car on tow is taken to, while it is. */
  let workshop = null;
  /** The picture of where the trailer on the car's hitch is to go, shown while there is one. */
  let towing = null;
  /** The pictures of the lorries stuck in the snow, shown while they wait. */
  let lorries = [];
  /** The pictures of the vehicles standing about for the tow truck, shown while it is driven. */
  let jobs = [];
  /** The pictures of the fires for the fire engine, shown while it is driven. They can be tapped, as the places' can. */
  let fires = [];
  /** The pictures of the first responders' bases, each shown while its vehicle is driven. */
  let bases = [];
  /** Gives a marker the picture of `mark`, if it has another. */
  function showPicture(element, mark) {
    if (element.dataset.picture === mark.id) return;
    element.dataset.picture = mark.id;
    element.setAttribute('aria-label', mark.name);
    element.title = mark.name;
    element.style.setProperty('--badge', mark.color);
    element.innerHTML = badgeMarkup(mark);
  }
  let open = false;
  /** Whether there has been a picture to show since it opened. */
  let shows = false;
  let box = { left: 0, top: 0, width: 1, height: 1 };
  let ratio = 1;
  let queued = false;
  let tidiedAt = 0;
  /** While a finger or the wheel is moving the map, only the picture is drawn, which is quick. */
  let moving = false;
  let wheeling = 0;
  /** The paper the map fades to when a place is tapped. */
  const veil = document.createElement('div');
  veil.className = 'map-veil';
  view.append(veil);
  let travelling = 0;

  /** A picture that takes the car to `place`, at a tap or from the keyboard. */
  function buildMarker(place, label) {
    const marker = document.createElement('span');
    marker.className = 'map-place';
    marker.setAttribute('role', 'button');
    marker.setAttribute('aria-label', label);
    marker.style.setProperty('--badge', place.color);
    marker.innerHTML = badgeMarkup(place);
    // From the keyboard too: Tab to a picture, and Enter or Space takes the car there.
    marker.addEventListener('keydown', event => {
      if (event.code !== 'Enter' && event.code !== 'Space') return;
      event.preventDefault();
      go(place);
    });
    // Reached with Tab while it is off the screen, the map moves to it.
    marker.addEventListener('focus', () => {
      const [dx, dy] = [(place.x - camera.x) * camera.scale, (place.z - camera.z) * camera.scale];
      if (Math.abs(dx) > box.width / 2 || Math.abs(dy) > box.height / 2) panBy(-dx, -dy);
    });
    return { place, marker };
  }

  /** The badges for the places and the car's arrow, made the first time the map opens. */
  function build() {
    markers = MAP_PLACES.map(place => buildMarker(place, `Go to ${place.name}`));
    layer.append(...markers.map(({ marker }) => marker));
    stranded = document.createElement('span');
    workshop = document.createElement('span');
    towing = document.createElement('span');
    lorries = LORRY_MARKS.map(() => document.createElement('span'));
    jobs = JOB_MARKS.map(() => document.createElement('span'));
    fires = FIRE_MARKS.map(mark => buildMarker(mark, 'Go to the fire'));
    bases = BASE_MARKS.map(() => document.createElement('span'));
    for (const element of [stranded, workshop, towing, ...lorries, ...jobs, ...bases]) {
      element.className = 'map-place';
      element.setAttribute('role', 'img');
      layer.append(element);
    }
    // Over all the others.
    layer.append(...fires.map(({ marker }) => marker));
    showPicture(workshop, WORKSHOP_MARK);
    you.innerHTML = arrowMarkup();
  }

  function measure() {
    const rect = view.getBoundingClientRect();
    // Its size as laid out, not as drawn: the menu pops in from a little smaller, and a map opened while
    // it does so would otherwise be drawn for a smaller screen than it has, and a tap on a picture missed.
    const [wide, high] = [view.clientWidth || rect.width, view.clientHeight || rect.height];
    box = { left: rect.left, top: rect.top, width: Math.max(1, wide), height: Math.max(1, high) };
    ratio = Math.min(devicePixelRatio || 1, 2);
    // Setting a canvas's size wipes it, so only when it has changed.
    const [width, height] = [Math.round(box.width * ratio), Math.round(box.height * ratio)];
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      redraw();
    }
  }

  /** The whole world fits on the screen at the farthest zoom, from the northwoods to the swamp. */
  const farthest = () => Math.min(box.width, box.height) / FARTHEST_SPAN;
  const opening = () => Math.min(box.width, box.height) / OPENING_SPAN;

  /**
   * Keeps the zoom in range and the middle of the screen inside the fence: the valley's, the
   * lakeland's, the rock town's, the foothills', the mountains', the forest's, the Lofoten coast's,
   * the harbour's, the island's or a far land's, or the water on the way to the coast or the island
   * or the road to a far land, which it can be panned along.
   */
  function settle() {
    camera.scale = clamp(camera.scale, farthest(), CLOSEST);
    // Zoomed out nearly to the whole world, it is drawn to the middle, so that none of it is off the screen.
    const all = smoothstep(farthest() / camera.scale, 0.8, 1);
    if (box.height < box.width) camera.z *= 1 - all;
    else camera.x *= 1 - all;
    // The nearest point of each place the map may be centred on.
    const discs = [
      { x: 0, z: 0, radius: VALLEY_RADIUS },
      { x: LOFOTEN.x, z: LOFOTEN.z, radius: LOFOTEN.radius },
      { x: LAKELAND.x, z: LAKELAND.z, radius: LAKELAND.radius },
      { x: ROCKTOWN.x, z: ROCKTOWN.z, radius: ROCKTOWN.radius },
      { x: FOOTHILLS.x, z: FOOTHILLS.z, radius: FOOTHILLS.radius },
      // The mountains' capsule, as a row of discs along it.
      ...[-1, -0.5, 0, 0.5, 1].map(k => ({ ...MOUNTAINS.spot(0, k * MOUNTAINS.half), radius: MOUNTAINS.radius })),
      // The forest is long from north to south, so it is three discs end to end.
      ...[-1, 0, 1].map(k => ({
        x: FOREST.x,
        z: FOREST.z + k * (FOREST.half[1] - FOREST.half[0]),
        radius: FOREST.half[0],
      })),
      { x: HARBOUR.x, z: HARBOUR.z, radius: HARBOUR.radius },
      { x: ISLAND.x, z: ISLAND.z, radius: ISLAND.radius },
      // The gorge's capsule, as a row of discs from west to east.
      ...[-1, -0.5, 0, 0.5, 1].map(k => ({ x: GORGE.x + k * GORGE.half, z: GORGE.z, radius: GORGE.radius })),
      // The ice harbour, and the frozen sea's northern shore.
      { x: FROZENSEA.south.x - 40, z: FROZENSEA.south.z, radius: 60 },
      { x: FROZENSEA.north.x + 20, z: FROZENSEA.north.z, radius: 170 },
      // The new town's square, as one disc round it.
      { x: NEWTOWN.x, z: NEWTOWN.z, radius: NEWTOWN.half * 1.2 },
      // The beach, as a row of discs down the length of it.
      ...[0, 1, 2, 3, 4].map(k => ({ x: BEACH.x + 10, z: BEACH.north + 85 + k * 170, radius: 125 })),
      // The far lands, a disc each, and the roads to them.
      ...FAR_LANDS.map(({ x, z, half }) => ({ x, z, radius: Math.max(half.x, half.z) })),
    ];
    let best = null;
    for (const { x, z, radius } of discs) {
      const reach = Math.hypot(camera.x - x, camera.z - z);
      if (reach <= radius) return;
      const point = { x: x + ((camera.x - x) * radius) / reach, z: z + ((camera.z - z) * radius) / reach };
      if (!best || reach - radius < best.apart) best = { ...point, apart: reach - radius };
    }
    // The ferries' routes, down the fjord, over to the island and through the ice, and the roads to the far lands.
    for (const lane of [FERRY_LANE, HARBOUR_LANE, FROZENSEA.lane, ...FAR_LANDS.map(land => land.road)]) {
      const { sample, distance } = lane.nearest(camera.x, camera.z);
      if (distance <= FJORD_REACH) return;
      if (distance - FJORD_REACH < best.apart) {
        const k = FJORD_REACH / distance;
        best = {
          x: sample.x + (camera.x - sample.x) * k,
          z: sample.z + (camera.z - sample.z) * k,
          apart: distance - FJORD_REACH,
        };
      }
    }
    camera.x = best.x;
    camera.z = best.z;
  }

  function panBy(dx, dy) {
    camera.x -= dx / camera.scale;
    camera.z -= dy / camera.scale;
    settle();
    redraw();
  }

  /** Zooms by `factor`, keeping the spot under (sx, sy) on the screen where it is. */
  function zoomAt(factor, sx = box.width / 2, sy = box.height / 2) {
    const before = camera.scale;
    const x = camera.x + (sx - box.width / 2) / before;
    const z = camera.z + (sy - box.height / 2) / before;
    camera.scale = clamp(before * factor, farthest(), CLOSEST);
    camera.x = x - (sx - box.width / 2) / camera.scale;
    camera.z = z - (sy - box.height / 2) / camera.scale;
    settle();
    redraw();
  }

  /** Back to the car, and close enough to see what's round it. */
  function centreOnCar() {
    camera.x = player.x;
    camera.z = player.z;
    camera.scale = Math.max(camera.scale, opening());
    settle();
    redraw();
  }

  /**
   * Hides the badges that would crowd a more important one at this zoom. Only needed when the
   * zoom changes: moving the map doesn't change how close they are to each other.
   */
  function tidy() {
    const size = markers[0].marker.offsetWidth || 34;
    const kept = [];
    for (const { place, marker } of markers) {
      const x = place.x * camera.scale;
      const y = place.z * camera.scale;
      const clear = kept.every(other => Math.hypot(other.x - x, other.y - y) > size);
      marker.classList.toggle('tucked', !clear);
      marker.tabIndex = clear ? 0 : -1;
      if (clear) kept.push({ x, y });
    }
    tidiedAt = camera.scale;
  }

  function draw() {
    queued = false;
    if (!open) return;
    const { width, height } = box;
    const s = camera.scale;
    const ox = width / 2 - camera.x * s;
    const oy = height / 2 - camera.z * s;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, width, height);
    const seen = {
      x0: camera.x - width / 2 / s,
      x1: camera.x + width / 2 / s,
      z0: camera.z - height / 2 / s,
      z1: camera.z + height / 2 / s,
    };
    picture.want('map', seen, redraw);
    // The rest shows as it comes, but not before there is something round the middle of the screen.
    shows ||= picture.shows(camera.x, camera.z);
    view.classList.toggle('waiting', !shows);
    if (shows) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.setTransform(ratio * s, 0, 0, ratio * s, ratio * ox, ratio * oy);
      // The open sea first, out to the map's edge, under the pictures.
      drawOpenSea(ctx, s);
      picture.draw(ctx, seen);
      // The lines again on top, sharp at any zoom and never thinner than they show from afar;
      // once the map stops moving, as there are a lot of them.
      if (!moving && !wheeling) drawMapLines(ctx, s);
    }
    if (Math.abs(s / tidiedAt - 1) > 0.01) tidy();
    for (const { place, marker } of markers) {
      marker.style.translate = `${ox + place.x * s}px ${oy + place.z * s}px`;
      // While its first responder is driven, the picture of a base at a place stands in for the place's.
      const shows = baseAt(place.id) ?? place;
      if ((marker.dataset.picture ?? place.id) === shows.id) continue;
      marker.dataset.picture = shows.id;
      marker.style.setProperty('--badge', shows.color);
      marker.innerHTML = badgeMarkup(shows);
    }
    for (const [element, mark] of [
      [stranded, STRANDED_MARK],
      [workshop, WORKSHOP_MARK],
      [towing, TOW_MARK],
      ...lorries.map((element, k) => [element, LORRY_MARKS[k]]),
      ...jobs.map((element, k) => [element, JOB_MARKS[k]]),
      ...bases.map((element, k) => [element, BASE_MARKS[k]]),
    ]) {
      showPicture(element, mark);
      element.classList.toggle('tucked', !mark.shown || Boolean(mark.place));
      element.style.translate = `${ox + mark.x * s}px ${oy + mark.z * s}px`;
    }
    for (const { place, marker } of fires) {
      marker.classList.toggle('tucked', !place.shown);
      marker.tabIndex = place.shown ? 0 : -1;
      marker.style.translate = `${ox + place.x * s}px ${oy + place.z * s}px`;
    }
    // Forward is -Z at heading 0 and turns anticlockwise as the heading grows; the arrow points up.
    you.style.transform = `translate(${ox + player.x * s}px, ${oy + player.z * s}px) translate(-50%, -50%) rotate(${-player.heading}rad)`;
  }

  function redraw() {
    if (queued || !open) return;
    queued = true;
    requestAnimationFrame(draw);
  }

  // --- Dragging, pinching, the wheel and the keys ---------------------------------------

  const pointers = new Map();
  const local = event => ({ x: event.clientX - box.left, y: event.clientY - box.top });
  /** The finger or button that went down on its own, while it might still be a tap. */
  let tap = null;

  /** The place or the fire whose picture is nearest (sx, sy) and within a tap's reach of it, or null. */
  function placeAt(sx, sy) {
    const s = camera.scale;
    let best = null;
    let nearest = TAP_REACH;
    for (const list of [markers, fires]) {
      for (const { place, marker } of list) {
        if (marker.classList.contains('tucked')) continue;
        const px = box.width / 2 + (place.x - camera.x) * s;
        const py = box.height / 2 + (place.z - camera.z) * s;
        const distance = Math.hypot(px - sx, py - sy);
        if (distance >= TAP_REACH) continue;
        const counts = list === fires ? distance - OVER_PLACES : distance;
        if (counts < nearest) [best, nearest] = [place, counts];
      }
    }
    return best;
  }

  /** Shows which picture is under a finger or the pointer: `mark` is 'pressed' or 'hover'. */
  const marked = { pressed: null, hover: null };
  function mark(kind, place) {
    if (marked[kind] === place) return;
    marked[kind] = place;
    for (const { place: other, marker } of [...markers, ...fires]) marker.classList.toggle(kind, other === place);
    if (kind === 'hover') view.classList.toggle('over-place', Boolean(place));
  }

  /** Fades the map to paper, then has the car taken to `place`. */
  function go(place) {
    if (travelling) return;
    veil.classList.add('on');
    travelling = setTimeout(() => {
      travelling = 0;
      onTravel(place);
    }, FADE);
  }

  view.addEventListener('pointerdown', event => {
    if (!open) return;
    event.preventDefault();
    if (!pointers.size) measure();
    view.setPointerCapture(event.pointerId);
    const point = local(event);
    tap = pointers.size ? null : { id: event.pointerId, ...point, at: event.timeStamp };
    mark('pressed', tap ? placeAt(point.x, point.y) : null);
    pointers.set(event.pointerId, point);
    moving = true;
    view.classList.add('dragging');
  });
  view.addEventListener('pointermove', event => {
    const last = pointers.get(event.pointerId);
    if (!last) {
      // A mouse over the map, with no button down: the picture under it lights up.
      if (open && markers && event.pointerType === 'mouse') {
        // Where the map is now: it may have moved since it was measured, as the menu slid open.
        const rect = view.getBoundingClientRect();
        Object.assign(box, { left: rect.left, top: rect.top });
        const point = local(event);
        mark('hover', travelling ? null : placeAt(point.x, point.y));
      }
      return;
    }
    const point = local(event);
    if (tap && Math.hypot(point.x - tap.x, point.y - tap.y) > TAP_SLOP) {
      tap = null;
      mark('pressed', null);
    }
    const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
    if (!other) panBy(point.x - last.x, point.y - last.y);
    else {
      // Two fingers: zoom by how far they spread, about the point between them, and follow it.
      const spread =
        Math.hypot(point.x - other.x, point.y - other.y) / (Math.hypot(last.x - other.x, last.y - other.y) || 1);
      const before = { x: (last.x + other.x) / 2, y: (last.y + other.y) / 2 };
      zoomAt(spread, before.x, before.y);
      panBy((point.x - last.x) / 2, (point.y - last.y) / 2);
    }
    pointers.set(event.pointerId, point);
  });
  const release = event => {
    if (!pointers.delete(event.pointerId)) return;
    if (tap?.id === event.pointerId && event.type === 'pointerup' && event.timeStamp - tap.at < TAP_TIME) {
      const place = placeAt(tap.x, tap.y);
      if (place) go(place);
    }
    tap = null;
    mark('pressed', null);
    if (pointers.size) return;
    view.classList.remove('dragging');
    moving = false;
    redraw();
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(type, release);
  view.addEventListener('pointerleave', () => mark('hover', null));
  view.addEventListener(
    'wheel',
    event => {
      if (!open) return;
      event.preventDefault();
      // A trackpad pinch comes as a wheel with Ctrl held, in smaller steps.
      const amount = event.deltaY * (event.deltaMode === 1 ? 16 : 1) * (event.ctrlKey ? 0.01 : 0.0015);
      const { x, y } = local(event);
      clearTimeout(wheeling);
      wheeling = setTimeout(() => {
        wheeling = 0;
        redraw();
      }, 150);
      zoomAt(Math.exp(-clamp(amount, -1, 1)), x, y);
    },
    { passive: false },
  );
  view.addEventListener('dblclick', event => {
    const { x, y } = local(event);
    zoomAt(ZOOM_STEP, x, y);
  });

  const buttons = {
    in: () => zoomAt(ZOOM_STEP),
    out: () => zoomAt(1 / ZOOM_STEP),
    me: centreOnCar,
  };
  for (const button of page.querySelectorAll('[data-zoom]')) {
    button.addEventListener('click', () => buttons[button.dataset.zoom]());
  }
  const KEYS = {
    ArrowLeft: () => panBy(PAN_STEP, 0),
    ArrowRight: () => panBy(-PAN_STEP, 0),
    ArrowUp: () => panBy(0, PAN_STEP),
    ArrowDown: () => panBy(0, -PAN_STEP),
    Equal: buttons.in,
    NumpadAdd: buttons.in,
    Minus: buttons.out,
    NumpadSubtract: buttons.out,
  };
  page.addEventListener('keydown', event => {
    if (!open || !KEYS[event.code] || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    KEYS[event.code]();
  });

  // The browser scrolls what holds a picture that takes the focus off the screen, which would leave the
  // pictures beside the map they belong on: it is the map that moves.
  for (const element of [view, layer]) {
    element.addEventListener('scroll', () => element.scrollTo(0, 0));
  }

  new ResizeObserver(() => {
    if (!open) return;
    measure();
    settle();
    draw();
  }).observe(view);

  return {
    /** Opens on the car, at a zoom that shows the places round it. */
    open() {
      if (!markers) build();
      open = true;
      // Back from a trip it comes up at once, not faded in.
      veil.classList.add('instant');
      veil.classList.remove('on');
      void veil.offsetWidth;
      veil.classList.remove('instant');
      Object.assign(player, { x: car.x, z: car.z, heading: car.heading });
      measure();
      Object.assign(camera, { x: player.x, z: player.z, scale: opening() });
      settle();
      draw();
    },
    close() {
      open = false;
      clearTimeout(travelling);
      travelling = 0;
      mark('pressed', null);
      mark('hover', null);
      shows = false;
      picture.want('map', null);
      pointers.clear();
      tap = null;
      moving = false;
      view.classList.remove('dragging');
    },
    getState: () => ({
      open,
      ready: shows && picture.ready(),
      camera: { ...camera },
      arrow: you.style.transform,
      shown: markers ? markers.filter(({ marker }) => !marker.classList.contains('tucked')).length : 0,
      travelling: Boolean(travelling),
    }),
  };
}
