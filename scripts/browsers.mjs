// Whether the game runs and looks the same in the engines people's browsers are made of:
// `npm run browsers`. Everything else here is measured in Chrome, but every browser on an iPad is
// WebKit, and a shader it can't build is a black world there. This builds the game as `npm run bench`
// does, opens it in each engine, stands the car at the same places in the same light, the clock
// moved on by the same steps, and holds each picture against Chrome's.
//
//   npm run browsers                          Chrome, then WebKit and Firefox if they are installed
//                                             (`npx playwright install webkit firefox`)
//   npm run browsers -- --engines=webkit      only some of them (Chrome always goes first, to be held against);
//                                             `again` is Chrome a second time, which shows what differs from visit to visit
//   npm run browsers -- --places=start,night  only some of the places
//   npm run browsers -- --screen=phone        the screen the pictures are taken on: ipad if none is named, phone, laptop or desk
//   npm run browsers -- --webkit=path         an engine to start other than the one Playwright brings; --firefox= too
//   npm run browsers -- --dist=dir            a build made earlier rather than one made now; --no-build is dist-bench as it is
//   npm run browsers -- --out=dir             where the pictures go (visuals/browsers)
//
// It fails if an engine's console has an error, or a warning about WebGL; if a shader doesn't build,
// WebGL reports a mistake or loses its context; and if a picture is nearly all one colour or differs
// from Chrome's by more than the edges of things explain. The published game doesn't ask whether its
// shaders were built (it would have to wait for each), so that is asked here.
//
// How much the edges explain is found at each place in Chrome itself: the same view is drawn again half
// a dot to the side and half a dot down, which moves every edge as far as two engines' ways of
// smoothing it may. "differs" is the share of the picture, in squares of a few dots, that isn't the
// colour it is in Chrome, and "allowed" how much of it may be.
//
// The frames a second are for information: these engines are not the browsers on a real iPad or phone.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { chromium, firefox, webkit } from '@playwright/test';
import { SCREENS, drivingSource, flag, option, serveGame } from './drive.mjs';
import { png } from './png.mjs';

const ENGINES = {
  chrome: { type: chromium, options: { channel: 'chrome' } },
  again: { type: chromium, options: { channel: 'chrome' } },
  webkit: { type: webkit },
  firefox: { type: firefox },
};

/** Where the pictures are taken: so many metres along a route (routes.mjs), and in what light. `hour` is the time of day as a share of it. */
const PLACES = {
  start: { route: 'first', at: 0 },
  forest: { route: 'forest', at: 260 },
  gorge: { route: 'gorge', at: 200 },
  rainforest: { route: 'rainforest', at: 420 },
  newtown: { route: 'newtown', at: 330 },
  dusk: { route: 'valley', at: 500, sky: 'sunset' },
  night: { route: 'foothills', at: 330, sky: 'night' },
  snow: { route: 'winter', at: 300, sky: 'blizzard' },
};

/** The squares two pictures are compared in, in dots across, and how much one's colour must differ to count, of 255. */
const SQUARE = 6;
const SEEN = 20;
/** How many times as much as moving the edges half a dot does another engine's picture may differ, and what it always may. */
const EDGES = 1.5;
const LEAST = 0.004;
/** How much of a picture may be of one colour, to within a few shades. */
const PLAIN = 0.75;
/** What Chrome says of the pictures being read back here, which the game doesn't do. */
const OWN_DOING = /GPU stall due to ReadPixels/;
/** What an engine warns of though nothing is wrong, which is told but not held against it. */
const HARMLESS = [
  // Three.js then waits for the shaders by asking after them now and again.
  /KHR_parallel_shader_compile extension not supported/,
  // Firefox says this of any shadow map the chip softens itself. If it didn't, the pictures would tell.
  /Depth texture comparison requests .* Filtering, but behavior is implementation-defined/,
];
const ABOUT_WEBGL = /webgl|shader|glsl|INVALID_|framebuffer|GL_/i;

const out = option('out', 'visuals/browsers');
const engines = ['chrome', ...option('engines', 'webkit,firefox').split(',')].filter(
  (name, i, all) => all.indexOf(name) === i,
);
const places = option('places')?.split(',') ?? Object.keys(PLACES);
const screen = option('screen', 'ipad');
const unknown = [
  ...engines.filter(name => !(name in ENGINES)),
  ...places.filter(name => !(name in PLACES)),
  ...(screen in SCREENS ? [] : [screen]),
];
if (unknown.length) {
  console.error(
    `Not known: ${unknown.join(', ')}. The engines are ${Object.keys(ENGINES).join(', ')}, the places ${Object.keys(PLACES).join(', ')}, the screens ${Object.keys(SCREENS).join(', ')}.`,
  );
  process.exit(1);
}

