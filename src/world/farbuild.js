// Builds the far lands as the camera comes near them, and lets go of them again when it has gone:
// each is put together a slice at a time while the way to it is driven, so that it is there well
// before it can be seen, and once it is far behind all of it is let go of, here and on the graphics card,
// to be put together again, just the same, when the car comes back. What it is made from comes in a pack of its
// own, sent for a little before it is begun and let go of with it (see landpacks.js), and nothing of it is begun until
// the pack is here. From anywhere else in the world a far land costs nothing, neither time nor memory.
import * as THREE from 'three';
import { createRandom } from '../core/math.js';
import { createRest } from '../core/resting.js';
import { inSlices, keeping, runToEnd } from '../core/slices.js';
import { flatMaterial, forgetMeshKinds, freeze, separateMeshKinds } from './build.js';
import { farField } from './farfields.js';
import { hiddenBelow, lookOverHills, outlookOver } from './hills.js';
import { FAR_LANDS, OPEN, farFrom, pastBorder } from './farlands.js';
import { landPacks } from './landpacks.js';
import { CLOSED, createLandWait } from './landwait.js';
import { SPANS } from './layout.js';
import { spanSlices } from './landmarks/spans.js';
import { groundSlices } from './ground.js';
import { groundColors } from './groundcolor.js';
import { reachSlices } from './landmarks/index.js';
import { canyonlandsSlices } from './landmarks/canyonlands.js';
import { highlandsSlices } from './landmarks/highlands.js';
import { CLEARINGS } from './landmarks/northwoods-plants.js';
import { northwoodsSlices } from './landmarks/northwoods.js';
import { passSlices } from './landmarks/passes.js';
import { rainforestSlices } from './landmarks/rainforest.js';
import { savannaSlices } from './landmarks/savanna.js';
import { swampSlices } from './landmarks/swamp.js';
import { SHORT_OF_BORDER } from './landmarks/farways.js';
import { landGrass } from './landgrass.js';
import { PASSES, PLANTED } from './passes.js';
import { WATER_MIRROR, reflectSky } from './reflection.js';
import { backsSlices } from './mountainbacks.js';
import { closeRoad } from './roadclosed.js';
import { createScatter } from './scatter.js';
import { worldGround } from './scenery.js';
import { SIGHT, comingIntoView, lostInHaze } from './sight.js';
import { placeBoulder, snowCover, takeUpBoulders, terrainHeight } from './terrain.js';
import { fenceLine, neckLines, postGeometry, postsAndRails, railGeometry, waySlices } from './wayside.js';

/** What stands and grows in each land, but for the closed ones (see OPEN in farlands.js). */
export const FILLED = {
  swamp: swampSlices,
  rainforest: rainforestSlices,
  northwoods: northwoodsSlices,
  canyonlands: OPEN.canyonlands ? canyonlandsSlices : null,
  savanna: OPEN.savanna ? savannaSlices : null,
  highlands: OPEN.highlands ? highlandsSlices : null,
};

/** What is heard of an engine in the air where there is none. */
const SILENT = { level: 0, rate: 18, plane: true, at: null };

/** Where the blades of grass grow in each: along every road, and over the northwoods, which are open tundra, but short in their clearings. */
const GRASSED = {
  northwoods: { meadow: true, clearings: CLEARINGS },
  savanna: { meadow: true, clearings: [] },
};

/**
 * A land's pack is sent for once the camera is this near it: a quarter of a minute before the land is begun, at
 * the most a car does, and not so far that one is fetched in the valley, or anywhere on the ring road round it.
 */
export const FETCHED = 1350;
/**
 * A land is put together a slice at a time once the car is this near it (see farFrom in farlands.js): it takes the
 * fastest car most of half a minute from here to THERE, and the roads round the world pass no land as near as this.
 */
