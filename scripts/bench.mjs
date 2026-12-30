// What the game costs while it is driven, which is where it is felt: `npm run bench`. `npm run perf`
// stands the car still at a place and says what a frame costs there; this builds the game as it is
// published (with the hooks the tests use left in, and names kept), drives set routes on the pedal
// at the game's own pace, and says how long each frame took and how many came late.
//
//   npm run bench                         every route, on a laptop's screen
//   npm run bench -- --routes=first,forest
//   npm run bench -- --screen=desk        laptop (1728x1117), desk (2560x1440), ipad (1180x820), phone (390x844, processor slowed 4 times)
//   npm run bench -- --seconds=30         how long each route is driven (45)
//   npm run bench -- --profile            also says what the late frames were busy with
//   npm run bench -- --uncapped           no frame cap: how much room there is, as frames a second
//   npm run bench -- --json=out.json      keeps the numbers, and --compare=before.json sets them beside older ones
//   npm run bench -- --no-build           measures dist-bench as it was last built
//
// For each route: "script" is the time the game takes each frame (the half, the 95th and 99th of a
// hundred, and the longest), "gpu" what the graphics chip takes over a frame, "late" how many frames
// came more than half a frame after they were due and "stalls" how many more than 50 ms after the
// last, with the longest gap; "built" is how many shaders were made on the way, and "calls" and
// "triangles" the most the view drew. A frame is due every 16.7 ms.
import { chromium } from '@playwright/test';
import { writeFileSync, readFileSync } from 'node:fs';
import os from 'node:os';
import { build, preview } from 'vite';

const flag = name => process.argv.includes(`--${name}`);
const option = (name, otherwise) =>
  process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? otherwise;

const SCREENS = {
  laptop: { viewport: { width: 1728, height: 1117 }, deviceScaleFactor: 2 },
  desk: { viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 2 },
  ipad: { viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2, hasTouch: true },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
};

/**
 * The routes: where each starts, as a line of script that gives `{ path, from, side }` (the road or
 * track followed, how far along it the drive begins and how far to the side of its middle the car
 * keeps, in metres), with `L` the world's plan. `first` is the first minute of a visit: nothing is
 * moved, and the places far from the start are still being built as the car sets off.
 */
const ROUTES = {
  first: null,
  valley: '({ path: L.ROAD, from: 420, side: 2.3 })',
  ring: '({ path: L.RING_ROAD, from: 1200, side: 2.3 })',
  outer: '({ path: L.OUTER_ROAD, from: 300, side: 2.3 })',
  forest: '({ path: L.FOREST.road, from: 40, side: 2 })',
  gorge: '({ path: L.FOREST.tracks.gorge, from: 60, side: 0 })',
  foothills: '({ path: L.FOOTHILLS.road, from: 40, side: 2 })',
  newtown: '({ path: L.NEWTOWN.road, from: 40, side: 2 })',
  harbour: '({ path: L.HARBOUR.road, from: 40, side: 2 })',
  rainforest: '({ path: L.RAINFOREST.road, from: Math.max(0, L.RAINFOREST.entry - 250), side: 2 })',
  swamp: '({ path: L.SWAMP.road, from: Math.max(0, L.SWAMP.entry - 250), side: 2 })',
  northwoods: '({ path: L.NORTHWOODS.road, from: Math.max(0, L.NORTHWOODS.entry - 250), side: 2 })',
};
/** Those driven when none are named: the start, open country, the thickest woods, a town and a far land coming up. */
const USUAL = ['first', 'valley', 'forest', 'gorge', 'newtown', 'rainforest'];

const chosen = option('routes')?.split(',') ?? USUAL;
const unknown = chosen.filter(name => !(name in ROUTES));
if (unknown.length) {
  console.error(`No such route: ${unknown.join(', ')}. The routes are: ${Object.keys(ROUTES).join(', ')}.`);
  process.exit(1);
}
const screen = option('screen', 'laptop');
const seconds = Number(option('seconds', 45));
const uncapped = flag('uncapped');
const profiling = flag('profile');
const DUE = 1000 / 60;

// --- The game, built as it is published ---------------------------------------------------------

if (!flag('no-build'))
  await build({ mode: 'bench', logLevel: 'error', build: { outDir: 'dist-bench', minify: false, emptyOutDir: true } });
const server = await preview({
  logLevel: 'error',
  build: { outDir: 'dist-bench' },
  preview: { port: 0, host: '127.0.0.1', strictPort: false },
});
const { port } = server.httpServer.address();
const url = `http://127.0.0.1:${port}/`;

const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    ...(uncapped ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []),
    // To be told how long the graphics chip takes.
    '--enable-webgl-developer-extensions',
    '--enable-privileged-webgl-extension',
  ],
});

