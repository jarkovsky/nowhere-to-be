// Builds the far lands as the camera comes near them, and lets go of them again when it has gone:
// each is put together a slice at a time while the way to it is driven, so that it is there well
// before it can be seen, and once it is far behind its triangles are taken off the graphics card and
// nothing of it is drawn, moved or looked at. From anywhere else in the world a far land costs nothing.
import * as THREE from 'three';
import { createRandom } from '../core/math.js';
import { createRest } from '../core/resting.js';
import { inSlices, keeping, runToEnd } from '../core/slices.js';
import { flatMaterial, freeze, separateMeshKinds } from './build.js';
import { farField, loadFarFields } from './farfields.js';
import { hiddenBelow, lookOverHills, outlookOver } from './hills.js';
import { FAR_LANDS, farFrom, pastBorder } from './farlands.js';
import { SPANS } from './layout.js';
import { spanSlices } from './landmarks/spans.js';
import { groundSlices } from './ground.js';
import { groundColors } from './groundcolor.js';
import { reachSlices } from './landmarks/index.js';
import { CLEARINGS } from './landmarks/northwoods-plants.js';
import { northwoodsSlices } from './landmarks/northwoods.js';
import { passSlices } from './landmarks/passes.js';
import { rainforestSlices } from './landmarks/rainforest.js';
import { swampSlices } from './landmarks/swamp.js';
import { SHORT_OF_BORDER } from './landmarks/farways.js';
import { landGrass } from './landgrass.js';
import { PASSES, PLANTED } from './passes.js';
import { WATER_MIRROR, reflectSky } from './reflection.js';
import { createScatter } from './scatter.js';
import { worldGround } from './scenery.js';
import { SIGHT, comingIntoView, lostInHaze } from './sight.js';
import { snowCover, terrainHeight } from './terrain.js';
import { fenceLine, neckLines, postGeometry, postsAndRails, railGeometry, waySlices } from './wayside.js';

/** What stands and grows in each land. */
const FILLED = { swamp: swampSlices, rainforest: rainforestSlices, northwoods: northwoodsSlices };

/** Where the blades of grass grow in each: along every road, and over the northwoods, which are open tundra, but short in their clearings. */
const GRASSED = { northwoods: { meadow: true, clearings: CLEARINGS } };

/** A land is put together a slice at a time once the camera is this near it (see farFrom in farlands.js). */
export const COMING = 1150;
/** It is all there by the time the camera is this near. */
export const THERE = 700;
/** And it is let go of once the camera is this far from it. */
export const GONE = 1250;

/** From inside the border a land shows only through the gap its road goes through: this near it, and this nearly in line with it. */
const THROUGH = { distance: 1000, line: 0.55 };
/** But not where the mountains hide the gap itself to more than this above its road, in metres, as they do from the frozen sea. */
const OVER_GAP = 150;
/** From outside its fence, the trees of a wooded land hide whatever stands among them further off than this. */
const WOODED = { rainforest: 110 };
/** Whatever is scattered at more than this many times its own size is a stand of trees seen from afar, not a plant (see jungleMound in landmarks/rainforest-plants.js). */
const BROAD = 4.6;
/** Leafy things further off than this are drawn more plainly still than from near by, in metres, in the land with the most of them. */
const PLAIN = { rainforest: 330 };
/** The fences are drawn within this of the camera, as the rest of the world's are. */
const FENCE_RANGE = 450;
/** The size of the squares a sheet of water is laid in, in metres. */
const SHEET = 24;

