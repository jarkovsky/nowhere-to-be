// What pops into the picture as the car drives along: `npm run popin`. A tree that changes shape, a
// shadow that starts, grass that begins and a place that is put up all change the picture in one
// frame, and that is what catches the eye. This moves the car along a route (routes.mjs) in small
// even steps, the world's clock standing still, and after each step draws the world as it now is from
// where the camera was before it. Nothing has moved between that picture and the one before, so
// whatever differs has popped. The car itself is left out, and the ground right under it.
//
//   npm run popin                         the usual routes
//   npm run popin -- --routes=forest,gorge    or --routes=all
//   npm run popin -- --metres=300         how much of each route (300), --from=100 how far along it to begin (0)
//   npm run popin -- --step=0.5           how far the car moves between two pictures, in metres
//   npm run popin -- --sky=day --hour=0.45    day, sunset, night, rain, blizzard or auto, and the time of day as a share of it (0.45)
//   npm run popin -- --running            lets the clock run as if the car were driven at 12 m/s: for changes made
//                                         over time rather than by distance. Whatever moves of itself counts too.
//   npm run popin -- --keep=4             how many of each route's worst pops are kept as pictures (4), in --out=visuals/popin
//   npm run popin -- --dist=dir           a build of the game made earlier (`vite build --mode bench --minify false
//                                         --outDir dir`) rather than one made now; --no-build is dist-bench as it is
//   npm run popin -- --json=out.json      keeps the numbers; --compare=before.json sets them beside older ones and
//                                         fails if any route pops more
//   npm run popin -- --check              tries the meter itself: it must find nothing while the car stands still, and
//                                         a stone put 40 m ahead, and the sun's shadows switched off
//
//   npm run popin -- --film=now.mp4 --routes=forest --metres=200    a film of the drive instead, as it is played:
//                                         always the same drive. With --beside=before.mp4 also one of both, side by side.
//
// For each route: "pops" is how many patches of the picture changed at once in 100 m, big enough to be
// seen (over 20 dots of a picture 576 across), "big" how many of those took up more than a thousandth
// of the picture, "changed" how much of the picture changed in 100 m in all, in hundredths of it, and
// "worst" the largest pop, in thousandths of the picture, with where on the route it was. "jumps" are the
// steps at which the picture as it is seen, camera moving, changed far more than at those round it.
//
// What a shader works out from how far off the camera is looks the same from the same place, so it is
// no pop here. Only a very large one shows, as a jump: whether such a change is soft enough is for the
// film, and the eye.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PACES, chosenRoutes, drivingSource, flag, openBrowser, option, serveGame } from './drive.mjs';

const USUAL = ['first', 'valley', 'forest', 'gorge', 'newtown', 'rainforest'];
const chosen = chosenRoutes(USUAL);
const film = option('film');
const settings = {
  metres: Number(option('metres', 300)),
  from: Number(option('from', 0)),
  step: Number(option('step', 0.5)),
  running: flag('running'),
  sky: option('sky', 'day'),
  hour: Number(option('hour', 0.45)),
  keep: Number(option('keep', 4)),
  pace: option('pace', 'pedal'),
  most: PACES[option('pace', 'pedal')],
};
const out = option('out', 'visuals/popin');
/** The game's own shape on a laptop's screen, a dot for a dot. */
const VIEW = { width: 1152, height: 744 };

/** Takes the frames out of the browser's hands: the game's next one is drawn when `__frames.next(ms)` says, `ms` after the last. */
function takeFrames() {
  let seed = 7;
  Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const request = window.requestAnimationFrame.bind(window);
  const frames = (window.__frames = {
    held: false,
    waiting: null,
    now: 0,
    next(ms) {
      const callback = frames.waiting;
      frames.waiting = null;
      callback((frames.now += ms));
    },
  });
  window.requestAnimationFrame = callback => {
    if (callback.name !== 'frame') return request(callback);
    frames.waiting = callback;
    if (!frames.held)
      request(time => {
        if (frames.held || frames.waiting !== callback) return;
        frames.now = time;
        frames.waiting = null;
        callback(time);
      });
    return 0;
  };
}