/** Before anything of the page runs: takes the frames out of the browser's hands, and keeps an eye on what is asked of WebGL. */
function watch() {
  let seed = 7;
  Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  // The game's next frame is drawn when `next(ms)` says, `ms` after the last, until they are let go.
  const request = window.requestAnimationFrame.bind(window);
  const frames = (window.__frames = {
    held: true,
    waiting: null,
    now: 0,
    /** How far the game's clock is from the page's once they are let go. */
    ahead: 0,
    next(ms) {
      const callback = frames.waiting;
      frames.waiting = null;
      callback((frames.now += ms));
    },
    letGo() {
      frames.held = false;
      frames.ahead = frames.now - performance.now();
      window.requestAnimationFrame(frames.waiting);
    },
  });
  window.requestAnimationFrame = callback => {
    if (callback.name !== 'frame') return request(callback);
    if (!frames.held) return request(time => callback(time + frames.ahead));
    frames.waiting = callback;
    return 0;
  };

  const { prototype } = WebGL2RenderingContext;
  const { getExtension, linkProgram } = prototype;
  const watched = (window.__watched = { missing: new Set(), linked: [], lost: 0, getExtension });
  prototype.getExtension = function (name) {
    const extension = getExtension.call(this, name);
    if (!extension) watched.missing.add(name);
    return extension;
  };
  prototype.linkProgram = function (program) {
    const shaders = this.getAttachedShaders(program).map(shader => ({
      type: this.getShaderParameter(shader, this.SHADER_TYPE),
      source: this.getShaderSource(shader),
    }));
    watched.linked.push({ gl: this, program, shaders });
    linkProgram.call(this, program);
  };
  window.addEventListener('webglcontextlost', () => watched.lost++, true);
}