/** What the page keeps while a route is driven: a row of numbers for every frame drawn. */
function instrument() {
  // The same traffic and weather every run.
  let seed = 7;
  Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const MOST = 60 * 60 * 8;
  const bench = (window.__bench = {
    on: false,
    count: 0,
    drew: false,
    at: new Float64Array(MOST),
    script: new Float64Array(MOST),
    calls: new Float64Array(MOST),
    triangles: new Float64Array(MOST),
    programs: new Float64Array(MOST),
    gpu: [],
    pilot: null,
    /** Spins for `ms`, so the profile's clock can be matched to the page's (see the profile below). */
    sync(ms) {
      const from = performance.now();
      while (performance.now() - from < ms);
      return from;
    },
  });
  const request = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = callback =>
    request(time => {
      if (!bench.on || callback.name !== 'frame') return callback(time);
      bench.pilot?.();
      bench.drew = false;
      const start = performance.now();
      callback(time);
      const took = performance.now() - start;
      if (!bench.drew || bench.count >= MOST) return;
      const { render, programs } = window.__game.debug.renderer.info;
      const n = bench.count++;
      bench.at[n] = start;
      bench.script[n] = took;
      bench.calls[n] = render.calls;
      bench.triangles[n] = render.triangles;
      bench.programs[n] = programs?.length ?? 0;
    });
}

/** Once the game can be played: times the graphics chip over each frame, and notes which frames drew the world. */
function watchRenderer() {
  const { renderer, scene } = window.__game.debug;
  const bench = window.__bench;
  const gl = renderer.getContext();
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const asked = [];
  const render = renderer.render;
  renderer.render = (...args) => {
    if (args[0] !== scene || !bench.on) return render.apply(renderer, args);
    bench.drew = true;
    if (!timer) return render.apply(renderer, args);
    while (asked.length && gl.getQueryParameter(asked[0], gl.QUERY_RESULT_AVAILABLE)) {
      const query = asked.shift();
      if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) bench.gpu.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(query);
    }
    const query = gl.createQuery();
    gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    render.apply(renderer, args);
    gl.endQuery(timer.TIME_ELAPSED_EXT);
    asked.push(query);
  };
}

/**
 * Sets the car on `route` and has it steered along it from then on: the pedal held down, the wheel
 * turned towards a point a little way ahead on the road. A car that has stopped getting anywhere is
 * put back on the road further along.
 */
function setOff(route) {
  const g = window.__game;
  const L = g.layout;
  const bench = window.__bench;
  const { state } = g.debug;
  const press = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }));
  const held = { ArrowLeft: false, ArrowRight: false, ArrowUp: false };
  const hold = (code, down) => {
    if (held[code] !== down) press(code, (held[code] = down));
  };
  const plan = route ? new Function('L', `return ${route}`)(L) : { path: L.ROAD, from: null, side: 2.3 };
  const { path, side } = plan;
  const heading = p => Math.atan2(-p.dx, -p.dz);
  const way = { reached: 0, stuck: 0, rescued: 0, from: 0 };
  if (plan.from !== null) {
    const p = path.offset(plan.from, side);
    g.teleport(p.x, p.z, heading(p));
  }
  // Whichever way along the road the car faces is the way it goes.
  const first = path.nearest(state.x, state.z);
  const along = Math.cos(state.heading - heading(first.sample)) >= 0 ? 1 : -1;
  way.from = way.reached = first.s;
  let last = performance.now();
  bench.way = way;
  bench.pilot = () => {
    const now = performance.now();
    const dt = (now - last) / 1000;
    last = now;
    const near = path.nearest(state.x, state.z);
    const ahead = 8 + Math.abs(state.speed) * 0.8;
    const s = path.closed
      ? path.wrap(near.s + along * ahead)
      : Math.min(path.length, Math.max(0, near.s + along * ahead));
    const aim = path.offset(s, side * along);
    let turn = Math.atan2(-(aim.x - state.x), -(aim.z - state.z)) - state.heading;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    hold('ArrowLeft', turn > 0.03);
    hold('ArrowRight', turn < -0.03);
    // Off the pedal into a bend it would otherwise run wide of.
    hold('ArrowUp', Math.abs(turn) < 0.5 || Math.abs(state.speed) < 6);
    way.reached = near.s;
    way.stuck = Math.abs(state.speed) < 0.5 ? way.stuck + dt : 0;
    const ended = !path.closed && (along > 0 ? near.s > path.length - 12 : near.s < 12);
    if (way.stuck > 3 || ended) {
      const on = ended
        ? along > 0
          ? 20
          : path.length - 20
        : path.closed
          ? path.wrap(near.s + along * 25)
          : near.s + along * 25;
      const p = path.offset(Math.min(path.length - 1, Math.max(1, on)), side * along);
      g.teleport(p.x, p.z, along > 0 ? heading(p) : heading(p) + Math.PI);
      way.stuck = 0;
      way.rescued++;
    }
  };
  bench.stop = () => {
    bench.on = false;
    bench.pilot = null;
    for (const code of Object.keys(held)) hold(code, false);
  };
}

