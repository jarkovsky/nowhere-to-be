// What the game costs while it is driven, which is where it is felt: `npm run bench`. `npm run perf`
// stands the car still at a place and says what a frame costs there; this builds the game as it is
// published (with the hooks the tests use left in, and names kept), drives set routes (routes.mjs)
// at the game's own pace, and says how long each frame took and how many came late.
//
//   npm run bench                         the usual routes, on a laptop's screen
//   npm run bench -- --routes=first,forest    or --routes=all
//   npm run bench -- --runs=3             each route three times, in turn, and the middle of the three
//   npm run bench -- --pace=cruise        on cruise control at its fastest rather than the pedal
//   npm run bench -- --vehicle=mercedes   in another car from the garage (the off-roader)
//   npm run bench -- --screen=desk        laptop (1728x1117), desk (2560x1440), ipad (1180x820), phone (390x844, processor slowed 4 times)
//   npm run bench -- --seconds=30         how long each route is driven at most (45); a route may end sooner
//   npm run bench -- --profile            also says what the slow frames were busy with; --profiles=dir keeps the profiles
//   npm run bench -- --uploads            also counts what is sent to the graphics chip
//   npm run bench -- --uncapped           no frame cap: how much room there is, as frames a second
//   npm run bench -- --json=out.json      keeps the numbers; --frames=dir/name keeps every frame's
//   npm run bench -- --compare=before.json    sets them beside older ones and says of each route whether it is
//                                         better or worse; the script fails if any is worse
//   npm run bench -- --limits=over33:0,stalls:0,late:2    fails if any route goes over these
//   npm run bench -- --no-build           measures dist-bench as it was last built; --dist=dir another build made earlier
//   npm run bench -- --slow=2             slows the processor so many times, on any screen
//   npm run bench -- --adapting           lets the game draw fewer dots and fewer frames when it is short of time, as it
//                                         does when it is played; the graphics chip isn't timed then
//
// For each route, in ms: "cpu" is the processor's time the game takes for a frame (the half, the 99th
// of a hundred and the longest), which another program running at the same time adds little to, and
// "wall" how long the frame's script took by the clock, which it adds a lot to. ">12" and ">33" are
// how many frames took more of the processor's time than that. "gpu" is what the graphics chip takes
// over a frame. "late" is how many frames came more than half a frame after they were due, and
// "stalls" how many more than 50 ms after the last, with the longest gap. A frame is due every
// 16.7 ms. "judder" is how unevenly the picture moves: how far the camera's step from one frame to
// the next is from an even one, in hundredths of it (steps all alike, as they are at an even speed,
// make 0, and one twice as long as those round it 100), and "leaps" how many steps were half as long
// again as those round them, which is what is seen of a late frame. "dots" is how many dots of the picture
// there were to each of the page's at the end. "built" is how many shaders were made on the way, "calls"
// and "triangles" the most the view drew, and "heap" how much more memory was in use at the end than at
// the start, in MB.
import { writeFileSync, readFileSync } from 'node:fs';
import os from 'node:os';
import { PACES, SCREENS, chosenRoutes, drivingSource, flag, openBrowser, option, serveGame } from './drive.mjs';

/** Those driven when none are named: the start, open country, the thickest woods, a town and a far land coming up. */
const USUAL = ['first', 'valley', 'forest', 'gorge', 'newtown', 'rainforest'];
const DUE = 1000 / 60;

const chosen = chosenRoutes(USUAL);
const screen = option('screen', 'laptop');
const seconds = Number(option('seconds', 45));
const runs = Number(option('runs', 1));
const pace = option('pace', 'pedal');
const vehicle = option('vehicle', 'offroader');
const uncapped = flag('uncapped');
const profiling = flag('profile') || Boolean(option('profiles'));
const uploads = flag('uploads');
const adapting = flag('adapting');
const slow = Number(option('slow', screen === 'phone' ? 4 : 1));
if (!(screen in SCREENS) || !(pace in PACES)) {
  console.error(
    `--screen is one of ${Object.keys(SCREENS).join(', ')}, and --pace is ${Object.keys(PACES).join(' or ')}.`,
  );
  process.exit(1);
}

