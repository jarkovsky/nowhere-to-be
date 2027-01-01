// The animals of the frozen sea (see FROZENSEA's north.wild in layout.js), all of them out on the sea
// ice beyond the ridge, where no car comes: ringed seals lying by the holes they breathe through, which
// lift their heads and look about; walruses in a heap near the northern quay; and far out a polar bear
// with her two cubs. The reindeer and the foxes ashore are herds (see HERDS in layout.js).
import * as THREE from 'three';
import { createRandom } from '../../core/math.js';
import { FROZENSEA } from '../layout.js';
import { PartsBuilder } from '../build.js';
import { createCreatures } from '../creatures.js';
import { TOP } from '../seaice.js';
import { createFlock } from './alpinewild.js';

/** A ringed seal: smaller and darker than the grey seal whose model it is (models/greyseal.py), with pale rings for its blotches. */
const RINGED = {
  size: 0.72,
  paints: [
    ['#8f9190', '#7d8388'],
    ['#73767a', '#5b6066'],
    ['#55575a', '#a9afb2'],
    ['#cdc8bb', '#c9cccb'],
  ],
};

/**
 * Animals that lie where they are, `lying` being [{ x, z, heading, scale }]: now and then each lifts its head by `up`, looks
 * about and lays it down again.
 */
function createLying(group, name, lying, { up, size = 1, paints = null, down = 0 }) {
  const middle = { x: 0, y: TOP, z: 0 };
  for (const { x, z } of lying) {
    middle.x += x / lying.length;
    middle.z += z / lying.length;
  }
  const reach = Math.max(...lying.map(({ x, z }) => Math.hypot(x - middle.x, z - middle.z))) + 4;
  const creatures = createCreatures(group, name, lying.length, { middle, reach, look: { paints } });
  creatures.show(true);
  lying.forEach(({ x, z, heading, scale }, i) => creatures.put(i, { x, y: TOP, z, yaw: heading, size: scale * size }));
  const place = time => {
    creatures.all.forEach(({ head, tail }, i) => {
      const t = (time * 0.055 + i * 0.391) % 1;
      const raised = t < 0.4 ? Math.sin((t / 0.4) * Math.PI) ** 0.6 : 0;
      head.turn.set(0, raised * 0.7 * Math.sin(t * 24 + i), up * raised - down);
      tail.turn.y = 0.16 * raised * Math.sin(t * 31 + i);
    });
    creatures.pose();
  };
  place(0);
  return place;
}

/** Builds the animals, a kind at a time. `update(time, dt, player)` moves them. */
export function* arcticWildSlices(group) {
  const random = createRandom(7450);
  const { seals, walrus, bears } = FROZENSEA.north.wild;

  // Each seal lies with its nose to its own hole, or to one it shares.
  const holes = new PartsBuilder();
  const lying = seals.flatMap(({ x, z, count }) =>
    Array.from({ length: count }, (_, k) => {
      const a = (k / count) * Math.PI * 2 + random();
      const hole = { x: x + Math.cos(a) * 3.4, z: z + Math.sin(a) * 3.4 };
      const heading = random() * Math.PI * 2;
      holes.add(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 9), '#1f4252', { ...hole, y: TOP + 0.03 });
      holes.add(new THREE.TorusGeometry(0.47, 0.09, 4, 9), '#e6f0f5', { ...hole, y: TOP + 0.04, rx: Math.PI / 2 });
      return {
        x: hole.x - Math.cos(heading) * 1.75,
        z: hole.z + Math.sin(heading) * 1.75,
        heading,
        scale: 0.95 + random() * 0.25,
      };
    }),
  );
  group.add(holes.mesh({ castShadow: false }));
  yield 'seals';
  const moveSeals = createLying(group, 'greyseal', lying, { ...RINGED, up: 0.5, down: 0.22 });
  yield 'seals';
  // The walruses close together, all ways round.
  const heap = Array.from({ length: walrus.count }, (_, k) => {
    const ring = k === 0 ? 0 : 1;
    const a = (k / (walrus.count - 1)) * Math.PI * 2;
    return {
      x: walrus.x + Math.cos(a) * 3.3 * ring,
      z: walrus.z + Math.sin(a) * 3.3 * ring,
      heading: -a + (random() - 0.5) * 1.6,
      scale: 0.85 + random() * 0.3,
    };
  });
  const moveWalrus = createLying(group, 'walrus', heap, { up: 0.42, down: 0.1 });
  yield 'walrus';

  const spot = () => {
    const [a, r] = [random() * Math.PI * 2, Math.sqrt(random()) * bears.radius * 0.85];
    return { x: bears.x + Math.cos(a) * r, z: bears.z + Math.sin(a) * r };
  };
  const family = createFlock(group, 'polarBear', {
    name: 'arctic-bears',
    count: bears.count,
    young: bears.young,
    home: bears,
    radius: bears.radius,
    spot,
    refuge: spot,
    keep: animal => {
      const out = Math.hypot(animal.x - bears.x, animal.z - bears.z);
      if (out <= bears.radius) return;
      animal.x = bears.x + ((animal.x - bears.x) * bears.radius) / out;
      animal.z = bears.z + ((animal.z - bears.z) * bears.radius) / out;
    },
    height: () => TOP,
    random,
    watch: 130,
    shy: 20,
    seen: 460,
  });
  yield 'bears';
  return {
    update(time, dt, player) {
      moveSeals(time);
      moveWalrus(time);
      if (player) family.update(dt, player);
    },
    /** Where each lies or walks, for the tests. */
    animals: () => [...lying, ...heap, ...family.animals].map(({ x, z }) => ({ x, z })),
  };
}