const sorted = values => [...values].sort((a, b) => a - b);
const part = (ordered, share) =>
  ordered.length ? ordered[Math.min(ordered.length - 1, Math.floor(ordered.length * share))] : 0;

/** The numbers of one route from its rows. */
function summed(rows, way) {
  const script = sorted(rows.script);
  const gaps = rows.at.slice(1).map((at, i) => at - rows.at[i]);
  const gpu = sorted(rows.gpu);
  const took = (rows.at.at(-1) - rows.at[0]) / 1000;
  return {
    frames: rows.at.length,
    fps: (rows.at.length - 1) / took,
    script: { half: part(script, 0.5), p95: part(script, 0.95), p99: part(script, 0.99), most: script.at(-1) ?? 0 },
    gpu: { half: part(gpu, 0.5), p95: part(gpu, 0.95), most: gpu.at(-1) ?? 0 },
    over: rows.script.filter(ms => ms > DUE).length,
    late: gaps.filter(gap => gap > DUE * 1.5).length,
    stalls: gaps.filter(gap => gap > 50).length,
    gap: Math.max(0, ...gaps),
    // The time lost to frames that came late, as a share of the drive.
    lost: gaps.reduce((sum, gap) => sum + Math.max(0, gap - DUE * 1.5), 0) / (took * 1000),
    built: (rows.programs.at(-1) ?? 0) - (rows.programs[0] ?? 0),
    calls: Math.max(0, ...rows.calls),
    triangles: Math.max(0, ...rows.triangles),
    metres: Math.abs(way.reached - way.from),
    rescued: way.rescued,
  };
}

/**
 * What the frames that took longer than `least` ms were busy with, from a profile of the drive: the
 * functions the time was spent in, and the functions it was spent under, with the milliseconds a late
 * frame spent there on average.
 */
function busyWith(profile, frames, offset, least) {
  const nodes = new Map(profile.nodes.map(node => [node.id, node]));
  for (const node of profile.nodes) for (const child of node.children ?? []) nodes.get(child).parent = node.id;
  const name = node => {
    const { functionName, url, lineNumber } = node.callFrame;
    const file = url.split('/').pop().split('?')[0];
    return `${functionName || '(anonymous)'}${file ? ` ${file}:${lineNumber + 1}` : ''}`;
  };
  const slow = frames.filter(frame => frame.script > least).map(frame => [frame.at, frame.at + frame.script]);
  if (!slow.length) return null;
  const own = new Map();
  const under = new Map();
  let time = profile.startTime;
  let k = 0;
  profile.samples.forEach((id, i) => {
    time += profile.timeDeltas[i];
    const at = time / 1000 - offset;
    while (k < slow.length && slow[k][1] < at) k++;
    if (k >= slow.length || at < slow[k][0]) return;
    const ms = (profile.timeDeltas[i + 1] ?? 0) / 1000;
    const node = nodes.get(id);
    own.set(name(node), (own.get(name(node)) ?? 0) + ms);
    const seen = new Set();
    for (let up = node; up; up = nodes.get(up.parent)) {
      const label = name(up);
      if (seen.has(label)) continue;
      seen.add(label);
      under.set(label, (under.get(label) ?? 0) + ms);
    }
  });
  const top = (map, most) =>
    [...map]
      .sort((a, b) => b[1] - a[1])
      .slice(0, most)
      .map(([label, ms]) => [label, ms / slow.length]);
  return { frames: slow.length, own: top(own, 14), under: top(under, 30) };
}