/** Puts the car at the start of the route, everything near it built and drawn, and holds the frames. */
async function getReady({ name, from, sky, hour }) {
  const g = window.__game;
  const { ROUTES, lineOf } = window.__routes;
  const line = lineOf(ROUTES[name](g.layout)).slice(from);
  const [start] = line;
  if (name !== 'first' || from) await g.teleport(start.x, start.z, start.heading);
  g.setSky(sky);
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  // The first of a visit is left as it is, the places far off still being built.
  if (name !== 'first') {
    await wait(2600);
    await g.buildAll();
    await wait(400);
  }
  // A day is six minutes of the game's clock.
  g.setClock(hour * 360);
  window.__frames.held = true;
  window.__popin.line = line;
  // The light and the weather ease to what they were set to.
  for (let i = 0; i < 120; i++) {
    window.__frames.next(50);
    if (i % 10 === 0) await wait(0);
  }
  return line.length;
}

/** What the page measures with, as `window.__popin`. */
function installMeter() {
  /** Two pictures are compared at half their size, so that a single dot at an edge doesn't count. */
  const HALF = 2;
  /** How much a dot must change to count, of 255, and how many dots across a patch is, and how many of it must have changed. */
  const SEEN = 14;
  const PATCH = 6;
  const FULL = 8;
  /** The fewest dots a pop is made of. */
  const LEAST = 20;
  /** The margin left out round the picture, as a share of it: what leaves the view is let go of there. */
  const MARGIN = 0.02;

  function createMeter({ keep }) {
    const g = window.__game;
    const { renderer, scene, camera, car, state } = g.debug;
    const gl = renderer.getContext();
    const width = gl.drawingBufferWidth;
    const height = gl.drawingBufferHeight;
    const across = Math.floor(width / HALF);
    const down = Math.floor(height / HALF);
    const [columns, rows] = [Math.ceil(across / PATCH), Math.ceil(down / PATCH)];
    /** A picture as it was drawn, bottom row first, and at half its size, top row first. */
    const picture = () => ({
      full: new Uint8Array(width * height * 4),
      half: new Uint8ClampedArray(across * down * 3),
    });
    /** Of the view now, of the view before, and of the view before as the world is now. */
    let now = picture();
    let was = picture();
    let again = picture();
    const eye = camera.clone();
    const at = { x: state.x, y: 0, z: state.z };
    let first = true;
    const worst = [];
    const diff = new Uint8Array(across * down);

    function read(into) {
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, into.full);
      const { full, half } = into;
      for (let y = 0, n = 0; y < down; y++) {
        const a = (height - 1 - y * 2) * width * 4;
        const b = a - width * 4;
        for (let x = 0; x < across; x++) {
          const i = a + x * 8;
          const j = b + x * 8;
          for (let k = 0; k < 3; k++) half[n++] = (full[i + k] + full[i + 4 + k] + full[j + k] + full[j + 4 + k]) >> 2;
        }
      }
    }

    // Each time the game draws the world, it is read, and drawn again as the camera saw it before.
    const render = renderer.render;
    let drawn = false;
    renderer.render = (...args) => {
      if (args[0] !== scene || args[1] !== camera) return render.apply(renderer, args);
      car.root.visible = false;
      render.call(renderer, scene, camera);
      read(now);
      if (!first) {
        render.call(renderer, scene, eye);
        read(again);
      }
      car.root.visible = true;
      drawn = true;
    };

    /** The part of the picture the car and the ground round it take up, as `eye` sees it. */
    function underCar() {
      const box = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
      const p = eye.position.clone();
      const ground = car.root.position.y;
      for (const [x, z] of [
        [at.x, at.z],
        [state.x, state.z],
      ])
        for (const dx of [-3.4, 3.4])
          for (const dz of [-3.4, 3.4])
            for (const dy of [-0.5, 2.6]) {
              p.set(x + dx, ground + dy, z + dz).project(eye);
              const [u, v] = [((p.x + 1) / 2) * across, ((1 - p.y) / 2) * down];
              box.x0 = Math.min(box.x0, u);
              box.x1 = Math.max(box.x1, u);
              box.y0 = Math.min(box.y0, v);
              box.y1 = Math.max(box.y1, v);
            }
      return box;
    }

    /** How many dots differ between two pictures, noted one by one in `diff`, but for those in `skip`. */
    function compare(a, b, skip) {
      const [mx, my] = [Math.ceil(across * MARGIN), Math.ceil(down * MARGIN)];
      let changed = 0;
      diff.fill(0);
      for (let y = my; y < down - my; y++) {
        const beside = skip && y >= skip.y0 && y <= skip.y1;
        for (let x = mx; x < across - mx; x++) {
          if (beside && x >= skip.x0 && x <= skip.x1) continue;
          const i = (y * across + x) * 3;
          const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
          if (d <= SEEN) continue;
          diff[y * across + x] = d;
          changed++;
        }
      }
      return changed;
    }

    /** The pops in `diff`: the patches of it that changed, those that touch taken together. */
    function gather() {
      const count = new Uint16Array(columns * rows);
      const sum = new Uint32Array(columns * rows);
      for (let y = 0; y < down; y++)
        for (let x = 0; x < across; x++) {
          const d = diff[y * across + x];
          if (!d) continue;
          const patch = Math.floor(y / PATCH) * columns + Math.floor(x / PATCH);
          count[patch]++;
          sum[patch] += d;
        }
      const pops = [];
      const stack = [];
      for (let start = 0; start < count.length; start++) {
        if (count[start] < FULL) continue;
        const pop = { dots: 0, sum: 0, x0: columns, x1: 0, y0: rows, y1: 0 };
        stack.push(start);
        while (stack.length) {
          const patch = stack.pop();
          if (count[patch] < FULL) continue;
          const [px, py] = [patch % columns, Math.floor(patch / columns)];
          pop.dots += count[patch];
          pop.sum += sum[patch];
          count[patch] = 0;
          Object.assign(pop, {
            x0: Math.min(pop.x0, px),
            x1: Math.max(pop.x1, px),
            y0: Math.min(pop.y0, py),
            y1: Math.max(pop.y1, py),
          });
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const [x, y] = [px + dx, py + dy];
              if (x >= 0 && y >= 0 && x < columns && y < rows) stack.push(y * columns + x);
            }
        }
        if (pop.dots < LEAST) continue;
        // How big and how strong it is, together: thousandths of the picture turned from black to white.
        pop.size = (pop.sum / 255 / (across * down)) * 1000;
        const px = ((pop.x0 + pop.x1 + 1) / 2) * PATCH;
        const py = ((pop.y0 + pop.y1 + 1) / 2) * PATCH;
        pops.push({
          share: (pop.dots / (across * down)) * 1000,
          size: pop.size,
          middle: [px / across, py / down],
          box: [pop.x0 * PATCH * HALF, pop.y0 * PATCH * HALF, (pop.x1 + 1) * PATCH * HALF, (pop.y1 + 1) * PATCH * HALF],
        });
      }
      return pops.sort((a, b) => b.size - a.size);
    }

    return {
      /** Draws the next frame, `ms` after the last, and gives what popped with it. */
      next(ms, metre) {
        drawn = false;
        window.__frames.next(ms);
        if (!drawn) throw new Error('The game drew nothing');
        let found = null;
        if (!first) {
          const changed = compare(was.half, again.half, underCar());
          const pops = gather();
          const flow = compare(was.half, now.half, underCar()) / (across * down);
          found = { metre, changed: changed / (across * down), flow, pops };
          const [top] = pops;
          if (top && keep && (worst.length < keep || top.size > worst.at(-1).size)) {
            // Of one thing changing over several steps, the worst.
            const same = worst.findIndex(other => Math.abs(other.metre - metre) < 2);
            if (same < 0 || worst[same].size < top.size) {
              if (same >= 0) worst.splice(same, 1);
              worst.push({ metre, size: top.size, pops, before: was.full.slice(), after: again.full.slice() });
              worst.sort((a, b) => b.size - a.size);
              worst.length = Math.min(worst.length, keep);
            }
          }
        }
        [was, now] = [now, was];
        // The picture just taken is the one to hold the next against, from the same place.
        eye.copy(camera);
        eye.updateMatrixWorld();
        Object.assign(at, { x: state.x, z: state.z });
        first = false;
        return found;
      },
      /** The worst pops as pictures: before and after, ringed, and the ringed part of both larger below. */
      pictures() {
        const canvasOf = full => {
          const canvas = new OffscreenCanvas(width, height);
          const context = canvas.getContext('2d');
          const image = context.createImageData(width, height);
          for (let y = 0; y < height; y++)
            image.data.set(full.subarray((height - 1 - y) * width * 4, (height - y) * width * 4), y * width * 4);
          for (let i = 3; i < image.data.length; i += 4) image.data[i] = 255;
          context.putImageData(image, 0, 0);
          return canvas;
        };
        return worst.map(({ metre, size, pops, before, after }) => {
          const sheet = document.createElement('canvas');
          sheet.width = width * 2 + 8;
          sheet.height = Math.round(height * 1.75) + 8;
          const context = sheet.getContext('2d');
          context.fillStyle = '#fff';
          context.fillRect(0, 0, sheet.width, sheet.height);
          const [x0, y0, x1, y1] = pops[0].box;
          const closeTall = sheet.height - height - 8;
          const zoom = Math.min(6, Math.max(1, Math.min(width / (x1 - x0 + 60), closeTall / (y1 - y0 + 60))));
          const [cw, ch] = [width / zoom, closeTall / zoom];
          const cx = Math.max(0, Math.min(width - cw, (x0 + x1 - cw) / 2));
          const cy = Math.max(0, Math.min(height - ch, (y0 + y1 - ch) / 2));
          [before, after].map(canvasOf).forEach((canvas, side) => {
            const left = side * (width + 8);
            context.drawImage(canvas, left, 0);
            context.imageSmoothingEnabled = false;
            context.drawImage(canvas, cx, cy, cw, ch, left, height + 8, width, closeTall);
            pops.slice(0, 12).forEach((pop, i) => {
              const [a, b, c, d] = pop.box;
              context.strokeStyle = i ? '#ffb000' : '#ff2060';
              context.lineWidth = 2;
              context.strokeRect(left + a - 5, b - 5, c - a + 10, d - b + 10);
            });
          });
          return { metre, size, data: sheet.toDataURL('image/png').split(',')[1] };
        });
      },
    };
  }
  window.__popin = { createMeter };
}

