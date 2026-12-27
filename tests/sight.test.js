import test from 'node:test';
import assert from 'node:assert/strict';
import { FAR, haze, lostInHaze, tooSmall } from '../src/world/sight.js';
import { CLEAR_AIR, HAZE_FAR, HAZE_NEAR, HAZE_THICK } from '../src/world/sky.js';

/** A sphere `radius` round, `depth` metres straight ahead of an eye at (0, `eye`, 0) looking north, its middle `y` up. */
const ahead = (depth, y = 5, radius = 10, eye = 40) => {
  haze.eye = { x: 0, y: eye, z: 0 };
  haze.ahead = { x: 0, y: 0, z: -1 };
  return { center: { x: 0, y, z: -(depth + radius) }, radius };
};

/** How thick the haze is in steady rain. */
const RAINY = CLEAR_AIR + 0.0035;

/** The share of something's own colour that shows through the haze, as the shader in sky.js has it. */
function shows(depth, eye, top, density) {
  const height = Math.min(1, Math.max(0, ((eye + top) / 2 + 5) / 135));
  const thickness = density * (1.6 - height * height * (3 - 2 * height));
  const steady = Math.min(1, Math.max(0, (density - HAZE_THICK[0]) / (HAZE_THICK[1] - HAZE_THICK[0])));
  const clear = 1 - steady * steady * (3 - 2 * steady);
  return Math.exp(-thickness * depth * (1 + clear * ((depth * HAZE_FAR) / 1000 - HAZE_NEAR)));
}

test('only what the haze all but hides is left out of the picture', () => {
  // A clear day: the valley's own haze.
  haze.density = CLEAR_AIR;
  for (let depth = 100; depth < FAR + 500; depth += 50) {
    for (const [eye, y] of [
      [40, 5],
      [60, 20],
      [180, 40],
      [400, 300],
    ]) {
      const sphere = ahead(depth, y, 10, eye);
      const left = shows(depth, eye, y + 10, haze.density);
      if (lostInHaze(sphere))
        assert.ok(left < 0.021, `${depth} m off from ${eye} m up, ${(left * 100).toFixed(1)}% shows`);
      if (left > 0.025) assert.ok(!lostInHaze(sphere), `${depth} m off is left out though it shows`);
    }
  }
  // From a little above the sea the far side of the strait is lost on a clear day, but not the near shore.
  assert.ok(lostInHaze(ahead(1500)));
  assert.ok(!lostInHaze(ahead(900)));
  // Up high, where the haze is thinnest, nothing within the far edge of the picture is lost.
  assert.ok(!lostInHaze(ahead(FAR - 100, 120, 30, 220)));
  // In the rain much less is seen, and so much less is drawn.
  haze.density = RAINY;
  assert.ok(lostInHaze(ahead(700)));
  assert.ok(!lostInHaze(ahead(300)));
});

test('nothing standing against the sky above the haze is lost, however deep in the haze', () => {
  haze.density = RAINY;
  // A ridge rising above the camera, and a house on a hill just above it, far off in the rain.
  assert.ok(!lostInHaze(ahead(1200, 150, 100, 20)));
  assert.ok(!lostInHaze(ahead(1200, 60, 10, 40)));
  // The same house a little lower, where the sky behind it is all haze.
  assert.ok(lostInHaze(ahead(1200, 30, 10, 40)));
});

test('nothing beside or behind the camera, or around it, is ever lost, nor anything before the haze is known', () => {
  haze.density = RAINY;
  assert.ok(!lostInHaze(ahead(-200)), 'behind');
  assert.ok(!lostInHaze(ahead(-5, 20, 4000)), 'all around');
  haze.eye = { x: 0, y: 20, z: 0 };
  haze.ahead = { x: 0, y: 0, z: -1 };
  assert.ok(!lostInHaze({ center: { x: 3000, y: 20, z: 0 }, radius: 30 }), 'off to the side, level with the camera');
  haze.density = 0;
  assert.ok(!lostInHaze(ahead(5000)), 'before the first frame');
});

test('only what is smaller than a dot of the picture, or than two faded by the haze, is too small to be made out', () => {
  haze.density = CLEAR_AIR;
  // The camera's own lens, and the dots of half the height of a sharp screen.
  haze.lens = 1 / Math.tan((25 * Math.PI) / 180);
  const dots = (radius, depth) => ((haze.lens * radius) / (depth + radius)) * 768;
  let left = 0;
  for (const radius of [0.1, 0.25, 0.5, 1, 2, 5, 20]) {
    for (let depth = 5; depth < FAR; depth += 25) {
      if (!tooSmall(ahead(depth, 5, radius))) continue;
      left++;
      const seen = dots(radius, depth) * Math.sqrt(shows(depth, 40, 5 + radius, haze.density));
      assert.ok(seen < 0.62, `${radius} m of something ${depth} m off would be ${seen.toFixed(2)} dots across`);
    }
  }
  assert.ok(left > 50);
  // A duck a hundred metres off is seen, but not one across the valley; a house is, however far.
  assert.ok(!tooSmall(ahead(100, 5, 0.3)));
  assert.ok(tooSmall(ahead(900, 5, 0.3)));
  assert.ok(!tooSmall(ahead(1000, 5, 8)));
  // Against the sky there is no haze to fade it.
  assert.ok(!tooSmall(ahead(500, 90, 0.5)));
});

test('what the haze hides has taken the colour of the sky behind it, so nothing shows as it is dropped', async () => {
  const THREE = await import('three');
  const { skyRise } = await import('../src/world/sky.js');
  // The shader thickens the haze by the numbers sight.js reads.
  const fog = THREE.ShaderChunk.fog_fragment;
  assert.ok(fog.includes(`vFogDepth * ${(HAZE_FAR / 1000).toFixed(5)} - ${HAZE_NEAR.toFixed(2)}`));
  // It mixes in the haze of the depth the thing is at; the volcano's cloud looks for this line.
  assert.ok(
    fog.includes('gl_FragColor.rgb = mix( gl_FragColor.rgb, hazeAt( normalize( vFogOffset ), fogFactor, hazeMisty )'),
  );
  // Nearer by the haze has the air's colour, but well before a thing is dropped (98% haze) it is
  // all the far haze's, which is the sky's own at the horizon.
  const depth = THREE.ShaderChunk.fog_pars_fragment.match(/clamp\( \( amount - ([\d.]+) \) \/ ([\d.]+), 0\.0, 1\.0 \)/);
  assert.ok(depth, 'the haze takes its far colour by how much of it there is');
  assert.ok(Number(depth[1]) + Number(depth[2]) <= 0.96);
  // The sky rises from that colour slowly, so just above the horizon it is still it.
  assert.equal(skyRise(0), 0);
  assert.ok(skyRise(0.017) < 1 / 50 && skyRise(0.03) > 1 / 50);
});