/** What the page keeps while a route is driven: a row of numbers for every frame drawn. */
function instrument() {
  // The same traffic and weather every run.
  let seed = 7;
  Math.random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const MOST = 60 * 60 * 8;
  const row = () => new Float64Array(MOST);
  const bench = (window.__bench = {
    on: false,
    count: 0,
    drew: false,
    rows: { at: row(), script: row(), speed: row(), calls: row(), triangles: row(), bytes: row(), sends: row() },
    // When the browser said each frame was, and where it was drawn from: the camera, the way it looked, and the car.
    seen: { now: row(), x: row(), y: row(), z: row(), yaw: row(), carX: row(), carZ: row(), ratio: row() },
    gpu: [],
    /** Shaders made, and what has been sent to the graphics chip in this frame. */
    built: 0,
    programs: 0,
    sent: { bytes: 0, sends: 0 },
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
      bench.drew = false;
      bench.sent.bytes = bench.sent.sends = 0;
      const start = performance.now();
      callback(time);
      const took = performance.now() - start;
      if (!bench.drew || bench.count >= MOST) return;
      const { render, programs } = window.__game.debug.renderer.info;
      const n = bench.count++;
      const { rows, sent } = bench;
      rows.at[n] = start;
      rows.script[n] = took;
      rows.speed[n] = Math.abs(window.__game.debug.state.speed);
      rows.calls[n] = render.calls;
      rows.triangles[n] = render.triangles;
      rows.bytes[n] = sent.bytes;
      rows.sends[n] = sent.sends;
      const { camera, car } = window.__game.debug;
      const { seen } = bench;
      seen.now[n] = time;
      seen.x[n] = camera.position.x;
      seen.y[n] = camera.position.y;
      seen.z[n] = camera.position.z;
      seen.yaw[n] = Math.atan2(camera.matrixWorld.elements[8], camera.matrixWorld.elements[10]);
      seen.carX[n] = car.root.position.x;
      seen.carZ[n] = car.root.position.z;
      seen.ratio[n] = bench.ratio();
      const made = programs?.length ?? 0;
      bench.built += Math.max(0, made - bench.programs);
      bench.programs = made;
    });
}

/** Once the game can be played: times the graphics chip over each frame, and notes which frames drew the world. */
function watchRenderer({ uploads, adapting }) {
  const { renderer, scene } = window.__game.debug;
  const bench = window.__bench;
  // How many dots of the picture there are to each of the page's: what it is drawn with, of what the canvas has.
  const size = new Float32Array(4);
  bench.ratio = () => {
    renderer.getViewport({ copy: ({ w }) => (size[3] = w) });
    return (renderer.getPixelRatio() * size[3]) / innerHeight;
  };
  const gl = renderer.getContext();
  // The game times the chip itself while it adapts, and only one can.
  const timer = adapting ? null : gl.getExtension('EXT_disjoint_timer_query_webgl2');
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
  if (!uploads) return;
  /** Counts what goes through the context's function `name`, `size(args)` bytes of it at a go. */
  const count = (name, size) => {
    const send = gl[name];
    gl[name] = (...args) => {
      bench.sent.bytes += size(args) || 0;
      bench.sent.sends++;
      return send.apply(gl, args);
    };
  };
  const whole = data => (typeof data === 'number' ? data : (data?.byteLength ?? 0));
  count('bufferData', ([, data]) => whole(data));
  // The part of an array it is told to send, or all of it.
  count('bufferSubData', ([, , data, from = 0, length = 0]) =>
    data.BYTES_PER_ELEMENT ? (length || data.length - from) * data.BYTES_PER_ELEMENT : whole(data),
  );
  // A picture, or as many dots of an array as it is told to send, taken to be four bytes each; none for room made with nothing in it.
  const picture = first => args => {
    const source = args.findLast(arg => arg && typeof arg === 'object');
    if (!source) return 0;
    if (!ArrayBuffer.isView(source)) return (source.width ?? 0) * (source.height ?? 0) * 4;
    return Math.min(
      source.byteLength,
      args.slice(...first).reduce((dots, side) => dots * side, 4),
    );
  };
  count('texImage2D', picture([3, 5]));
  count('texSubImage2D', picture([4, 6]));
  count('texImage3D', picture([3, 6]));
  count('texSubImage3D', picture([5, 8]));
}

