// The people: one kind of person for the whole game, modelled in Blender (models/man.py and its
// like, see models/kit/people/) and dressed, coloured and posed here. A body's file holds
// everything it can wear as nodes, painted white, and the head with its hair and hats is one more
// file all bodies share; a look says which are worn and in what colours, and a pose how each of
// the twelve joints is turned. Every helper that makes a person (person() in landmarks/footfolk.js,
// personGeometries() in landmarks/rockcamp.js and the others) goes through here.
//
// A person stands on y = 0 and faces +Z, their left hand towards +X. A joint's turns are those of
// landmarks/rig.js: `ry` about the vertical first, then `rx`, the lean (less than nothing swings
// a hanging limb forward), then `rz`, the roll (more than nothing lifts the left arm out sideways,
// less the right one).
import * as THREE from 'three';
import { PartsBuilder } from './build.js';
import { farFrom } from './farshapes.js';
import { model } from './models.js';

/**
 * The skin tones and hair colours people are given where the call does not say. The darkest skin is
 * no darker than keeps its eyes under a roof, where the light is a fifth of the sun's.
 */
export const SKINS = ['#f0c8a2', '#e0ad84', '#cc976c', '#b57f58', '#9f6b47'];
export const HAIRS = ['#2c2521', '#4c3627', '#7b5634', '#b58b52', '#a4542e', '#9c9993'];

/** The bodies there are. */
export const BUILDS = ['man', 'woman', 'youngster'];

/** What can be worn on the head: each a node of the shared file, `miner` being a hard hat with a lamp. */
export const HEADGEAR = ['straw', 'cap', 'beanie', 'hardhat', 'climbing', 'fire', 'officer', 'miner'];

/**
 * How far a person's far shape is from them at the most, in metres, whatever they wear and however they stand
 * (see "The far shape of a building" in models/README.md; tests/people.test.js holds them to it), and from how far
 * off they are drawn as that, by the same rule as a building.
 */
export const APART = 0.155;
export const FAR = farFrom(APART);

const SIDES = ['l', 'r'];
/** The file of heads is modelled facing -Z, as every model is: turned half round, it faces +Z. */
const TURNED = new THREE.Matrix4().makeRotationY(Math.PI);
const BRIM = new THREE.Matrix4().makeScale(1.7, 1, 1.7);

/** A number from 0 up to but not 1 out of a piece of text, the same every time. */
function chance(text, salt = '') {
  let hash = 2166136261;
  for (const letter of `${salt}${text}`) hash = Math.imul(hash ^ letter.codePointAt(0), 16777619);
  return ((hash >>> 0) % 9973) / 9973;
}

/**
 * A look in full, from as much of one as is given:
 *
 *   build      'man', 'woman' or 'youngster'
 *   skin, hair colours; where they are left out, one of SKINS and HAIRS by the top's colour
 *   hairstyle  'short', 'long', 'bun' or 'bald'; beard: true for a beard
 *   top        the colour of the shirt, or of the jacket with jacket: true; sleeves: 'short' bares the forearms
 *   bottom     the colour of the trousers, or of the skirt with skirt: true; shorts: true bares the shins
 *   legs       the colour of bare legs under a skirt or shorts, if not the skin's (tights, long socks)
 *   shoes, gloves   colours; hands are bare without gloves
 *   hat        one of HEADGEAR, or null for a bare head, in hatColour
 *   vest, apron, braces, rucksack   each a colour, worn where it is given; a vest is a hi-vis one
 *   waistcoat  a colour: the same vest without its bands, over a shirt
 *   bands      true for the bands of someone who has to be seen, round the jacket, the sleeves and the legs
 *   belt       true for a belt over the jacket
 *   boots      a colour: boots to the knee, over the trousers
 *   goggles    true for goggles pushed up on a woolly hat or a climbing helmet
 */
export function lookOf(given = {}) {
  const top = given.top ?? '#5b7fa3';
  const bottom = given.bottom ?? '#38465a';
  // By the top's colour alone, so that an arm made apart in the same jacket has the same hand.
  const key = top;
  const build = BUILDS.includes(given.build) ? given.build : 'man';
  const styles = { man: ['short', 'short', 'bald'], woman: ['long', 'bun', 'short'], youngster: ['short', 'long'] }[
    build
  ];
  const hairstyle = given.hairstyle ?? styles[Math.floor(chance(key, 'style') * styles.length)];
  return {
    build,
    skin: given.skin ?? SKINS[Math.floor(chance(key, 'skin') * SKINS.length)],
    // The last of them is grey, which a child's is not.
    hair: given.hair ?? HAIRS[Math.floor(chance(key, 'hair') * (HAIRS.length - (build === 'youngster' ? 1 : 0)))],
    hairstyle,
    beard: given.beard ?? (build === 'man' && hairstyle === 'bald'),
    top,
    jacket: given.jacket ?? false,
    sleeves: given.sleeves ?? 'long',
    bottom,
    skirt: given.skirt ?? false,
    shorts: given.shorts ?? false,
    legs: given.legs ?? null,
    shoes: given.shoes ?? '#3a2e26',
    gloves: given.gloves ?? null,
    hat: HEADGEAR.includes(given.hat) ? given.hat : null,
    hatColour: given.hatColour ?? '#6b4f35',
    vest: given.vest ?? null,
    apron: given.apron ?? null,
    braces: given.braces ?? null,
    rucksack: given.rucksack ?? null,
    waistcoat: given.waistcoat ?? null,
    bands: given.bands ?? false,
    belt: given.belt ?? false,
    boots: given.boots ?? null,
    goggles: given.goggles ?? false,
  };
}

