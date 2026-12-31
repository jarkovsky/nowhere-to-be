// The bridges (see BRIDGES in layout.js): a timber one carrying the trail over the creek gully
// and others over the rivers in the outlands, in three styles. A timber bridge is a plank deck on
// log trestles with rails; a stone one is an old arch with parapets; a log one is a narrow, low
// crossing of planks laid side by side, with a log along each edge.
import * as THREE from 'three';
import { lerp, smoothstep, valueNoise } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { BRIDGES, winterness } from '../layout.js';
import { terrainHeight, deckHeight, waterLevel } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import {
  BARK,
  BEAMS,
  Bridgework,
  COPING,
  MORTAR,
  STONES,
  chance,
  layBeams,
  layCourses,
  layDeck,
  layRail,
  nearAndFar,
  pick,
  standPost,
  stoneArch,
  wayAlong,
} from './bridgekit.js';

/** The road over the stone one: its strip, the wheels' tracks in it and what gathers along the walls. */
const ROAD = ['#b9aa87', '#a29270', '#8f8a5c'];
/** Further from a bridge than this past its own end, it is drawn plainer. */
const FAR = 95;

/** A bridge's own frame: a world position `along` it from its middle and `side` metres to its right, and the way over it from one end. */
function frameOf(bridge) {
  const local = (along, side = 0) => ({
    x: bridge.x + bridge.dx * along - bridge.dz * side,
    z: bridge.z + bridge.dz * along + bridge.dx * side,
  });
  const deck = along => deckHeight(along, bridge);
  const half = bridge.length / 2;
  const way = wayAlong((s, side) => ({ ...local(s - half, side), y: deck(s - half) }), bridge.length, bridge.width);
  return { local, deck, half, way };
}

/** Rails stop the car driving off the sides: one capsule along each, `side` metres out from the middle. */
function walls(obstacles, { local, half }, sides, radius) {
  for (const side of sides) {
    const a = local(-half, side);
    const b = local(half, side);
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius });
  }
}

/** The higher of the ground and the water at a place: what stands there is damp from there up. */
const footing = ({ x, z }) => Math.max(terrainHeight(x, z), waterLevel(x, z));

/**
 * A plank deck on beams, held up by trestles, with stone abutments at the ends and rails along both sides.
 */