/** Moves the car on along the line from step `from` to step `to`, and gives what popped at each. */
async function walk({ from, to, step, running }) {
  const g = window.__game;
  const popin = window.__popin;
  const { line } = popin;
  const speed = 12;
  const found = [];
  for (let i = from; i < to; i++) {
    const s = i * step;
    const k = Math.min(line.length - 2, Math.floor(s));
    const [a, b] = [line[k], line[k + 1]];
    const t = Math.min(1, s - k);
    const turn = Math.atan2(Math.sin(b.heading - a.heading), Math.cos(b.heading - a.heading));
    g.moveTo(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, a.heading + turn * t, running ? speed : 0);
    const seen = popin.meter.next(running ? (step / speed) * 1000 : 0, s);
    if (seen) found.push(seen);
    // What the browser does in between, it does here: shaders coming ready, places coming in.
    await new Promise(resolve => setTimeout(resolve));
  }
  return found;
}

/** Whether the meter is quiet where nothing changes and loud where something does. */
async function check(browser, url, name) {
  const { context, page } = await openAt(browser, url, name);
  try {
    const found = await page.evaluate(() => {
      const { scene, sun, camera, car } = window.__game.debug;
      const { createMeter } = window.__popin;
      const meter = createMeter({ keep: 0 });
      const count = () => {
        const { pops, changed } = meter.next(0, 0);
        return { pops: pops.length, changed: changed * 1000 };
      };
      meter.next(0, 0);
      const still = count();
      // A stone of the plainest kind, made out of a wheel so that nothing has to be brought in for it.
      const wheel = car.wheels[0].tire;
      const stone = wheel.clone();
      const box = stone.geometry.boundingBox ?? (stone.geometry.computeBoundingBox(), stone.geometry.boundingBox);
      stone.scale.setScalar(1.5 / (box.max.y - box.min.y));
      camera.getWorldDirection(stone.position).multiplyScalar(40).add(camera.position);
      // As high as the camera, so that the ground isn't in front of it.
      stone.position.y = camera.position.y;
      stone.layers.set(0);
      stone.frustumCulled = false;
      scene.add(stone);
      stone.updateMatrixWorld(true);
      const put = count();
      const after = count();
      scene.remove(stone);
      const taken = count();
      const { intensity } = sun.shadow;
      sun.shadow.intensity = 0;
      const lit = count();
      sun.shadow.intensity = intensity;
      return { still, put, after, taken, lit };
    });
    const right =
      !found.still.changed && !found.after.changed && found.put.pops > 0 && found.taken.pops > 0 && found.lit.pops > 0;
    const told = Object.entries(found).map(([what, { pops, changed }]) => `${what} ${pops} (${changed.toFixed(2)})`);
    console.log(
      `${name.padEnd(11)} ${right ? 'as it should be' : 'NOT RIGHT'}: pops (thousandths changed): ${told.join(', ')}`,
    );
    return right;
  } finally {
    await context.close();
  }
}

