// The sun's shadows, drawn and looked up the way the graphics chip does it best. Three.js keeps how
// far things are from the sun as colours, 16 MB of them written every frame, and to soften a
// shadow's edge reads seventeen of them for every dot of the picture. Here the depths alone are
// kept, in 16 bits, and the chip itself compares four of them at a time with the depth asked
// about: four such reads make as soft an edge, and a smoother one.
//
// There are three maps, one inside another, each reaching further and drawn more coarsely, so that
// a tree has its shadow long before the car comes near it. Where one ends its shadows pass over into
// the next one's, and the last one's fade out, so there is no line where they start. Only the near
// map is drawn every frame, with all that moves in it. What stands still is all there is in the
// others, so they are drawn again only when the car has got some way on or the sun has turned: one at a
// time, a share of it a frame, on a layer to spare that takes the place of the old one once all of it
// is there. And nothing goes into a map that couldn't be made out in it (see casting.js).
//
// Each map lies on a grid of its own that stays where it is on the ground while the car drives on:
// the map moves over it by whole dots, so the edges of the shadows don't crawl.
import * as THREE from 'three';
import { castingInto, drawBlocks, drawWhole, makePlainer, plainerShape, scaleOf } from './casting.js';
import { SHADOW_LAYER } from './scatter.js';
import { awaitsSending } from './sending.js';

/** How far from the middle the four reads are, in dots of the shadow map, for an edge as soft as the seventeen gave. */
const SPREAD = 0.6;
/** How wide the stretch is, as a share of half the map, in which a map's shadows pass over into the next one's. */
const PASSING = 0.22;

/**
 * The maps, the near one first. Each reaches `half` metres to either side of its middle, which lies
 * `ahead` metres in front of the car the way the camera looks; is moved once that has gone `step`
 * metres from where it was drawn; holds nothing further than `reach` metres off along the ground;
 * and is drawn again once the sun has turned so far that the shadows of what is TALL have grown or
 * shrunk by `slide` metres, but never sooner than `rest` seconds after the last time. What is
 * scattered is filled in with `room` metres to spare round it. The light starts `back` metres above the
 * middle and goes `deep` metres. Nothing under `least` metres round is drawn into it. A thing is taken
 * to be `bias` metres nearer to the sun than it is, so that it isn't in its own shadow: more in a
 * coarser map, one dot of which may take in a good part of a roof's slope.
 */
const MAPS = [
  { half: 75, ahead: 40, step: 0, room: 14, reach: 480, back: 480, deep: 850, least: 0, bias: 0.084 },
  {
    half: 260,
    ahead: 110,
    step: 12,
    room: 60,
    reach: 520,
    back: 700,
    deep: 1500,
    least: 0.5,
    bias: 0.25,
    slide: 0.4,
    rest: 0.1,
  },
  {
    half: 900,
    ahead: 250,
    step: 60,
    room: 220,
    reach: 1150,
    back: 1500,
    deep: 3000,
    least: 2,
    bias: 1,
    slide: 1.4,
    rest: 0.4,
  },
];
/** How high, in metres, a tall tree is, by whose shadow it is told how far the sun has turned. */
const TALL = 20;
/** How many dots each map is across. */
const SIZE = 2048;
/**
 * How many triangles are drawn into the maps in one frame, about: of those that aren't drawn every
 * frame a share at a time, and as much as there is room for into one that has nothing in it yet.
 */
const MOST = 380e3;
const SHARE = 110e3;
const LEAST_SHARE = 40e3;
/** How many seconds the maps' middles take to come round most of the way when the camera turns. */
const COMING_ROUND = 0.5;
/** Those that aren't drawn every frame are drawn again after this many seconds at the latest, for what has been built or moved meanwhile. */
const EVERY = 3;

/** The layers that hold what the scattered scenery casts its shadows with, for each map (see scatter.js). */
const LAYERS = MAPS.map((_, k) => SHADOW_LAYER + k);