function timberBridge(bridge, work, parts) {
  const { local, deck, half, way } = frameOf(bridge);
  const halfWidth = bridge.width / 2;
  const seed = BRIDGES.indexOf(bridge) + 1;
  layDeck(work, way, { seed });
  const outer = halfWidth - 1;
  layBeams(work, way, [-outer, 0, outer], { wide: 0.42, high: 0.45 });
  // A slimmer one along each edge, which the rails' posts are bolted to.
  layBeams(work, way, [-halfWidth + 0.12, halfWidth - 0.12], { wide: 0.18, high: 0.34 });

  // Trestles: a pair of posts braced to the deck either side, with a cap across their tops. The
  // creek's stands in the middle of the gully; the others stand on the banks.
  for (const [n, bent] of (bridge.bents ?? [-(half - 4.5), half - 4.5]).entries()) {
    const s = bent + half;
    const bed = terrainHeight(local(bent).x, local(bent).z);
    for (const side of [-outer, outer]) {
      const color = pick(BEAMS, side, n, seed);
      standPost(work, way, s, side, bed - 1, -0.93, { size: 0.46, color, foot: footing(local(bent, side)) });
      // Where the bank comes up almost to the deck there is no room for braces.
      if (bed + 0.4 > deck(bent) - 1.3) continue;
      // The braces are bolted to the posts' sides, not let into them.
      for (const along of [-3.2, 3.2]) {
        const head = way.point(s + along, side, -0.56);
        const foot = local(bent, side);
        work.timber([[foot.x, bed + 0.4, foot.z], head], {
          // The two cross at the foot, one a little inside the other.
          wide: along < 0 ? 0.2 : 0.212,
          high: 0.24,
          color: pick(BEAMS, along, side),
          seed: along + side,
          foot: footing(foot),
        });
      }
      work.bolt(
        way.point(s, side + Math.sign(side) * 0.23, -1.3),
        way.right(s).map(v => v * Math.sign(side)),
        0.06,
      );
    }
    work.timber([way.point(s, -outer - 0.7, -0.77), way.point(s, outer + 0.7, -0.77)], {
      wide: 0.42,
      high: 0.4,
      cut: 0.05,
      color: pick(BEAMS, n, seed),
      seed: n,
    });
  }

  // Stone abutments where the bridge meets each bank: squared blocks round a core that carries the beams.
  for (const end of [-1, 1]) {
    const along = end * (half - 1);
    const p = local(along);
    // Just inside the rails' posts, which reach down past it.
    const wide = halfWidth - 0.08;
    const top = Math.min(...[-1, 1].map(more => deck(along + more))) - 0.14;
    const ground = Math.min(terrainHeight(p.x, p.z), top - 1);
    const core = [-wide, wide].map(side => way.point(along + half, side, 0));
    for (const point of core) point[1] = (top + ground - 2) / 2;
    work.timber(core, { wide: 2, high: top - ground + 2, cut: 0, color: MORTAR, end: MORTAR });
    if (!work.near) continue;
    // A broad sill on top, out past the core, for the ends of the planks.
    work.timber(
      [-wide - 0.5, wide + 0.5].map(side => way.point(along + half, side, top - 0.13 - deck(along))),
      { wide: 2.16, high: 0.27, cut: 0.03, color: COPING[1], end: COPING[1] },
    );
    const low = Math.min(...[-wide, 0, wide].map(side => footing(local(along - end * 1.2, side)))) - 0.4;
    const face = (u, v, w) => {
      const q = local(along - end * (1 + w), u);
      return [q.x, v, q.z];
    };
    const courses = { high: 0.4, long: 0.8, proud: 0.07, seed: seed + end, foot: () => low + 0.5 };
    if (top - low > 0.3) layCourses(work, face, [-wide, wide], [low, top - 0.26], courses);
    for (const side of [-1, 1]) {
      const flank = (u, v, w) => {
        const q = local(along + u, side * (wide + w));
        return [q.x, v, q.z];
      };
      layCourses(work, flank, [-1, 1], [Math.min(low, ground), top - 0.26], {
        ...courses,
        seed: seed + end * 3 + side,
      });
    }
  }

  // Out over the bank a strut would stand in the ground.
  const strutted = s => {
    const over = way.point(s, 0)[1];
    return [-1, 1].every(side => {
      const p = way.point(s, side * (halfWidth + 0.8));
      return terrainHeight(p[0], p[2]) < over - 0.75;
    });
  };
  for (const side of [-1, 1]) layRail(work, way, side, { spacing: bridge.length / 8, strutted, seed });
  parts.add(work.geometry());
}

/**
 * An old stone arch: a solid body of masonry with the river running through an arch in it, a
 * ring of cut stones round the arch on each face with a longer one at its top, a gravel road over it,
 * a parapet along each side, and at the foot of the arch on both sides a cutwater to part the river.
 */