export const COMING = 1100;
/** It is all there by the time the camera is this near. */
export const THERE = 700;
/**
 * And it is let go of once the camera and the car are this far from it: so much further than it is begun at
 * that going to and fro at its edge doesn't have it built again and again, and still short of the middle of
 * the world, so that no more than one is kept, or two from a few spots between them.
 */
export const GONE = 1600;

/** From inside the border a land shows only through the gap its road goes through: this near it, and this nearly in line with it. */
const THROUGH = { distance: 1000, line: 0.55 };
/** But not where the mountains hide the gap itself to more than this above its road, in metres, as they do from the frozen sea. */
const OVER_GAP = 150;
/** This near the gap, in metres, what will be seen through it is on the graphics card. */
const MOUTH = 300;
/**
 * What of a land stands over the border by its gap would be there from one frame to the next, once the land is put
 * together: until the camera is this near the gap, in metres, it is kept back while that is in the picture, for so many
 * seconds at the most.
 */
const UNSEEN = { near: 450, about: 200, seconds: 20 };
/** From outside its fence, the trees of a wooded land hide whatever stands among them further off than this. */
const WOODED = { rainforest: 110 };
/** Whatever is scattered at more than this many times its own size is a stand of trees seen from afar, not a plant (see jungleMound in landmarks/rainforest-plants.js). */
const BROAD = 4.6;
/** Leafy things further off than this are drawn more plainly still than from near by, in metres, in the land with the most of them. */
const PLAIN = { rainforest: 330 };
/** On a jump, a pack nothing has come of for this long is sent for again rather than waited for, in ms. */
const HUSHED = 3000;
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
 * `group` is the land's group, `added` the obstacles it has added, `places` what it has stood and `down` the
 * boulders it has laid in its ways.
 */