const results = { screen, seconds, uncapped, load: os.loadavg()[0], when: new Date().toISOString(), routes: {} };
const ms = value => value.toFixed(1).padStart(6);
try {
  console.log(
    `${screen} screen, ${uncapped ? 'no frame cap' : "at the game's pace"}, ${seconds} s a route; this machine's load is ${results.load.toFixed(1)} on ${os.cpus().length} cores\n`,
  );
  console.log(
    'route        frames   fps | script: half    p95    p99   most | gpu: half    p95 | over  late stalls  longest  lost | built  calls  triangles  metres',
  );
  for (const name of chosen) {
    // A page of its own for every route, so each starts as a visit does.
    const context = await browser.newContext(SCREENS[screen]);
    const page = await context.newPage();
    page.on('pageerror', error => console.log(`  page error: ${error.message}`));
    await page.addInitScript(instrument);
    const cdp = await context.newCDPSession(page);
    if (screen === 'phone') await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.goto(url + (uncapped ? '?uncapped' : '?steady'));
    await page.waitForFunction(() => !document.getElementById('play').disabled, null, { timeout: 180000 });
    const ready = await page.evaluate(() => performance.now());
    await page.evaluate(watchRenderer);
    await page.getByRole('button', { name: 'Play' }).click();
    if (ROUTES[name]) {
      // Somewhere else: the car is put there as the map puts it, and the view is given a moment to fill in.
      await page.evaluate(setOff, ROUTES[name]);
      await page.waitForTimeout(2500);
    } else await page.evaluate(setOff, null);
    let offset = 0;
    if (profiling) {
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
      await cdp.send('Profiler.start');
    }
    const synced = profiling ? await page.evaluate(() => window.__bench.sync(40)) : 0;
    await page.evaluate(() => {
      const bench = window.__bench;
      bench.count = bench.gpu.length = 0;
      bench.way.from = bench.way.reached;
      bench.on = true;
    });
    await page.waitForTimeout(seconds * 1000);
    const rows = await page.evaluate(() => {
      const bench = window.__bench;
      bench.stop();
      const n = bench.count;
      const list = array => Array.from(array.subarray(0, n));
      return {
        at: list(bench.at),
        script: list(bench.script),
        calls: list(bench.calls),
        triangles: list(bench.triangles),
        programs: list(bench.programs),
        gpu: [...bench.gpu],
        way: { ...bench.way },
      };
    });
    const result = summed(rows, rows.way);
    result.ready = ready / 1000;
    if (profiling) {
      const { profile } = await cdp.send('Profiler.stop');
      // The page's clock against the profile's: where the profile first finds the page spinning.
      const spin = profile.nodes.find(node => node.callFrame.functionName === 'sync');
      let time = profile.startTime;
      for (let i = 0; i < profile.samples.length && spin; i++) {
        time += profile.timeDeltas[i];
        if (profile.samples[i] !== spin.id) continue;
        offset = time / 1000 - synced;
        break;
      }
      const frames = rows.at.map((at, i) => ({ at, script: rows.script[i] }));
      result.busy = busyWith(profile, frames, offset, Math.max(10, result.script.half * 2));
      if (option('profiles')) writeFileSync(`${option('profiles')}/${name}.cpuprofile`, JSON.stringify(profile));
    }
    results.routes[name] = result;
    const { script, gpu } = result;
    console.log(
      [
        name.padEnd(11),
        String(result.frames).padStart(7),
        result.fps.toFixed(0).padStart(5),
        '|',
        ' '.repeat(7) + ms(script.half),
        ms(script.p95),
        ms(script.p99),
        ms(script.most),
        '|',
        ' '.repeat(4) + ms(gpu.half),
        ms(gpu.p95),
        '|',
        String(result.over).padStart(4),
        String(result.late).padStart(5),
        String(result.stalls).padStart(6),
        `${result.gap.toFixed(0)} ms`.padStart(8),
        `${(result.lost * 100).toFixed(1)}%`.padStart(5),
        '|',
        String(result.built).padStart(5),
        String(result.calls).padStart(6),
        `${Math.round(result.triangles / 1000)}k`.padStart(10),
        `${result.metres.toFixed(0)}${result.rescued ? ` (put back ${result.rescued}x)` : ''}`.padStart(7),
      ].join(' '),
    );
    if (result.busy) {
      console.log(
        `\n  ${result.busy.frames} frames took over ${Math.max(10, script.half * 2).toFixed(0)} ms; in each, on average, ms spent in:`,
      );
      for (const [label, spent] of result.busy.own) console.log(`    ${spent.toFixed(2).padStart(7)}  ${label}`);
      console.log('  and under:');
      for (const [label, spent] of result.busy.under) console.log(`    ${spent.toFixed(2).padStart(7)}  ${label}`);
      console.log('');
    }
    if (name === chosen[0]) results.ready = result.ready;
    await context.close();
  }
  console.log(`\nReady to play ${results.ready.toFixed(1)} s after the page was asked for`);
  const before = option('compare') && JSON.parse(readFileSync(option('compare'), 'utf8'));
  if (before) {
    console.log(`\nAgainst ${option('compare')} (before -> now)`);
    for (const [name, now] of Object.entries(results.routes)) {
      const was = before.routes[name];
      if (!was) continue;
      const pair = (a, b, digits = 1) => `${a.toFixed(digits)} -> ${b.toFixed(digits)}`;
      console.log(
        `  ${name.padEnd(11)} script half ${pair(was.script.half, now.script.half)}, p99 ${pair(was.script.p99, now.script.p99)}, most ${pair(was.script.most, now.script.most)}; gpu ${pair(was.gpu.half, now.gpu.half)}; late ${was.late} -> ${now.late}; stalls ${was.stalls} -> ${now.stalls}; longest ${pair(was.gap, now.gap, 0)} ms`,
      );
    }
  }
  if (option('json')) writeFileSync(option('json'), JSON.stringify(results, null, 1));
} finally {
  await browser.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