/** Whether a colour is straw's: a light, warm yellow. */
function strawColoured(colour) {
  const hsl = new THREE.Color(colour).getHSL({}, THREE.SRGBColorSpace);
  return hsl.h > 0.09 && hsl.h < 0.17 && hsl.s > 0.3 && hsl.l > 0.42;
}

/**
 * What the people of a trade wear over and above their colours, by which each is known from across
 * a yard: a look given with `role` starts from its row.
 */
export const ROLES = {
  /** A hard hat with a lamp, bands on the overalls, gloves and boots. */
  miner: { hat: 'miner', bands: true, gloves: '#5a4a3a', boots: '#2e2a26' },
  /** The helmet with its long brim behind, bands round the coat and the sleeves, a belt, gloves and boots. */
  firefighter: { hat: 'fire', bands: true, belt: true, gloves: '#3a3632', boots: '#26231f' },
  /** A peaked cap, a belt over the tunic and black shoes. */
  police: { hat: 'officer', belt: true, shoes: '#1d1b1a' },
  /** Bare-headed, with the bands of someone who works at the roadside. */
  paramedic: { hat: null, bands: true, shoes: '#1d1b1a' },
  /** A tunic with short sleeves and trousers of one colour, white shoes, the hair up. */
  nurse: { hat: null, jacket: false, sleeves: 'short', shoes: '#eeeae2', build: 'woman', hairstyle: 'bun' },
  /** The same tunic, on someone who pushes the beds and the chairs. */
  porter: { hat: null, jacket: false, sleeves: 'short', shoes: '#eeeae2' },
  /** A hard hat, a hi-vis vest over a shirt (the call says `vest`), gloves and boots. */
  builder: { hat: 'hardhat', jacket: false, gloves: '#b9a888', boots: '#4a3a2a' },
  /** A woolly hat with goggles pushed up on it, a padded jacket, gloves and ski boots. */
  skier: { hat: 'beanie', goggles: true, gloves: '#2b2d33', boots: '#2b2d33' },
  /** A climbing helmet and bare forearms. */
  climber: { hat: 'climbing', jacket: false, sleeves: 'short', shoes: '#4a4038' },
  /** A flat cap, a waistcoat over shirtsleeves (the call says `waistcoat`) and boots. */
  shepherd: { hat: 'cap', jacket: false, boots: '#3a3027' },
  /** A hat with a brim against the glare off the water, a waistcoat of pockets and waders. */
  angler: { hat: 'straw', jacket: false, boots: '#3f4a3a' },
  /** A flat cap, braces over shirtsleeves and gloves for the hot handles. */
  driver: { hat: 'cap', jacket: false, braces: '#3a3632', gloves: '#5a4a3a' },
};

/**
 * The look that a call in the helpers' words asks for. `jacket`, `trousers` and `hat` are the
 * three colours such a call gives; to them it may add:
 *
 *   role       one of ROLES, for what the trade wears
 *   build      'woman' or 'youngster', where it is not a man
 *   headgear   one of HEADGEAR, or 'none' for a bare head; without it and without a role, a hat
 *              the colour of straw is a straw hat and any other is `otherwise.hat` (a flat cap,
 *              unless that is given)
 *   shirt      true for shirtsleeves in the jacket's colour, in place of a jacket
 *
 * and anything lookOf takes but `jacket` and `hat`: skin, hair, hairstyle, beard, sleeves, skirt,
 * shorts, legs, shoes, gloves, vest, apron, braces, rucksack and the rest. `otherwise` is what
 * goes for every person the helper makes, where neither the call nor its role says.
 */
export function lookFrom({ jacket, trousers, hat, headgear, shirt, role, ...more } = {}, otherwise = {}) {
  const trade = ROLES[role] ?? {};
  const kind =
    headgear ?? ('hat' in trade ? trade.hat : hat && strawColoured(hat) ? 'straw' : (otherwise.hat ?? 'cap'));
  const said = { top: jacket, bottom: trousers, hatColour: hat, jacket: shirt === undefined ? undefined : !shirt };
  for (const key of Object.keys(said)) if (said[key] === undefined) delete said[key];
  return lookOf({ jacket: true, ...otherwise, ...trade, ...said, ...more, hat: kind === 'none' ? null : kind });
}

const kits = new Map();

/**
 * What the files hold of one build, or null where they have not come: its joints, each with the
 * joint it hangs from and where it is in that one, parents first; and its measures, in metres.
 */
function kitOf(build) {
  // The models are asked for each time, whatever is remembered: which pack they come in goes by who asks for them.
  const body = model(build);
  const heads = model('headwear');
  const known = kits.get(build);
  if (known && known.body === body && known.heads === heads) return known;
  let kit = null;
  if (body && heads) {
    const joints = new Map();
    for (const node of body.points) {
      if (node.name === 'crown' || node.name.startsWith('hand.')) continue;
      const { x, y, z } = node.position;
      joints.set(node.name, { parent: node.parent?.name ?? null, at: new THREE.Vector3(-x, y, -z) });
    }
    const up = name => body.node(name).modelPosition.y;
    const hand = body.node('hand.l').position;
    kit = {
      build,
      body,
      heads,
      joints,
      /** How much larger or smaller than the file's the head is on this body. */
      head: (up('crown') - up('head')) / (heads.node('crown').modelPosition.y - heads.node('head').modelPosition.y),
      measures: {
        height: up('crown'),
        hip: up('body'),
        knee: up('shin.l'),
        ankle: up('foot.l'),
        shoulder: up('arm.l'),
        elbow: up('forearm.l'),
        neck: up('head'),
        /** Half the width across the hips and across the shoulders, joint to joint. */
        hips: Math.abs(body.node('leg.l').modelPosition.x),
        shoulders: Math.abs(body.node('arm.l').modelPosition.x),
        /** The middle of a hand, in its forearm's frame. */
        hand: [-hand.x, hand.y, -hand.z],
      },
    };
  }
  kits.set(build, kit);
  return kit;
}