/** Once the game can be played: what the engine is, and `window.__look`, which takes the pictures. */
function getReady() {
  const { renderer, scene, camera } = window.__game.debug;
  const { __frames: frames, __watched: watched } = window;
  const gl = renderer.getContext();
  const draw = renderer.render;
  let wanted = null;
  let drawn = 0;
  const read = () => {
    const [width, height] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
    const data = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return { width, height, data };
  };
  // Read as soon as it is drawn: after that the browser may take it away.
  renderer.render = (...args) => {
    draw.apply(renderer, args);
    if (args[0] !== scene) return;
    drawn++;
    if (!wanted) return;
    wanted.pictures = [read()];
    if (!wanted.moved) return;
    const { width, height } = wanted.pictures[0];
    camera.setViewOffset(width, height, 0.5, 0.5, width, height);
    draw.apply(renderer, args);
    wanted.pictures.push(read());
    camera.clearViewOffset();
  };
  /** A picture's dots as text, to be sent out of the page. */
  const packed = ({ width, height, data }) =>
    new Promise(resolve => {
      const reader = new FileReader();
      reader.onload = () => resolve({ width, height, data: reader.result.slice(reader.result.indexOf(',') + 1) });
      reader.readAsDataURL(new Blob([data]));
    });
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  window.__look = {
    drawn: () => drawn,
    async at({ route, at, sky = 'day', hour = 0.45 }, moved) {
      const g = window.__game;
      const { ROUTES, lineOf } = window.__routes;
      g.drive(() => ({ cruise: false, brake: true, forward: false }));
      if (route !== 'first' || at) {
        const { x, z, heading } = lineOf(ROUTES[route](g.layout))[at];
        await g.teleport(x, z, heading);
      }
      await g.buildAll();
      g.setSky(sky);
      // A day is six minutes of the game's clock.
      g.setClock(hour * 360);
      // The light and the weather ease to what they were set to, and what grows near the car comes up.
      for (let i = 0; i < 120; i++) {
        frames.next(50);
        if (i % 10 === 0) await wait(0);
      }
      wanted = { moved, pictures: null };
      frames.next(50);
      const { pictures } = wanted;
      wanted = null;
      return Promise.all(pictures.map(packed));
    },
    /** What WebGL has found wrong since this was last asked. */
    faults() {
      const found = [];
      const names = [
        'INVALID_ENUM',
        'INVALID_VALUE',
        'INVALID_OPERATION',
        'INVALID_FRAMEBUFFER_OPERATION',
        'OUT_OF_MEMORY',
      ];
      // It keeps one of each kind; a lost context has no end of them.
      for (let i = 0, error; i < 8 && (error = gl.getError()); i++)
        found.push(`WebGL error ${names.find(name => gl[name] === error) ?? error}`);
      if (watched.lost || gl.isContextLost()) found.push('the WebGL context was lost');
      watched.lost = 0;
      for (const { gl, program, shaders } of watched.linked.splice(0)) {
        if (!gl.isProgram(program) || gl.getProgramParameter(program, gl.LINK_STATUS)) continue;
        // What was wrong with a shader is only to be had from the shader, which three.js has thrown away: it is built again.
        const logs = shaders.map(({ type, source }) => {
          const shader = gl.createShader(type);
          gl.shaderSource(shader, source);
          gl.compileShader(shader);
          const log = gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? '' : gl.getShaderInfoLog(shader);
          gl.deleteShader(shader);
          const lines = source.split('\n');
          const quoted = [...log.matchAll(/ERROR: \d+:(\d+)/g)]
            .slice(0, 3)
            .map(([, line]) => `    ${line}: ${lines[line - 1]}`);
          return [log.trim(), ...quoted].filter(Boolean).join('\n');
        });
        const name = shaders.map(({ source }) => source.match(/#define SHADER_NAME (.*)/)?.[1]).find(Boolean);
        found.push(
          `Shader not built (${name ?? 'no name'}): ${[gl.getProgramInfoLog(program)?.trim(), ...logs].filter(Boolean).join('\n')}`,
        );
      }
      return found;
    },
    about() {
      const named = gl.getParameter(gl.RENDERER);
      const debug = named === 'WebKit WebGL' && watched.getExtension.call(gl, 'WEBGL_debug_renderer_info');
      return {
        version: gl.getParameter(gl.VERSION),
        renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : named,
        missing: [...watched.missing],
        built: renderer.info.programs.length,
      };
    },
    /** Sets the car off along the forest road, the frames the browser's own again. */
    setOff() {
      const g = window.__game;
      const { ROUTES, lineOf, createDriver } = window.__routes;
      const { state, moving } = g.debug;
      const driver = createDriver(lineOf(ROUTES.forest(g.layout)));
      let last = 0;
      g.drive(() => {
        const now = performance.now();
        const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
        last = now;
        return driver.drive(state, dt, moving);
      });
      frames.letGo();
    },
  };
}

/** A picture in squares: the mean red, green and blue of each. */
function squaresOf({ width, height, data }) {
  const [across, down] = [Math.floor(width / SQUARE), Math.floor(height / SQUARE)];
  const squares = new Float32Array(across * down * 3);
  for (let y = 0; y < down * SQUARE; y++)
    for (let x = 0; x < across * SQUARE; x++) {
      const from = (y * width + x) * 4;
      const to = (Math.floor(y / SQUARE) * across + Math.floor(x / SQUARE)) * 3;
      for (let k = 0; k < 3; k++) squares[to + k] += data[from + k] / SQUARE ** 2;
    }
  return squares;
}

/** The share of the squares that differ enough to be seen between two pictures. */
function difference(a, b) {
  if (a.length !== b.length) return 1;
  let changed = 0;
  for (let i = 0; i < a.length; i += 3)
    if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > SEEN) changed++;
  return changed / (a.length / 3);
}

/** The share of the squares that have the commonest colour, to within eight shades. */
function plainness(squares) {
  const count = new Map();
  for (let i = 0; i < squares.length; i += 3) {
    const colour = (squares[i] >> 3) * 1024 + (squares[i + 1] >> 3) * 32 + (squares[i + 2] >> 3);
    count.set(colour, (count.get(colour) ?? 0) + 1);
  }
  return Math.max(...count.values()) / (squares.length / 3);
}

/** Chrome's picture, the engine's, and how they differ (four times over), side by side at half their size, as a PNG file. */
function sheet(a, b) {
  const [width, height] = [a.width >> 1, a.height >> 1];
  const data = Buffer.alloc(width * 3 * height * 4, 255);
  const same = a.width === b.width && a.height === b.height;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      // As it was read, the bottom row is first.
      const from = ((a.height - 1 - y * 2) * a.width + x * 2) * 4;
      const to = (y * width * 3 + x) * 4;
      for (let k = 0; k < 3; k++) {
        const mean = ({ data, width }) =>
          (data[from + k] + data[from + 4 + k] + data[from - width * 4 + k] + data[from - width * 4 + 4 + k]) / 4;
        const [one, other] = [mean(a), same ? mean(b) : 0];
        data[to + k] = one;
        data[to + width * 4 + k] = other;
        data[to + width * 8 + k] = Math.min(255, Math.abs(one - other) * 4);
      }
    }
  return png({ width: width * 3, height, data });
}