/**
 * From where a point is in the near map to where it is in each of the others: a matrix of 16 numbers for
 * each. One array, shared by every lit material (see HAZE in sky.js). Until there are any other maps
 * every point lies outside them. A matrix here has no use for the last number of its first column, which
 * says which layer of the texture the map is on.
 */
const FURTHER = new Float32Array(16 * (MAPS.length - 1));
const outside = () => {
  for (let k = 0; k < MAPS.length - 1; k++) for (const i of [12, 13, 14, 15]) FURTHER[k * 16 + i] = i === 15 ? 1 : 9;
};
outside();
for (const shader of Object.values(THREE.ShaderLib)) {
  if (shader.uniforms.directionalShadowMap) shader.uniforms.furtherShadows = { value: FURTHER };
}

/**
 * Looks a point up in the maps one after another, for as long as some of its light is still to be settled.
 * Written out for each map: as a loop over them it takes the graphics chip about a tenth longer to draw a frame.
 */
const LOOKED_UP = MAPS.reduceRight((further, _, k) => {
  const layer = k ? `furtherShadows[ ${k - 1} ][ 0 ][ 3 ]` : '0.0';
  const read = (x, y) => `texture( shadowMap, vec4( at.x ${x} aside.x, at.y ${y} aside.y, ${layer}, at.z ) )`;
  return /* glsl */ `
		${k ? `at = ( furtherShadows[ ${k - 1} ] * vec4( inNear, 1.0 ) ).xyz;` : ''}
		at.z = min( at.z, 1.0 );
		share = left * smoothstep( 0.0, ${PASSING.toFixed(2)}, 1.0 - max( abs( at.x * 2.0 - 1.0 ), abs( at.y * 2.0 - 1.0 ) ) );
		if ( share > 0.0 ) {
			lit += share * 0.25 * ( ${read('+', '+')} + ${read('-', '-')} + ${read('+', '-')} + ${read('-', '+')} );
			left -= share;
		}
		${further && `if ( left > 0.0 ) {${further}}`}`;
}, '');

THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment
  .replace(
    'uniform sampler2D directionalShadowMap',
    `uniform mat4 furtherShadows[ ${MAPS.length - 1} ];
		uniform sampler2DArrayShadow directionalShadowMap`,
  )
  .replace(
    'float getShadow( sampler2D',
    /* glsl */ `
	#if NUM_DIR_LIGHT_SHADOWS > 0
	// Of the light, how much is not shaded at a point, by the first map it is in and, near that one's edge, the next.
	float getShadow( sampler2DArrayShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		vec3 inNear = shadowCoord.xyz;
		vec3 at = vec3( inNear.xy, inNear.z + shadowBias );
		vec2 aside = vec2( ${SPREAD.toFixed(2)} ) / shadowMapSize;
		float lit = 0.0;
		float left = 1.0;
		float share;
		${LOOKED_UP}
		return mix( 1.0, lit + left, shadowIntensity );
	}
	#endif

	float getShadow( sampler2D`,
  );

/**
 * Gives `light`, a directional one, shadow maps of its own that hold depths only, `count` of them, each `size`
 * dots a side: one texture with a layer for each. Returns what each is drawn through, the light's own first.
 */
