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

const SIDES = ['l', 'r'];
/** The file of heads is modelled facing -Z, as every model is: turned half round, it faces +Z. */
const TURNED = new THREE.Matrix4().makeRotationY(Math.PI);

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
 *   vest, apron, braces, rucksack   each a colour, worn where it is given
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
  };
}

/** Whether a colour is straw's: a light, warm yellow. */
function strawColoured(colour) {
  const hsl = new THREE.Color(colour).getHSL({}, THREE.SRGBColorSpace);
  return hsl.h > 0.09 && hsl.h < 0.17 && hsl.s > 0.3 && hsl.l > 0.42;
}

/**
 * The look that a call in the helpers' old words asks for. `jacket`, `trousers` and `hat` are
 * the three colours such a call gives; to them it may add what the old people could not show:
 *
 *   build      'woman' or 'youngster', where it is not a man
 *   headgear   one of HEADGEAR, or 'none' for a bare head; without it, a hat the colour of straw
 *              is a straw hat and any other is `otherwise.hat` (a flat cap, unless that is given)
 *   shirt      true for shirtsleeves in the jacket's colour, in place of a jacket
 *
 * and anything lookOf takes but `jacket` and `hat`: skin, hair, hairstyle, beard, sleeves, skirt,
 * shorts, legs, shoes, gloves, vest, apron, braces, rucksack. `otherwise` is what goes for
 * every person the helper makes, where the call does not say.
 */
export function lookFrom({ jacket, trousers, hat, headgear, shirt = false, ...more } = {}, otherwise = {}) {
  const kind = headgear ?? (hat && strawColoured(hat) ? 'straw' : (otherwise.hat ?? 'cap'));
  return lookOf({ ...otherwise, top: jacket, jacket: !shirt, bottom: trousers, hatColour: hat, ...more, hat: kind });
}

const kits = new Map();

/**
 * What the files hold of one build, or null where they have not come: its joints, each with the
 * joint it hangs from and where it is in that one, parents first; and its measures, in metres.
 */
function kitOf(build) {
  if (kits.has(build)) return kits.get(build);
  const body = model(build);
  const heads = model('headwear');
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
  else if (!look.vest) wear('body', 'shirt.top', look.top);
  wear('body', look.skirt ? (seated ? 'lapskirt.bottom' : 'skirt.bottom') : 'trousers.bottom', look.bottom);
  wear('body', 'body.skin', look.skin);
  if (look.braces && !look.jacket) wear('body', 'braces.dyed', look.braces);
  if (look.vest) {
    wear('body', 'vest.dyed', look.vest);
    wear('body', 'vest');
  }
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
    wear(`shin.${side}`, `shin.${side}.bottom`, look.skirt || look.shorts ? bare : look.bottom);
    wear(`foot.${side}`, `foot.${side}.shoe`, look.shoes);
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
  const placed = jointMatrices(kit, turns);
  const gone = name => name && (without.includes(name) || gone(kit.joints.get(name).parent));
  for (const name of [...placed.keys()]) if (gone(name)) placed.delete(name);
  if (grounded) {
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
  }
  return dress(kit, look, placed, turns.seated === true, parts);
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

/** The six limbs the camps' and the square's people are moved by, and the joint of the model each is. A limb called left is the one towards -X. */
const SIX = { torso: 'body', head: 'head', legL: 'leg.r', legR: 'leg.l', armL: 'arm.r', armR: 'arm.l' };

/**
 * A person as six limbs, each a geometry round its own joint, for a rig that turns them (see
 * landmarks/rig.js): `torso`, `head`, `legL`, `legR`, `armL` and `armR`, the knees straight and
 * the elbows a little bent. With them come `joints`, where each limb's joint is in the person
 * ([x, y, z], the hips included), and `hands`, where the middle of each hand is in its arm. A
 * place that draws its people at some scale gives it as `drawn`, and the person is made that
 * much larger, to come out its own size. Null where the models have not come.
 */
export function sixLimbs(given, drawn = 1) {
  const look = lookOf(given);
  const kit = kitOf(look.build);
  if (!kit) return null;
  const bent = { 'forearm.l': { rx: -0.2 }, 'forearm.r': { rx: -0.2 } };
  const made = { joints: {}, hands: {} };
  const fit = new THREE.Matrix4().makeScale(1 / drawn, 1 / drawn, 1 / drawn);
  for (const [name, joint] of Object.entries(SIX)) {
    made[name] = limb(look, joint, bent).geometry().applyMatrix4(fit);
    made.joints[name] = jointIn(look.build, joint).map(value => value / drawn);
  }
  for (const [name, side] of [
    ['armL', 'r'],
    ['armR', 'l'],
  ]) {
    const elbow = jointMatrices(kit, bent, `arm.${side}`).get(`forearm.${side}`);
    const [x, y, z] = kit.measures.hand;
    const hand = new THREE.Vector3(side === 'l' ? x : -x, y, z).applyMatrix4(elbow);
    made.hands[name] = [hand.x / drawn, hand.y / drawn, hand.z / drawn];
  }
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
};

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