function stoneBridge(bridge, work, parts) {
  const { local, deck, half } = frameOf(bridge);
  const wall = 0.55;
  let bed = Infinity;
  for (let along = -half; along <= half; along += 1) bed = Math.min(bed, terrainHeight(local(along).x, local(along).z));
  // The arch's opening, a half ellipse standing on the river bed, under the middle of the deck.
  const floor = bed - 0.5;
  const opening = Math.min(half - 4, 5.6);
  const ground = (along, side) => footing(local(along, side));
  const depth = bridge.width + wall * 2;
  for (const step of stoneArch(work, parts, {
    at: local,
    deck,
    half,
    width: bridge.width,
    wall,
    floor,
    crown: deck(0) - 0.9,
    opening,
    ground,
    ring: 0.55,
    high: 0.36,
    long: 0.85,
    parapet: 0.96,
    road: ROAD,
    seed: 3,
  }))
    void step;
  // The cutwaters, in courses of one stone each, with a sloping cap.
  for (const { along, side } of cutwaters(bridge)) {
    const out = Math.sign(side);
    const water = ground(along, side + out * 0.8);
    const top = Math.min(water + 1, deck(along) - 0.7);
    const place = (u, v, w) => {
      const p = local(along + u, side + out * v);
      return [p.x, w, p.z];
    };
    const plan = [
      [-CUTWATER.half, -0.05],
      [CUTWATER.half, -0.05],
      [0.07, CUTWATER.out],
      [-0.07, CUTWATER.out],
    ];
    const low = Math.min(terrainHeight(...place(0, 0.6, 0).filter((_, k) => k !== 1)), water) - 0.5;
    const courses = work.near ? Math.max(1, Math.round((top - low) / 0.36)) : 1;
    for (let k = 0; k < courses; k++) {
      const y = low + ((top - low) * k) / courses;
      work.stone(place, plan, y, low + ((top - low) * (k + 1)) / courses, {
        cut: work.near ? 0.03 : 0,
        color: pick(STONES, k, along, side),
        seed: k + along,
        foot: water + 0.1,
      });
    }
    // The cap runs up from the point to the wall, broader at its foot than what it covers.
    const wide = plan.map(([u, v]) => [u * 1.09, v > 0 ? v + 0.1 : v]);
    work.stone(place, wide, top - 0.01, top + 0.12, { cut: 0.02, color: COPING[0], seed: along + side });
    const [left, right, tip] = [-CUTWATER.half, CUTWATER.half, CUTWATER.out + 0.05];
    const [a, b, peak] = [place(left, -0.05, top + 0.12), place(right, -0.05, top + 0.12), place(0, -0.05, top + 0.85)];
    work.solid(
      [
        [a, b, place(0, tip, top + 0.12)],
        [a, b, peak],
        [a, place(0, tip, top + 0.12), peak],
        [b, place(0, tip, top + 0.12), peak],
      ],
      COPING[1],
    );
  }
  parts.add(work.geometry());
}

/** The stone bridge's cutwaters: how far each reaches to either side of its middle and out from the wall. */
const CUTWATER = { half: 0.85, out: 1.15 };

/** Where they stand: beside the foot of the arch, on both faces of the bridge. */
function cutwaters(bridge) {
  const along = Math.min(bridge.length / 2 - 4, 5.6) + 0.55 + CUTWATER.half;
  const side = bridge.width / 2 + 0.55;
  return [-1, 1].flatMap(end => [-1, 1].map(face => ({ along: end * along, side: face * side })));
}

/**
 * A narrow, low crossing for one car: planks laid across two log stringers, a log along each
 * edge, and short piles under the ends and the middle. The logs along the edges are what keeps
 * the car on, stopping it a little before the edge of the planks; one with a `rail` has a rail of
 * thin trunks on posts beyond each of them as well.
 */