export function giveDepthShadows(renderer, light, size = SIZE, count = 1) {
  const gl = renderer.getContext();
  const depths = new THREE.DepthTexture(size, size, THREE.UnsignedShortType);
  depths.compareFunction = THREE.LessEqualCompare;
  depths.minFilter = depths.magFilter = THREE.LinearFilter;
  const texture = gl.createTexture();
  renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.DEPTH_COMPONENT16, size, size, count);
  for (const [name, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
    [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL],
  ])
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, name, value);
  // Three.js reads from it as from one it had made and sent itself.
  Object.assign(renderer.properties.get(depths), { __webglInit: true, __webglTexture: texture, __version: 0 });
  const before = renderer.getRenderTarget();
  const maps = Array.from({ length: count }, (_, layer) => {
    const map = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, format: THREE.RedFormat });
    // Three.js always gives it colours to draw in. Taken away, they are neither written nor kept.
    renderer.setRenderTarget(map);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, texture, 0, layer);
    return map;
  });
  renderer.setRenderTarget(before);
  // Three.js would hold on to the colours for as long as it does to the map.
  for (const map of maps) gl.deleteTexture(renderer.properties.get(map.textures[0]).__webglTexture);
  renderer.info.memory.textures -= count;
  renderer.state.unbindTexture();
  for (const map of maps) {
    renderer.properties.remove(map.textures[0]);
    // What the shaders are given to read is the first of its textures.
    map.textures[0] = depths;
  }
  light.shadow.mapSize.set(size, size);
  light.shadow.map = maps[0];
  // Three.js does this when it makes a map of its own.
  light.shadow.camera.updateProjectionMatrix();
  return maps;
}

/** How far below the middle of the shadows' box, in metres, the ground may still catch a shadow. */
const DROP = 120;

const viewProjection = new THREE.Matrix4();
const down = new THREE.Vector3();
const sphere = new THREE.Sphere();

/**
 * Whether the shadow of what lies in `sphere` may be seen: whether the sphere, going `length` metres
 * along `way`, the way the light goes, may come between `planes`, the sides of the camera's view.
 */
export function shadowSeen({ center, radius }, way, length, planes) {
  for (const { normal, constant } of planes) {
    // How far inside this side of the view it starts or ends, whichever is further in.
    const inside = normal.dot(center) + constant + Math.max(0, normal.dot(way) * length);
    if (inside < -radius) return false;
  }
  return true;
}

/** Where each thing stood when it was first drawn into a map that isn't drawn every frame, and how often its parts had been moved: or null once it has been found to move. */
const stood = new WeakMap();

/** How often the many things in a mesh, or the corners of its shape, have been moved. */
function movedParts({ geometry, instanceMatrix, userData }) {
  const position = geometry.attributes.position;
  return (instanceMatrix?.version ?? 0) + (position.data ?? position).version + (userData.joints?.version ?? 0);
}

/** Whether a mesh is one of those the scattered scenery casts its shadows with, which are only ever moved to hold other things that stand still. */
const isScattered = object => object.layers.mask >= 1 << SHADOW_LAYER;

/**
 * False for what has moved since it was first asked about, from then on: a windmill's sails, a crane, the
 * chairs of a lift. And from the start for what is said to be anywhere, or to be moved all the time.
 */
function standsStill(object) {
  if (isScattered(object)) return true;
  const { matrixWorld: now, instanceMatrix, geometry } = object;
  let then = stood.get(object);
  if (then === undefined) {
    const often = [instanceMatrix, geometry.attributes.position].some(one => one?.usage === THREE.DynamicDrawUsage);
    then = often || object.userData.joints ? null : { at: now.clone(), parts: movedParts(object) };
    stood.set(object, then);
  }
  if (!then) return false;
  const still =
    then.parts === movedParts(object) && now.elements.every((value, i) => Math.abs(value - then.at.elements[i]) < 0.01);
  if (!still) stood.set(object, null);
  return still;
}

/** How far round each of the many things in a mesh is, in metres: the largest of them. */
function sizeOfEach(mesh) {
  const { geometry } = mesh;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  return geometry.boundingSphere.radius * scaleOf(mesh);
}

/** How many triangles are drawn for `mesh` if it has the shape `geometry`. */
function trianglesOf(mesh, geometry) {
  const corners = Math.min(geometry.drawRange.count, (geometry.index ?? geometry.attributes.position).count);
  return (corners / 3) * (mesh.isInstancedMesh ? mesh.count : 1);
}

/** How finely the maps' height goes by how low the light is: a low light needs less of it to reach as far along the ground. */
const HEIGHTS = 8;
const UP = new THREE.Vector3(0, 1, 0);
const basis = new THREE.Matrix4();
const wanted = new THREE.Vector3();