/** Puts the car at the start of route `name`, unless it is `first`, and a driver at its wheel, who sets off once the measuring starts. */
async function setOff({ name, most, vehicle }) {
  const g = window.__game;
  const bench = window.__bench;
  const { ROUTES, lineOf, createDriver } = window.__routes;
  const { state, moving } = g.debug;
  // One whose model comes after the first file is waited for.
  await g.choose({ vehicle });
  const line = lineOf(ROUTES[name](g.layout));
  // Put in a far land, the car is only there once the land's pack is (see world/landpacks.js).
  if (name !== 'first') await g.teleport(line[0].x, line[0].z, line[0].heading);
  const driver = createDriver(line, { most });
  const way = (bench.way = { metres: 0, rescued: 0, done: false, places: [] });
  let last = 0;
  g.drive(() => {
    if (!bench.on) return { cruise: false, brake: true, forward: false };
    const now = performance.now();
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    const input = driver.drive(state, dt, moving);
    way.metres = driver.at;
    way.done ||= driver.done;
    // A car that has got nowhere for a while is put back on its way further along.
    if (driver.stuck > 5) {
      way.places.push([Math.round(state.x), Math.round(state.z)]);
      way.rescued++;
      driver.at = Math.min(line.length - 1, driver.at + 25);
      driver.stuck = 0;
      const p = line[driver.at];
      g.teleport(p.x, p.z, p.heading);
    }
    return input;
  });
}

const sorted = values => [...values].sort((a, b) => a - b);
const part = (ordered, share) =>
  ordered.length ? ordered[Math.min(ordered.length - 1, Math.floor(ordered.length * share))] : 0;
/** The mean is kept too, in the file `--json` writes: work spread evenly over the frames raises the middle one without there being more of it. */
const spreadOf = values => {
  const ordered = sorted(values);
  const mean = ordered.length ? ordered.reduce((sum, value) => sum + value, 0) / ordered.length : 0;
  return {
    half: part(ordered, 0.5),
    mean,
    p95: part(ordered, 0.95),
    p99: part(ordered, 0.99),
    most: ordered.at(-1) ?? 0,
  };
};

/** How even the steps of `at` are from frame to frame, while they are over `least`: see "judder" above. */
function evenness(steps, least) {
  const AROUND = 5;
  let [sum, count, leaps] = [0, 0, 0];
  steps.forEach((step, i) => {
    const near = steps.slice(Math.max(0, i - AROUND), i + AROUND + 1);
    const even = near.reduce((total, value) => total + value, 0) / near.length;
    // Standing nearly still, or put somewhere else, as the car is when it is stuck.
    if (even < least || near.some(value => value > 4)) return;
    sum += (step / even - 1) ** 2;
    count++;
    if (step > sorted(near)[near.length >> 1] * 1.5) leaps++;
  });
  return { judder: count ? Math.sqrt(sum / count) * 100 : 0, leaps };
}

/** How evenly the picture moved over a drive. */
function moved({ now, x, y, z, yaw, carX, carZ, ratio }) {
  const each = of => now.slice(1).map((_, i) => of(i + 1, i));
  const camera = evenness(
    each((b, a) => Math.hypot(x[b] - x[a], y[b] - y[a], z[b] - z[a])),
    0.02,
  );
  const car = evenness(
    each((b, a) => Math.hypot(carX[b] - carX[a], carZ[b] - carZ[a])),
    0.02,
  );
  // How much the camera's turning changes from one frame to the next, in thousandths of a radian.
  const turns = each((b, a) => Math.atan2(Math.sin(yaw[b] - yaw[a]), Math.cos(yaw[b] - yaw[a])) * 1000);
  const jerks = turns.slice(1).map((turn, i) => turn - turns[i]);
  const settled = jerks.filter(jerk => Math.abs(jerk) < 60);
  return {
    judder: camera.judder,
    leaps: camera.leaps,
    car: car.judder,
    turn: Math.sqrt(settled.reduce((total, jerk) => total + jerk * jerk, 0) / Math.max(1, settled.length)),
    ratio: ratio.at(-1),
    least: ratio.reduce((least, value) => Math.min(least, value), Infinity),
  };
}