/** The measures of a build (see kitOf), or null where its file has not come. */
export const measuresOf = build => kitOf(build)?.measures ?? null;

/**
 * What a look wears: [the joint it moves with, its node, the colour it is painted or null for
 * its own, whether it is on the head]. `seated` is for someone sitting, whose skirt lies over the lap.
 */
function worn(kit, look, seated = false) {
  const { body, heads } = kit;
  const list = [];
  const wear = (joint, name, colour = null) => {
    const node = body.node(name);
    if (node) list.push([joint, node, colour, false]);
  };
  const onHead = (name, colour = null) => {
    const node = heads.node(name);
    if (node) list.push(['head', node, colour, true]);
  };
  const bare = look.legs ?? look.skin;
  // A jacket or a vest covers the shirt's trunk, and a jacket the braces: only its sleeves are seen.
  if (look.jacket) wear('body', 'jacket.top', look.top);
  else if (!look.vest && !look.waistcoat) wear('body', 'shirt.top', look.top);
  wear('body', look.skirt ? (seated ? 'lapskirt.bottom' : 'skirt.bottom') : 'trousers.bottom', look.bottom);
  wear('body', 'body.skin', look.skin);
  if (look.braces && !look.jacket) wear('body', 'braces.dyed', look.braces);
  if (look.vest) {
    wear('body', 'vest.dyed', look.vest);
    wear('body', 'vest');
  } else if (look.waistcoat) wear('body', 'vest.dyed', look.waistcoat);
  if (look.jacket && look.bands) wear('body', 'bands');
  if (look.jacket && look.belt) wear('body', 'belt');
  // An apron hangs to the thigh: on someone sitting it would hang through the seat.
  if (look.apron && !seated) wear('body', 'apron.dyed', look.apron);
  if (look.rucksack) {
    wear('body', 'rucksack.dyed', look.rucksack);
    wear('body', 'rucksack');
  }
  for (const side of SIDES) {
    wear(`arm.${side}`, `arm.${side}.top`, look.top);
    wear(`forearm.${side}`, `forearm.${side}.top`, look.sleeves === 'short' ? look.skin : look.top);
    wear(`forearm.${side}`, `forearm.${side}.skin`, look.gloves ?? look.skin);
    // A skirt reaches the knee: under it the thighs are left out, so that no stride pokes one through it.
    if (!look.skirt || seated) wear(`leg.${side}`, `leg.${side}.bottom`, look.skirt ? bare : look.bottom);
    wear(`shin.${side}`, `shin.${side}.bottom`, look.boots ?? (look.skirt || look.shorts ? bare : look.bottom));
    wear(`foot.${side}`, `foot.${side}.shoe`, look.boots ?? look.shoes);
    if (look.bands) {
      wear(`forearm.${side}`, `forearm.${side}.band`);
      if (!look.boots && !look.skirt && !look.shorts) wear(`shin.${side}`, `shin.${side}.band`);
    }
  }
  onHead('head');
  onHead('head.skin', look.skin);
  if (look.hairstyle !== 'bald') onHead(`${look.hairstyle}.hair`, look.hair);
  if (look.beard) onHead('beard.hair', look.hair);
  if (look.hat) {
    const hat = look.hat === 'miner' ? 'hardhat' : look.hat;
    onHead(`${hat}.dyed`, look.hatColour);
    onHead(hat);
    if (look.hat === 'miner') onHead('lamp');
    if (look.goggles && (hat === 'beanie' || hat === 'climbing')) onHead('goggles');
  }
  return list;
}

const euler = new THREE.Euler(0, 0, 0, 'YXZ');
const quaternion = new THREE.Quaternion();
const twisted = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const spot = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);
const local = new THREE.Matrix4();
const corner = new THREE.Vector3();

/** Where each joint of `kit` is when turned as `pose` says ({ joint: { rx, ry, rz, twist, x, y, z } }), from `root` on, which then stays at the origin. */
function jointMatrices(kit, pose, root = null) {
  const placed = new Map();
  for (const [name, joint] of kit.joints) {
    const turn = pose[name] ?? {};
    quaternion.setFromEuler(euler.set(turn.rx ?? 0, turn.ry ?? 0, turn.rz ?? 0));
    // A twist is about the limb's own length, whichever way the other turns have left it pointing.
    if (turn.twist) quaternion.multiply(twisted.setFromAxisAngle(UP, turn.twist));
    if (name === root) {
      placed.set(name, new THREE.Matrix4().makeRotationFromQuaternion(quaternion));
      continue;
    }
    const parent = placed.get(joint.parent);
    // Below `root`, only what hangs from it is wanted.
    if (root ? !parent : joint.parent && !parent) continue;
    spot.copy(joint.at);
    spot.set(spot.x + (turn.x ?? 0), spot.y + (turn.y ?? 0), spot.z + (turn.z ?? 0));
    local.compose(spot, quaternion, ONE);
    placed.set(name, parent ? new THREE.Matrix4().multiplyMatrices(parent, local) : local.clone());
  }
  return placed;
}