async function openAt(browser, url, name) {
  const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('pageerror', error => console.log(`  page error: ${error.message}`));
  await page.addInitScript(takeFrames);
  await page.addInitScript(drivingSource);
  // Without the frame cap a frame can be drawn with no time gone by.
  await page.goto(`${url}?uncapped`);
  await page.waitForFunction(() => !document.getElementById('play').disabled, null, { timeout: 180000 });
  await page.getByRole('button', { name: 'Play' }).click();
  await page.evaluate(installMeter);
  const { from, sky, hour } = settings;
  const length = await page.evaluate(getReady, { name, from, sky, hour });
  return { context, page, length };
}

const middleOf = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

/** The numbers of one route from what was found at each step. */
function summed(found, metres) {
  const pops = found.flatMap(({ metre, pops }) => pops.map(pop => ({ metre, ...pop })));
  const hundreds = metres / 100;
  const worst = pops.reduce((most, pop) => (pop.size > (most?.size ?? 0) ? pop : most), null);
  // Steps that stand out from those round them.
  const jumps = found.filter(({ flow }, i) => {
    const round = found.slice(Math.max(0, i - 6), i + 7).filter((_, k) => k !== Math.min(i, 6));
    const usual = middleOf(round.map(other => other.flow));
    return flow > usual * 1.5 + 0.004;
  });
  return {
    metres,
    pops: pops.length / hundreds,
    big: pops.filter(pop => pop.share > 1).length / hundreds,
    changed: (found.reduce((sum, { changed }) => sum + changed, 0) * 100) / hundreds,
    worst: worst && { size: worst.size, share: worst.share, metre: worst.metre, middle: worst.middle },
    jumps: jumps.map(({ metre }) => metre),
    // The steps with most in them, for finding them again.
    steps: [...found]
      .map(({ metre, changed, pops }) => ({ metre, changed: changed * 100, pops: pops.length }))
      .filter(({ pops }) => pops)
      .sort((a, b) => b.changed - a.changed)
      .slice(0, 12),
  };
}

