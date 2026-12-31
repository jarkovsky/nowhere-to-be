// How long the game takes to start, and what a frame costs at a few places around the map:
// `npm run perf`, or `npm run perf -- --phone` for a phone-sized screen with the processor
// slowed down four times. It starts its own dev server. Frames aren't capped at 60 here,
// so the frame rate shows how much room there is; "script" is the time spent each frame
// in the game and in preparing the drawing, "gpu" the time the graphics chip takes over a frame
// where the browser can tell, and "calls" and "triangles" are for the view, with the shadows'
// beside them; "programs" is how many shaders the renderer has built so far, each of which
// held a frame up while it was made. `-- --quick` measures a dozen places for a second each, which takes under a
// minute, and `-- --only=lake,farm` only the places named. With `-- --far` it then stands three
// more copies of every landmark far out of sight, as a world four times the size would have,
// and measures a few places before and after: a frame should cost the same, since what is out
// of sight is left out of it.
import { chromium } from '@playwright/test';
import { FAR_LANDS, OPEN } from '../src/world/farlands.js';
import { startServer } from './server.mjs';

const phone = process.argv.includes('--phone');
const far = process.argv.includes('--far');
const quick = process.argv.includes('--quick');
const only = process.argv
  .find(arg => arg.startsWith('--only='))
  ?.slice('--only='.length)
  .split(',')
  .map(name => name.trim());