/** The numbers of one drive from its rows. */
function summed({ rows, seen, gpu, way, built, longTasks }) {
  const gaps = rows.at.slice(1).map((at, i) => at - rows.at[i]);
  // Once the car has stood still for a while the game draws half as often, which is not to be late.
  const due = rows.speed.slice(1).map(speed => (speed < 0.5 ? DUE * 2 : DUE));
  const took = (rows.at.at(-1) - rows.at[0]) / 1000;
  const over = least => rows.cpu.filter(ms => ms > least).length;
  const sum = values => values.reduce((total, value) => total + value, 0);
  const hundreds = Math.max(0.01, way.metres / 100);
  return {
    frames: rows.at.length,
    seconds: took,
    fps: (rows.at.length - 1) / took,
    cpu: spreadOf(rows.cpu),
    script: spreadOf(rows.script),
    gpu: spreadOf(gpu),
    over12: over(12),
    over33: over(33),
    late: gaps.filter((gap, i) => gap > due[i] * 1.5).length,
    stalls: gaps.filter(gap => gap > 50).length,
    gap: Math.max(0, ...gaps),
    // The time lost to frames that came late, as a share of the drive.
    lost: sum(gaps.map((gap, i) => Math.max(0, gap - due[i] * 1.5))) / (took * 1000),
    longTasks,
    moved: moved(seen),
    built,
    calls: spreadOf(rows.calls),
    triangles: spreadOf(rows.triangles),
    // What went to the graphics chip: MB for every 100 m, and the most in one frame.
    sent: uploads
      ? {
          per100m: sum(rows.bytes) / 1e6 / hundreds,
          most: spreadOf(rows.bytes).most / 1e6,
          sends: spreadOf(rows.sends).most,
        }
      : null,
    metres: way.metres,
    // How long the car stood still, in seconds: at a crossing, or behind somebody.
    stood: sum(gaps.filter((_, i) => rows.speed[i + 1] < 0.5)) / 1000,
    rescued: way.rescued,
    places: way.places,
  };
}