function logBridge(bridge, work, parts) {
  const { local, deck, half, way } = frameOf(bridge);
  const halfWidth = bridge.width / 2;
  const seed = BRIDGES.indexOf(bridge) + 1;
  const thick = KERB / 2;
  layDeck(work, way, { overhang: 0.13, thick: 0.11, wide: 0.4, wheels: 0.8, seed });
  // Two logs under the planks, and one along each edge on top of their ends.
  for (const side of [-0.95, 0.95]) {
    const ends = [-half - 0.4, half + 0.4].map(along => ({
      ...local(along, side),
      y: deck(Math.sign(along) * half) - 0.29,
    }));
    work.log(
      ends.map(p => [p.x, p.y, p.z]),
      { radius: 0.17, color: BARK[0], seed: side },
    );
  }
  for (const side of [-1, 1]) {
    const edge = side * (halfWidth + thick - 0.05);
    // A thinner one under the ends of the planks, which are pinched between the two.
    const under = [-half - 0.2, half + 0.2].map(along => ({ ...local(along, side * (halfWidth + 0.17)), along }));
    work.log(
      under.map(({ x, z, along }) => [x, deck(Math.sign(along) * half) - 0.25, z]),
      { radius: 0.15, sides: 6, color: BARK[2], seed: side * 3 },
    );
    // One trunk, thicker at its butt, lying on the planks and spiked down to them.
    const points = [0, 0.33, 0.66, 1].map(t => way.point(0.12 + t * (bridge.length - 0.24), edge, thick - 0.04));
    for (const p of [points[1], points[2]]) p[1] += 0.012;
    work.log(points, {
      radius: k => thick * (side > 0 ? 1.05 - k * 0.04 : 0.93 + k * 0.04),
      color: pick(BARK, side, seed),
      seed,
    });
    for (let s = 1; s < bridge.length; s += 2.4) work.bolt(way.point(s, edge, thick * 2 - 0.05), [0, 1, 0], 0.05);
    // Where the bank falls away under the end of an edge log, a block of timber holds it up.
    for (const end of [-1, 1]) {
      const bottom = deck(end * half) + 0.06 - thick;
      const corners = [-0.45, 0.05].flatMap(a => [-0.18, 0.18].map(b => local(end * (half + a), edge + b)));
      const ground = Math.min(...corners.map(c => terrainHeight(c.x, c.z)));
      if (bottom - ground < 0.08) continue;
      const p = local(end * (half - 0.2), edge);
      work.timber(
        [
          [p.x, ground - 0.3, p.z],
          [p.x, bottom + 0.05, p.z],
        ],
        { wide: 0.36, high: 0.5, color: BEAMS[1], up: way.flat(half), foot: ground },
      );
    }
  }
  // Piles under the ends and the middle, down into the bed.
  for (const along of [-half + 0.8, 0, half - 0.8]) {
    for (const side of [-0.95, 0.95]) {
      const p = local(along, side);
      work.log(
        [
          [p.x, terrainHeight(p.x, p.z) - 0.6, p.z],
          [p.x, deck(along) - 0.4, p.z],
        ],
        { radius: 0.15, color: BARK[2], seed: along + side, foot: footing(p) },
      );
    }
  }
  if (bridge.rail) {
    // Out over the water, clear of the banks, a thicker plank now and then is a long one, reaching
    // out beyond the edge logs for a post to stand on at either end, with a rail of thin trunks
    // from the top of each post to the next, the posts' tops set into it.
    const out = halfWidth + KERB + 0.15;
    const clear = s =>
      [-1, 1].every(side => {
        const [x, y, z] = way.point(s, side * (halfWidth + 0.6), -0.4);
        return terrainHeight(x, z) < y;
      });
    const posts = [];
    for (let s = 1.1; s < bridge.length - 0.6; s += 2.3) if (clear(s)) posts.push(s);
    for (const [n, s] of posts.entries()) {
      work.timber(
        [-out - 0.12, 0, out + 0.12].map(side => way.point(s, side, -0.17)),
        { wide: 0.2, high: 0.16, color: pick(BEAMS, n, 2), seed: n },
      );
      for (const side of [-1, 1]) {
        work.log([way.point(s, side * out, -0.12), way.point(s, side * out, 0.98)], {
          radius: 0.065,
          sides: 6,
          color: BARK[1],
          seed: n,
        });
        if (!n) continue;
        const before = posts[n - 1] - 0.16 * chance(n, side);
        work.log(
          [
            way.point(before, side * out, 0.95),
            way.point((before + s) / 2, side * out, 0.93),
            way.point(s + 0.12, side * out, 0.955),
          ],
          { radius: k => 0.085 - k * 0.012, sides: 6, color: pick(BARK, n, side), seed: n + side },
        );
      }
    }
  }
  // At each end a log lies on the ground either side, splayed out from the end of the edge log,
  // so a car that comes at the bridge off its line is turned onto the planks, not stopped by the
  // end of a log.
  for (const { end, from, to } of wingsOf(bridge)) {
    const lie = p => [p.x, Math.max(terrainHeight(p.x, p.z), deck(end * half) - 0.3) + thick - 0.04, p.z];
    const middle = lie({ x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 });
    work.log([lie(from), middle, lie(to)], {
      radius: k => thick * (0.94 + 0.05 * k),
      color: pick(BARK, to.x),
      seed: to.x,
    });
    // A stake driven in on its outer side keeps it from rolling.
    const [x, y, z] = lie(to);
    const away = Math.hypot(to.x - from.x, to.z - from.z);
    const [ux, uz] = [(to.x - from.x) / away, (to.z - from.z) / away];
    const beyond = Math.sign((to.x - bridge.x) * -bridge.dz + (to.z - bridge.z) * bridge.dx) * end * (thick + 0.04);
    const stake = { x: x - ux * 0.5 - uz * beyond, z: z - uz * 0.5 + ux * beyond };
    work.log(
      [
        [stake.x, y - 0.6, stake.z],
        [stake.x, y + 0.24, stake.z],
      ],
      { radius: 0.055, sides: 5, color: BARK[1], seed: to.z },
    );
  }
  parts.add(work.geometry());
}