/** The parts a look wears on the joints in `placed`, each where its joint is, in one builder. */
function dress(kit, look, placed, seated = false, parts = new PartsBuilder()) {
  if (!parts) parts = new PartsBuilder();
  const sized = new THREE.Matrix4().makeScale(kit.head, kit.head, kit.head).multiply(TURNED);
  for (const [joint, node, colour, onHead] of worn(kit, look, seated)) {
    const at = placed.get(joint);
    if (!at) continue;
    // A node hangs from its joint as the file has it; a hat from the head's own node.
    const own = onHead ? (node.parent ? node.matrix : new THREE.Matrix4()) : node.matrix;
    parts.add(
      node.geometry,
      colour,
      at
        .clone()
        .multiply(onHead ? sized : TURNED)
        .multiply(own),
    );
  }
  return parts;
}

/** A pose as given, or as it works out for a build's measures. */
const poseFor = (kit, pose) => (typeof pose === 'function' ? pose(kit.measures) : (pose ?? {}));

/**
 * A person as one builder (see build.js), standing on y = 0 and facing +Z: what `look` wears
 * (see lookOf), turned as `pose` says, a pose being { joint: { rx, ry, rz, twist } } for the joints
 * `body`, `head`, `arm.l`, `forearm.l`, `leg.l`, `shin.l`, `foot.l` and the same on the right, or one
 * of POSES; with `seated: true` in it, a skirt lies over the lap. `without` names joints left out with all that hangs from them, for a limb drawn
 * apart. The lower shoe stands on the ground unless `grounded` is false, when the hips are where
 * the pose puts them. `parts` is a builder to add the person to, in place of a new one. Null
 * where the models have not come.
 */
export function figure(given, pose = POSES.ease, { without = [], grounded = true, parts = null } = {}) {
  const look = lookOf(given);
  const kit = kitOf(look.build);
  if (!kit) return null;
  const turns = poseFor(kit, pose);
  return dress(kit, look, standing(kit, turns, without, grounded), turns.seated === true, parts);
}

/** Where the joints of `kit` are in a person turned as `turns` says, the lower shoe on the ground if `grounded`. */
function standing(kit, turns, without = [], grounded = true) {
  const placed = jointMatrices(kit, turns);
  const gone = name => name && (without.includes(name) || gone(kit.joints.get(name).parent));
  for (const name of [...placed.keys()]) if (gone(name)) placed.delete(name);
  if (!grounded) return placed;
  let lowest = Infinity;
  for (const side of SIDES) {
    const node = kit.body.node(`foot.${side}.shoe`);
    const at = placed.get(`foot.${side}`);
    if (!at) continue;
    const corners = node.geometry.attributes.position;
    const whole = at.clone().multiply(TURNED).multiply(node.matrix);
    for (let i = 0; i < corners.count; i++) {
      lowest = Math.min(lowest, corner.fromBufferAttribute(corners, i).applyMatrix4(whole).y);
    }
  }
  if (Number.isFinite(lowest)) {
    const lift = new THREE.Matrix4().makeTranslation(0, -lowest, 0);
    for (const at of placed.values()) at.premultiply(lift);
  }
  return placed;
}

/**
 * Where the hands of the person `figure` makes of the same look and pose are: `l` and `r`, each
 * the matrix of the forearm it is on moved to the middle of the hand, so that what is held can be
 * put there and turns with the hand. The left hand is the one towards +X. Null where the models have not come.
 */
export function handsOf(given, pose = POSES.ease, { grounded = true } = {}) {
  const look = lookOf(given);
  const kit = kitOf(look.build);
  if (!kit) return null;
  const placed = standing(kit, poseFor(kit, pose), [], grounded);
  const [x, y, z] = kit.measures.hand;
  const palm = new THREE.Matrix4().makeTranslation(x, y, z);
  return { l: placed.get('forearm.l').clone().multiply(palm), r: placed.get('forearm.r').clone().multiply(palm) };
}

/** The crown of a flat cap is this much darker than its band, which is all that is seen of it from above (see flat_cap in heads.py). */
const CAP_CROWN = new THREE.Color('#c9c9c9');
const HEAD_AFAR = new Set(['skin', 'hair', 'longhair', 'hat']);
/** The joint each block of the far shape turns with: `far.shin.l` with the left knee, and so on. */
const farJoint = name => {
  const own = name.slice('far.'.length);
  return HEAD_AFAR.has(own) ? 'head' : own.includes('.') ? own : 'body';
};

/**
 * What of the far shape a look is drawn with: [the joint it moves with, its node, its colour], each
 * block in the colour that covers the most of what it stands for.
 */