/** Every number of the results in `list`, each the middle one of theirs (the higher of two). */
function middle(list) {
  const pick = values => sorted(values)[Math.floor(values.length / 2)];
  const over = items => {
    const [first] = items;
    if (typeof first === 'number') return pick(items);
    if (!first || typeof first !== 'object' || Array.isArray(first)) return first;
    return Object.fromEntries(Object.keys(first).map(key => [key, over(items.map(item => item[key]))]));
  };
  // What a profile found is of one drive, and isn't there for every one.
  return over(list.map(({ busy: _busy, ...numbers }) => numbers));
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

/** Listens to Chrome's own account of each animation frame, for the processor's time it took. */
async function listenIn(browser) {
  const session = await browser.newBrowserCDPSession();
  const events = [];
  session.on('Tracing.dataCollected', ({ value }) => {
    for (const event of value) if (event.name === 'FireAnimationFrame' || event.name === 'bench-on') events.push(event);
  });
  await session.send('Tracing.start', {
    transferMode: 'ReportEvents',
    traceConfig: { includedCategories: ['devtools.timeline', 'blink.user_timing'], excludedCategories: ['*'] },
  });
  return {
    /** The processor's ms for each frame that started at the page's times `at`. */
    async stop(at) {
      const ended = new Promise(resolve => session.once('Tracing.tracingComplete', resolve));
      await session.send('Tracing.end');
      await ended;
      await session.detach();
      const mark = events.find(event => event.name === 'bench-on');
      if (!mark) return null;
      const zero = mark.ts / 1000 - mark.args.data.startTime;
      const fired = events
        .filter(event => event.pid === mark.pid && event.name === 'FireAnimationFrame' && event.tdur !== undefined)
        .map(event => ({ from: event.ts / 1000 - zero, ms: event.dur / 1000, cpu: event.tdur / 1000 }))
        .sort((a, b) => a.from - b.from);
      let k = 0;
      return at.map(start => {
        while (k < fired.length && fired[k].from + fired[k].ms < start) k++;
        return fired[k]?.cpu ?? 0;
      });
    },
  };
}

const heapOf = async cdp => {
  await cdp.send('HeapProfiler.collectGarbage');
  return (await cdp.send('Runtime.getHeapUsage')).usedSize / 1e6;
};

/** Drives route `name` once, in a page of its own so that it starts as a visit does, and gives its numbers. */
async function driven(browser, url, name) {
  const context = await browser.newContext(SCREENS[screen]);
  try {
    const page = await context.newPage();
    page.on('pageerror', error => console.log(`  page error: ${error.message}`));
    await page.addInitScript(instrument);
    await page.addInitScript(drivingSource);
    const cdp = await context.newCDPSession(page);
    if (slow > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
    await page.goto(url + (uncapped ? '?uncapped' : adapting ? '' : '?steady'));
    await page.waitForFunction(() => !document.getElementById('play').disabled, null, { timeout: 180000 });
    const ready = await page.evaluate(() => performance.now());
    await page.evaluate(watchRenderer, { uploads, adapting });
    let heap = await heapOf(cdp);
    await page.getByRole('button', { name: 'Play' }).click();
    await page.evaluate(setOff, { name, most: PACES[pace], vehicle });
    // Somewhere else, the car is put there as the map puts it, and the view is given a moment to fill in.
    if (name !== 'first') {
      await page.waitForTimeout(2500);
      heap = await heapOf(cdp);
    }
    const listening = await listenIn(browser);
    if (profiling) {
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
      await cdp.send('Profiler.start');
    }
    const synced = profiling ? await page.evaluate(() => window.__bench.sync(40)) : 0;
    await page.evaluate(() => {
      const bench = window.__bench;
      bench.longTasks = 0;
      new PerformanceObserver(list => (bench.longTasks += list.getEntries().length)).observe({ type: 'longtask' });
      bench.count = bench.gpu.length = bench.built = 0;
      bench.programs = window.__game.debug.renderer.info.programs.length;
      performance.mark('bench-on');
      bench.on = true;
    });
    await page
      .waitForFunction(() => window.__bench.way.done, null, { timeout: seconds * 1000, polling: 250 })
      .catch(() => {});
    const drive = await page.evaluate(() => {
      const bench = window.__bench;
      bench.on = false;
      const { gpu, way, built, longTasks } = bench;
      const cut = rows =>
        Object.fromEntries(Object.entries(rows).map(([key, row]) => [key, Array.from(row.subarray(0, bench.count))]));
      return { rows: cut(bench.rows), seen: cut(bench.seen), gpu, way, built, longTasks };
    });
    // Without Chrome's account of it, by the clock.
    drive.rows.cpu = (await listening.stop(drive.rows.at)) ?? drive.rows.script;
    const result = summed(drive);
    result.ready = ready / 1000;
    result.load = os.loadavg()[0];
    if (option('frames'))
      writeFileSync(`${option('frames')}-${name}.json`, JSON.stringify({ ...drive.rows, ...drive.seen }));
    if (profiling) {
      const { profile } = await cdp.send('Profiler.stop');
      // The page's clock against the profile's: where the profile first finds the page spinning.
      const spin = profile.nodes.find(node => node.callFrame.functionName === 'sync');
      let offset = 0;
      let time = profile.startTime;
      for (let i = 0; i < profile.samples.length && spin; i++) {
        time += profile.timeDeltas[i];
        if (profile.samples[i] !== spin.id) continue;
        offset = time / 1000 - synced;
        break;
      }
      const frames = drive.rows.at.map((at, i) => ({ at, script: drive.rows.script[i] }));
      result.busy = busyWith(profile, frames, offset, Math.max(10, result.script.half * 2));
      if (option('profiles')) writeFileSync(`${option('profiles')}/${name}.cpuprofile`, JSON.stringify(profile));
    }
    result.heap = (await heapOf(cdp)) - heap;
    return result;
  } finally {
    await context.close();
  }
}

const ms = value => value.toFixed(1).padStart(6);
const HEADING = `route       frames  fps | cpu: half    p99   most  >12  >33 | wall: p99   most | gpu: half    p95 | late stalls longest | judder leaps | dots | built calls triangles${uploads ? ' |  sent MB/100 m  most' : ''} | heap | metres      load`;
function line(name, result) {
  const { cpu, script, gpu, sent } = result;
  return [
    name.padEnd(11),
    result.frames.toFixed(0).padStart(6),
    result.fps.toFixed(0).padStart(4),
    '|    ',
    ms(cpu.half),
    ms(cpu.p99),
    ms(cpu.most),
    String(result.over12).padStart(4),
    String(result.over33).padStart(4),
    '|   ',
    ms(script.p99),
    ms(script.most),
    '|    ',
    ms(gpu.half),
    ms(gpu.p95),
    '|',
    String(result.late).padStart(4),
    String(result.stalls).padStart(6),
    `${result.gap.toFixed(0)} ms`.padStart(7),
    '|',
    result.moved.judder.toFixed(1).padStart(6),
    String(result.moved.leaps).padStart(5),
    '|',
    result.moved.ratio.toFixed(2),
    '|',
    String(result.built).padStart(5),
    String(result.calls.most).padStart(5),
    `${Math.round(result.triangles.most / 1000)}k`.padStart(9),
    ...(sent ? ['|', sent.per100m.toFixed(2).padStart(14), sent.most.toFixed(2).padStart(5)] : []),
    '|',
    `${result.heap >= 0 ? '+' : ''}${result.heap.toFixed(0)}`.padStart(4),
    '|',
    `${result.metres.toFixed(0)}${result.stood > 2 ? ` (stood ${result.stood.toFixed(0)} s)` : ''}${result.rescued ? ` (put back ${result.rescued}x)` : ''}`.padEnd(
      8,
    ),
    result.load.toFixed(0).padStart(7),
  ].join(' ');
}

/**
 * What is held against an older run, and how much worse it must be to count as worse: by more than
 * `more` in all, and by more than the share `share` of what it was. They are what three drives of the
 * same build differ by (see the readme), and a little.
 */
const HELD = [
  { name: 'cpu half', of: r => r.cpu.half, more: 0.4, share: 0.12 },
  { name: 'cpu p99', of: r => r.cpu.p99, more: 1.5, share: 0.2 },
  { name: 'cpu most', of: r => r.cpu.most, more: 8, share: 0.35 },
  { name: 'over 12 ms', of: r => r.over12, more: 4, share: 0.25, whole: true },
  { name: 'over 33 ms', of: r => r.over33, more: 1, share: 0.25, whole: true },
  { name: 'judder', of: r => r.moved?.judder, more: 3, share: 0.3 },
  { name: 'gpu half', of: r => r.gpu.half, more: 1, share: 0.25 },
  { name: 'calls', of: r => r.calls.half, more: 4, share: 0.05, whole: true },
  { name: 'triangles', of: r => r.triangles.half, more: 20000, share: 0.05, whole: true },
  { name: 'shaders built', of: r => r.built, more: 2, share: 0.1, whole: true },
  { name: 'sent MB/100 m', of: r => r.sent?.per100m, more: 0.1, share: 0.1 },
];

/** Says of each route how it did against `before`, and gives how many did worse. */
function against(before, now) {
  let worse = 0;
  for (const [name, result] of Object.entries(now.routes)) {
    const was = before.routes[name];
    if (!was?.cpu) {
      console.log(`  ${name.padEnd(11)} not in it`);
      continue;
    }
    const found = { better: [], worse: [] };
    for (const { name: what, of, more, share, whole } of HELD) {
      const [a, b] = [of(was), of(result)];
      if (a === undefined || b === undefined) continue;
      const change = Math.abs(b - a);
      if (change <= more || change <= share * Math.min(a, b)) continue;
      const digits = whole ? 0 : 1;
      found[b > a ? 'worse' : 'better'].push(`${what} ${a.toFixed(digits)} -> ${b.toFixed(digits)}`);
    }
    if (found.worse.length) worse++;
    const verdict = found.worse.length ? 'WORSE ' : found.better.length ? 'better' : 'same  ';
    const parts = [
      found.worse.length && `worse: ${found.worse.join(', ')}`,
      found.better.length && `better: ${found.better.join(', ')}`,
    ].filter(Boolean);
    console.log(`  ${name.padEnd(11)} ${verdict} ${parts.join('; ')}`);
  }
  return worse;
}

const results = {
  screen,
  seconds,
  runs,
  pace,
  vehicle,
  uncapped,
  adapting,
  slow,
  load: os.loadavg()[0],
  when: new Date().toISOString(),
  routes: {},
  drives: {},
};
let failed = false;
let game = null;
let browser = null;
try {
  const dist = option('dist');
  game = await serveGame({ building: !flag('no-build') && !dist, ...(dist ? { outDir: dist } : {}) });
  browser = await openBrowser([
    ...(uncapped ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []),
    // To be told how long the graphics chip takes.
    '--enable-webgl-developer-extensions',
    '--enable-privileged-webgl-extension',
  ]);
  console.log(
    `${screen} screen, ${uncapped ? 'no frame cap' : "at the game's pace"}, ${pace === 'cruise' ? 'on cruise' : 'on the pedal'}, ${seconds} s a route at most; this machine's load is ${results.load.toFixed(1)} on ${os.cpus().length} cores\n`,
  );
  console.log(HEADING);
  const drives = Object.fromEntries(chosen.map(name => [name, []]));
  // Every route in turn and then all of them again, so a busy spell of the machine's doesn't fall on all the drives of one.
  for (let run = 0; run < runs; run++) {
    for (const name of chosen) {
      const result = await driven(browser, game.url, name);
      drives[name].push(result);
      console.log(line(name, result));
      for (const [x, z] of result.places) console.log(`  got nowhere at (${x}, ${z})`);
      if (!result.busy) continue;
      const { frames, own, under } = result.busy;
      console.log(
        `\n  ${frames} frames took over ${Math.max(10, result.script.half * 2).toFixed(0)} ms; in each, on average, ms spent in:`,
      );
      for (const [label, spent] of own) console.log(`    ${spent.toFixed(2).padStart(7)}  ${label}`);
      console.log('  and under:');
      for (const [label, spent] of under) console.log(`    ${spent.toFixed(2).padStart(7)}  ${label}`);
      console.log('');
    }
  }
  for (const name of chosen) results.routes[name] = middle(drives[name]);
  results.drives = drives;
  results.ready = middle(Object.values(drives).flat()).ready;
  if (runs > 1) {
    console.log(`\nThe middle of ${runs} drives, and the least and the most of them:`);
    console.log(HEADING);
    for (const name of chosen) {
      console.log(line(name, results.routes[name]));
      const spread = (what, of, digits = 1) => {
        const values = sorted(drives[name].map(of));
        return `${what} ${values[0].toFixed(digits)} to ${values.at(-1).toFixed(digits)}`;
      };
      console.log(
        `            ${[
          spread('cpu half', r => r.cpu.half),
          spread('p99', r => r.cpu.p99),
          spread('most', r => r.cpu.most, 0),
          spread('>12', r => r.over12, 0),
          spread('late', r => r.late, 0),
          spread('stalls', r => r.stalls, 0),
          spread('judder', r => r.moved.judder),
          spread('leaps', r => r.moved.leaps, 0),
        ].join(', ')}`,
      );
    }
  }
  console.log(`\nReady to play ${results.ready.toFixed(1)} s after the page was asked for`);
  if (option('json')) writeFileSync(option('json'), JSON.stringify(results, null, 1));
  if (option('compare')) {
    const before = JSON.parse(readFileSync(option('compare'), 'utf8'));
    console.log(`\nAgainst ${option('compare')} (${before.runs ?? 1} drives a route, load ${before.load.toFixed(0)}):`);
    const differs = ['screen', 'pace', 'vehicle', 'seconds', 'uncapped', 'adapting', 'slow'].filter(
      key => before[key] !== results[key],
    );
    if (differs.length) console.log(`  not measured the same way: another ${differs.join(', ')}`);
    failed = against(before, results) > 0;
  }
  for (const limit of option('limits')?.split(',') ?? []) {
    const [key, most] = limit.split(':');
    for (const [name, result] of Object.entries(results.routes)) {
      const value = key.split('.').reduce((at, step) => at?.[step], result);
      if (value === undefined) throw new Error(`There is no "${key}" to hold a route to`);
      if (value <= Number(most)) continue;
      failed = true;
      console.log(`Over the limit: ${name}, ${key} ${+value.toFixed(1)}, at most ${most}`);
    }
  }
} finally {
  await browser?.close();
  await game?.close();
}
if (failed) process.exit(1);
