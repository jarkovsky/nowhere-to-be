// What a player finds when the connection is gone: part of the browser test (smoke.browser.mjs), and
// `node tests/cutoff.browser.mjs` runs it alone.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

/** The files the game can't begin without, and the packs that follow them. */
const FIRST = /(models|world)[^/]*\.bin/;
const PACKS = /pack-[^/]*\.bin/;
const VILLAGE = /pack-village[^/]*\.bin/;

/** `shot(page, name)` may keep a picture of what is on the screen. */
export async function cutOff({ browser, url, errors, step, shot = () => {} }) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  const asked = [];
  page.on('request', request => FIRST.test(request.url()) && asked.push({ url: request.url(), at: Date.now() }));
  await page.route(FIRST, route => route.abort('internetdisconnected'));
  await page.goto(url);
  const late = page.locator('#still-waiting');
  await page.waitForFunction(() => document.querySelector('.loading .ring')?.getAnimations()[0]?.playState);
  assert.ok(await late.isHidden(), 'nothing is said at the first try');
  await late.waitFor({ state: 'visible', timeout: 30000 });
  // It has been asked for at once, two seconds later and five seconds after that.
  const tries = Object.values(Object.groupBy(asked, ({ url }) => url)).map(list => list.map(({ at }) => at));
  const most = tries.reduce((a, b) => (b.length > a.length ? b : a));
  assert.ok(most.length === 3 && most[2] - most[0] >= 6500, `said after ${most.length} tries`);
  assert.equal(
    await page.evaluate(() => document.querySelector('.loading .ring').getAnimations()[0].playState),
    'running',
    'the ring still goes round',
  );
  assert.ok(await page.locator('#title-hint').isHidden(), 'it stands in place of the hint');
  assert.ok(await page.locator('#error').isHidden());
  assert.ok(!/error|fail|problem|\d/i.test(await late.innerText()), await late.innerText());
  await shot(page, 'title');
  await page.unroute(FIRST);
  await page.route(PACKS, route => route.abort('internetdisconnected'));
  await late.getByRole('button').click();
  // A server just started may have the world's file still to make, which is slow on a busy computer.
  await page.waitForFunction(() => !document.getElementById('play').disabled, null, { timeout: 240000 });
  assert.ok(await late.isHidden());
  assert.ok(await page.locator('#title-hint').isVisible());
  step(
    'with the connection gone at the start, the title says so after three tries, and goes on at a press when it is back',
  );

  // None of the packs that follow can be had: the game is played without what is in them.
  await page.getByRole('button', { name: 'Play' }).click();
  const friends = () => page.evaluate(() => window.__game.getState().friends.length);
  const [there, missing] = [await friends(), await page.evaluate(() => window.__game.packsMissing())];
  assert.ok(missing > 10, `${missing} packs are missing`);
  await page.keyboard.down('ArrowUp');
  await page.waitForFunction(() => window.__game.getState().car.speed > 5, null, { timeout: 30000 });
  await page.keyboard.up('ArrowUp');
  assert.equal(await page.evaluate(() => window.__game.debug.landmarks.places.village.group), null);
  // The map's way there is not to be had either, and says so.
  assert.ok(await page.evaluate(() => window.__game.travel('village')));
  await page.locator('#toast').waitFor({ state: 'visible', timeout: 40000 });
  await page.waitForFunction(() => !document.querySelector('.travel-veil.on'), null, { timeout: 30000 });
  await shot(page, 'driving');
  // They are asked for again by themselves, and everything comes.
  await page.unroute(PACKS);
  await page.waitForFunction(() => window.__game.packsMissing() === 0, null, { timeout: 90000 });
  await page.waitForFunction(() => window.__game.debug.landmarks.places.village.group?.visible !== undefined, null, {
    timeout: 60000,
  });
  await page.waitForFunction(count => window.__game.getState().friends.length > count, there, { timeout: 60000 });
  step(
    'with it gone after Play, the game goes on without the places and vehicles still to come, and they come when it is back',
  );
  await context.close();

  // The village is tapped on the map the moment the game begins, before its models are here.
  const slow = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const other = await slow.newPage();
  other.on('pageerror', error => errors.push(error.message));
  let letCome;
  const held = new Promise(resolve => (letCome = resolve));
  await other.route(VILLAGE, route => held.then(() => route.continue()));
  await other.goto(url);
  await other.waitForFunction(() => !document.getElementById('play').disabled, null, { timeout: 120000 });
  await other.getByRole('button', { name: 'Play' }).click();
  const start = await other.evaluate(() => window.__game.getState().car);
  assert.ok(await other.evaluate(() => window.__game.travel('village')));
  await other.waitForFunction(
    () => getComputedStyle(document.querySelector('.travel-veil .waiting-ring')).opacity === '1',
    null,
    { timeout: 20000 },
  );
  await shot(other, 'waiting');
  const waiting = await other.evaluate(() => ({
    covered: document.querySelector('.travel-veil.on') !== null,
    village: window.__game.debug.landmarks.places.village.group,
    car: window.__game.getState().car,
  }));
  assert.ok(waiting.covered && waiting.village === null, 'the paper stays on while the village is still to come');
  assert.deepEqual([waiting.car.x, waiting.car.z], [start.x, start.z], 'and the car stays where it was');
  letCome();
  await other.waitForFunction(() => !document.querySelector('.travel-veil.on'), null, { timeout: 60000 });
  const arrived = await other.evaluate(() => ({
    village: window.__game.debug.landmarks.places.village.group?.visible,
    car: window.__game.getState().car,
  }));
  assert.equal(arrived.village, true, 'the village stands when the paper comes off');
  assert.ok(Math.hypot(arrived.car.x - start.x, arrived.car.z - start.z) > 100, 'with the car in it');
  await shot(other, 'arrived');
  step('a tap on the village right at Play waits behind the ring until the village can be built, and lands in it');
  await slow.close();
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { chromium } = await import('@playwright/test');
  const { startServer } = await import('../scripts/server.mjs');
  const server = await startServer();
  const browser = await chromium.launch({ channel: 'chrome' });
  const errors = [];
  const [, , pictures] = process.argv;
  const shot = pictures && ((page, name) => page.screenshot({ path: `${pictures}-${name}.png` }));
  try {
    await cutOff({ browser, url: server.url, errors, step: message => console.log(`  ✔ ${message}`), shot });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    await server.close();
  }
}