/** Water wherever the land says it stands above the ground, laid in squares in one mesh, or null where there is none. */
function* waterSheet(land) {
  const { box, waterColor = '#6fa8a6', mirror = WATER_MIRROR } = land;
  const positions = [];
  for (let z = box.z0; z < box.z1; z += SHEET) {
    yield 'water';
    for (let x = box.x0; x < box.x1; x += SHEET) {
      const corners = [
        [x, z],
        [x, z + SHEET],
        [x + SHEET, z + SHEET],
        [x + SHEET, z],
      ].map(([px, pz]) => [px, land.water(px, pz), pz]);
      if (corners.some(([, y]) => y === -Infinity)) continue;
      // Only where some of the ground in it lies under the water.
      let wet = false;
      for (let k = 0; k < 49 && !wet; k++) {
        const [px, pz] = [x + ((k % 7) / 6) * SHEET, z + (Math.floor(k / 7) / 6) * SHEET];
        wet = land.has(px, pz) && terrainHeight(px, pz) < land.water(px, pz) + 0.1;
      }
      if (!wet) continue;
      for (const i of [0, 1, 2, 0, 2, 3]) positions.push(...corners[i]);
    }
  }
  if (!positions.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  const material = flatMaterial(waterColor, { emissive: '#1d4c50', emissiveIntensity: 0.2 });
  const sheet = new THREE.Mesh(geometry, reflectSky(material, mirror));
  sheet.receiveShadow = true;
  return sheet;
}

/** The fence round a land, but not across its road, and either side of the road from the border to it. */
function fenceRound(land) {
  const { road, neck, border } = land;
  const round = { points: fenceLine(land.outline(1.8), true), closed: true };
  const sides = neckLines(land, border - SHORT_OF_BORDER, neck.to);
  const hull = postsAndRails([round], (x, z) => !road.isNear(x, z, neck.width + 1.8));
  const way = postsAndRails(sides, (x, z) => land.outside(x, z) > 1.8);
  return { posts: [...hull.posts, ...way.posts], rails: [...hull.rails, ...way.rails] };
}

/**
 * What a land's own file builds with (see swampSlices in landmarks/swamp.js and the rest).
 * `group` is the land's group, `added` the obstacles it has added and `places` what it has stood.
 */
function kitFor(land, group, scatter, added, places) {
  const offPass = ({ matrix }) => {
    const [x, z] = [matrix.elements[12], matrix.elements[14]];
    const size = Math.hypot(matrix.elements[0], matrix.elements[1], matrix.elements[2]);
    return size < BROAD || land.outside(x, z) < 6 || land.road.nearest(x, z).distance > PLANTED;
  };
  return {
    land,
    /** Everything solid goes in here, as anywhere in the world (see createObstacleIndex in core/collision.js). */
    obstacles: added,
    /**
     * The land's own scatter: `scatter.add({ geometry, items, near, far, range, … })` and `addPatches` (see
     * scatter.js). The slopes over the road in are planted by themselves (see landmarks/passes.js), so
     * nothing that is made for a mountainside further off is stood there.
     */
    scatter: {
      ...scatter,
      *addSlices(kind) {
        yield* scatter.addSlices(kind.items ? { ...kind, items: yield* keeping(kind.items, offPass) } : kind);
      },
    },
    /** Random numbers of the land's own, the same on every visit. */
    random: createRandom(land.x * 7 + land.z),
    /**
     * Stands something in the land: `build(group, obstacles)`, which may be a generator, puts it in a
     * group of its own, which is drawn only within `sight` metres and out of the haze, and may give
     * back `{ update(dt, night, player), colliders, occluders, roofs, shelters }`: the same as a landmark
     * does in landmarks/index.js. Out of the picture it is updated only a few times a second, by all
     * the time gone by (see core/resting.js). `roams` is how far anything in it wanders.
     */
    *stand(name, build, { sight = SIGHT, roams = 0 } = {}) {
      const own = new THREE.Group();
      own.name = name;
      group.add(own);
      yield 'water';
      let result = build(own, added);
      if (inSlices(result)) result = yield* result;
      yield name;
      const sphere = yield* reachSlices(own);
      sphere.radius += roams;
      separateMeshKinds(own);
      places.push({ name, group: own, sphere, sight, rest: createRest(), result: result ?? {} });
      yield name;
      return result;
    },
    /**
     * Strews about one thing for every `every` square metres of the land: `{ geometry, far, near,
     * range, shadows, material }` as scatter.add takes them. Each stands `inside` metres in from the
     * fence and `clear` metres clear of the land's ways, on ground no steeper than `steep`, dry unless
     * `wet`, where `keeps(x, z, random)` has it, `scale(random)` in size and sunk `sink` of that, tinted
     * `color(x, z, random)`. With `solid`, a car bumps into it, that many metres across its middle at
     * a scale of one. Gives back where they stand.
     */
    strew({
      every,
      keeps = () => true,
      inside = 4,
      clear = 7,
      steep = 0.6,
      wet = false,
      scale = random => 0.8 + random() * 0.5,
      sink = 0.15,
      color = null,
      shapes = 1,
      solid = 0,
      ...look
    }) {
      const { random } = this;
      const { x, z, half } = land;
      const spots = [];
      const dummy = new THREE.Object3D();
      const items = [];
      const count = Math.round((4 * half.x * half.z) / every);
      for (let k = 0; k < count; k++) {
        const [px, pz] = [x + (random() * 2 - 1) * half.x, z + (random() * 2 - 1) * half.z];
        if (land.outside(px, pz) > -inside || land.wayAt(px, pz, clear) || !keeps(px, pz, random)) continue;
        const h = terrainHeight(px, pz);
        if (!wet && h < land.water(px, pz) + 0.1) continue;
        const slope = Math.hypot(terrainHeight(px + 1, pz) - h, terrainHeight(px, pz + 1) - h);
        if (slope > steep) continue;
        const spot = { x: px, z: pz, scale: scale(random), rotation: random() * Math.PI * 2 };
        dummy.position.set(px, h - sink * spot.scale, pz);
        dummy.rotation.set(0, spot.rotation, 0);
        dummy.scale.setScalar(spot.scale);
        dummy.updateMatrix();
        const item = { matrix: dummy.matrix.clone(), shape: shapes > 1 ? Math.floor(random() * shapes) : 0 };
        if (color) item.color = color(px, pz, random);
        items.push(item);
        spots.push(spot);
        if (solid) added.push({ x: px, z: pz, radius: solid * spot.scale });
      }
      if (items.length) scatter.add({ ...look, items });
      return spots;
    },
  };
}

/** One land: asleep, being put together (`slices`), or awake. */
class FarLand {
  constructor(land, scene, built, { sending, forget, full }, failed) {
    this.land = land;
    this.scene = scene;
    this.built = built;
    this.failed = failed;
    /** How many times it couldn't be built since the camera last came to it. */
    this.lost = 0;
    this.sending = sending;
    this.forget = forget;
    this.full = full;
    this.group = new THREE.Group();
    this.group.name = `far ${land.id}`;
    this.ground = null;
    this.parts = null;
    this.slices = null;
    this.awake = false;
  }

  /** Puts the land together: all of it the first time, and only its ground after that, as the rest was kept. */
  *build() {
    const { land } = this;
    const field = farField(land);
    const colors = field.colors(groundColors, snowCover);
    yield 'colours';
    const grid = { ...field, heights: field.heights, normal: (ix, iz, out) => field.normal(ix, iz, out) };
    const ground = yield* groundSlices(colors, grid);
    yield 'ground';
    if (!this.parts) this.parts = yield* this.fill();
    this.ground = ground;
    freeze(ground.group);
    this.group.add(ground.group);
    // All of it goes to the graphics card before any of it is drawn, each time the camera comes back too.
    yield* this.sending(this.group);
    this.awake = true;
    this.slices = null;
  }

  *fill() {
    const { land } = this;
    const group = new THREE.Group();
    // From down in the pass its walls hide most of the land beyond.
    const pass = PASSES.find(one => one.land === land).box;
    const hills = yield* outlookOver({
      x0: Math.min(land.box.x0, pass[0]),
      x1: Math.max(land.box.x1, pass[1]),
      z0: Math.min(land.box.z0, pass[2]),
      z1: Math.max(land.box.z1, pass[3]),
    });
    const scatter = createScatter(group, hills, PLAIN[land.id]);
    const [road, ...own] = land.ways;
    const end = road.path.samples.at(-1);
    const onto = own.find(way => way.path.isNear(end.x, end.z, 8));
    const meets = onto ? [{ road: onto.path, half: onto.kind === 'track' ? 1.17 : onto.half, end: true }] : [];
    // The ground beside the ways, for their soft edges: the land's own past the border, and none where
    // another of its ways lies.
    const field = farField(land);
    const colors = field.colors(groundColors, snowCover);
    const beside = way => (x, z, out) => {
      if (land.ways.some(({ path, half = 1.2 }) => path !== way.path && path.isNear(x, z, half + 0.1))) return null;
      return pastBorder(x, z) ? field.colorAt(colors, x, z, out) : worldGround(x, z, out);
    };
    const from = land.border - SHORT_OF_BORDER - road.path.spacing;
    group.add(...(yield* waySlices(road, { from, meets, groundAt: beside(road) })));
    for (const way of own) group.add(...(yield* waySlices(way, { groundAt: beside(way) })));
    const water = land.ownWater ? null : yield* waterSheet(land);
    if (water) group.add(water);
    yield 'water';
    const { posts, rails } = fenceRound(land);
    for (const [items, geometry] of [
      [posts, postGeometry()],
      [rails, railGeometry()],
    ])
      yield* scatter.addSlices({ geometry, far: geometry, range: FENCE_RANGE, items });
    yield 'fence';
    const added = [];
    const places = [];
    const kit = kitFor(land, group, scatter, added, places);
    for (const span of SPANS) {
      if (span.laid === land.id) yield* kit.stand(`span-${span.id}`, (root, list) => spanSlices(span, root, list));
    }
    const filled = FILLED[land.id](kit);
    if (inSlices(filled)) yield* filled;
    yield* passSlices(kit);
    const grass = yield* landGrass(land, colors, GRASSED[land.id]);
    yield 'grass';
    separateMeshKinds(group);
    yield 'grass';
    group.add(grass.group);
    group.traverse(part => {
      part.updateMatrix();
      part.updateMatrixWorld(true);
    });
    // What the car bumps into is there for good; it costs nothing until the car is next to it.
    this.built(group, added, places);
    const holder = new THREE.Group();
    holder.add(group);
    this.group.add(holder);
    return { scatter, places, holder, grass, hills };
  }

  /** Builds for about `budget` milliseconds, or until enough has been sent to the graphics card in this frame. */
  step(budget) {
    this.slices ??= this.build();
    const from = performance.now();
    try {
      while (this.slices && !this.slices.next().done && performance.now() - from < budget && !this.full());
    } catch (error) {
      this.lose(error);
    }
  }

  /** Builds whatever of it is still to be built, now. */
  finish() {
    if (this.awake) return;
    try {
      runToEnd(this.slices ?? this.build());
    } catch (error) {
      this.lose(error);
    }
  }

  /** Lets go of what was begun when it couldn't be finished, so that it is begun again rather than waited for. */
  lose(error) {
    this.slices = null;
    this.lost++;
    if (this.ground) {
      this.group.remove(this.ground.group);
      this.ground.drop();
      this.ground = null;
    }
    this.failed(this.land.id, error);
  }

  /** Whether it is still to be built. */
  get wanted() {
    return !this.awake && this.lost < TRIES;
  }

  /** Lets go of everything the graphics card holds for it. What is needed to draw it again is kept, but for the ground, which is laid again. */
  sleep() {
    this.awake = false;
    this.forget(this.group);
    this.scene.remove(this.group);
    this.group.remove(this.ground.group);
    this.ground.drop();
    this.ground = null;
    this.parts.grass.drop();
    for (const root of [this.parts.holder, ...this.parts.scatter.offstage]) {
      root.traverse(object => {
        if (!object.isMesh) return;
        object.geometry.dispose();
        if (object.isInstancedMesh) object.dispose();
      });
    }
  }

  /** Whether any of it can be in the picture from `eye`: past the border always, and before it only through its road's gap. */
  shows(eye) {
    if (pastBorder(eye.x, eye.z)) return true;
    const mouth = this.land.road.at(this.land.border);
    const [dx, dz] = [mouth.x - eye.x, mouth.z - eye.z];
    const distance = Math.hypot(dx, dz);
    if (distance < 60) return true;
    if (distance > THROUGH.distance || (dx * mouth.dx + dz * mouth.dz) / distance < THROUGH.line) return false;
    lookOverHills(eye);
    const gap = this.land.road.at(this.land.border - 6);
    return hiddenBelow(gap.x, gap.z) < terrainHeight(gap.x, gap.z) + OVER_GAP;
  }
}

/** A land that can't be built is tried this many times before it is left be, until the camera has been far off. */
const TRIES = 2;

/** Where there is no graphics card, nothing is sent. */
const NO_SENDER = { *sending() {}, forget() {}, full: () => false };

/**
 * The far lands of `scene`. `built(root, obstacles, land)` is told of what each adds the first time it is
 * built (see builtLater in game.js), and what the camera and the weather must know of is added to
 * `occluders`, `roofs` and `shelters` (see landmarks/index.js). `sender` sends what a
 * land is drawn with to the graphics card (see sending.js), and `failed(id, error)` is told of one that can't be built.
 */
export function createFarLands(
  scene,
  {
    built = () => {},
    failed = (id, error) => {
      throw error;
    },
    sender = NO_SENDER,
    occluders = [],
    roofs = [],
    shelters = [],
  } = {},
) {
  const colliders = [];
  const unseen = [];
  const lands = FAR_LANDS.map(
    land =>
      new FarLand(
        land,
        scene,
        (root, obstacles, places) => {
          for (const { result } of places) {
            occluders.push(...(result.occluders ?? []));
            roofs.push(...(result.roofs ?? []));
            shelters.push(...(result.shelters ?? []));
          }
          built(root, obstacles, land);
        },
        sender,
        failed,
      ),
  );
  const frustum = new THREE.Frustum();
  const view = new THREE.Matrix4();
  let fetched = false;
  let loaded = false;
  return {
    /** What moves in the lands near the camera and can be bumped into. */
    colliders,
    /**
     * Fetches the lands' ground, worked out ahead of time, once the rest of the world is built, so
     * that it is there before a land is wanted. Resolves once it is.
     */
    prepare() {
      fetched = true;
      return loadFarFields().then(() => {
        loaded = true;
      });
    },
    /** Builds for about `budget` milliseconds whichever land the camera at (x, z) is coming to. */
    step(x, z, budget) {
      if (!fetched) this.prepare();
      if (!loaded) return;
      for (const one of lands) {
        if (!one.wanted || farFrom(one.land, x, z) > COMING) continue;
        one.step(budget);
        return;
      }
    },
    /** Whether there is anything for step to do for a camera at (x, z). */
    waiting: (x, z) => !fetched || lands.some(one => one.wanted && farFrom(one.land, x, z) < COMING),
    /** How many metres the camera at (x, z) may still go before a land that isn't there must be: less than 0 once it should have been, and Infinity while it is coming to none. */
    room(x, z) {
      let least = Infinity;
      for (const one of lands) {
        const far = one.wanted ? farFrom(one.land, x, z) : Infinity;
        if (far < COMING) least = Math.min(least, far - THERE);
      }
      return least;
    },
    /** Builds at once any land that the camera at (x, z) is nearer to than `within`. */
    near(x, z, within = THERE) {
      for (const one of lands) if (one.wanted && farFrom(one.land, x, z) < within) one.finish();
    },
    /** Every frame, after the camera has moved: `maps` are the sun's shadow maps, `player` is the car, and `night` how dark it is, from 0 to 1. */
    update(dt, camera, maps, { player = null, night = 0 } = {}) {
      const eye = camera.position;
      colliders.length = 0;
      unseen.length = 0;
      if (lands.some(one => one.awake)) {
        camera.updateMatrixWorld();
        frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      }
      for (const one of lands) {
        if (!one.awake) {
          if (one.lost && farFrom(one.land, eye.x, eye.z) > GONE) one.lost = 0;
          continue;
        }
        if (farFrom(one.land, eye.x, eye.z) > GONE) {
          one.sleep();
          continue;
        }
        const shows = one.shows(eye);
        if (shows !== (one.group.parent === scene)) shows ? scene.add(one.group) : scene.remove(one.group);
        if (!shows) continue;
        one.ground.update(eye);
        one.parts.scatter.update(eye, maps, camera);
        one.parts.grass.update(camera);
        const wooded = WOODED[one.land.id] && one.land.outside(eye.x, eye.z) > 0;
        const within = sight => (wooded ? Math.min(sight, WOODED[one.land.id]) : sight);
        for (const { name, group, sphere, sight, rest, result } of one.parts.places) {
          const distance = Math.hypot(sphere.center.x - eye.x, sphere.center.z - eye.z) - sphere.radius;
          const inSight = distance < (name.startsWith('pass') ? sight : within(sight));
          group.visible = inSight && !lostInHaze(sphere) && !one.parts.hills.behind(sphere);
          if (inSight && !group.visible) unseen.push(group);
          if (distance < sight && result.update) {
            const owed = rest(dt, group.visible && comingIntoView(frustum, sphere, distance));
            if (owed !== null) result.update(owed, night, player);
          }
          if (distance < 200 && result.colliders) colliders.push(...result.colliders);
        }
      }
    },
    /** What stands in the lands that are there to be drawn, whether they are in the picture or not, and may cast a shadow into `map`. */
    casters: map => lands.flatMap(one => (one.awake ? [one.group, one.parts.scatter.casters(map)] : [])),
    /** What there is of them within sight, but for the haze or a hill in the way. */
    unseen,
    /** Which lands are there to be drawn, by id. */
    getState: () =>
      Object.fromEntries(lands.map(one => [one.land.id, one.awake ? 'awake' : one.slices ? 'coming' : 'asleep'])),
  };
}