/** The places `--quick` measures: the start, and the costliest or most unlike each other of the rest. */
const QUICK = [
  'start',
  'lake',
  'farm',
  'summit',
  'winter river',
  'lookout',
  'rock town square',
  'foothills village',
  'mountains plateau',
  'forest gorge',
  'new town',
  'harbour cranes',
];
const PLACES = [
  ['start', ''],
  ['lake', 'g.teleport(60, 30, 0.6)'],
  ['farm', 'g.teleport(-60, 40, 2.6)'],
  ['summit', 'g.teleport(-300, -300, 2.6)'],
  ['upland farm', 'g.teleport(244, 298, -2.3)'],
  ['airfield', 'g.teleport(560, 200, -0.8)'],
  [
    'orchard',
    "const p = L.TRACKS.find(t => t.id === 'orchard').path.at(55); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))",
  ],
  ['lofoten', 'const p = L.LOFOTEN.roads.loop.at(60); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))'],
  [
    'winter',
    'const s = L.OUTER_ROAD.nearest(L.WINTER.snowman.x, L.WINTER.snowman.z).s; const p = L.OUTER_ROAD.at(s - 30); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))',
  ],
  [
    'snow plough',
    'const s = L.SNOW_PLOUGH.from + 150; const p = L.OUTER_ROAD.offset(s, 1); g.teleport(p.x, p.z, Math.atan2(-L.OUTER_ROAD.at(s).dx, -L.OUTER_ROAD.at(s).dz))',
  ],
  [
    'road crew',
    'const s = L.ROAD_CREW.from - 40; const p = L.OUTER_ROAD.offset(s, 2); g.teleport(p.x, p.z, Math.atan2(-L.OUTER_ROAD.at(s).dx, -L.OUTER_ROAD.at(s).dz))',
  ],
  [
    'haymaking',
    'const p = L.HAYMAKING.local(90, -12); const q = L.HAYMAKING.local(100, 0); g.teleport(p.x, p.z, Math.atan2(-(q.x - p.x), -(q.z - p.z)))',
  ],
  [
    'stone bridge',
    "const b = L.BRIDGES.find(b => b.style === 'stone'); g.teleport(b.x - b.dx * 24, b.z - b.dz * 24, Math.atan2(-b.dx, -b.dz))",
  ],
  [
    'fishing hut',
    "const p = L.TRACKS.find(t => t.id === 'fishing').path.at(L.TRACKS.find(t => t.id === 'fishing').path.length - 22); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))",
  ],
  [
    'winter river',
    "const b = L.BRIDGES.find(b => b.style === 'log'); g.teleport(b.x - b.dx * 14, b.z - b.dz * 14, Math.atan2(-b.dx, -b.dz))",
  ],
  ['upland road', 'const p = L.RING_ROAD.at(1200); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))'],
  ['tunnel', 'const p = L.ROAD.at(L.TUNNEL.s - 40); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))'],
  ['mountain tunnel', 'const V = L.VALLAVIK; g.teleport(V.x + 16, V.z + 2, 0)'],
  ['ice harbour', 'const Q = L.FROZENSEA.south; g.dockFerry(6); g.teleport(Q.x - 40, Q.z, -Math.PI / 2)'],
  [
    'frozen sea shore',
    'const p = L.FROZENSEA.north.loop.at(22); g.dockFerry(7); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))',
  ],
  [
    'mountain tunnel portal',
    'const a = L.VALLAVIK.arms[0]; const p = a.path.at(8); g.teleport(p.x, p.z, Math.atan2(a.dx, a.dz))',
  ],
  ...FAR_LANDS.map(({ id }) => [
    id,
    `const land = L.${id.toUpperCase()}; const p = land.road.at(land.entry + 30); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))`,
  ]),
  [
    'cypress track',
    "const p = L.SWAMP.ways.find(w => w.id === 'swamp-ford').path.at(185); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))",
  ],
  [
    'rainforest ford',
    "const p = L.RAINFOREST.ways.find(w => w.id === 'rainforest-middle').path.at(212); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))",
  ],
  [
    'savanna waterhole',
    "const p = L.SAVANNA.ways.find(w => w.id === 'savanna-loop').path.at(1802); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))",
  ],
  ['rough trail', 'const p = L.ROUGH.path.at(60); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))'],
  [
    'lookout',
    'const { x, z, view } = L.ROUGH.lookout; g.teleport(x - Math.sin(view) * 8, z - Math.cos(view) * 8, view + Math.PI)',
  ],
  [
    'plane crash',
    "const p = L.TRACKS.find(t => t.id === 'crash').path.at(50); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))",
  ],
  [
    'old mine',
    "const p = L.TRACKS.find(t => t.id === 'mine').path.at(30); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))",
  ],
  [
    'logging camp',
    "const p = L.TRACKS.find(t => t.id === 'logging').path.at(35); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))",
  ],
  [
    'lakeland bridge',
    'const p = L.LAKELAND.road.at(L.SPANS[0].from - 30); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))',
  ],
  [
    'lakeland hamlet',
    'const p = L.LAKELAND.road.at(L.LAKELAND.road.length - 40); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))',
  ],
  [
    'lakeland gorge',
    "const p = L.TRACKS.find(t => t.id === 'gorge').path.at(150); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))",
  ],
  [
    'rock town square',
    'const p = L.ROCKTOWN.road.at(L.ROCKTOWN.road.length - 40); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))',
  ],
  [
    'rock town beach',
    'const b = L.ROCKCAMP.beach; const p = b.at(-30, -14); const q = b.at(0, -14); g.teleport(p.x, p.z, Math.atan2(-(q.x - p.x), -(q.z - p.z)))',
  ],
  [
    'rock town trestle',
    "const s = L.SPANS.find(s => s.id === 'rock-trestle'); const p = L.TRACKS.find(t => t.id === 'rock-loop').path.at(s.from - 40); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))",
  ],
  [
    'rock town lookout',
    'const { x, z } = L.ROCKTOWN.lookout; const p = L.ROCKTOWN.paths.top.at(L.ROCKTOWN.paths.top.length - 20); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))',
  ],
  [
    'rock town street',
    "const p = L.TRACKS.find(t => t.id === 'rock-loop').path.at(1496); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))",
  ],
  [
    'rock town plateau',
    "const p = L.TRACKS.find(t => t.id === 'crawl').path.at(1150); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))",
  ],
  [
    'rock town bog',
    "const z = L.STALL_ZONES.find(z => z.id === 'bog-1'); const p = L.ROCKTOWN.paths.crawl.at(z.from - 14); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))",
  ],
  [
    'northwoods pass',
    'const p = L.NORTHWOODS.road.at(L.NORTHWOODS.border); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))',
  ],
  [
    'northwoods pond',
    "const { path } = L.NORTHWOODS.ways.find(w => w.id === 'northwoods-loop'); const p = path.at(path.nearest(960, -2762).s); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))",
  ],
  ...(OPEN.highlands
    ? [
        [
          'highlands lagoon',
          "const p = L.HIGHLANDS.ways.find(w => w.id === 'highlands-shore').path.at(40); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))",
        ],
        [
          'highlands glacier',
          "const p = L.HIGHLANDS.ways.find(w => w.id === 'highlands-cave').path.at(20); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))",
        ],
      ]
    : []),
  [
    'foothills village',
    'const p = L.FOOTHILLS.road.at(L.FOOTHILLS.road.length - 60); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))',
  ],
  [
    'foothills courtyard',
    'const C = L.FOOTHILLS.chateau; const [sin, cos] = [Math.sin(C.rotation), Math.cos(C.rotation)]; g.teleport(C.x - 3 * sin, C.z - 3 * cos, C.rotation)',
  ],
  [
    'foothills garage',
    'const G = L.FOOTHILLS.garage; const [sin, cos] = [Math.sin(G.rotation), Math.cos(G.rotation)]; g.teleport(G.x + 20 * cos + 16 * sin, G.z - 20 * sin + 16 * cos, G.rotation + Math.PI / 2)',
  ],
  [
    'foothills dam',
    'const p = L.FOOTHILLS.loop.nearest(L.FOOTHILLS.dam.to.x, L.FOOTHILLS.dam.to.z).sample; g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))',
  ],
  [
    'foothills station',
    'const F = L.FOOTHILLS; const s = (F.station.from + F.station.to) / 2; const p = F.railway.offset(s - 40, 8); const q = F.railway.at(s); g.teleport(p.x, p.z, Math.atan2(-(q.x - p.x), -(q.z - p.z)))',
  ],
  [
    'foothills quarry',
    'const F = L.FOOTHILLS; const at = (u, v) => F.spot(...F.quarry.point(u, v)); const p = at(-30, -8); const q = at(20, 4); g.teleport(p.x, p.z, Math.atan2(-(q.x - p.x), -(q.z - p.z)))',
  ],
  [
    'foothills farm',
    'const y = L.FOOTHILLS.farm; const [dx, dz] = [Math.sin(y.rotation), Math.cos(y.rotation)]; g.teleport(y.x + dx * 26, y.z + dz * 26, Math.atan2(dx, dz))',
  ],
  [
    'foothills wheat',
    "const F = L.FOOTHILLS; const p = F.spot(F.plots.find(p => p.id === 'wheat').a0 - 12, -344); const q = F.spot(115, -344); g.teleport(p.x, p.z, Math.atan2(-(q.x - p.x), -(q.z - p.z)))",
  ],
  [
    'foothills bridge',
    "const s = L.SPANS.find(s => s.id === 'foot-bridge'); const p = L.FOOTHILLS.loop.at(s.from - 40); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))",
  ],
  [
    'foothills mill',
    "const p = L.TRACKS.find(t => t.id === 'foot-mill').path.at(125); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))",
  ],
  [
    'foothills ponds',
    "const p = L.TRACKS.find(t => t.id === 'foot-ponds').path.at(60); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))",
  ],
  [
    'old tunnel',
    'const p = L.FOOTHILLS.oldLine.at(L.FOOTHILLS.oldTunnel.s - 8); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))',
  ],
  // The mountains: up the hairpins between the walls of snow, out on the plateau, arriving at the hut, and down by the frozen lake.
  [
    'mountains hairpins',
    'const M = L.MOUNTAINS; const p = M.road.at(M.bends[1].s - 40); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))',
  ],
  ['mountains plateau', 'const p = L.MOUNTAINS.tracks.summit.at(200); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))'],
  [
    'mountains hut',
    'const M = L.MOUNTAINS; const p = M.road.at(M.road.length - 70); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))',
  ],
  [
    'mountains cirque',
    'const t = L.MOUNTAINS.tracks.cirque; const p = t.at(t.length - 60); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))',
  ],
  [
    'forest lodge',
    'const p = L.FOREST.road.at(L.FOREST.road.length - 30); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))',
  ],
  ['forest gorge', 'const p = L.FOREST.tracks.gorge.at(300); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))'],
  [
    'forest canal pool',
    'const F = L.FOREST; const p = F.tracks.towpath.at(F.tracks.towpath.length - 40); g.teleport(p.x, p.z, Math.atan2(-(F.pool.x - p.x), -(F.pool.z - p.z)))',
  ],
  [
    'gorge dam',
    'const r = L.GORGE.road; const p = r.at(L.GORGE.dam.road.from - 20); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))',
  ],
  [
    'gorge castle',
    'const t = L.GORGE.tracks.castle; const p = t.at(L.GORGE.cobbles.from - 20); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))',
  ],
  [
    'new town',
    'const r = L.NEWTOWN.road; const p = r.at(r.length - 30); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))',
  ],
  ['beach', 'const p = L.BEACH.onShore(1040, 58); g.teleport(p.x, p.z, Math.PI + 0.25)'],
  ['beach arch', 'const p = L.BEACH.onShore(1585, 14); g.teleport(p.x, p.z, Math.PI)'],
  [
    'new town sites',
    'const r = L.NEWTOWN.streets.loopSouth; const p = r.at(60); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))',
  ],
  ['harbour town', 'const p = L.HARBOUR.road.at(330); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))'],
  ['harbour quay', 'const p = L.HARBOUR.quayside.at(200); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))'],
  ['harbour cranes', 'g.teleport(L.HARBOUR.front - 22, L.HARBOUR.berths[0].z - 10, Math.atan2(-1, 0.3))'],
  ['harbour shipyard', 'g.teleport(L.HARBOUR.dock.x0 - 6, -300, Math.atan2(-1, -0.4))'],
  ['island cone', 'const p = L.ISLAND.coneWay.at(360); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))'],
  ['roadworks', 'const p = L.ROADWORKS.path.at(30); g.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz))'],
  [
    'sand pit',
    'const P = L.ROCKCAMP.pit; const [sin, cos] = [Math.sin(P.rotation), Math.cos(P.rotation)]; const x = P.x + 30 * cos + 8 * sin; const z = P.z - 30 * sin + 8 * cos; g.teleport(x, z, Math.atan2(x - P.x, z - P.z))',
  ],
];