/** How far the tip of the shadow of what is TALL lies from where it lay, on level ground, when the light has turned from `from` to `to`: both point to the sun. */
const slidBy = (from, to) =>
  TALL *
  Math.hypot(
    to.x / Math.max(0.05, to.y) - from.x / Math.max(0.05, from.y),
    to.z / Math.max(0.05, to.y) - from.z / Math.max(0.05, from.y),
  );

/** One of the sun's shadow maps: where it lies, and what goes into it. */
class ShadowMap extends THREE.Frustum {
  constructor(sun, plan, level) {
    super();
    Object.assign(this, plan);
    this.sun = sun;
    /** Which of the maps it is, the near one being 0, and the layer that holds what scattered scenery casts into it. */
    this.level = level;
    this.layer = LAYERS[level];
    /** Its middle, and the ways across it, up it and to the sun. It is half as high as `tall` says. */
    this.middle = new THREE.Vector3(Infinity, 0, 0);
    this.x = new THREE.Vector3(1, 0, 0);
    this.y = new THREE.Vector3(0, 1, 0);
    this.z = new THREE.Vector3(0, 0, 1);
    this.tall = plan.half;
    /** By how much that goes up or down at a time. */
    this.notch = level ? plan.half / HEIGHTS : 0;
    /** How many seconds ago it was drawn, and whether it is to be drawn again. */
    this.waited = Infinity;
    this.due = true;
    /** Whether it is being drawn, a share a frame: until it is done it stays where it is. */
    this.drawing = false;
    /** From the world to what is on show of it, on which layer: the last time it was drawn to the end. */
    this.shown = new THREE.Matrix4();
    this.on = level ? -1 : 0;
    /** How many triangles have gone into it since it was last looked at. */
    this.triangles = 0;
    /** What was left out of it as it wasn't on the graphics card yet (see sending.js). */
    this.missing = [];
    this.camera = new THREE.OrthographicCamera(-plan.half, plan.half, plan.half, -plan.half, 1, plan.deep);
    this.matrix = new THREE.Matrix4();
    /** The sides of the camera's view, for the near map, which holds only what may be seen to cast a shadow. */
    this.view = level ? null : new THREE.Frustum();
    this.mayShade = this.mayShade.bind(this);
  }

  /** How many metres across one dot of it is. */
  get dot() {
    return (this.half * 2) / SIZE;
  }

  /**
   * Moves the map to have (x, y, z) in its middle, by whole dots of its own, so that everything keeps
   * its place on the grid of dots; and turns it to the light. One that isn't drawn every frame stays
   * where it is until its middle has got far enough away or the sun has turned enough.
   */
  follow(at, x, y, z) {
    const { middle, step } = this;
    wanted.subVectors(at, middle);
    const gone = Math.max(Math.abs(wanted.dot(this.x)), Math.abs(wanted.dot(this.y)));
    if (this.drawing && gone <= this.half) return;
    const far = !(gone <= step);
    if (!far && this.level && slidBy(this.z, z) < this.slide) return;
    // Taken somewhere else, there is nothing in it of where the car now is.
    if (gone > this.half) this.waited = Infinity;
    this.x.copy(x);
    this.y.copy(y);
    this.z.copy(z);
    const { half, level } = this;
    this.tall = level ? half * Math.min(1, Math.ceil(z.y * HEIGHTS + 0.5) / HEIGHTS) : half;
    if (!Number.isFinite(middle.x)) middle.copy(at);
    else if (far) {
      const [across, up] = [(half * 2) / SIZE, (this.tall * 2) / SIZE];
      middle
        .addScaledVector(x, Math.round(wanted.dot(x) / across) * across)
        .addScaledVector(y, Math.round(wanted.dot(y) / up) * up)
        .addScaledVector(z, wanted.dot(z));
    }
    this.due = true;
  }