function kitFor(land, group, scatter, { added, places, down }) {
  const offPass = ({ matrix }) => {
    const [x, z] = [matrix.elements[12], matrix.elements[14]];
    const size = Math.hypot(matrix.elements[0], matrix.elements[1], matrix.elements[2]);
    return size < BROAD || land.outside(x, z) < 6 || land.road.nearest(x, z).distance > PLANTED;
  };
  return {
    land,
    /** Everything solid goes in here, as anywhere in the world (see createObstacleIndex in core/collision.js). */
    obstacles: added,
    /** Puts down a stone or the like that wheels ride over, as placeBoulder in terrain.js does. A land must use this one, for it to go when the land does. */
    placeBoulder: (geometry, elements) => placeBoulder(geometry, elements, down),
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
     * does in landmarks/index.js, and `stops`, the places in it that a car is helped to a stop at, and
     * `hearHorn(x, z, say)`, called when the car blows its horn at (x, z) within `sight` of it: `say(x, z)` sounds
     * that same horn again from there, as an echo does, and `say(x, z, { after })` a ringing rock that many seconds
     * later. `engineSound(eye)` is how a plane in it is heard, as in vehicles/plane.js. Out of the picture it is updated only a few times a second,
     * by all the time gone by (see core/resting.js). `roams` is how far anything in it wanders.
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
    strew(look) {
      return runToEnd(this.strewSlices(look));
    },
    /** The same, a slice at a time (see core/slices.js): thousands of places are looked at for what grows thick. */
    *strewSlices({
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
        if (k % 200 === 199) yield 'strewn';
        const [px, pz] = [x + (random() * 2 - 1) * half.x, z + (random() * 2 - 1) * half.z];
        if (land.outside(px, pz) > -inside || land.wayAt(px, pz, clear) || !keeps(px, pz, random)) continue;
        if (land.offCamp(px, pz) < 1) continue;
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
      if (items.length) yield* scatter.addSlices({ ...look, items });
      return spots;
    },
  };
}

/** True if a shape can be sent to the graphics card again: one whose numbers were let go of once they were there can't be. */
const canBeSentAgain = ({ attributes }) =>
  Object.values(attributes).every(attribute => Boolean((attribute.data ?? attribute).array));

/** How many of the things a land was drawn with are taken off the graphics card in a frame, once it is let go of: some eighty lists of numbers at most, and all of a land in about a third of a second. */
const OFF_CARD = 16;

/**
 * All that is drawn under `roots` that is to be taken off the graphics card, each with a `dispose`: its shapes, where
 * their many copies stand, the textures a mesh says are its own by `userData.textures`, and the shapes it is drawn
 * with by turns, by `userData.shapes`. A shape that something elsewhere is drawn with as well, the same land built
 * again among them, is sent again when that is next drawn. The materials stay, for their shaders: they are shared,
 * or the same shaders are wanted for the land's next materials.
 */
function onCard(roots) {
  const things = new Set();
  const look = object => {
    if (!object.geometry || object.isSprite) return;
    things.add(object.geometry);
    if (object.isInstancedMesh) things.add(object);
    object.userData.textures?.forEach(texture => things.add(texture));
    object.userData.shapes?.forEach(shape => things.add(shape));
  };
  for (const root of roots) root.traverse(look);
  // Asked when its turn comes: something elsewhere may have let go of the numbers by then.
  return [...things].map(thing =>
    thing.isBufferGeometry ? { dispose: () => canBeSentAgain(thing) && thing.dispose() } : thing,
  );
}

const about = new THREE.Sphere(new THREE.Vector3(), UNSEEN.about);

/**
 * One land: asleep, being put together (`slices`), or awake. Asleep, nothing of it is kept but its plan (see
 * landsite.js) and its ground's grid (see farfields.js), so that whatever was left standing there still
 * stands on the ground.
 */
class FarLand {
  constructor(land, scene, { built, left, failed, newer }, { sending, forget, full }, packs, leaving) {
    this.land = land;
    this.scene = scene;
    this.built = built;
    this.left = left;
    this.failed = failed;
    this.newer = newer;
    /** How many times it couldn't be built since the camera last came to it. */
    this.lost = 0;
    /** Why its pack was refused (see landpacks.js), whether the game as it is published now would have the land, and whether nothing would. */
    this.refusal = null;
    this.renewable = false;
    this.closed = false;
    /** What closes the road to it while it can't be had, or null. */
    this.boards = null;
    this.sending = sending;
    this.forget = forget;
    this.full = full;
    /** What is still to be taken off the graphics card, a little every frame: every land's. */
    this.leaving = leaving;
    this.packs = packs;
    /** How far off the camera was when it was last asked what is near. */
    this.far = Infinity;
    /** How many times it was let go of and is still coming off the graphics card. */
    this.goingOff = 0;
    this.group = new THREE.Group();
    this.group.name = `far ${land.id}`;
    this.lie();
  }

  /** As it is before any of it is built, and once it is let go of. */
  lie() {
    this.awake = false;
    this.slices = null;
    /** For how many seconds more it may be kept back (see UNSEEN). */
    this.patience = 0;
    /** Its ground, the backs of its neighbours' mountains (see mountainbacks.js), and what stands on it. */
    this.ground = null;
    this.backs = null;
    this.parts = null;
    /** The group all that stands on it is put into, and what of it the rest of the game was told of. */
    this.root = null;
    this.told = null;
    /** The boulders laid in its ways (see placeBoulder in terrain.js). */
    this.down = [];
  }

  /** Puts the land together. Its random numbers begin with the land's own each time, so it is the same land every time. */
  *build() {
    const { land } = this;
    const field = farField(land);
    const colors = field.colors(groundColors, snowCover);
    yield 'colours';
    const ground = yield* groundSlices(colors, field.grid());
    yield 'ground';
    this.ground = ground;
    this.backs = yield* backsSlices(land);
    this.parts = yield* this.fill();
    for (const { mesh } of this.backs) ground.group.add(mesh);
    freeze(ground.group);
    this.group.add(ground.group);
    // All of it goes to the graphics card before any of it is drawn.
    yield* this.sending(this.group, { soon: eye => this.shows(eye) || this.nearMouth(eye) });
    this.awake = true;
    this.slices = null;
  }

  *fill() {
    const { land } = this;
    const group = new THREE.Group();
    this.root = group;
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
    // A way that begins just where the road ends goes on from it, and any other the road runs onto from the side.
    const [first] = onto?.path.samples ?? [];
    const on = onto && !onto.path.closed && Math.hypot(first.x - end.x, first.z - end.z) < 0.5;
    const meets = onto && !on ? [{ road: onto.path, half: onto.kind === 'track' ? 1.17 : onto.half, end: true }] : [];
    // The ground beside the ways, for their soft edges: the land's own past the border, and none where
    // another of its ways lies.
    const field = farField(land);
    const colors = field.colors(groundColors, snowCover);
    const beside = way => (x, z, out) => {
      if (land.ways.some(({ path, half = 1.2 }) => path !== way.path && path.isNear(x, z, half + 0.1))) return null;
      return pastBorder(x, z) ? field.colorAt(colors, x, z, out) : worldGround(x, z, out);
    };
    const from = land.border - SHORT_OF_BORDER - road.path.spacing;
    group.add(
      ...(yield* waySlices(road, { from, meets, groundAt: beside(road), joins: on ? { ...first, end: true } : null })),
    );
    for (const way of own) {
      const joins = on && way === onto ? end : null;
      group.add(...(yield* waySlices(way, { groundAt: beside(way), joins })));
    }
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
    const kit = kitFor(land, group, scatter, { added, places, down: this.down });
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
    this.told = { root: group, obstacles: added, places };
    this.built(this.told);
    const holder = new THREE.Group();
    holder.add(group);
    this.group.add(holder);
    return { scatter, places, grass, hills };
  }

  /** Builds for about `budget` milliseconds, or until enough has been sent to the graphics card in this frame. */
  step(budget) {
    this.slices ??= this.build();
    const from = performance.now();
    try {
      while (this.slices && !this.slices.next().done && performance.now() - from < budget && !this.full());
      if (this.awake) this.patience = UNSEEN.seconds;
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

  /** Lets go of all of it when it couldn't be finished, so that it is begun again rather than waited for. */
  lose(error) {
    this.drop();
    this.lost++;
    this.failed(this.land.id, error);
  }

  /** Whether it is still to be built: asked of a land that is near, as every frame goes by all of them. */
  get wanted() {
    return !this.awake && !this.given;
  }

  /** Whether it is given up: its road is closed until the camera has been far off, and then it is tried anew. */
  get given() {
    return this.closed || this.lost >= TRIES;
  }

  /** Its pack will not do: it is given up, unless the game as it is published now has the land its pack is for. */
  refuse(refusal) {
    if (this.refusal === refusal) return;
    this.refusal = refusal;
    if (!refusal.other) this.closed = true;
    else
      this.newer(refusal.other).then(there => {
        if (this.refusal === refusal) this[there ? 'renewable' : 'closed'] = true;
      });
  }

  /** Closes the road to it, or opens it again. */
  shut(on) {
    if (on === Boolean(this.boards)) return;
    if (on) {
      const { root, obstacles } = closeRoad(this.land, CLOSED);
      this.boards = { root, obstacles, places: [] };
      this.scene.add(root);
      this.built(this.boards);
    } else {
      this.left(this.boards);
      this.scene.remove(this.boards.root);
      this.leaving.push(...onCard([this.boards.root]));
      this.boards = null;
    }
  }

  /** Called once the camera and the car are far off: whatever stood in the way of it is forgotten, and it is tried anew when the camera is back. */
  forgive() {
    this.shut(false);
    this.refusal = null;
    this.renewable = this.closed = false;
    this.lost = 0;
  }

  /**
   * Lets go of all there is of it, however far it has come: what is drawn, what it keeps moving, and what the rest
   * of the game was told of, all at once, and then, over the next frames, what of it is on the graphics
   * card. Nothing of it is used again, so it can be built anew meanwhile. Whatever holds on to any part of a land by
   * itself must let go of it here, or it stays in memory for good.
   */
  drop() {
    const { group, root, ground, backs, parts, told, down, leaving } = this;
    this.slices?.return();
    this.forget(group);
    this.scene.remove(group);
    group.clear();
    if (told) this.left(told);
    takeUpBoulders(down);
    if (root) {
      forgetMeshKinds(root);
      // What casts only into the wide shadow maps is kept out of it (see scatter.js), and drawn only once all of the land is there.
      leaving.push(...onCard([root, ...(parts?.scatter.offstage ?? [])]));
    }
    if (ground) leaving.push(...ground.shapes());
    if (backs) leaving.push(...backs.map(({ mesh }) => mesh.geometry));
    if (parts) leaving.push(...parts.grass.textures);
    this.lie();
    this.dropped();
  }

  /** Whether it can be built now: what it is made from is here too. */
  get buildable() {
    return this.wanted && this.packs.ready(this.land);
  }

  /** Called once the land is let go of: its pack goes too, once the last of the land is off the graphics card. */
  dropped() {
    this.goingOff++;
    this.leaving.push({
      dispose: () => {
        this.goingOff--;
        if (this.far > GONE) this.leavePack();
      },
    });
  }

  /**
   * Lets go of its pack, now that the camera is far off: also one that was fetched and never built from. Not while any
   * of the land is there, begun, or still coming off the graphics card: asked for again meanwhile, it is built from the same pack.
   */
  leavePack() {
    if (!this.awake && !this.slices && !this.goingOff) this.packs.letGo(this.land);
  }

  /** Whether the camera is coming to the gap its road goes through, and may see the land from there at any moment. */
  nearMouth(eye) {
    const mouth = this.land.road.at(this.land.border);
    return Math.hypot(mouth.x - eye.x, mouth.z - eye.z) < MOUTH;
  }

  /** Whether it had better not be drawn yet, put together while the car drives on: seen from `eye` with `frustum` it would spring up over the border. */
  keptBack(eye, frustum, dt) {
    if (!(this.patience > 0)) return false;
    this.patience -= dt;
    const { mouth } = this.land;
    const near = Math.hypot(mouth.x - eye.x, mouth.z - eye.z) < UNSEEN.near;
    about.center.set(mouth.x, terrainHeight(mouth.x, mouth.z), mouth.z);
    if (near || pastBorder(eye.x, eye.z) || !frustum.intersectsSphere(about)) this.patience = 0;
    return this.patience > 0;
  }

  /** Whether any of it can be in the picture from `eye`: past the border always, and before it only through its road's gap. */
  shows(eye) {
    if (pastBorder(eye.x, eye.z)) return true;
    const { mouth } = this.land;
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

/** Takes the things in `gone` out of `list`, a list that others hold on to, and keeps the order of the rest. */
function takeOut(list, gone) {
  if (!gone.length) return;
  const going = new Set(gone);
  let kept = 0;
  for (const one of list) if (!going.has(one)) list[kept++] = one;
  list.length = kept;
}

/**
 * The far lands of `scene`. `built(root, obstacles, land)` is told of what each adds whenever it is
 * built (see builtLater in game.js) and `left(root, obstacles, land)` of the same when it is let go of. What the
 * camera and the weather must know of is added to `occluders`, `roofs` and `shelters` (see
 * landmarks/index.js), and taken out again. `newer(other)` resolves to whether the game has been published again with
 * the land that a refused pack is for (see landpacks.js). `sender` sends what a land is drawn with to the
 * graphics card (see sending.js), `packs` are what the lands are made from (see landpacks.js), and
 * `failed(id, error)` is told of one that can't be built.
 */
export function createFarLands(
  scene,
  {
    built = () => {},
    left = () => {},
    failed = (id, error) => {
      throw error;
    },
    newer = async () => false,
    sender = NO_SENDER,
    packs = landPacks,
    occluders = [],
    roofs = [],
    shelters = [],
  } = {},
) {
  const colliders = [];
  const leaving = [];
  const unseen = [];
  const stops = [];
  const known = { occluders, roofs, shelters, stops };
  /** What the places of a land give of a `kind` of those. */
  const given = (places, kind) => places.flatMap(({ result }) => result[kind] ?? []);
  const lands = FAR_LANDS.map(land => {
    const told = {
      built({ root, obstacles, places }) {
        for (const kind in known) known[kind].push(...given(places, kind));
        built(root, obstacles, land);
      },
      left({ root, obstacles, places }) {
        for (const kind in known) takeOut(known[kind], given(places, kind));
        left(root, obstacles, land);
      },
      failed,
      newer,
    };
    return new FarLand(land, scene, told, sender, packs, leaving);
  });
  const frustum = new THREE.Frustum();
  const view = new THREE.Matrix4();
  return {
    /** What moves in the lands near the camera and can be bumped into. */
    colliders,
    /** Where in the lands that are here a car is helped to a stop (see stops.js): { id, x, z, radius, stays }. */
    stops,
    /** What has the car wait on the road to a land that isn't here yet (see landwait.js). */
    wait: createLandWait(lands),
    /**
     * Sends for whatever a camera put at (x, z) would need and isn't here: resolves to whether it all is
     * then, or is null if nothing was missing.
     */
    fetch(x, z) {
      const near = lands.filter(({ land }) => farFrom(land, x, z) < THERE);
      if (near.some(one => one.given)) return Promise.resolve(false);
      const missing = near.filter(({ land }) => !packs.ready(land));
      if (!missing.length) return null;
      packs.afresh?.(HUSHED);
      return Promise.all(missing.map(({ land }) => packs.send(land))).then(here => here.every(Boolean));
    },
    /** Whether all the ground a camera put at (x, z) would need is there. */
    there: (x, z) => lands.every(one => one.awake || farFrom(one.land, x, z) >= THERE),
    /** When something last came of any land's pack (see landpacks.js). */
    heard: () => packs.heard?.() ?? 0,
    /** What tells the refused pack of a land near (x, z) from the one the page was built with, or null (see landpacks.js). */
    refused(x, z) {
      const near = lands.find(({ land }) => farFrom(land, x, z) < THERE && packs.refused?.(land)?.other);
      return near ? packs.refused(near.land).other : null;
    },
    /** Has whatever is on its way sent for again: the connection is back. */
    online: () => packs.afresh?.(),
    /** Gives up the land the car stands waiting for, whose pack was refused and which no newer game has after all. */
    giveUp() {
      const one = lands.find(({ renewable }) => renewable);
      if (one) Object.assign(one, { renewable: false, closed: true });
    },
    /** Builds for about `budget` milliseconds whichever land the camera at (x, z) is coming to, the nearest first. */
    step(x, z, budget) {
      let next = null;
      let least = COMING;
      for (const one of lands) {
        const far = farFrom(one.land, x, z);
        if (far > least || !one.buildable) continue;
        next = one;
        least = far;
      }
      next?.step(budget);
    },
    /** Whether there is anything for step to do for a camera at (x, z). */
    waiting: (x, z) => lands.some(one => farFrom(one.land, x, z) < COMING && one.buildable),
    /** How many metres the camera at (x, z) may still go before a land that isn't there must be: less than 0 once it should have been, and Infinity while it is coming to none. */
    room(x, z) {
      let least = Infinity;
      for (const one of lands) {
        const far = farFrom(one.land, x, z);
        if (far < COMING && one.buildable) least = Math.min(least, far - THERE);
      }
      return least;
    },
    /**
     * Builds at once any land that the camera at (x, z) is nearer to than `within`, if its pack is here, and
     * sends for the pack of one it is coming to. Asked every frame, so a pack that can't be had is tried again.
     */
    near(x, z, within = THERE) {
      for (const one of lands) {
        one.far = farFrom(one.land, x, z);
        if (one.far > GONE) {
          one.leavePack();
        } else if (one.far < FETCHED) {
          if (one.wanted && one.buildable) {
            if (one.far < within) one.finish();
          } else if (one.wanted) {
            const refusal = packs.refused?.(one.land);
            if (refusal) one.refuse(refusal);
            else packs.want(one.land);
          }
          if (one.given && !one.boards) one.shut(true);
        }
      }
    },
    /**
     * Every frame, after the camera has moved: `maps` are the sun's shadow maps, `player` is the car if it is being
     * driven, `car` where it is even if it isn't, and `night` how dark it is, from 0 to 1.
     */
    update(dt, camera, maps, { player = null, car = player, night = 0 } = {}) {
      const eye = camera.position;
      colliders.length = 0;
      unseen.length = 0;
      for (const thing of leaving.splice(0, OFF_CARD)) thing.dispose();
      if (lands.some(one => one.awake)) {
        camera.updateMatrixWorld();
        frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      }
      for (const one of lands) {
        if (!one.awake && !one.slices && !one.given && !one.lost && !one.refusal) continue;
        // Built for the car (see step) and drawn for the camera, which may be somewhere else for a while.
        const far = Math.min(farFrom(one.land, eye.x, eye.z), car ? farFrom(one.land, car.x, car.z) : Infinity);
        if (far > GONE) {
          // Those that aren't drawn every frame would keep its shadows.
          if (one.awake && maps) for (const map of maps) map.due = true;
          one.drop();
          one.forgive();
        }
        if (!one.awake) continue;
        const shows = one.shows(eye) && !one.keptBack(eye, frustum, dt);
        if (shows !== (one.group.parent === scene)) shows ? scene.add(one.group) : scene.remove(one.group);
        if (!shows) continue;
        one.ground.update(eye);
        for (const back of one.backs) {
          back.own ??= lands.find(({ land }) => land === back.land);
          back.mesh.visible = back.own.group.parent !== scene;
        }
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
    /** The car's horn, blown at (x, z), heard by all that stands within its own sight of there in the lands that are here (see stand): `say(x, z)` sounds the same horn from a place. */
    hearHorn(x, z, say) {
      for (const one of lands) {
        if (!one.awake) continue;
        for (const { sphere, sight, result } of one.parts.places)
          if (result.hearHorn && Math.hypot(sphere.center.x - x, sphere.center.z - z) - sphere.radius < sight)
            result.hearHorn(x, z, say);
      }
    },
    /** The loudest engine in the air in the lands that are here, as heard from `eye` (see stand), or a silent one. */
    engineSound(eye) {
      let loudest = SILENT;
      for (const one of lands) {
        if (!one.awake) continue;
        for (const { result } of one.parts.places) {
          const heard = result.engineSound?.(eye);
          if (heard?.level > loudest.level) loudest = heard;
        }
      }
      return loudest;
    },
    /** How many things of the lands let go of are still to be taken off the graphics card. */
    leaving: () => leaving.length,
    /** What stands in the lands that are there to be drawn, whether they are in the picture or not, and may cast a shadow into `map`. */
    casters: map => lands.flatMap(one => (one.awake ? [one.group, one.parts.scatter.casters(map)] : [])),
    /** What there is of them within sight, but for the haze or a hill in the way. */
    unseen,
    /** Which lands are there to be drawn, by id. */
    getState: () =>
      Object.fromEntries(lands.map(one => [one.land.id, one.awake ? 'awake' : one.slices ? 'coming' : 'asleep'])),
  };
}