function wornAfar(kit, look, seated = false) {
  const bare = look.legs ?? look.skin;
  const colours = {
    'far.top': look.vest ?? look.waistcoat ?? look.top,
    // A jacket comes down over the hips. A skirt has a block of its own but on someone sitting, whose lap it covers.
    'far.seat': look.jacket
      ? (look.vest ?? look.waistcoat ?? look.top)
      : look.vest || look.waistcoat
        ? (look.vest ?? look.waistcoat)
        : look.skirt && !seated
          ? null
          : look.bottom,
    'far.skirt': look.skirt && !seated ? look.bottom : null,
    'far.apron': seated ? null : look.apron,
    'far.sack': look.rucksack,
    'far.skin': look.skin,
    'far.hair':
      look.hairstyle === 'bald' ? (look.hat ? null : look.skin) : look.hairstyle === 'long' ? null : look.hair,
    'far.longhair': look.hairstyle === 'long' ? look.hair : null,
    'far.hat':
      look.hat === 'cap' ? new THREE.Color(look.hatColour).multiply(CAP_CROWN) : look.hat ? look.hatColour : null,
    'far.arm': look.top,
    'far.forearm': look.sleeves === 'short' ? look.skin : look.top,
    'far.leg': look.skirt && !seated ? null : look.bottom,
    'far.shin': look.boots ?? (look.skirt || look.shorts ? bare : look.bottom),
    'far.foot': look.boots ?? look.shoes,
  };
  return kit.body.far
    .map(node => [farJoint(node.name), node, colours[node.name.replace(/\.[lr]$/, '')] ?? null])
    .filter(([, , colour]) => colour);
}

/** As `dress` does for what a look wears, for the far shape: the blocks on the joints in `placed`, in one builder. */
function dressAfar(kit, look, placed, seated = false, parts = null) {
  const made = parts ?? new PartsBuilder();
  for (const [joint, node, colour] of wornAfar(kit, look, seated)) {
    const at = placed.get(joint)?.clone();
    if (!at) continue;
    // A hat with a brim is that much wider.
    if (node.name === 'far.hat' && look.hat === 'straw') at.multiply(BRIM);
    // Each block is round its own joint in the file.
    made.add(node.geometry, colour, at.multiply(TURNED));
  }
  return made;
}

/**
 * The same person from far away, as one builder: the file's far shape, a few plain blocks for the
 * trunk, the hips, the head and its hair or hat and the two halves of each arm and leg, with a
 * skirt, an apron and a rucksack for whoever wears one, 232 triangles and up to 272 in all, in the
 * look's colours and turned as `pose` says. What it is given is what `figure` is. Null where the models
 * have not come.
 */
export function farFigure(given, pose = POSES.ease, { without = [], grounded = true, parts = null } = {}) {
  const look = lookOf(given);
  const kit = kitOf(look.build);
  if (!kit) return null;
  const turns = poseFor(kit, pose);
  return dressAfar(kit, look, standing(kit, turns, without, grounded), turns.seated === true, parts);
}

/**
 * Adds the person that `figure` makes of the same to `parts`, with their far shape, for the mesh made of
 * `parts` to draw from FAR on (see addNearAndFar in build.js); `at` is a matrix that sets them down, or nothing
 * for where they stand. Returns `parts`, or null where the models have not come.
 */
export function bothShapes(parts, given, pose = POSES.ease, { at = null, ...how } = {}) {
  const near = figure(given, pose, how)?.geometry();
  if (!near) return null;
  const far = farFigure(given, pose, how).geometry();
  near.computeBoundingBox();
  const middle = near.boundingBox.getCenter(new THREE.Vector3());
  const times = at ? at.getMaxScaleOnAxis() : 1;
  const where = at ?? new THREE.Matrix4();
  const { x, y, z } = middle.applyMatrix4(where);
  return parts.addNearAndFar([[near, null, where]], [[far, null, where]], {
    x,
    y,
    z,
    apart: APART * times,
    outline: APART * times,
  });
}

/**
 * One limb of a person round its own joint, which is at the origin, as a builder: `arm.l` with its
 * forearm and hand, `leg.r` with its shin and shoe, `head`, or `body` for the trunk alone.
 */
export function limb(given, joint, pose = {}, parts = null) {
  const look = lookOf(given);
  const kit = kitOf(look.build);
  if (!kit) return null;
  const all = poseFor(kit, pose);
  if (joint !== 'body') return dress(kit, look, jointMatrices(kit, all, joint), false, parts);
  const placed = new Map([['body', jointMatrices(kit, all, 'body').get('body')]]);
  return dress(kit, look, placed, false, parts);
}

/**
 * The ten limbs a person in a crowd is moved by (see landmarks/crowd.js), the joint of the model
 * each is, and what it hangs from. A limb called left is the one towards -X, as the places that
 * move them have always had it; a shin carries its shoe and a forearm its hand.
 */
export const LIMBS = {
  torso: ['body', null],
  head: ['head', 'torso'],
  armL: ['arm.r', 'torso'],
  armR: ['arm.l', 'torso'],
  foreL: ['forearm.r', 'armL'],
  foreR: ['forearm.l', 'armR'],
  legL: ['leg.r', null],
  legR: ['leg.l', null],
  shinL: ['shin.r', 'legL'],
  shinR: ['shin.l', 'legR'],
};

/** A geometry of nothing, where a limb has nothing on it or the models have not come. */
export function nothing() {
  const empty = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    empty.setAttribute(name, new THREE.BufferAttribute(new Float32Array(0), 3));
  }
  empty.userData.shade = true;
  return empty;
}

/**
 * A person as ten limbs, each a geometry round its own joint, for a crowd that turns them: the
 * names in LIMBS. With them come `joints`, where each limb's joint is in the limb it hangs from
 * or, for the trunk and the legs, in the person ([x, y, z]); `hands`, where the middle of each
 * hand is in its forearm; `far`, the same ten limbs of the person's far shape (see farFigure); and
 * the build's `measures`. A place that draws its people at some scale gives it as `drawn`,
 * and the person is made that much larger, to come out its own size. Where the models have not
 * come there is nothing in any limb.
 */