/** How thick the logs along the edges of a log bridge are, in metres. */
const KERB = 0.3;
/** The logs that lead onto a log bridge: how far each reaches from its end and how far it splays out, in metres. */
const WING = { length: 5.5, splay: 2.8 };

/** Where those lie: each from the end of an edge log out over the ground. */
function wingsOf(bridge) {
  const { local, half } = frameOf(bridge);
  const rail = bridge.width / 2 + KERB / 2 + 0.1;
  return [-1, 1].flatMap(end =>
    [-1, 1].map(side => ({
      end,
      from: local(end * half, side * rail),
      to: local(end * (half + WING.length), side * (rail + WING.splay)),
    })),
  );
}

/**
 * Lays snow on a bridge in the winter: white wherever it looks up, thinning out down the round of a log and lying
 * thicker on one plank than on the next. Anywhere else the bridge is left as it is.
 */
function snowLies(parts) {
  for (const part of parts.parts) {
    const { position, normal, color } = part.attributes;
    for (let i = 0; i < position.count; i++) {
      const lying = smoothstep(normal.getY(i), 0.25, 0.7);
      if (!lying) continue;
      const [x, z] = [position.getX(i), position.getZ(i)];
      const amount = lying * winterness(x, z) * (0.72 + 0.28 * valueNoise(x * 1.9, z * 1.9, 241));
      if (!(amount > 0)) continue;
      color.setXYZ(
        i,
        lerp(color.getX(i), SNOW.r, amount),
        lerp(color.getY(i), SNOW.g, amount),
        lerp(color.getZ(i), SNOW.b, amount),
      );
    }
  }
}
const SNOW = new THREE.Color('#f1f6ff');

/** What stops the car on each style of bridge. */
const SOLID = {
  timber(bridge, obstacles) {
    walls(obstacles, frameOf(bridge), [-(bridge.width / 2 + 0.1), bridge.width / 2 + 0.1], 0.2);
  },
  stone(bridge, obstacles) {
    const wall = 0.55;
    walls(obstacles, frameOf(bridge), [-(bridge.width + wall) / 2, (bridge.width + wall) / 2], wall / 2);
    const { local } = frameOf(bridge);
    for (const { along, side } of cutwaters(bridge)) {
      obstacles.push({ ...local(along, side + Math.sign(side) * 0.3), radius: 0.6 });
    }
  },
  log(bridge, obstacles) {
    // The logs stop the car a little in from the edge of the planks, so its wheels stay on them.
    const rail = bridge.width / 2 + KERB / 2 + 0.1;
    walls(obstacles, frameOf(bridge), [-rail, rail], 0.1);
    for (const { from, to } of wingsOf(bridge))
      obstacles.push({ ax: from.x, az: from.z, bx: to.x, bz: to.z, radius: 0.1 });
  },
};

const BUILDERS = { timber: timberBridge, stone: stoneBridge, log: logBridge };

/** Builds them all at once (see bridgeSlices). */
export const buildBridge = (scene, obstacles) => runToEnd(bridgeSlices(scene, obstacles));

/** The bridges, yielding between them so the game can build them a slice at a time (see core/slices.js). */
export function* bridgeSlices(scene, obstacles) {
  for (const bridge of BRIDGES) {
    const [near, simple] = [new PartsBuilder(), new PartsBuilder()];
    for (const parts of [near, simple]) {
      BUILDERS[bridge.style](bridge, new Bridgework(parts === near), parts);
      snowLies(parts);
      yield 'bridge';
    }
    SOLID[bridge.style](bridge, obstacles);
    const { x, z, length } = bridge;
    scene.add(yield* nearAndFar(near, simple, { x, y: deckHeight(0, bridge), z }, length / 2 + FAR));
    yield 'bridge';
  }
}