  /** Has the map looked at from the sun's side, as three.js asks its shadows to be; the matrix is from the world to the map, 0 to 1 each way. */
  look() {
    const { camera, middle, x, y, z, tall } = this;
    camera.top = tall;
    camera.bottom = -tall;
    camera.updateProjectionMatrix();
    camera.position.copy(middle).addScaledVector(z, this.back);
    camera.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z));
    camera.updateMatrixWorld();
    this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.setFromProjectionMatrix(this.matrix, camera.coordinateSystem);
    this.matrix.premultiply(HALVED);
    this.triangles = 0;
  }

  /** Whether it is to be drawn again: not at once after the last time, unless there is nothing in it yet. */
  wanting() {
    if (this.waited < this.rest) return false;
    return this.due || this.waited >= EVERY || this.missing.some(object => !awaitsSending(object));
  }

  /** Called with the camera the picture is seen from before the shadows are drawn. */
  lookFrom(camera) {
    viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.view.setFromProjectionMatrix(viewProjection, camera.coordinateSystem, camera.reversedDepth);
  }

  /**
   * As three.js asks it whether to draw a thing into the map. The near one takes only those whose shadow
   * may fall into the picture: the map reaches as far behind the camera and to its sides as ahead, and
   * most of what is in it needn't be drawn. The others last for many frames, whichever way the camera
   * turns meanwhile, so they take all but what is too small to make out in them; and what isn't on the
   * graphics card yet, or drawing one map would send a whole town there in one frame.
   */
  intersectsObject(object) {
    if (!super.intersectsObject(object)) return false;
    const { geometry } = object;
    sphere.copy(object.boundingSphere ?? geometry.boundingSphere).applyMatrix4(object.matrixWorld);
    if (!this.view) {
      if (!(sphere.radius > this.least) || !standsStill(object)) return false;
      // Of many things in one mesh it is each of them that must be large enough.
      if (object.isInstancedMesh && !isScattered(object) && !(sizeOfEach(object) > this.least)) return false;
      if (!awaitsSending(object)) return true;
      this.missing.push(object);
      return false;
    }
    if (!this.shades(sphere)) return false;
    const triangles = (isScattered(object) ? null : drawBlocks(object, this.mayShade)) ?? trianglesOf(object, geometry);
    this.triangles += triangles;
    return triangles > 0;
  }

  /** Whether what lies in `round` may throw a shadow into the picture. */
  shades(round) {
    down.copy(this.z).negate();
    const length = (round.center.y + round.radius - this.middle.y + DROP) / Math.max(0.05, this.z.y);
    return shadowSeen(round, down, length, this.view.planes);
  }

  /** The same, and lies in the map. */
  mayShade(round) {
    return this.intersectsSphere(round) && this.shades(round);
  }
}

/** From -1 to 1 each way to 0 to 1. */
const HALVED = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

/**
 * Where the shadow maps of `sun` lie: `maps`, the near one first, which `follow(ahead, dt)` moves along
 * with what the sun shines on, its target. They lie a little way on from it the way the camera looks,
 * `ahead`, and come round to it within a moment when the camera turns.
 */
export function createShadowMaps(sun) {
  const maps = MAPS.map((plan, level) => new ShadowMap(sun, plan, level));
  const [x, y, z] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const way = new THREE.Vector3();
  const last = new THREE.Vector3(Infinity, 0, 0);
  const at = new THREE.Vector3();
  return {
    maps,
    /** How many layers they are kept on: one of them to spare, to draw on. */
    layers: maps.length + 1,
    /** Makes ready what they are drawn with, a little at a time, for `budget` milliseconds or a slice at least. */
    goOn: makePlainer,
    /** Whether what lies in `round` has been drawn into any of them: one that is only half drawn may be without it yet. */
    haveDrawn: round => maps.some(map => map.on >= 0 && !map.drawing && map.intersectsSphere(round)),
    /** Has the maps that aren't drawn every frame drawn again, as something new is there to cast a shadow. */
    renew() {
      for (const map of maps) map.due = true;
    },
    follow(ahead, dt = Infinity) {
      const target = sun.target.position;
      basis.lookAt(sun.position, target, UP).extractBasis(x, y, z);
      const level = Math.hypot(ahead.x, ahead.z) || 1;
      at.set(ahead.x / level, 0, ahead.z / level);
      // Taken somewhere else, the camera looks where it looks at once.
      way.lerp(at, last.distanceTo(target) < 30 ? 1 - Math.exp(-dt / COMING_ROUND) : 1);
      last.copy(target);
      for (const map of maps) map.waited += dt;
      for (const map of maps) map.follow(at.copy(target).addScaledVector(way, map.ahead), x, y, z);
    },
  };
}

