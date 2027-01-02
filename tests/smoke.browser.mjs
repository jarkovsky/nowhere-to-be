// End-to-end smoke test in a real browser (Chrome via Playwright).
// Run with `npm run test:browser`; it starts its own dev server.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { startServer } from '../scripts/server.mjs';
import { cutOff } from './cutoff.browser.mjs';

const server = await startServer();
const browser = await chromium.launch({ channel: 'chrome' });
const errors = [];
const state = page => page.evaluate(() => window.__game.getState());
const step = message => console.log(`  ✔ ${message}`);

/** Waits for the game to be built, however busy the machine is: the play button can be pressed by then. */
const built = page => page.waitForFunction(() => !document.getElementById('play').disabled, null, { timeout: 120000 });

async function open(options) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  await page.goto(server.url);
  await page.getByRole('button', { name: 'Play' }).waitFor();
  await built(page);
  return page;
}

try {
  console.log('Loading');
  {
    // The picture is behind the title before any of the game is built, with no play button yet; once the
    // world is built the button comes, and once it is pressed the world fades in over the picture.
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const early = await context.newPage();
    early.on('pageerror', error => errors.push(error.message));
    await early.goto(server.url, { waitUntil: 'commit' });
    // Once the picture is in, and the page's styles (which the dev server brings in with its scripts).
    await early.waitForFunction(
      () =>
        document.querySelector('.view img')?.naturalWidth > 0 &&
        getComputedStyle(document.getElementById('title-screen')).position === 'fixed',
      null,
      { timeout: 30000 },
    );
    const waiting = await early.evaluate(() => ({
      disabled: document.getElementById('play').disabled,
      shown: getComputedStyle(document.getElementById('play')).opacity,
      world: getComputedStyle(document.getElementById('world')).opacity,
      picture: document.querySelector('.view img').getBoundingClientRect().width,
      ring: document.querySelector('.loading .ring').getAnimations()[0]?.playState,
      disc: document.querySelector('.loading .grown').getBoundingClientRect().width,
    }));
    assert.ok(waiting.disabled, 'the play button waits while the game is built');
    assert.equal(waiting.shown, '0', 'the play button is not shown yet');
    assert.equal(waiting.world, '0', 'the world is not shown yet');
    assert.ok(waiting.picture >= 1280, 'the picture covers the screen');
    assert.equal(waiting.ring, 'running', 'a ring goes round while the game is built');
    step('shows the picture behind the title before the game is built');
    await early.waitForFunction(
      width => document.querySelector('.loading .grown')?.getBoundingClientRect().width > width + 10,
      waiting.disc,
      { timeout: 60000 },
    );
    step('shows how far the building has got where the play button will be');
    await built(early);
    const opacity = id => early.evaluate(one => getComputedStyle(document.getElementById(one)).opacity, id);
    await early.locator('#loading').waitFor({ state: 'detached', timeout: 10000 });
    assert.equal(await opacity('play'), '1');
    assert.equal(await opacity('world'), '0', 'the picture stays until the game is played');
    assert.equal(await early.locator('.view').count(), 1);
    step('brings the play button in the place of the ring, over the picture');
    // The places far from the start are built while the title waits.
    await early.waitForFunction(() => window.__game.waiting() === 0, null, { timeout: 60000 });
    await early.getByRole('button', { name: 'Play' }).click();
    assert.equal((await state(early)).mode, 'driving');
    step('builds the far places while the title waits, and plays');
    await early.locator('.view').waitFor({ state: 'detached', timeout: 10000 });
    assert.equal(await opacity('world'), '1');
    step('fades the world in over the picture once it is played');
    await context.close();
  }
  {
    // Played at once, with the far places still to be built, a jump across the map first builds those near where it goes.
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const quick = await context.newPage();
    quick.on('pageerror', error => errors.push(error.message));
    quick.on('console', message => message.type() === 'error' && errors.push(message.text()));
    const packs = [];
    quick.on('request', request => packs.push(...(/land-\w+/.exec(request.url()) ?? [])));
    await quick.goto(server.url);
    await built(quick);
    const left = await quick.evaluate(() => {
      document.getElementById('play').click();
      return window.__game.waiting();
    });
    assert.equal((await state(quick)).mode, 'driving');
    assert.deepEqual(packs, [], 'nothing of a far land is fetched for the start');
    assert.ok(await quick.evaluate(() => window.__game.travel('rocktown')));
    // Behind the paper, which is off again once all there is to see there can be drawn.
    await quick.waitForFunction(() => document.querySelector('.travel-veil.on') === null, null, { timeout: 60000 });
    const landed = await quick.evaluate(() => {
      const { x, z } = window.__game.getState().car;
      const { later, farLands, arrivals } = window.__game.debug;
      return {
        room: Math.min(later.room(x, z), farLands.room(x, z)),
        hidden: arrivals.hidden().filter(([, far]) => far < 700).length,
      };
    });
    assert.equal((await state(quick)).mode, 'driving');
    assert.ok(landed.room >= 0, `a place that should be there is still ${-landed.room} m too late`);
    assert.equal(landed.hidden, 0);
    step(
      `a jump across the map builds what is near where the car lands, of the ${left} far places left, behind the paper`,
    );

    // A far land comes in a file of its own, which nothing asks for until the car is near or bound there.
    assert.ok(!packs.includes('land-swamp'));
    assert.ok(await quick.evaluate(() => window.__game.travel('swamp')));
    await quick.waitForFunction(() => window.__game.getState().farLands.swamp === 'awake', null, { timeout: 60000 });
    const there = await state(quick);
    assert.equal(there.mode, 'driving');
    assert.ok(there.car.z > 1800, 'the car is in the swamp');
    assert.equal(packs.filter(name => name === 'land-swamp').length, 1);
    assert.ok(!packs.includes('land-rainforest'), 'the land on the other side of the world is not fetched');
    await quick.waitForFunction(() => !document.querySelector('.travel-veil.on'), null, { timeout: 60000 });
    step('a jump to a far land fetches it first');

    // One whose file doesn't come, asked for from a night at camp: a ring goes round on the paper, and what is under it can't be tapped.
    await quick.evaluate(async () => {
      const { CAMP } = await import('/src/world/layout.js');
      await window.__game.teleport(CAMP.x, CAMP.z, CAMP.heading);
    });
    await quick.keyboard.press('Escape');
    await quick.getByRole('button', { name: /Stay the night/ }).click();
    const wake = await quick.locator('#wake').boundingBox();
    await quick.route(/land-northwoods/, () => {});
    assert.ok(await quick.evaluate(() => window.__game.travel('northwoods')));
    const ring = quick.locator('.travel-veil .waiting-ring');
    await quick.waitForFunction(
      () => getComputedStyle(document.querySelector('.travel-veil .waiting-ring')).opacity === '1',
    );
    assert.ok(await ring.isVisible());
    await quick.mouse.click(wake.x + wake.width / 2, wake.y + wake.height / 2);
    await quick.evaluate(() => document.getElementById('wake').focus());
    await quick.keyboard.press('Enter');
    assert.equal((await state(quick)).mode, 'paused');
    // Whoever looks away meanwhile finds the game paused, where it was.
    await quick.evaluate(() => {
      const seen = hidden => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
        document.dispatchEvent(new Event('visibilitychange'));
      };
      seen(true);
      seen(false);
    });
    await quick.waitForFunction(() => !document.querySelector('.travel-veil.on'), null, { timeout: 30000 });
    assert.ok(await quick.locator('#toast').isVisible(), 'it says that the place could not be reached');
    assert.equal((await state(quick)).mode, 'paused');
    assert.ok(await quick.locator('#menu').isVisible());
    // It fades away.
    await ring.waitFor({ state: 'hidden', timeout: 5000 });
    // Asked for once more when the file is to be had again, what still hangs isn't waited for.
    await quick.unroute(/land-northwoods/);
    assert.ok(await quick.evaluate(() => window.__game.travel('northwoods')));
    await quick.waitForFunction(() => window.__game.getState().farLands.northwoods === 'awake', null, {
      timeout: 14000,
    });
    await quick.waitForFunction(() => !document.querySelector('.travel-veil.on'), null, { timeout: 60000 });
    assert.equal((await state(quick)).mode, 'driving');
    step('a jump to a far land that is not to be had waits on the paper, and goes back to where it was');
    await context.close();
  }

  await cutOff({ browser, url: server.url, errors, step });

  console.log('Desktop');
  const page = await open({ viewport: { width: 1280, height: 800 } });
  await page.getByRole('button', { name: 'Play' }).click();
  assert.equal((await state(page)).mode, 'driving');
  step('starts from the title screen');

  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(1500);
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(500);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.up('ArrowUp');
  const driven = await state(page);
  assert.ok(driven.car.distance > 4, `drove ${driven.car.distance} m`);
  step('drives and steers with the keyboard');

  await page.keyboard.press('Escape');
  assert.equal((await state(page)).mode, 'paused');
  assert.ok(await page.locator('#menu').isVisible());
  const paused = (await state(page)).car;
  await page.waitForTimeout(300);
  assert.equal((await state(page)).car.distance, paused.distance);
  await page.getByRole('button', { name: 'Resume' }).click();
  assert.equal((await state(page)).mode, 'driving');
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.mouse.click(30, 400);
  assert.equal((await state(page)).mode, 'driving');
  step('pauses, and resumes from the play button or a tap on the game beside the menu');

  await page.getByRole('button', { name: 'Pause' }).click();
  const music = page.getByRole('switch', { name: 'Music' });
  await music.click();
  assert.equal(await music.getAttribute('aria-checked'), 'false');
  assert.equal(
    await page.getByRole('switch', { name: 'Sound' }).getAttribute('aria-checked'),
    'true',
    'the sound stays on',
  );
  assert.equal((await state(page)).journal.music, false);
  await music.click();
  assert.equal((await state(page)).journal.music, true);
  step('turns the music off and on again from the menu, leaving the sound on');

  await page.getByRole('button', { name: 'Map', exact: true }).click();
  // The dev server paints the map the first time it is opened after a change, which takes a busy machine a while.
  await page.waitForFunction(() => window.__game.getState().map.ready, null, { timeout: 120000 });
  const { map, car } = await state(page);
  assert.ok(Math.hypot(map.camera.x - car.x, map.camera.z - car.z) < 1, 'the map opens on the car');
  assert.ok(map.shown > 10, `the places are marked (${map.shown})`);
  await page.keyboard.press('Escape');
  assert.ok(await page.getByRole('button', { name: 'Map', exact: true }).isVisible(), 'Escape goes back to the menu');
  await page.getByRole('switch', { name: 'Minimap' }).click();
  await page.getByRole('button', { name: 'Resume' }).click();
  assert.ok(await page.getByRole('button', { name: 'Open the map' }).isVisible());
  assert.equal((await state(page)).journal.minimap, true);
  step('opens the map on the car from the menu, goes back with Escape, and shows the minimap');

  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await page.waitForFunction(() => window.__game.getState().map.ready);
  // Once the menu has finished opening, so the pictures are where they will stay.
  await page.waitForTimeout(500);
  const badge = await page.evaluate(() => {
    const marker = [...document.querySelectorAll('.map-place[role="button"]')].find(
      one => !one.classList.contains('tucked') && one.getBoundingClientRect().top > 120,
    );
    const rect = marker.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, label: marker.getAttribute('aria-label') };
  });
  // Under the pointer the picture grows a little, about its own middle: it stays where it is.
  await page.mouse.move(badge.x, badge.y);
  // On a busy machine the page may take a while to get round to the pointer.
  await page
    .waitForFunction(
      label => document.querySelector(`.map-place[aria-label="${label}"]`).classList.contains('hover'),
      badge.label,
      { timeout: 5000 },
    )
    .catch(() => {});
  const under = await page.evaluate(label => {
    const marker = document.querySelector(`.map-place[aria-label="${label}"]`);
    const rect = marker.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, lit: marker.classList.contains('hover') };
  }, badge.label);
  assert.ok(under.lit, 'the picture under the pointer lights up');
  assert.ok(
    Math.hypot(under.x - badge.x, under.y - badge.y) < 1,
    `and stays where it is (moved ${Math.hypot(under.x - badge.x, under.y - badge.y).toFixed(1)} px)`,
  );
  await page.mouse.click(badge.x, badge.y);
  await page.waitForFunction(() => window.__game.getState().mode === 'driving');
  const arrival = await page.evaluate(async label => {
    const { MAP_PLACES } = await import('/src/ui/mapart.js');
    const { arrivalAt } = await import('/src/world/arrival.js');
    const place = MAP_PLACES.find(one => `Go to ${one.name}` === label);
    return { ...arrivalAt(place), id: place.id };
  }, badge.label);
  const arrived = await state(page);
  assert.ok(Math.hypot(arrived.car.x - arrival.x, arrived.car.z - arrival.z) < 1, `the car is at ${arrival.id}`);
  assert.ok(!(await page.locator('#menu').isVisible()), 'the menu has closed');
  step('taps a place on the map and is taken there, driving, with the menu closed');

  const chosen = (await state(page)).journal.vehicle;
  await page.evaluate(() => window.__game.choose({ vehicle: 'fireengine' }));
  await page.waitForFunction(() => window.__game.getState().fires.burning > 0);
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await page.waitForTimeout(500);
  // Reached from the keyboard, the map moves to it, wherever it burns.
  await page.locator('.map-place[aria-label="Go to the fire"]:not(.tucked)').first().focus();
  await page.waitForTimeout(300);
  const flame = await page.evaluate(() => {
    const rect = document.activeElement.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  });
  await page.mouse.click(flame.x, flame.y);
  await page.waitForFunction(() => window.__game.getState().mode === 'driving', null, { timeout: 60000 });
  const fromFire = await page.evaluate(async () => {
    const { FIRE_SPOTS } = await import('/src/world/firespots.js');
    const { car, fires } = window.__game.getState();
    const burning = new Set(fires.fires.filter(fire => fire.status === 'burning').map(fire => fire.id));
    const near = FIRE_SPOTS.filter(spot => burning.has(spot.id));
    return Math.min(...near.map(({ ring }) => Math.hypot(ring.x - car.x, ring.z - car.z)));
  });
  assert.ok(fromFire < 45, `the fire engine stands ${fromFire.toFixed(0)} m from the ring by a fire`);
  await page.evaluate(vehicle => window.__game.choose({ vehicle }), chosen);
  step('taps a fire on the map in the fire engine and is taken to it');

  await page.evaluate(async () => {
    const { CAMP } = await import('/src/world/layout.js');
    window.__game.teleport(CAMP.x, CAMP.z, CAMP.heading);
  });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /Stay the night/ }).click();
  assert.equal((await state(page)).mode, 'camping');
  await page.getByRole('button', { name: 'Wake up' }).click();
  assert.equal((await state(page)).mode, 'driving');
  assert.equal((await state(page)).journal.camp, true);
  step('spends a night at camp and wakes up there');

  await page.keyboard.press('KeyC');
  assert.equal((await state(page)).cameraMode, 'showroom');
  await page.getByRole('button', { name: 'Blue' }).click();
  await page.getByRole('button', { name: 'Flag' }).click();
  await page.getByRole('button', { name: 'Teddy' }).click();
  await page.getByRole('button', { name: 'Roof tent' }).click();
  await page.waitForTimeout(2200);
  assert.equal((await state(page)).tentOpen, 1);
  await page.waitForTimeout(200);
  assert.equal((await state(page)).tentOpen, 1, 'the open tent stays still');
  await page.getByRole('button', { name: 'Tractor' }).click();
  assert.equal((await state(page)).journal.vehicle, 'tractor');
  // Every vehicle takes the paint, the lorry with its trailer too.
  await page.getByRole('button', { name: 'Lorry' }).click();
  assert.equal((await state(page)).journal.vehicle, 'lorry');
  assert.ok((await state(page)).trailer, 'the lorry has its trailer');
  // The roadster has no roof for the tent, which it carries packed instead.
  await page.getByRole('button', { name: 'Roadster', exact: true }).click();
  assert.equal((await state(page)).journal.vehicle, 'miata');
  assert.ok(await page.locator('#color-options').isVisible());
  // The flatbed carries its digger and leaves the depot with one lorry fewer; the expedition truck is a vehicle of its own.
  await page.getByRole('button', { name: 'Flatbed with a digger' }).click();
  assert.equal((await state(page)).journal.vehicle, 'flatbed');
  assert.ok(!(await state(page)).friends.some(friend => friend.vehicle === 'flatbed'), 'only one flatbed at a time');
  await page.getByRole('button', { name: 'Expedition truck' }).click();
  assert.equal((await state(page)).journal.vehicle, 'expedition');
  assert.equal((await state(page)).friends.filter(friend => friend.vehicle === 'flatbed').length, 1);
  await page.getByRole('button', { name: 'Tractor' }).click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  assert.equal((await state(page)).cameraMode, 'chase');
  step('shows the car in the garage with a flag, a teddy and the roof tent, which opens and stays open');

  // A faster cruise speed lasts for the visit and is not kept: a reload starts at 5.2 m/s again.
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Cruise speed: slow' }).click();
  await page.getByRole('button', { name: 'Cruise speed: medium' }).click();
  assert.equal((await state(page)).input.cruiseSpeed, 10.4);
  await page.getByRole('button', { name: 'Resume' }).click();

  await page.reload();
  await built(page);
  await page.getByRole('button', { name: 'Play' }).click();
  assert.equal((await state(page)).input.cruiseSpeed, 5.2);
  const reloaded = await state(page);
  assert.equal(reloaded.journal.color, 'blue');
  assert.deepEqual(reloaded.journal.decorations, ['flag', 'teddy', 'tent']);
  assert.equal(reloaded.journal.vehicle, 'offroader', 'the game always starts in the off-roader');
  step('remembers the colour and roof items after a reload, and starts in the off-roader');

  // What a frame may cost to draw, at the start and at the places that cost the most: the most
  // draw calls and thousands of triangles, about a quarter over what they take. See `npm run perf`.
  for (const [place, calls, triangles, spot] of [
    ['the start', 230, 720, null],
    ['the farm', 200, 720, () => [-60, 40, 2.6]],
    ['the valley from the summit', 300, 1100, () => [-300, -300, 2.6]],
    [
      'the lookout',
      430,
      1080,
      ({ ROUGH }) => {
        const { x, z, view } = ROUGH.lookout;
        return [x - Math.sin(view) * 8, z - Math.cos(view) * 8, view + Math.PI];
      },
    ],
    [
      'the river in the winter woods',
      430,
      1330,
      ({ BRIDGES }) => {
        const { x, z, dx, dz } = BRIDGES.find(bridge => bridge.style === 'log');
        return [x - dx * 14, z - dz * 14, Math.atan2(-dx, -dz)];
      },
    ],
    [
      'the forest gorge',
      330,
      1290,
      ({ FOREST }) => {
        const { x, z, dx, dz } = FOREST.tracks.gorge.at(300);
        return [x, z, Math.atan2(-dx, -dz)];
      },
    ],
  ]) {
    if (spot) {
      await page.evaluate(`(async () => {
        const spot = ${spot};
        await window.__game.buildAll();
        window.__game.teleport(...spot(await import('/src/world/layout.js')));
      })()`);
    }
    await page.waitForTimeout(1500);
    const cost = await state(page);
    const thousands = Math.round(cost.triangles / 1000);
    assert.ok(cost.calls < calls, `${place} is drawn in ${cost.calls} calls, over its ${calls}`);
    assert.ok(thousands < triangles, `${place} takes ${thousands}k triangles, over its ${triangles}k`);
    step(`${place} is drawn in few calls (${cost.calls}) and triangles (${thousands}k)`);
  }

  // Coming to rest in the ring ahead of the hay wagon hitches it, and it follows the car.
  await page.evaluate(async () => {
    const { TRAILERS } = await import('/src/world/layout.js');
    const { bay } = TRAILERS.find(trailer => trailer.id === 'hay');
    const reach = 0.9 + 2.38;
    window.__game.teleport(bay.x - Math.sin(bay.heading) * reach, bay.z - Math.cos(bay.heading) * reach, bay.heading);
  });
  await page.waitForFunction(() =>
    window.__game.getState().trailers.some(t => t.id === 'hay-0' && t.status === 'hitched'),
  );
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(2500);
  await page.keyboard.up('ArrowUp');
  const towing = await state(page);
  assert.ok(towing.trailer, 'the car has a trailer');
  assert.ok(
    Math.hypot(towing.trailer.x - towing.car.x, towing.trailer.z - towing.car.z) < 6,
    'the trailer follows the car',
  );
  step('drives into the ring ahead of the hay wagon, which is hitched and follows');

  // The trailer's own picture is on a button while it is on the ball: a tap on it, on the move,
  // eases the car down and leaves the trailer there, and the car does not take it straight back.
  const unhitch = page.getByRole('button', { name: 'Leave the trailer here' });
  assert.ok(await unhitch.isVisible(), 'the trailer has its button');
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(400);
  await unhitch.click();
  await page.waitForTimeout(1500);
  await page.keyboard.up('ArrowUp');
  await page.waitForTimeout(1500);
  const left = await state(page);
  assert.equal(left.trailer, null, 'the car has let its trailer go');
  assert.ok(
    left.trailers.some(t => t.id === 'hay-0' && t.status === 'standing'),
    'and the hay wagon stands where it was left',
  );
  assert.ok(await unhitch.isHidden(), 'its button has gone');
  step("a tap on the trailer's button leaves the hay wagon where it is, and it stays left");

  const canvas = await page.locator('#world').boundingBox();
  await page.mouse.move(canvas.width / 2, canvas.height / 2);
  await page.mouse.down();
  await page.mouse.move(canvas.width / 2 + 200, canvas.height / 2, { steps: 8 });
  const before = (await state(page)).camera;
  await page.waitForTimeout(300);
  await page.mouse.up();
  const swung = (await state(page)).camera;
  assert.ok(Math.hypot(swung[0] - before[0], swung[2] - before[2]) > 0.5, 'dragging swings the camera');
  step('dragging the view swings the camera around the car');

  const world = await state(page);
  assert.equal(world.traffic.length, 5);
  assert.ok(['halt', 'out', 'away', 'in'].includes(world.train.phase));
  assert.equal(world.helicopter.phase, 'parked');
  assert.equal(world.plane.phase, 'parked');
  step('other travellers are on the road, the train, helicopter and plane are about');

  await page.evaluate(() => window.__game.teleport(560, 160, -1.57));
  await page.keyboard.press('KeyH');
  await page.waitForTimeout(500);
  assert.equal((await state(page)).plane.phase, 'starting');
  step('a honk beside the plane at the airfield starts it up');

  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Car' }).click();
  await page.getByRole('button', { name: 'Lorry' }).click();
  await page.getByRole('button', { name: 'Resume' }).click();
  await page.evaluate(() => window.__game.teleport(540, 120, -1.57));
  assert.equal((await state(page)).trailer.swing, 0);
  await page.keyboard.down('ArrowUp');
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(2500);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.up('ArrowUp');
  const { swing } = (await state(page)).trailer;
  assert.ok(swing < -0.05 && swing > -1.06, `the trailer swings out on the bend (${swing.toFixed(2)})`);
  step('the lorry pulls its trailer round a bend');

  // Into the oxbow at the ford and out the other side, with the throttle held all the way: the
  // lorry, heavy, takes a while to get going.
  await page.evaluate(async () => {
    const { OXBOW, TRACKS } = await import('/src/world/layout.js');
    const track = TRACKS.find(t => t.id === 'oxbow').path;
    const p = track.at(track.nearest(OXBOW.ford.x, OXBOW.ford.z).s - 12);
    window.__game.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz));
  });
  const wading = [];
  await page.keyboard.down('ArrowUp');
  for (let i = 0; i < 26; i++) {
    await page.waitForTimeout(350);
    wading.push(
      await page.evaluate(async () => {
        const { OXBOW } = await import('/src/world/layout.js');
        const { waterDepth, waterLevel } = await import('/src/world/terrain.js');
        const { car, carHeight, camera } = window.__game.getState();
        const { x, z, dx, dz } = OXBOW.ford;
        return {
          across: (car.x - x) * dx + (car.z - z) * dz,
          depth: waterDepth(car.x, car.z),
          speed: car.speed,
          sunk: waterLevel(car.x, car.z) - carHeight,
          camera: camera[1] - waterLevel(camera[0], camera[2]),
        };
      }),
    );
  }
  await page.keyboard.up('ArrowUp');
  const deep = wading.filter(w => w.depth > 0.4);
  assert.ok(deep.length > 1, 'it went through deep water');
  assert.ok(Math.max(...deep.map(w => w.sunk)) > 0.4, 'the lorry sank into it');
  assert.ok(Math.min(...deep.map(w => w.speed)) > 1, 'it never stopped in the water');
  assert.ok(Math.min(...deep.map(w => w.speed)) < 3.5, 'it slowed to a crawl');
  assert.ok(wading.at(-1).across > 10, `it came out the other side (${wading.at(-1).across.toFixed(1)} m)`);
  assert.ok(Math.min(...wading.map(w => w.camera)) > 1, 'the camera stayed above the water');
  step('the lorry crawls through the deep ford, sinking into it, and comes out the other side');

  // The pickup's logs have a button of their own: a tap on it puts them down in a pile beside the
  // car, the car held still while they hop off, and driving away and back takes them up again.
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Car' }).click();
  await page.getByRole('button', { name: 'Pickup', exact: true }).click();
  await page.getByRole('button', { name: 'Resume' }).click();
  await page.evaluate(() => window.__game.teleport(-60, 104, -1.2));
  await page.waitForTimeout(600);
  const carried = (await state(page)).cargo.carried;
  assert.deepEqual(carried[0].load, { kind: 'logs', count: 7 }, 'the pickup carries its logs');
  const unload = page.getByRole('button', { name: 'Put the load down here' });
  assert.ok(await unload.isVisible(), 'the load has its button');
  await unload.click();
  await page.waitForFunction(() => window.__game.getState().cargo.moving?.type === 'unload');
  const hopping = await state(page);
  assert.ok(Math.abs(hopping.car.speed) < 0.9, 'the car stands while the logs hop off');
  await page.waitForFunction(() => !window.__game.getState().cargo.moving, null, { timeout: 8000 });
  const down = await state(page);
  assert.equal(down.cargo.carried[0].load, null, 'the bed is empty');
  assert.equal(down.cargo.piles.length, 1);
  const pile = down.cargo.piles[0];
  assert.equal(pile.count, 7);
  assert.ok(Math.hypot(pile.x - down.car.x, pile.z - down.car.z) < 6, 'the pile lies beside the car');
  assert.ok(await unload.isHidden(), 'the button has gone with the load');
  await page.evaluate(() => window.__game.teleport(-100, 104, -1.2));
  await page.waitForTimeout(400);
  await page.evaluate(([x, z]) => window.__game.teleport(x, z, -1.2), [down.car.x, down.car.z]);
  await page.waitForFunction(() => window.__game.getState().cargo.piles.length === 0, null, { timeout: 8000 });
  await page.waitForFunction(() => !window.__game.getState().cargo.moving, null, { timeout: 8000 });
  assert.deepEqual((await state(page)).cargo.carried[0].load, { kind: 'logs', count: 7 }, 'the logs are back on');
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Car' }).click();
  await page.getByRole('button', { name: 'Lorry' }).click();
  await page.getByRole('button', { name: 'Resume' }).click();
  step("the pickup's button puts its logs down beside it, and they are taken up again from the pile");

  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Back to the start' }).click();
  const home = await state(page);
  // Having stayed the night, the start is the camp.
  const camp = await page.evaluate(async () => (await import('/src/world/layout.js')).CAMP);
  assert.equal(home.mode, 'driving');
  assert.ok(Math.hypot(home.car.x - camp.x, home.car.z - camp.z) < 1, 'back at the start');
  step('the home button in the menu takes the car back to the start');

  // Changing the tow truck for another vehicle with a car up on its wheel-lift leaves that car standing.
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Car', exact: true }).click();
  await page.getByRole('button', { name: 'Tow truck' }).click();
  await page.getByRole('button', { name: 'Resume' }).click();
  await page.waitForTimeout(300);
  // A broken-down car on its lift comes along to a place on the map, even one with a trailer to hitch where the truck arrives.
  await page.evaluate(() => window.__game.strand(0, 'breakdown'));
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const { x, z, heading } = window.__game.getState().stranded;
    window.__game.teleport(x - Math.sin(heading) * 9, z - Math.cos(heading) * 9, heading);
  });
  await page.keyboard.down('KeyW');
  await page.waitForFunction(() => window.__game.getState().stranded.lifted === 1, null, { timeout: 30000 });
  await page.keyboard.up('KeyW');
  assert.ok(await page.evaluate(() => window.__game.travel('mine')));
  await page.waitForTimeout(800);
  const atMine = await state(page);
  assert.ok(atMine.stranded.phase === 'towed' && atMine.stranded.seated, 'the broken-down car is still on the lift');
  assert.ok(Math.hypot(atMine.stranded.x - atMine.car.x, atMine.stranded.z - atMine.car.z) < 9);
  step("a broken-down car on the tow truck's lift comes along to a place on the map");
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Back to the start' }).click();
  // Something else to help with takes its place, and the lift is empty again.
  await page.evaluate(() => window.__game.strand(0));
  await page.waitForTimeout(300);

  assert.ok(await page.evaluate(() => window.__game.towJob('farm', 'lifted')), 'a car goes up on the lift');
  await page.waitForTimeout(300);
  assert.equal((await state(page)).towJobs.busy, 'farm');
  // Taken to a place from the map, and home again, the truck brings the car along.
  const onLift = async () => {
    await page.waitForTimeout(400);
    const { car, towJobs } = await state(page);
    const job = towJobs.jobs.find(entry => entry.id === 'farm');
    assert.equal(towJobs.busy, 'farm', 'the car is still on the lift');
    assert.equal(job.status, 'carried');
    assert.ok(Math.hypot(job.x - car.x, job.z - car.z) < 9, 'the car is behind the truck');
    return car;
  };
  const setOff = await onLift();
  assert.ok(await page.evaluate(() => window.__game.travel('rocktown')));
  const there = await onLift();
  assert.ok(Math.hypot(there.x - setOff.x, there.z - setOff.z) > 100, 'the truck is somewhere else');
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Back to the start' }).click();
  await onLift();
  step("a car on the tow truck's lift comes along to a place on the map, and home again");
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Car', exact: true }).click();
  await page.getByRole('button', { name: 'Pickup', exact: true }).click();
  await page.getByRole('button', { name: 'Resume' }).click();
  const changedAt = (await state(page)).car;
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1200);
  await page.keyboard.up('KeyW');
  const changed = await state(page);
  assert.equal(changed.towJobs.busy, null, 'the car is off the lift');
  assert.equal(changed.towJobs.jobs.find(job => job.id === 'farm').status, 'standing');
  assert.ok(Math.hypot(changed.car.x - changedAt.x, changed.car.z - changedAt.z) > 1, 'the pickup drives off');
  step("changing vehicle with a car on the tow truck's lift leaves the car standing, and the new one drives off");

  // With a trailer on, and a broken-down car on its rope behind that, all of it comes along to a place on
  // the map: even the mine, where the car arrives in another trailer's bay on ground too rough for the rope.
  await page.evaluate(() => window.__game.choose({ vehicle: 'offroader' }));
  await page.evaluate(async () => {
    const { TRAILERS } = await import('/src/world/layout.js');
    const { ringAt } = await import('/src/core/hitch.js');
    const { bay } = TRAILERS.find(trailer => trailer.id === 'caravan');
    const { x, z } = ringAt(bay, 2.05);
    window.__game.teleport(x, z, bay.heading);
  });
  const caravan = async () => (await state(page)).trailers.find(trailer => trailer.id === 'caravan-0');
  await page.waitForFunction(
    () => window.__game.getState().trailers.find(trailer => trailer.id === 'caravan-0').link === 1,
    null,
    { timeout: 15000 },
  );
  await page.evaluate(() => window.__game.strand(0, 'breakdown'));
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const { x, z, heading } = window.__game.getState().stranded;
    window.__game.teleport(x - Math.sin(heading) * 9, z - Math.cos(heading) * 9, heading);
  });
  await page.waitForFunction(() => window.__game.getState().stranded.rope === true, null, { timeout: 15000 });
  assert.ok(await page.evaluate(() => window.__game.travel('mine')));
  await page.waitForTimeout(2000);
  const roped = await state(page);
  assert.equal((await caravan()).status, 'hitched', 'the trailer is still on');
  assert.ok(roped.stranded.phase === 'towed' && roped.stranded.rope, 'the rope is still on');
  assert.ok(Math.hypot(roped.stranded.x - roped.car.x, roped.stranded.z - roped.car.z) < 22);
  step('a trailer and a broken-down car on the rope both come along to a place on the map');
  await page.keyboard.press('KeyU');
  await page.waitForFunction(
    () => window.__game.getState().trailers.find(trailer => trailer.id === 'caravan-0').status === 'standing',
    null,
    { timeout: 15000 },
  );

  // A traveller stranded in a ditch beside a side track: on cruise the rope hooks on as the car passes,
  // the car pulls it out at a crawl, and it drives off.
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Car' }).click();
  await page.getByRole('button', { name: 'Off-roader' }).click();
  await page.getByRole('button', { name: 'Resume' }).click();
  await page.evaluate(async () => {
    const { STRANDED_SPOTS, TRACKS } = await import('/src/world/layout.js');
    const spot = STRANDED_SPOTS[0];
    const { path } = TRACKS.find(track => track.id === spot.track);
    window.__game.strand(0);
    // On the traveller's side of the track, driving along it with nobody steering, so that it comes close enough.
    const a = path.offset(spot.s - 15, spot.side * 3);
    window.__game.teleport(a.x, a.z, Math.atan2(-a.dx, -a.dz));
  });
  assert.equal((await state(page)).stranded.phase, 'stuck');
  if (!(await state(page)).input.cruise) await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__game.getState().stranded.phase === 'hooked', null, { timeout: 30000 });
  await page.waitForFunction(() => window.__game.getState().stranded.depth < 0.8, null, { timeout: 20000 });
  assert.ok((await state(page)).car.speed < 3, 'the car slows to pull it');
  await page.waitForFunction(() => window.__game.getState().stranded.phase === 'leaving', null, { timeout: 30000 });
  const freed = await state(page);
  assert.equal(freed.stranded.rope, false, 'the rope is off');
  if ((await state(page)).input.cruise) await page.keyboard.press('KeyE');
  step('a stranded traveller hooks on as the car passes, is pulled out of the ditch and drives off');

  // The other kinds of help each come out in turn: a car in the snow, in a ford, a fallen tree, and a
  // breakdown that is towed, the rope staying on while the car drives.
  for (const kind of ['snow', 'ford', 'tree', 'breakdown']) {
    const found = await page.evaluate(async kind => {
      const { RESCUE_SPOTS, wayOf } = await import('/src/world/rescuespots.js');
      const spot = RESCUE_SPOTS[kind][0];
      window.__game.strand(0, kind);
      const path = wayOf(spot);
      const a = path.at(spot.s - 24);
      window.__game.teleport(a.x, a.z, Math.atan2(-a.dx, -a.dz));
      return window.__game.getState().stranded;
    }, kind);
    assert.equal(found.kind, kind);
    assert.ok(['stuck', 'waiting'].includes(found.phase), `${kind}: ${found.phase}`);
    if (!(await state(page)).input.cruise) await page.keyboard.press('KeyE');
    const hooked = kind === 'breakdown' ? 'towed' : 'hooked';
    await page.waitForFunction(phase => window.__game.getState().stranded.phase === phase, hooked, { timeout: 30000 });
    assert.equal((await state(page)).stranded.rope, true, `${kind}: the rope is on`);
    if (kind === 'breakdown') {
      // It stays on as the car drives, and comes off when the car is carried off by the map.
      await page.waitForTimeout(3000);
      assert.equal((await state(page)).stranded.phase, 'towed');
      await page.evaluate(() => window.__game.teleport(0, 0, 0));
      await page.waitForFunction(() => window.__game.getState().stranded.phase === 'waiting', null, { timeout: 5000 });
    } else {
      await page.waitForFunction(() => ['out', 'leaving'].includes(window.__game.getState().stranded.phase), null, {
        timeout: 40000,
      });
    }
    if ((await state(page)).input.cruise) await page.keyboard.press('KeyE');
  }
  step('a car in the snow, a car in a ford, a fallen tree and a breakdown are each found, hooked and helped');

  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Car' }).click();
  await page.getByRole('button', { name: 'Lorry' }).click();
  await page.getByRole('button', { name: 'Resume' }).click();

  // Down the quay onto the ferry on cruise, lorry, trailer and all: it takes them out with it.
  await page.evaluate(async () => {
    const { FERRY_QUAY: quay } = await import('/src/world/layout.js');
    window.__game.dockFerry();
    const back = -8;
    window.__game.teleport(
      quay.x + Math.sin(quay.rotation) * back,
      quay.z + Math.cos(quay.rotation) * back,
      quay.dock.heading,
    );
  });
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__game.getState().ferry.carrying, null, { timeout: 45000 });
  const taken = await state(page);
  // Once the ramp is up it sails off slowly, gathering speed.
  await page.waitForFunction(
    ({ x, z }) => {
      const { car } = window.__game.getState();
      return Math.hypot(car.x - x, car.z - z) > 3;
    },
    taken.car,
    { timeout: 30000 },
  );
  const sailing = await state(page);
  assert.equal(sailing.ferry.phase, 'sailing');
  assert.ok(sailing.ferry.carrying);
  assert.ok(Math.hypot(sailing.car.x - taken.car.x, sailing.car.z - taken.car.z) > 3, 'carried out with the ferry');
  await page.keyboard.press('KeyE');
  step('drives aboard the ferry at the fjord and is taken out with it');

  // On cruise into the petrol station's bay: it stops in the ring, is held while the pump fills it, and drives on.
  await page.evaluate(async () => {
    const { PUMPS } = await import('/src/world/layout.js');
    const { frame, bay } = PUMPS[0];
    const [cos, sin] = [Math.cos(frame.rotation), Math.sin(frame.rotation)];
    const [lx, lz] = [bay.x + 24, bay.z];
    // From the east end of the forecourt, heading west along it.
    window.__game.teleport(frame.x + lx * cos + lz * sin, frame.z - lx * sin + lz * cos, Math.atan2(cos, -sin));
  });
  if (!(await state(page)).input.cruise) await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__game.getState().pumps[0].phase === 'filling', null, { timeout: 30000 });
  const held = await state(page);
  assert.ok(Math.abs(held.car.speed) < 1.5, `stopped in the ring (${held.car.speed} m/s)`);
  await page.waitForTimeout(2500);
  const filling = await state(page);
  assert.equal(filling.pumps[0].phase, 'filling');
  assert.ok(
    filling.pumps[0].reach > 0.9 && filling.pumps[0].lamps > 0,
    'the nozzle is across and the lamps are coming on',
  );
  assert.ok(Math.hypot(filling.car.x - held.car.x, filling.car.z - held.car.z) < 0.5, 'held where it stopped');
  await page.waitForFunction(() => window.__game.getState().pumps[0].phase === 'done', null, { timeout: 15000 });
  assert.equal((await state(page)).pumps[0].lamps > 5, true, 'full');
  await page.waitForFunction(() => window.__game.getState().car.speed > 2, null, { timeout: 10000 });
  await page.keyboard.press('KeyE');
  step('on cruise into the petrol station it stops in the ring, is held while the lamps fill, and drives on');

  await page.evaluate(() => window.__game.toDepot(-5, 15));
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(300);
  const asked = (await state(page)).friends.filter(friend => friend.mode === 'following');
  assert.equal(asked.length, 1);
  // The lorry backs away slowly, its trailer first. The car reverses until it does, as a child
  // would: on a busy machine the page runs slowly and that can take longer than the 3.5 s it
  // takes at full speed.
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(3500);
  await page
    .waitForFunction(
      ([bay, x, z]) => {
        const friend = window.__game.getState().friends.find(other => other.bay === bay);
        return Math.hypot(friend.x - x, friend.z - z) > 1;
      },
      [asked[0].bay, asked[0].x, asked[0].z],
      { timeout: 12000 },
    )
    .catch(() => {});
  await page.keyboard.up('ArrowDown');
  const along = (await state(page)).friends.find(friend => friend.bay === asked[0].bay);
  assert.ok(Math.hypot(along.x - asked[0].x, along.z - asked[0].z) > 1, 'it pulls out after the car');
  step('F by the depot asks the nearest friend along, and it follows');

  await page.evaluate(() => window.__game.toDepot(16, 16));
  await page.waitForTimeout(600);
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(300);
  assert.equal((await state(page)).friends.find(friend => friend.vehicle === 'flatbed').mode, 'following');
  step('the flatbed waits on the apron beside the depot and can be asked along');

  // A stretch of the rough trail made to stop a car, and a ringed tree beyond it: a car that stalls
  // there is offered the tree, a tap on it draws the car up past the stretch, and it drives on.
  // The trail crosses the hillside there, which the long lorry would slide off: the off-roader takes it.
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Car' }).click();
  await page.getByRole('button', { name: 'Off-roader' }).click();
  await page.getByRole('button', { name: 'Resume' }).click();
  const demo = await page.evaluate(async () => {
    const { TRACKS } = await import('/src/world/layout.js');
    const { path } = TRACKS.find(track => track.id === 'rough');
    const game = window.__game;
    game.addStallZone({ track: 'rough', kind: 'slab', from: 32, to: 50, half: 4 });
    const tree = path.offset(60, -6);
    game.addWinchAnchor({ x: tree.x, z: tree.z });
    const start = path.at(18);
    game.teleport(start.x, start.z, Math.atan2(-start.dx, -start.dz));
    return { tree: { x: tree.x, z: tree.z } };
  });
  await page.waitForTimeout(500);
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(() => window.__game.getState().winch.phase === 'offered', null, { timeout: 40000 });
  const stalled = (await state(page)).car;
  assert.ok(Math.abs(stalled.speed) < 0.1, 'the car has stalled');
  const tap = await page.evaluate(async ({ tree }) => {
    const { terrainHeight } = await import('/src/world/terrain.js');
    const camera = window.__game.debug.camera;
    const p = new camera.position.constructor(tree.x, terrainHeight(tree.x, tree.z) + 3, tree.z).project(camera);
    return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight };
  }, demo);
  await page.mouse.click(tap.x, tap.y);
  await page.waitForTimeout(300);
  assert.ok(['throwing', 'pulling'].includes((await state(page)).winch.phase), 'a tap on the tree starts the winch');
  await page.waitForFunction(() => window.__game.getState().winch.phase === 'releasing', null, { timeout: 60000 });
  await page.keyboard.up('ArrowUp');
  const out = await page.evaluate(async () => {
    const { TRACKS } = await import('/src/world/layout.js');
    const { car } = window.__game.getState();
    return TRACKS.find(track => track.id === 'rough').path.nearest(car.x, car.z).s;
  });
  assert.ok(out > 50, `drawn on to ${out.toFixed(0)} m along the trail, past the stretch that held it`);
  assert.ok((await state(page)).car.y > stalled.y + 3, 'above where it stalled');
  step(
    'a car stalled on slippery rock is offered a tree, a tap on it winches the car up past the rock, and it lets go',
  );

  // The rock town's hard trail: the off-roader on cruise short of its first bog is stopped by it, is
  // offered the tree beyond, and a press of T winches it through and it drives on out of the far side.
  const bog = await page.evaluate(async () => {
    const { ROCKTOWN, STALL_ZONES } = await import('/src/world/layout.js');
    const zone = STALL_ZONES.find(z => z.id === 'bog-1');
    const p = ROCKTOWN.paths.crawl.at(zone.from - 25);
    window.__game.teleport(p.x, p.z, Math.atan2(-p.dx, -p.dz));
    return { to: zone.to };
  });
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__game.getState().winch.phase === 'offered', null, { timeout: 60000 });
  await page.keyboard.press('KeyT');
  await page.waitForFunction(() => window.__game.getState().winch.phase === 'releasing', null, { timeout: 60000 });
  await page.waitForTimeout(6000);
  const through = await page.evaluate(async () => {
    const { ROCKTOWN } = await import('/src/world/layout.js');
    const { car } = window.__game.getState();
    return { s: ROCKTOWN.paths.crawl.nearest(car.x, car.z).s, speed: car.speed };
  });
  await page.keyboard.press('KeyE');
  assert.ok(through.s > bog.to + 12, `through the bog to ${through.s.toFixed(0)} m along the hard trail`);
  assert.ok(through.speed > 3, 'and driving on at cruising speed');
  step('on the hard trail the off-roader on cruise stops in the first bog, T winches it through, and it drives on');

  console.log('Phone');
  const phone = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await phone.getByRole('button', { name: 'Play' }).tap();
  // Cruise control and tilt steering are on from the start: the car drives itself, and only
  // the pedal for braking and reversing shows.
  assert.equal(await phone.getByRole('button', { name: 'Drive', exact: true }).isVisible(), false);
  assert.ok(await phone.getByRole('button', { name: 'Brake and reverse' }).isVisible());
  assert.notEqual((await state(phone)).tilt.status, 'off');
  // The car waits while tilt finds its centre. There are no motion sensors here, so tilt gives
  // up after a few seconds, and then the car drives off by itself.
  await phone.waitForFunction(
    () => {
      const { pending, enabled, ready } = window.__game.getState().tilt;
      return !pending && (!enabled || ready);
    },
    null,
    { timeout: 10000 },
  );
  const start = (await state(phone)).car.distance;
  await phone.waitForTimeout(1200);
  assert.ok((await state(phone)).car.distance > start + 2, 'it drives off');
  await phone.getByRole('button', { name: 'Pause' }).tap();
  assert.equal(await phone.getByRole('switch', { name: 'Cruise control' }).getAttribute('aria-checked'), 'true');
  step('on a phone, cruise control and tilt steering are on from the start');

  // The speed tile steps cruise through slow, medium, fast and round again, and the car follows at once.
  const speedTile = name => phone.getByRole('button', { name });
  const cruiseSpeedNow = async () => {
    await phone.getByRole('button', { name: 'Resume' }).tap();
    await phone.waitForTimeout(5000);
    const speed = (await state(phone)).car.speed;
    await phone.getByRole('button', { name: 'Pause' }).tap();
    return speed;
  };
  assert.ok(Math.abs((await state(phone)).input.cruiseSpeed - 5.2) < 1e-9, 'starts at 5.2 m/s');
  // Along the runway, to one side of the planes, where the ground lets it go as fast as it is set.
  await phone.evaluate(() => window.__game.teleport(604, 228, 0));
  const slow = await cruiseSpeedNow();
  assert.ok(Math.abs(slow - 5.2) < 0.5, `slow ${slow}`);
  await speedTile('Cruise speed: slow').tap();
  assert.ok(await speedTile('Cruise speed: medium').isVisible());
  await speedTile('Cruise speed: medium').tap();
  const fast = await cruiseSpeedNow();
  assert.ok(fast > 9.5, `fast ${fast}`);
  await speedTile('Cruise speed: fast').tap();
  assert.ok(await speedTile('Cruise speed: slow').isVisible(), 'and round to slow again');
  step('the speed tile steps cruise through slow, medium and fast, and the car drives faster');

  // Cruise control off, the pedals drive it.
  await phone.getByRole('switch', { name: 'Cruise control' }).tap();
  await phone.getByRole('button', { name: 'Resume' }).tap();
  assert.ok(await phone.getByRole('button', { name: 'Drive', exact: true }).isVisible());
  await phone.waitForTimeout(800);
  const stopped = (await state(phone)).car.distance;
  const gas = await phone.getByRole('button', { name: 'Drive', exact: true }).boundingBox();
  const cdp = await phone.context().newCDPSession(phone);
  const touch = { x: gas.x + gas.width / 2, y: gas.y + gas.height / 2, id: 1 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touch] });
  await phone.waitForTimeout(1200);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  assert.ok((await state(phone)).car.distance > stopped + 1);
  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  step('with cruise control off, drives with the touch pedals, and fits the screen');

  await phone.evaluate(() => window.__game.toDepot(-3, 14));
  await phone.waitForTimeout(600);
  const target = await phone.evaluate(() => {
    const { friends, carHeight } = window.__game.getState();
    const friend = friends.find(f => f.bay === 1);
    const camera = window.__game.debug.camera;
    const p = new camera.position.constructor(friend.x, carHeight + 1.2, friend.z).project(camera);
    return { bay: friend.bay, x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight };
  });
  await phone.touchscreen.tap(target.x, target.y);
  await phone.waitForTimeout(300);
  // Two lorries wait there, so the bay tells them apart.
  const tapped = (await state(phone)).friends.find(friend => friend.bay === target.bay);
  assert.equal(tapped.mode, 'following');
  step('a tap on a friend at the depot asks it along');

  assert.deepEqual(errors, []);
  step('no errors in the console');
} finally {
  await browser.close();
  await server.close();
}