export function limbsOf(given, drawn = 1) {
  const look = lookOf(given);
  const kit = kitOf(look.build);
  const made = {
    joints: {},
    hands: { foreL: [0, 0, 0], foreR: [0, 0, 0] },
    far: {},
    measures: kit?.measures ?? null,
    look,
  };
  for (const name of Object.keys(LIMBS)) {
    made[name] = nothing();
    made.far[name] = nothing();
    made.joints[name] = [0, 0, 0];
  }
  if (!kit) return made;
  const fit = new THREE.Matrix4().makeScale(1 / drawn, 1 / drawn, 1 / drawn);
  const here = new THREE.Matrix4();
  for (const [name, [joint, parent]] of Object.entries(LIMBS)) {
    const placed = new Map([[joint, here]]);
    // A shoe goes with its shin.
    const foot = joint.replace('shin', 'foot');
    if (foot !== joint) placed.set(foot, new THREE.Matrix4().setPosition(kit.joints.get(foot).at));
    const parts = dress(kit, look, placed);
    if (!parts.isEmpty) made[name] = parts.geometry().applyMatrix4(fit);
    const plain = dressAfar(kit, look, placed);
    if (!plain.isEmpty) made.far[name] = plain.geometry().applyMatrix4(fit);
    // The trunk and the legs are placed in the person, the others in what they hang from.
    const at = parent ? jointAt(look.build, joint) : jointIn(look.build, joint);
    made.joints[name] = at.map(value => value / drawn);
  }
  const [x, y, z] = kit.measures.hand;
  made.hands = { foreL: [-x / drawn, y / drawn, z / drawn], foreR: [x / drawn, y / drawn, z / drawn] };
  return made;
}

/** Where a joint of a build is in the joint it hangs from, at rest, as [x, y, z]. */
export function jointAt(build, joint) {
  const at = kitOf(build)?.joints.get(joint)?.at;
  return at ? [at.x, at.y, at.z] : null;
}

/** Where `joint` of a build is in the person as it stands at rest, as [x, y, z]. */
export function jointIn(build, joint) {
  const kit = kitOf(build);
  if (!kit?.joints.has(joint)) return null;
  const at = new THREE.Vector3();
  for (let name = joint; name; name = kit.joints.get(name).parent) at.add(kit.joints.get(name).at);
  return [at.x, at.y, at.z];
}

// --- Poses -----------------------------------------------------------------------------------

/** Both sides of a pose from one: the right side's turns about the vertical and its roll are the left's turned over. */
const mirrored = turn => ({ ...turn, ry: -(turn.ry ?? 0), rz: -(turn.rz ?? 0) });
const both = (joint, turn) => ({ [`${joint}.l`]: turn, [`${joint}.r`]: mirrored(turn) });

/** Arms hanging loose: a little out from the hips, the elbows not quite straight. */
const LOOSE = { ...both('arm', { rx: 0.04, rz: 0.11 }), ...both('forearm', { rx: -0.22, rz: -0.05 }) };

/**
 * The poses people stand about in. Each is the turns of the joints, or a function of a build's
 * measures that gives them; `walking(phase)` and `sitting(seat)` make one for a moment of a stride
 * and for a seat of some height.
 */