/** Plays the game in `engine`: its pictures by place, what it says of itself, and all that went wrong. */
async function played(engine, url) {
  const { type, options = {} } = ENGINES[engine];
  const executablePath = option(engine);
  const faults = [];
  const notes = new Set();
  let browser = null;
  try {
    browser = await type.launch({ ...options, ...(executablePath && { executablePath }) });
    const context = await browser.newContext(SCREENS[screen]);
    const page = await context.newPage();
    let place = 'loading';
    /** The same mistake is made every frame, so each is told once for a place. */
    const fault = text => {
      const line = `${place}: ${text}`;
      if (!faults.includes(line)) faults.push(line);
    };
    page.on('pageerror', error => fault(`page error: ${error.message}`));
    page.on('crash', () => fault('the page crashed'));
    page.on('console', message => {
      const text = message.text();
      if (OWN_DOING.test(text)) return;
      if (HARMLESS.some(known => known.test(text))) return notes.add(text);
      if (message.type() === 'error' || (message.type() === 'warning' && ABOUT_WEBGL.test(text))) fault(text);
    });
    const askFaults = async () => (await page.evaluate(() => window.__look.faults())).forEach(fault);
    await page.addInitScript(watch);
    await page.addInitScript(drivingSource);
    await page.goto(`${url}?steady`);
    await page.waitForFunction(() => !document.getElementById('play').disabled, null, { timeout: 180000 });
    await page.evaluate(getReady);
    await askFaults();
    await page.getByRole('button', { name: 'Play' }).click();
    const pictures = {};
    for (place of places) {
      const taken = await page.evaluate(
        ([where, moved]) => window.__look.at(where, moved),
        [PLACES[place], engine === 'chrome'],
      );
      const [picture, moved] = taken.map(({ data, ...size }) => ({ ...size, data: Buffer.from(data, 'base64') }));
      const squares = squaresOf(picture);
      pictures[place] = { ...picture, squares, edges: moved && difference(squares, squaresOf(moved)) };
      await askFaults();
    }
    // What the page shows, the picture among it, as the browser itself puts it together.
    writeFileSync(`${out}/${engine}-page.png`, await page.screenshot());
    place = 'driving';
    await page.evaluate(({ route, at }) => window.__look.at({ route, at }), { route: 'forest', at: 40 });
    await page.evaluate(() => window.__look.setOff());
    await page.waitForTimeout(1500);
    const seen = () => page.evaluate(() => [performance.now(), window.__look.drawn()]);
    const [from, before] = await seen();
    await page.waitForTimeout(10000);
    const [to, after] = await seen();
    await askFaults();
    const about = await page.evaluate(() => window.__look.about());
    return {
      ...about,
      browser: browser.version(),
      pictures,
      faults,
      notes,
      fps: ((after - before) * 1000) / (to - from),
    };
  } catch (error) {
    // What went wrong before it stopped is more use than where it stopped.
    faults.push(`stopped: ${error.message}`);
    return { pictures: {}, faults, notes };
  } finally {
    await browser?.close();
  }
}

const percent = share => `${(share * 100).toFixed(2)}%`;
let failed = false;
mkdirSync(out, { recursive: true });
const dist = option('dist');
const game = await serveGame({ ...(dist && { outDir: dist }), building: !dist && !flag('no-build') });
try {
  let chrome = null;
  for (const name of engines) {
    const path = option(name) ?? ENGINES[name].type.executablePath();
    if (!ENGINES[name].options && !existsSync(path)) {
      console.log(`\n${name}: not installed (npx playwright install ${name}), so not looked at`);
      // Asked for by name, it is missed.
      failed ||= Boolean(option('engines'));
      continue;
    }
    const result = await played(name, game.url);
    chrome ??= result;
    console.log(`\n${name} ${result.browser ?? ''}`);
    if (result.version) {
      console.log(`  ${result.version}, ${result.renderer}`);
      console.log(`  extensions asked for and not there: ${result.missing.join(', ') || 'none'}`);
      console.log(`  ${result.built} shaders built, ${result.fps.toFixed(0)} frames a second along the forest road`);
    }
    for (const place of places) {
      const picture = result.pictures[place];
      if (!picture) continue;
      const plain = plainness(picture.squares);
      if (plain > PLAIN) result.faults.push(`${place}: ${percent(plain)} of the picture is one colour`);
      const beside = chrome.pictures[place];
      const compared = [];
      if (result !== chrome && beside) {
        const differs = difference(beside.squares, picture.squares);
        const allowed = Math.max(LEAST, beside.edges * EDGES);
        compared.push(`differs ${percent(differs)}, allowed ${percent(allowed)}`);
        if (differs > allowed) result.faults.push(`${place}: ${percent(differs)} of the picture differs from Chrome's`);
      }
      writeFileSync(`${out}/${name}-${place}.png`, sheet(beside ?? picture, picture));
      console.log(`  ${place.padEnd(11)} ${[...compared, `${percent(plain)} one colour`].join(', ')}`);
    }
    for (const note of result.notes) console.log(`  harmless: ${note}`);
    for (const fault of result.faults) console.log(`  WRONG  ${fault.replaceAll('\n', '\n         ')}`);
    if (!result.faults.length) console.log('  nothing wrong');
    failed ||= result.faults.length > 0;
  }
  console.log(`\nThe pictures are in ${out}: Chrome's, the engine's and how they differ, side by side`);
} finally {
  await game.close();
}
if (failed) process.exit(1);