async function measure(browser, url, name) {
  const { context, page, length } = await openAt(browser, url, name);
  try {
    const metres = Math.min(settings.metres, length - 12);
    const steps = Math.floor(metres / settings.step);
    await page.evaluate(({ keep }) => (window.__popin.meter = window.__popin.createMeter({ keep })), settings);
    const found = [];
    const { step, running } = settings;
    for (let from = 0; from < steps; from += 50) {
      found.push(...(await page.evaluate(walk, { from, to: Math.min(steps, from + 50), step, running })));
    }
    const pictures = await page.evaluate(() => window.__popin.meter.pictures());
    if (pictures.length) mkdirSync(out, { recursive: true });
    const files = pictures.map(({ metre, data }, i) => {
      const file = path.join(out, `${name}-${i + 1}-at-${Math.round(metre + settings.from)}m.png`);
      writeFileSync(file, Buffer.from(data, 'base64'));
      return file;
    });
    return { ...summed(found, metres), files };
  } finally {
    await context.close();
  }
}

/** Films route `name` as it is played, the driver at the wheel and the clock running at 30 pictures a second, whatever this machine makes of it. */
async function filmed(browser, url, name, file) {
  const { context, page } = await openAt(browser, url, name);
  const folder = mkdtempSync(path.join(tmpdir(), 'film-'));
  try {
    await page.evaluate(({ most }) => {
      const g = window.__game;
      const { state, moving, renderer, scene } = g.debug;
      const driver = window.__routes.createDriver(window.__popin.line, { most });
      g.drive(() => driver.drive(state, 1 / 60, moving));
      const render = renderer.render;
      const film = (window.__film = { driver, want: false, picture: null });
      renderer.render = (...args) => {
        render.apply(renderer, args);
        if (args[0] === scene && film.want) film.picture = renderer.domElement.toDataURL('image/jpeg', 0.93);
      };
    }, settings);
    let count = 0;
    for (;;) {
      const { pictures, at, done } = await page.evaluate(async () => {
        const { __film: film, __frames: frames } = window;
        const pictures = [];
        for (let i = 0; i < 15 && !film.driver.done; i++) {
          film.want = false;
          frames.next(1000 / 60);
          film.want = true;
          frames.next(1000 / 60);
          pictures.push(film.picture.split(',')[1]);
          await new Promise(resolve => setTimeout(resolve));
        }
        return { pictures, at: film.driver.at, done: film.driver.done };
      });
      for (const data of pictures)
        writeFileSync(path.join(folder, `${String(count++).padStart(5, '0')}.jpg`), Buffer.from(data, 'base64'));
      if (done || at >= settings.metres) break;
    }
    mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
    const made = ffmpeg('-framerate', '30', '-i', path.join(folder, '%05d.jpg'), ...AS_FILM, file);
    if (!made) throw new Error('ffmpeg, which puts the pictures together as a film, is missing or failed');
    console.log(`${file}: ${name}, ${(count / 30).toFixed(0)} s`);
  } finally {
    rmSync(folder, { recursive: true, force: true });
    await context.close();
  }
}