export const POSES = {
  /** At rest, straight as the file has it: for limbs that are turned by whoever draws them. */
  rest: {},
  /** At ease: the weight on the right leg, the left knee loose, the head turned a little. */
  ease: {
    ...LOOSE,
    body: { rz: -0.035, ry: -0.06 },
    head: { rz: 0.05, ry: 0.2, rx: 0.03 },
    'leg.r': { rz: 0.035 },
    'leg.l': { rx: -0.16, rz: 0.11, ry: 0.22 },
    'shin.l': { rx: 0.3 },
    'foot.l': { rx: -0.14, rz: -0.07 },
    'foot.r': { rz: 0, ry: -0.1 },
  },
  /** Waving: at ease, the left hand up beside the head. */
  wave: {
    ...LOOSE,
    body: { rz: -0.03 },
    head: { rz: 0.04, ry: 0.12 },
    'leg.r': { rz: 0.03 },
    'leg.l': { rx: -0.12, rz: 0.1, ry: 0.2 },
    'shin.l': { rx: 0.24 },
    'foot.l': { rx: -0.12, rz: -0.07 },
    'arm.l': { rz: 1.85, rx: -0.15 },
    // Turned about its own length, so that the palm is shown and not the edge of the hand.
    'forearm.l': { rz: 0.95, rx: -0.1, twist: 1.2 },
  },
  /** Holding something in both hands before the waist: a rope, a tray, a handle. */
  hold: {
    body: { rx: 0.03 },
    head: { rx: 0.14 },
    ...both('arm', { rx: -0.42, rz: 0.1 }),
    ...both('forearm', { rx: -1.05, rz: -0.42 }),
    ...both('leg', { rz: 0.07 }),
    ...both('foot', { rz: -0.07 }),
  },
  /** The same, looking up: at the fruit on a tree, with the basket for it. */
  carry: {
    body: { rx: -0.03 },
    head: { rx: -0.32 },
    ...both('arm', { rx: -0.42, rz: 0.1 }),
    ...both('forearm', { rx: -1.05, rz: -0.42 }),
    ...both('leg', { rz: 0.07 }),
    ...both('foot', { rz: -0.07 }),
  },
  /** Something heavy hanging from the right hand, the other arm out a little to balance it. */
  pail: {
    ...LOOSE,
    body: { rz: 0.05 },
    head: { rz: -0.04, ry: -0.15 },
    'arm.r': { rx: 0.02, rz: -0.07 },
    'forearm.r': { rx: -0.08 },
    'arm.l': { rx: 0.04, rz: 0.3 },
    ...both('leg', { rz: 0.06 }),
    ...both('foot', { rz: -0.06 }),
  },
  /** Leaning on a stick stood before the left foot: the hand on it at the height of the chest. */
  lean: {
    ...LOOSE,
    body: { rx: 0.06, rz: 0.03 },
    head: { rx: -0.03, ry: 0.25 },
    'arm.l': { rx: -0.62, rz: 0.2 },
    'forearm.l': { rx: -1.02, rz: -0.1, twist: 0.6 },
    'leg.r': { rz: 0.03 },
    'leg.l': { rx: -0.12, rz: 0.1, ry: 0.2 },
    'shin.l': { rx: 0.22 },
    'foot.l': { rx: -0.1, rz: -0.07 },
  },
  /** Flying a kite: the right hand up before the face on the line, the head back to watch. */
  kite: {
    ...LOOSE,
    body: { rx: -0.05 },
    head: { rx: -0.34 },
    'arm.r': { rx: -1.75, rz: -0.12 },
    'forearm.r': { rx: -0.75, twist: -0.6 },
    ...both('leg', { rz: 0.09 }),
    ...both('foot', { rz: -0.09 }),
  },
  /** Both hands on a long handle held across the body, the right one low: a rake, a pole, a shovel. */
  rake: {
    body: { rx: 0.08, ry: 0.2 },
    head: { rx: 0.16, ry: -0.2 },
    'arm.l': { rx: -0.75, rz: 0.05 },
    'forearm.l': { rx: -0.95, rz: -0.5 },
    'arm.r': { rx: -0.2, rz: -0.12 },
    'forearm.r': { rx: -0.75, rz: 0.3 },
    'leg.l': { rx: -0.2, rz: 0.08 },
    'shin.l': { rx: 0.2 },
    'leg.r': { rx: 0.14, rz: -0.08 },
    'shin.r': { rx: 0.08 },
    'foot.r': { rx: -0.2 },
  },
  /** Working a long pole down into the water before him: the left hand low on it, the right up at the chest. */
  pole: {
    body: { rx: 0.1 },
    head: { rx: 0.2 },
    'arm.l': { rx: -0.6, rz: 0.1 },
    'forearm.l': { rx: -0.55, rz: -0.12 },
    'arm.r': { rx: -0.45, rz: -0.02 },
    'forearm.r': { rx: -1.9, rz: 0.7 },
    'leg.l': { rx: -0.24, rz: 0.08 },
    'shin.l': { rx: 0.2 },
    'leg.r': { rx: 0.16, rz: -0.08 },
    'shin.r': { rx: 0.1 },
    'foot.r': { rx: -0.24 },
  },
  /** Hands on the hips, looking something over. */
  hips: {
    body: { rx: -0.02 },
    head: { rx: 0.05, ry: -0.18 },
    ...both('arm', { rx: 0.22, rz: 0.52 }),
    ...both('forearm', { rx: -0.5, rz: -1.25 }),
    ...both('leg', { rz: 0.1 }),
    ...both('foot', { rz: -0.1 }),
  },
  /** One hand up to shade the eyes, looking out over the water or the valley. */
  gaze: {
    ...LOOSE,
    body: { rz: 0.02 },
    head: { rx: -0.06 },
    'arm.r': { rx: -1.3, rz: -0.5 },
    'forearm.r': { rx: -1.75, rz: 0.55 },
    'leg.l': { rz: 0.05 },
    'leg.r': { rx: -0.1, rz: -0.09 },
    'shin.r': { rx: 0.18 },
    'foot.r': { rx: -0.08 },
  },
  /** Talking: one hand lifted, palm up, the weight on one leg, the head a little to one side. */
  talk: {
    ...LOOSE,
    body: { rz: 0.03 },
    head: { rz: -0.07, rx: 0.03 },
    'arm.r': { rx: -0.3, rz: -0.14 },
    'forearm.r': { rx: -1.25, rz: 0.2, twist: 0.9 },
    'leg.l': { rz: 0.04 },
    'leg.r': { rx: -0.12, rz: -0.1, ry: -0.2 },
    'shin.r': { rx: 0.24 },
    'foot.r': { rx: -0.12 },
  },
  /** On the rock: both hands up on holds, one higher, one knee lifted to a foothold. */
  climb: {
    body: { rx: 0.1 },
    head: { rx: -0.42 },
    'arm.l': { rx: -2.75, rz: 0.2 },
    'forearm.l': { rx: -0.35 },
    'arm.r': { rx: -2.1, rz: -0.3 },
    'forearm.r': { rx: -0.9 },
    'leg.l': { rx: -0.05, rz: 0.06 },
    'shin.l': { rx: 0.12 },
    'foot.l': { rx: 0.5 },
    'leg.r': { rx: -1.15, rz: -0.22 },
    'shin.r': { rx: 1.45 },
    'foot.r': { rx: 0.2 },
  },
  /** Holding a rope that runs up from the waist: both hands before the chest, looking up. */
  belay: {
    body: { rx: -0.08 },
    head: { rx: -0.5 },
    'arm.l': { rx: -0.9, rz: 0.08 },
    'forearm.l': { rx: -1.2, rz: -0.3 },
    'arm.r': { rx: -0.35, rz: -0.08 },
    'forearm.r': { rx: -1.1, rz: 0.35 },
    'leg.l': { rx: -0.22, rz: 0.1 },
    'shin.l': { rx: 0.15 },
    'leg.r': { rx: 0.2, rz: -0.1 },
    'shin.r': { rx: 0.12 },
    'foot.r': { rx: -0.3 },
  },
};