const unknown = (only ?? []).filter(name => !PLACES.some(([place]) => place === name));
if (unknown.length) {
  console.error(`No such place: ${unknown.join(', ')}. The places are: ${PLACES.map(([name]) => name).join(', ')}.`);
  process.exit(1);
}
const chosen = only ?? (quick ? QUICK : null);
const places = chosen ? PLACES.filter(([name]) => chosen.includes(name)) : PLACES;
const seconds = quick ? 1 : 3;

const server = await startServer();
const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--disable-gpu-vsync',
    '--disable-frame-rate-limit',
    // To be told how long the graphics chip takes.
    '--enable-webgl-developer-extensions',
    '--enable-privileged-webgl-extension',
  ],
});
try {
  const context = await browser.newContext(
    phone
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
      : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
  );
  const page = await context.newPage();
  // Time every animation frame callback: that is where the game runs.
  await page.addInitScript(() => {
    const request = window.requestAnimationFrame.bind(window);
    window.__frames = [];
    window.requestAnimationFrame = callback =>
      request(time => {
        const start = performance.now();
        callback(time);
        window.__frames.push(performance.now() - start);
      });
  });
  if (phone) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  await page.goto(server.url + '?uncapped');
  await page.waitForFunction(() => !document.getElementById('play').disabled, null, { timeout: 120000 });
  const ready = await page.evaluate(() => performance.now());
  const heap = await page.evaluate(() => performance.memory?.usedJSHeapSize);
  console.log(`${phone ? 'Phone, processor slowed down 4 times' : 'Desktop'}`);
  console.log(`Ready to play after ${(ready / 1000).toFixed(1)} s, using ${Math.round(heap / 1e6)} MB of memory\n`);

  await page.getByRole('button', { name: 'Play' }).click();
  // Cruise control keeps the car moving, so the scenery around it changes as it would.
  await page.keyboard.press('KeyE');
  // Count what the shadows draw, which the renderer leaves out of its own count, and time the
  // graphics chip over each frame.
  await page.evaluate(() => {
    const { renderer } = window.__game.debug;
    const { info, shadowMap } = renderer;
    const [render, renderShadows] = [renderer.render, shadowMap.render];
    const cost = (window.__cost = { shadowCalls: 0, shadowTriangles: 0, gpu: [] });
    shadowMap.render = (...args) => {
      info.reset();
      renderShadows.apply(shadowMap, args);
      cost.shadowCalls = info.render.calls;
      cost.shadowTriangles = info.render.triangles;
    };
    const gl = renderer.getContext();
    const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if (!timer) return;
    const asked = [];
    renderer.render = (...args) => {
      while (asked.length && gl.getQueryParameter(asked[0], gl.QUERY_RESULT_AVAILABLE)) {
        const query = asked.shift();
        if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) cost.gpu.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
        gl.deleteQuery(query);
      }
      const query = gl.createQuery();
      gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
      render.apply(renderer, args);
      gl.endQuery(timer.TIME_ELAPSED_EXT);
      asked.push(query);
    };
  });
  /** Goes to each of `places` in turn and prints what a frame costs there. */
  const measure = async places => {
    console.log(
      'place                    fps  script ms  gpu ms  calls  triangles  shadow calls  shadow triangles  programs',
    );
    for (const [name, move] of places) {
      await page.evaluate(`(async () => {
        const L = await import('/src/world/layout.js');
        const g = window.__game;
        ${move}
      })()`);
      await page.waitForTimeout(1000);
      const result = await page.evaluate(
        seconds =>
          new Promise(resolve => {
            const cost = window.__cost;
            window.__frames.length = cost.gpu.length = 0;
            const start = performance.now();
            setTimeout(() => {
              const frames = [...window.__frames];
              const took = (performance.now() - start) / 1000;
              const { calls, triangles } = window.__game.getState();
              const gpu = cost.gpu.toSorted((a, b) => a - b)[cost.gpu.length >> 1];
              resolve({
                fps: frames.length / took,
                script: frames.reduce((a, b) => a + b, 0) / frames.length,
                gpu,
                calls,
                triangles,
                shadowCalls: cost.shadowCalls,
                shadowTriangles: cost.shadowTriangles,
                programs: window.__game.debug.renderer.info.programs?.length ?? 0,
              });
            }, seconds * 1000);
          }),
        seconds,
      );
      const thousands = count => `${Math.round(count / 1000)}k`;
      console.log(
        [
          name.padEnd(22),
          result.fps.toFixed(0).padStart(5),
          result.script.toFixed(2).padStart(10),
          (result.gpu?.toFixed(2) ?? '-').padStart(7),
          String(result.calls).padStart(6),
          thousands(result.triangles).padStart(10),
          String(result.shadowCalls).padStart(13),
          thousands(result.shadowTriangles).padStart(17),
          String(result.programs).padStart(9),
        ].join(' '),
      );
    }
  };
  await measure(places);
  if (far) {
    // A few places again, so the two sets of numbers are taken one straight after the other.
    const again = PLACES.slice(1, 5);
    console.log('\nFour places again, as the world is\n');
    await measure(again);
    // Each copy stands 9 km further off, and is added the way the game adds its own landmarks.
    const { added, left } = await page.evaluate(() => {
      const { scene, landmarks } = window.__game.debug;
      const own = Object.entries(landmarks.places);
      let objects = 0;
      const left = new Set();
      for (const n of [1, 2, 3]) {
        for (const [name, place] of own) {
          // A place that holds an object of a class which can't be made again from nothing is left out.
          let group;
          try {
            group = place.group.clone(true);
          } catch {
            left.add(name);
            continue;
          }
          group.position.x += n * 9000;
          scene.add(group);
          group.traverse(() => objects++);
          const sphere = place.sphere.clone();
          sphere.center.x += n * 9000;
          landmarks.places[`${name}, copy ${n}`] = { group, sphere, near: true, shown: true };
        }
      }
      return { added: objects, left: [...left] };
    });
    const without = left.length ? `, but for ${left.length} that can't be copied: ${left.join(', ')}` : '';
    console.log(`\nWith three more copies of every landmark far out of sight${without} (${added} more objects)\n`);
    await measure(again);
  }
} finally {
  await browser.close();
  await server.close();
}