const AS_FILM = ['-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
const ffmpeg = (...args) => {
  const { status, stderr } = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { encoding: 'utf8' });
  if (stderr) console.error(stderr);
  return status === 0;
};

const results = { ...settings, when: new Date().toISOString(), routes: {} };
let failed = false;
let game = null;
let browser = null;
try {
  const dist = option('dist');
  game = await serveGame({ building: !flag('no-build') && !dist, ...(dist && { outDir: path.resolve(dist) }) });
  browser = await openBrowser();
  if (flag('check')) {
    for (const name of chosen) failed = !(await check(browser, game.url, name)) || failed;
  } else if (film) {
    const names = chosen.length > 1 && !option('routes') ? ['forest'] : chosen;
    for (const name of names) {
      const file = names.length > 1 ? film.replace(/(\.\w+)$/, `-${name}$1`) : film;
      await filmed(browser, game.url, name, file);
      const beside = option('beside');
      if (!beside) continue;
      const other = names.length > 1 ? beside.replace(/(\.\w+)$/, `-${name}$1`) : beside;
      const both = file.replace(/(\.\w+)$/, '-beside$1');
      const stacked = '[0:v][1:v]hstack=inputs=2:shortest=1';
      if (ffmpeg('-i', other, '-i', file, '-filter_complex', stacked, ...AS_FILM, both))
        console.log(`${both}: ${other} on the left, ${file} on the right`);
    }
  } else {
    console.log(
      `${settings.metres} m of each route in steps of ${settings.step} m, ${settings.sky}, ${settings.running ? 'the clock running' : 'the clock standing still'}\n`,
    );
    console.log('route       metres | pops/100 m   big  changed | worst         at | jumps');
    for (const name of chosen) {
      const result = await measure(browser, game.url, name);
      results.routes[name] = result;
      const { metres, pops, big, changed, worst, jumps } = result;
      console.log(
        [
          name.padEnd(11),
          metres.toFixed(0).padStart(6),
          '|',
          pops.toFixed(1).padStart(10),
          big.toFixed(1).padStart(5),
          `${changed.toFixed(2)}%`.padStart(8),
          '|',
          (worst?.size ?? 0).toFixed(2).padStart(5),
          (worst ? `${worst.metre.toFixed(0)} m` : '-').padStart(10),
          '|',
          String(jumps.length).padStart(5),
        ].join(' '),
      );
    }
    const files = Object.values(results.routes).flatMap(({ files }) => files);
    if (files.length) console.log(`\nThe worst of them as pictures:\n${files.map(file => `  ${file}`).join('\n')}`);
    if (option('json')) writeFileSync(option('json'), JSON.stringify(results, null, 1));
    if (option('compare')) {
      const before = JSON.parse(readFileSync(option('compare'), 'utf8'));
      console.log(`\nAgainst ${option('compare')}:`);
      for (const [name, now] of Object.entries(results.routes)) {
        const was = before.routes[name];
        if (!was) continue;
        // A little either way is the same: what streams in depends on the machine. How much changed in all doesn't
        // count against it: what changes shape a leaf at a time changes more dots than a swap, and none that are seen.
        const worse = now.pops > was.pops * 1.2 + 2 || now.big > was.big * 1.1 + 0.5;
        const better = now.pops < was.pops * 0.8 - 2 || now.big < was.big * 0.9 - 0.5;
        failed ||= worse;
        const verdict = worse ? 'WORSE ' : better ? 'better' : 'same  ';
        const pair = (a, b, digits = 1) => `${a.toFixed(digits)} -> ${b.toFixed(digits)}`;
        console.log(
          `  ${name.padEnd(11)} ${verdict} pops ${pair(was.pops, now.pops)}, big ${pair(was.big, now.big)}, changed ${pair(was.changed, now.changed, 2)}%, worst ${pair(was.worst?.size ?? 0, now.worst?.size ?? 0, 2)}`,
        );
      }
    }
  }
} finally {
  await browser?.close();
  await game?.close();
}
if (failed) process.exit(1);