/** A pose the other way round: what the left side did the right does, and every turn to a side is to the other. */
export function otherWay(pose) {
  if (typeof pose === 'function') return measures => otherWay(pose(measures));
  const other = {};
  for (const [joint, turn] of Object.entries(pose)) {
    const name = joint.endsWith('.l')
      ? `${joint.slice(0, -2)}.r`
      : joint.endsWith('.r')
        ? `${joint.slice(0, -2)}.l`
        : joint;
    other[name] =
      typeof turn === 'object' ? { ...mirrored(turn), ...(turn.twist ? { twist: -turn.twist } : {}) } : turn;
  }
  return other;
}

/**
 * A stride at `phase` (a whole one is 2π): the legs and arms swing in turn, the knee of the leg
 * that trails bends. `reach` is how far a leg swings: a skirt lets it go about 0.3.
 */
export function walking(phase = 0.9, reach = 0.46) {
  const swing = Math.sin(phase);
  const lift = Math.cos(phase);
  const leg = (way, raised) => {
    const hip = -way * swing * reach;
    const knee = Math.max(0, raised * way) * 0.75 + 0.12;
    return [{ rx: hip }, { rx: knee }, { rx: -(hip + knee) * 0.55 }];
  };
  const [hipL, kneeL, footL] = leg(1, lift);
  const [hipR, kneeR, footR] = leg(-1, lift);
  return {
    body: { rx: 0.05, ry: swing * 0.06 },
    head: { ry: -swing * 0.06 },
    'leg.l': hipL,
    'shin.l': kneeL,
    'foot.l': footL,
    'leg.r': hipR,
    'shin.r': kneeR,
    'foot.r': footR,
    'arm.l': { rx: swing * reach * 0.8, rz: 0.09 },
    'forearm.l': { rx: -0.3 - Math.max(0, -swing) * 0.3 },
    'arm.r': { rx: -swing * reach * 0.8, rz: -0.09 },
    'forearm.r': { rx: -0.3 - Math.max(0, swing) * 0.3 },
  };
}

/** Sitting on something `seat` metres high (a bench is 0.45), hands on the thighs: to be drawn with `grounded: false`. */
export function sitting(seat = 0.45) {
  return measures => {
    const hip = seat + 0.09;
    const thigh = 1.5;
    // The knee comes out this high, and the shin with its shoe is this long: it slopes out before a low seat.
    const knee = hip - (measures.hip - measures.knee) * Math.cos(thigh);
    const slope = knee < measures.knee ? Math.acos(knee / measures.knee) : 0;
    return {
      // A skirt lies over the lap of someone sitting.
      seated: true,
      body: { y: hip - measures.hip, rx: -0.05 },
      head: { rx: 0.04 },
      ...both('leg', { rx: -thigh, rz: 0.1 }),
      ...both('shin', { rx: thigh - slope }),
      ...both('foot', { rx: slope * 0.7, rz: -0.1 }),
      ...both('arm', { rx: -0.42, rz: 0.12 }),
      ...both('forearm', { rx: -0.8, rz: -0.14 }),
    };
  };
}

/** Sitting on the ground with the knees drawn up, the hands round something held before the chest: to be drawn with `grounded: false`. */
export const kneesUp = measures => ({
  seated: true,
  body: { y: 0.13 - measures.hip, rx: -0.16 },
  head: { rx: 0.42 },
  'leg.l': { rx: -2.4, rz: 0.1 },
  'leg.r': { rx: -2.4, rz: -0.1 },
  'shin.l': { rx: 2.05 },
  'shin.r': { rx: 2.05 },
  'foot.l': { rx: 0.5 },
  'foot.r': { rx: 0.5 },
  'arm.l': { rx: -0.75, rz: 0.12 },
  'arm.r': { rx: -0.75, rz: -0.12 },
  'forearm.l': { rx: -1.2, rz: -0.35 },
  'forearm.r': { rx: -1.2, rz: 0.35 },
});

/** Sitting on the ground with the legs out before them, leaning back on the hands; `turn` is which way the head is turned. */
export const legsOut =
  (turn = 0) =>
  measures => ({
    seated: true,
    body: { y: 0.13 - measures.hip, rx: -0.3 },
    head: { rx: 0.22, ry: turn },
    'leg.l': { rx: -1.26, rz: 0.12 },
    'leg.r': { rx: -1.12, rz: -0.1 },
    'shin.l': { rx: 0.06 },
    'shin.r': { rx: 0.22 },
    'foot.l': { rx: -0.3 },
    'foot.r': { rx: -0.3 },
    'arm.l': { rx: 0.62, rz: 0.2 },
    'arm.r': { rx: 0.62, rz: -0.2 },
    'forearm.l': { rx: -0.08 },
    'forearm.r': { rx: -0.08 },
  });