/**
 * The material of a shape that only casts a shadow: a vehicle's far shape, standing in for the
 * whole of it in the shadow map. It writes neither colour nor depth, and where castShadows has
 * been called it is left out of the picture altogether and drawn into the shadow map alone.
 */
export const shadowOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

const further = new THREE.Matrix4();
const fromNear = new THREE.Matrix4();
const NONE = [];
const nothing = () => {};
/** As three.js asks about what is known to go into the map. */
const EVERYTHING = { intersectsObject: () => true };

/**
 * Has the shadows of `sun` drawn into `shadows`, its maps (see createShadowMaps), through `targets`, one for
 * each of their layers (see giveDepthShadows): into the near one every frame what may throw a shadow into the view,
 * and with it what only casts a shadow: the scattered scenery's shadow shapes, which the camera
 * doesn't otherwise see, and whatever is made of shadowOnly. The others are drawn when they are due, one after the other and
 * each a share a frame, with what stands still among `standing(map)`, a list of what there is to look
 * through, and in it what is only left out of the picture, `unseen()`, as it is lost in the haze or
 * behind a hill that the camera may have passed by the time the map is drawn again.
 */
export function castShadows(renderer, sun, shadows, targets, standing, unseen = () => NONE) {
  const { shadowMap } = renderer;
  const { maps } = shadows;
  const [near] = maps;
  /** The layer that nothing on show is on. */
  let spare = maps.length;
  // Three.js works through lights, so each of the others has one of its own, which lights nothing.
  const lights = maps.map((map, k) => {
    const light = k ? new THREE.DirectionalLight() : sun;
    const { shadow } = light;
    if (k) {
      Object.assign(shadow, { map: targets[spare], normalBias: 0, bias: 0 });
      shadow.mapSize.copy(sun.shadow.mapSize);
    } else shadow.bias = -map.bias / map.deep;
    shadow.camera = map.camera;
    shadow._frustum = k ? EVERYTHING : map;
    shadow.matrix = map.matrix;
    shadow.updateMatrices = k ? nothing : () => map.look();
    return light;
  });
  const still = new THREE.Object3D();
  const share = (still.children = []);
  /** What each thing in the share is like when it isn't being drawn into a map: { geometry, children, visible }. */
  const own = [];
  /** The map being drawn, or null; all that goes into it, and how much of that has; what it was found in; and whether there was nothing in it before. */
  let drawing = null;
  const queue = [];
  let gone = 0;
  let roots = NONE;
  let empty = false;

  /** Adds to the queue what is to be drawn into the map of what stands still under `object`. */
  function gather(object, camera) {
    if (!object.visible) return;
    // Three.js would draw what it is told never to ask about whatever it is: all of that moves about.
    const casts = object.isMesh && object.castShadow && object.frustumCulled && object.material.visible !== false;
    if (casts && object.layers.test(camera.layers) && drawing.intersectsObject(object)) queue.push(object);
    for (const child of object.children) gather(child, camera);
  }

  /** Starts on `map`. */
  function begin(map, camera) {
    drawing = map;
    empty = map.waited === Infinity;
    Object.assign(map, { drawing: true, waited: 0, due: false });
    map.missing.length = queue.length = gone = 0;
    map.look();
    roots = standing(map);
    const hidden = unseen();
    for (const object of hidden) object.visible = true;
    try {
      for (const root of roots) gather(root, camera);
    } finally {
      for (const object of hidden) object.visible = false;
    }
  }

  /** Lets go of what was being drawn. */
  function stop() {
    if (drawing) drawing.drawing = false;
    drawing = null;
    queue.length = 0;
    roots = NONE;
  }

  /** Draws the next share of the map being drawn, of about `most` triangles, and puts it on show if that is all of it. */
  function goOn(most, camera) {
    const { shadow } = lights[drawing.level];
    const first = gone === 0;
    let triangles = 0;
    while (gone < queue.length) {
      const object = queue[gone];
      const { geometry, children, visible } = object;
      const shape = isScattered(object) ? geometry : plainerShape(object, drawing.dot);
      const more = trianglesOf(object, shape);
      if (share.length && triangles + more > most) break;
      triangles += more;
      const at = (own[share.length] ??= {});
      at.geometry = geometry;
      at.children = children;
      at.visible = visible;
      object.geometry = shape;
      object.children = NONE;
      object.visible = true;
      share.push(object);
      gone++;
    }
    drawing.triangles = triangles;
    castingInto(drawing.dot);
    shadow.map = targets[spare];
    // What went into it before stays.
    const { clear } = renderer;
    if (!first) renderer.clear = nothing;
    try {
      draw.call(shadowMap, [lights[drawing.level]], still, camera);
    } finally {
      renderer.clear = clear;
      share.forEach((object, k) => {
        Object.assign(object, own[k]);
        own[k].geometry = own[k].children = null;
      });
      share.length = 0;
    }
    if (gone < queue.length) return;
    [drawing.on, spare] = [spare, drawing.on < 0 ? targets.findIndex((_, k) => isFree(k)) : drawing.on];
    drawing.shown.copy(drawing.matrix);
    stop();
  }
  /** Whether nothing on show, nor what has just been drawn, is on layer `k`. */
  const isFree = k => k !== spare && maps.every(map => map.on !== k);

  const draw = shadowMap.render;
  // Three.js lists what goes into the picture before it draws the shadows, and asks the material both times.
  shadowOnly.visible = false;
  shadowMap.render = function (casting, scene, camera) {
    if (!casting.includes(sun)) return draw.call(this, casting, scene, camera);
    near.lookFrom(camera);
    // Three.js draws into the shadow map only what the camera of the picture is shown.
    const shown = camera.layers.mask;
    try {
      camera.layers.enable(near.layer);
      shadowOnly.visible = true;
      castingInto(near.dot);
      draw.call(this, casting, scene, camera);
      shadowOnly.visible = false;
      drawWhole();
      // Begun again if the car has been taken somewhere else, or something in it has been let go of.
      if (drawing && (drawing.waited === Infinity || !isStanding(standing(drawing)))) {
        drawing.due = true;
        stop();
      }
      // Of those that are due, the one that has waited longest: first any that has nothing in it of where the car now is.
      let next = drawing;
      if (!next)
        for (let k = 1; k < maps.length; k++)
          if (maps[k].wanting() && !(next?.waited >= maps[k].waited)) next = maps[k];
      if (next) {
        camera.layers.mask = shown;
        camera.layers.enable(next.layer);
        if (!drawing) begin(next, camera);
        const room = MOST - near.triangles;
        goOn(Math.max(LEAST_SHARE, empty ? room : Math.min(SHARE, room)), camera);
      }
    } finally {
      drawWhole();
      camera.layers.mask = shown;
      shadowOnly.visible = false;
    }
    fromNear.copy(near.matrix).invert();
    for (let k = 1; k < maps.length; k++) {
      const { on, shown: matrix, bias, deep } = maps[k];
      if (on < 0) continue;
      further.multiplyMatrices(matrix, fromNear);
      further.elements[14] -= bias / deep;
      further.elements[3] = on;
      further.toArray(FURTHER, (k - 1) * 16);
    }
  };
  /** Whether all that the map being drawn was found in is still there, among `now`. */
  const isStanding = now => roots.every(root => now.includes(root));
}
