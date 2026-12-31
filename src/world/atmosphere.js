// Day and night, passing rain (snow, in the snowy places, and now and then a blizzard), stars,
// fireflies and the occasional shooting star.
import * as THREE from 'three';
import { createRandom, smoothstep } from '../core/math.js';
import { terrainHeight } from './terrain.js';
import { FROZENSEA, forestHollow, forestness, lofotenness, winterness } from './layout.js';
import { createAurora } from './aurora.js';
import { WETNESS } from './detail.js';
import { jungleAir } from './rainforest.js';
import { GLOW, glowMaterial, glowPoints, setGlow } from './glow.js';
import { SHADE, SHADE_DAY } from './shading.js';
import { CLEAR_AIR, HAZE, createSkyDome } from './sky.js';
import { lightShowing } from './tones.js';
import { keepSize } from './dots.js';

const SKY_PRESETS = ['auto', 'sunset', 'night', 'rain', 'day', 'blizzard'];
const DAY_LENGTH = 360;

/** Keeps a world-anchored offset within `size` of the car, so effects don't move with it. */
const around = (seed, centre, size) => centre + ((((seed - centre) % size) + size * 1.5) % size) - size / 2;

/** How many metre squares across the ground about the car is read for a roof over it, so nothing falls under one: more than the rain's 75 m. */
const COVER = 80;
/** How far over a roof's reading a drop or a flake is still under it, as the readings are taken a little under the roofs. */
const UNDER_ROOF = 3;
/** The height read where there is no roof, under everything; and how far down a drop or a flake under a roof is put, out of sight. */
const NO_ROOF = -1e5;
const OUT_OF_SIGHT = 1e5;
/** A square of the ground not read yet. */
const UNREAD = -0x80000000;

/** Seconds per radian of the rain's cycle: a spell of rain comes round every `2π × RAIN_PACE` seconds, about three minutes. */
const RAIN_PACE = 31;
/** Every this many rain spells, one of them is a blizzard wherever the snow lies. */
const BLIZZARD_EVERY = 3;
/** Seconds the rain takes to wet the ground most of the way through; and the slowest and quickest it dries (s), under cloud at night and in full sun. */
const WETTING = 40;
const DRYING = { slowest: 420, quickest: 130 };

/**
 * How much of a blizzard there is at a moment in the automatic cycle, 0 to 1, where it is
 * cold enough for snow. It rides on every third rain spell, but is wider than the rain: it
 * fades in over about fifteen seconds, stays for a minute or so, and fades out again, so the
 * snow that falls between blizzards is the ordinary light fall.
 */
export function blizzardAt(time) {
  const wave = time / RAIN_PACE - 2.1;
  // Which spell of rain this is: the peak of the wave is the middle of the spell.
  const spell = Math.round((wave - Math.PI / 2) / (Math.PI * 2));
  if (((spell % BLIZZARD_EVERY) + BLIZZARD_EVERY) % BLIZZARD_EVERY !== BLIZZARD_EVERY - 1) return 0;
  return smoothstep(Math.sin(wave), 0, 0.5);
}

/** How far a point is on to the frozen sea or its snowy shores (see FROZENSEA in layout.js), from 0 to 1. */
const onIce = (x, z) => (x > 1180 && z < -430 ? FROZENSEA.winter(x, z) : 0);

/** Target sky for a moment in the automatic cycle, or for a fixed preset. */
export function skyConditions(time, preset = 'auto') {
  const phase = (time / DAY_LENGTH + 0.2) % 1;
  // The sun lingers low in the sky, so mornings and evenings last longer than they would.
  const arc = Math.sin(phase * Math.PI * 2);
  let altitude = Math.sign(arc) * Math.abs(arc) ** 1.8;
  let rain = smoothstep(Math.sin(time / RAIN_PACE - 2.1), 0.6, 0.92) * 0.75;
  let blizzard = blizzardAt(time);
  if (preset === 'sunset') [altitude, rain] = [0.04, 0];
  if (preset === 'night') [altitude, rain] = [-0.8, 0];
  if (preset === 'day') [altitude, rain] = [0.95, 0];
  if (preset === 'rain') [altitude, rain, blizzard] = [0.5, 0.95, 0];
  if (preset === 'blizzard') [altitude, rain, blizzard] = [0.5, 0.2, 1];
  if (preset !== 'auto' && preset !== 'blizzard') blizzard = 0;
  const day = smoothstep(altitude, -0.18, 0.38);
  const sunset = (1 - smoothstep(Math.abs(altitude), 0.04, 0.38)) * (1 - rain);
  // A thin mist lies in the low ground as the sun comes up, and burns off as it climbs.
  const rising = Math.cos(phase * Math.PI * 2) > 0;
  const mist =
    preset === 'auto' && rising
      ? smoothstep(altitude, -0.2, 0.03) * (1 - smoothstep(altitude, 0.06, 0.4)) * (1 - rain)
      : 0;
  return { day, sunset, rain, blizzard, mist };
}

/** How much it rains in the forest at a moment: the valley's spells of rain, begun sooner and ended later. */
const forestRain = time => smoothstep(Math.sin(time / RAIN_PACE - 2.1), 0.1, 0.5) * 0.7;

/**
 * The first morning from day `first` on, `hour` (0 to 1) of the way through the day, when it
 * isn't raining and won't start to for `dryFor` seconds.
 */
function dryMorning(first, hour, dryFor = 0) {
  for (let day = first; day < first + 10; day++) {
    const time = (day + hour) * DAY_LENGTH;
    let dry = true;
    for (let t = 0; t <= dryFor && dry; t += 10) {
      const sky = skyConditions(time + t);
      dry = sky.rain < 0.05 && sky.blizzard < 0.05;
    }
    if (dry) return time;
  }
  return (first + hour) * DAY_LENGTH;
}

const COLORS = Object.fromEntries(
  Object.entries({
    // The haze far off, which is also the colour of the sky at the horizon: pale and bright by day.
    nightHaze: '#4a4ba4',
    dayHaze: '#fdeadd',
    sunsetHaze: '#ffb9a0',
    rainHaze: '#93a9c6',
    // Rain at night keeps the night's blue, only a little paler.
    wetNightHaze: '#2c4f96',
    // The haze away from the sun: a little cooler by day, and violet away from the low sun.
    dayCool: '#e3eef0',
    sunsetCool: '#f4aab4',
    // The air nearer by, between the camera and what is not yet far off: a richer colour of its own.
    nightAir: '#23246c',
    dayAir: '#eeb0a6',
    sunsetAir: '#ee7480',
    rainAir: '#7b97be',
    wetNightAir: '#1e3b80',
    // The sky overhead.
    nightZenith: '#151650',
    dayZenith: '#6fb6e0',
    sunsetZenith: '#8f8bdc',
    rainZenith: '#7087a8',
    wetNightZenith: '#152a62',
    // The haze and the sky around the sun (or the moon, at night).
    nightGlow: '#6a5dbb',
    dayGlow: '#fff2dc',
    sunsetGlow: '#ffd394',
    rainGlow: '#c1cdd9',
    sunDay: '#ffe6c2',
    sunEvening: '#ffb09c',
    sunNight: '#8fb0f2',
    sunRain: '#dfe5f2',
    // The sky's own light, from above and thrown back from the ground.
    skyNight: '#7fa0ea',
    skyDay: '#cdd8fb',
    groundNight: '#3f5a94',
    groundDay: '#96826a',
    skyEvening: '#f3b4cf',
    // The light in the shade (see SHADE in shading.js).
    shadeNight: '#3a62c8',
    shadeDay: SHADE_DAY,
    shadeEvening: '#8d74e6',
    shadeRain: '#86a2d6',
    discDay: '#fff6de',
    discEvening: '#ffd596',
    nightCloud: '#34508f',
    dayCloud: '#ffffff',
    sunsetCloud: '#f9c3b4',
    rainCloud: '#b6c2cf',
    // In the winter, by day: a cold, pale blue-white, and the blue shade the snow lies in.
    winterHaze: '#e3edf9',
    winterAir: '#c3d7f3',
    winterZenith: '#7dabe0',
    winterGlow: '#f4f8ff',
    winterSky: '#9dbcf6',
    winterGround: '#5a7cc8',
    winterSun: '#eef2ff',
    winterCloud: '#eef3fb',
    // On the Lofoten coast by day the sun stays low: pink haze, peach glow and light, soft blue sky.
    coastHaze: '#f0c9d0',
    coastAir: '#e6b2c4',
    coastZenith: '#7f9bd8',
    coastGlow: '#fbcab8',
    coastSky: '#b4c1f0',
    coastGround: '#8fa3c4',
    coastSun: '#dfe3f0',
    coastCloud: '#f7d2d6',
    // Under the rainforest's trees by day: a warm, damp haze, gold with the light that comes down through the leaves.
    jungleHaze: '#efe3b4',
    jungleAir: '#c9bd84',
    // In a blizzard the air is full of snow: a bright, white-grey haze, never dark.
    stormHaze: '#e3e9f0',
    stormGlow: '#eff3f7',
  }).map(([name, hex]) => [name, new THREE.Color(hex)]),
);

/** How bright the light is under cover, where lamps light the car rather than the sky. */
const INDOORS = 1.9;
/** How much thicker the air is at sunrise and sunset than at noon, so the low sun colours it. */
const EVENING_AIR = 0.7;
/** And how much thicker it is under the rainforest's trees. */
const JUNGLE_AIR = 0.75;
/** The sun rises and sets in the same quarter of the sky, behind the valley as seen from the start. */
const SUN_BEARING = new THREE.Vector2(-490, -760).normalize();
const MOON_DIRECTION = new THREE.Vector3(340, 420, -820).normalize();

export function createAtmosphere(scene, sun, ambient) {
  const random = createRandom(1538);
  let preset = 'auto';
  // The game starts early on a dry morning, with the sun still low.
  let time = dryMorning(0, 0.86, 100);
  let day = 1;
  let sunset = 0;
  let rain = 0;
  // How wet the ground is, from 0 to 1: it rises while it rains and dries slowly after.
  let wetness = 0;
  // The morning mist in the low ground.
  let mist = 0;
  // How much of a blizzard there is in the sky, wherever the car is; and how much of one the car is in.
  let blizzard = 0;
  let storm = 0;
  // The rain that is falling as rain, which is none in the snowy places.
  let rainfall = 0;
  /** How far under cover the car is, from 0 in the open to 1. */
  let shelter = 0;
  // How far into the winter the car is, a little behind where it is, so a jump takes a moment.
  let winter = 0;
  // And how far into the Lofoten coast, the same way.
  let coast = 0;
  // And how far on to the frozen sea and its shores.
  let polar = 0;
  // And how far into the forest, and how far down in the low ground of its gorge or by its bog,
  // with the height its mist lies up to there.
  let forest = 0;
  let hollow = 0;
  // And how far into the rainforest's damp air.
  let jungle = 0;
  let mistTop = 3.5;
  // The sky starts as it is at that time, so the title shows from its first frame what it goes on showing.
  ({ day, sunset, rain, blizzard, mist } = skyConditions(time));

  const dome = createSkyDome();
  scene.add(dome);
  const sky = dome.material.uniforms;
  const glow = new THREE.Color();
  const cool = new THREE.Color();
  const air = new THREE.Color();
  const shade = new THREE.Color();
  const wet = new THREE.Color();
  const shown = new THREE.Color();
  /** Writes `color` into `array` as it shows on the screen, which is how the haze and the sky take their colours (see sky.js). */
  const show = (color, array) => shown.copy(color).convertLinearToSRGB().toArray(array);
  const glowDirection = new THREE.Vector3();

  const sphere = new THREE.SphereGeometry(1, 16, 12);
  const moon = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ color: '#f3efcf', fog: false }));
  moon.scale.setScalar(11);
  scene.add(moon);

  // Behind the far ranges, just short of the sky's dome.
  const STARS = 1840;
  const starPositions = [];
  for (let i = 0; i < 450; i++) {
    const angle = random() * Math.PI * 2;
    const y = 0.1 + random() * 0.9;
    const r = Math.sqrt(1 - y * y);
    starPositions.push(Math.sin(angle) * r * STARS, y * STARS, Math.cos(angle) * r * STARS);
  }
  const stars = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3)),
    keepSize(
      new THREE.PointsMaterial({
        color: '#fff3d2',
        size: 2,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0,
        fog: false,
        depthWrite: false,
      }),
    ),
  );
  scene.add(stars);

  const shootingStar = new THREE.Line(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)),
    new THREE.LineBasicMaterial({ color: '#fff8e0', transparent: true, opacity: 0, fog: false }),
  );
  shootingStar.frustumCulled = false;
  scene.add(shootingStar);
  const meteor = { life: 0, next: 6, from: new THREE.Vector3(), velocity: new THREE.Vector3() };

  const RAIN_COUNT = 900;
  const rainPositions = new Float32Array(RAIN_COUNT * 6);
  const rainSeeds = Array.from({ length: RAIN_COUNT }, () => ({
    x: (random() - 0.5) * 75,
    z: (random() - 0.5) * 75,
    y: random() * 35,
    speed: 9 + random() * 8,
  }));
  const rainGeometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainLines = new THREE.LineSegments(
    rainGeometry,
    new THREE.LineBasicMaterial({ color: '#d5e1df', transparent: true, opacity: 0, depthWrite: false }),
  );
  rainLines.frustumCulled = false;
  scene.add(rainLines);

  // The fireflies are small glows (see glow.js), moved about the car each frame.
  const FLY_COUNT = 55;
  const flySeeds = Array.from({ length: FLY_COUNT }, () => ({
    x: (random() - 0.5) * 100,
    z: (random() - 0.5) * 100,
    y: 1 + random() * 3,
    phase: random() * 7,
  }));
  const flies = glowPoints(
    flySeeds.map(() => ({ at: [0, 0, 0], size: 0.36 })),
    glowMaterial('#f5e5a2'),
  );
  const flyGeometry = flies.geometry;
  const flyPositions = flyGeometry.attributes.position.array;
  flies.frustumCulled = false;
  scene.add(flies);

  // A light fall of snow round the camera, a few flakes in the air at a time.
  const SNOW_COUNT = 260;
  const snowPositions = new Float32Array(SNOW_COUNT * 3);
  const snowSeeds = Array.from({ length: SNOW_COUNT }, () => ({
    x: (random() - 0.5) * 70,
    z: (random() - 0.5) * 70,
    y: random() * 24,
    speed: 0.8 + random() * 0.9,
    phase: random() * 7,
  }));
  const snowGeometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowfall = new THREE.Points(
    snowGeometry,
    keepSize(
      new THREE.PointsMaterial({
        color: '#ffffff',
        size: 3,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    ),
  );
  snowfall.frustumCulled = false;
  scene.add(snowfall);

  // The flakes of a blizzard: many more, driven at a slant by a wind that rises and falls, so they
  // swirl past the car, and bigger the nearer they are, so the storm has depth. Each flake's place
  // is worked out on the graphics card from where it started, so there can be thousands of them.
  // Not drawn at all when there is no storm.
  const BLIZZARD_COUNT = 10000;
  const BLIZZARD_SIZE = 40;
  const BLIZZARD_HEIGHT = 14;
  // Where each flake starts, and how fast it falls and where it is in its swirl.
  const blizzardStarts = new Float32Array(BLIZZARD_COUNT * 3);
  const blizzardDrift = new Float32Array(BLIZZARD_COUNT * 2);
  for (let i = 0; i < BLIZZARD_COUNT; i++) {
    blizzardStarts.set(
      [(random() - 0.5) * BLIZZARD_SIZE, random() * BLIZZARD_HEIGHT, (random() - 0.5) * BLIZZARD_SIZE],
      i * 3,
    );
    blizzardDrift.set([2 + random() * 1.8, random() * 7], i * 2);
  }
  const blizzardGeometry = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(blizzardStarts, 3))
    .setAttribute('drift', new THREE.BufferAttribute(blizzardDrift, 2));
  const blizzardMaterial = keepSize(
    new THREE.PointsMaterial({
      color: '#ffffff',
      size: 0.13,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  // The roofs a car drives under (see world/roofs.js), and what is read of them: for each metre
  // square of the ground about the car the height of the lowest roof over it, kept where the
  // square falls on a grid COVER squares across that wraps round, so that as the car goes on only
  // the squares newly come into reach are read. No rain or snow falls under a roof. The shelters
  // are read with them: the porches, bus shelters and the like that a person stands under, which
  // keep the weather off but which the camera doesn't keep under.
  let roofs = [];
  let shelters = [];
  let roofCount = 0;
  const nearby = [];
  const reading = { height: 0, floor: 0, outside: 0 };
  const overhead = new Float32Array(COVER * COVER).fill(NO_ROOF);
  const readX = new Int32Array(COVER * COVER).fill(UNREAD);
  const readZ = new Int32Array(COVER * COVER).fill(UNREAD);
  const overheadMap = new THREE.DataTexture(overhead, COVER, COVER, THREE.RedFormat, THREE.FloatType);
  let overheadChanged = true;
  /** The height of the lowest roof over the metre square that (x, z) is in, or NO_ROOF. */
  function roofOver(x, z) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const k = (((iz % COVER) + COVER) % COVER) * COVER + (((ix % COVER) + COVER) % COVER);
    if (readX[k] !== ix || readZ[k] !== iz) {
      readX[k] = ix;
      readZ[k] = iz;
      let low = Infinity;
      for (const roof of nearby) {
        roof.read(ix + 0.5, iz + 0.5, reading);
        // A square any part of which is under the roof, as far as can be told from its middle.
        if (reading.outside < 0.75 && reading.height < low) low = reading.height;
      }
      overhead[k] = low === Infinity ? NO_ROOF : low;
      overheadChanged = true;
    }
    return overhead[k];
  }
  /** True if a drop or a flake at (x, y, z) is under a roof (only asked when there are roofs nearby). */
  const sheltered = (x, y, z) => y < roofOver(x, z) + UNDER_ROOF;

  // The wind and the car, for the flakes: how far the wind has carried the air, the time, and the
  // middle of the box of snow round the car, on the ground; and the roofs over the ground about it.
  const storming = {
    carried: { value: 0 },
    time: { value: 0 },
    middle: { value: new THREE.Vector3() },
    roofed: { value: 0 },
    overhead: { value: overheadMap },
  };
  blizzardMaterial.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, storming);
    shader.vertexShader = shader.vertexShader
      .replace(
        'void main() {',
        `attribute vec2 drift;
uniform float carried;
uniform float time;
uniform vec3 middle;
uniform float roofed;
uniform sampler2D overhead;
// Brings a flake round to the box of snow round the car, as it is carried out of one side of it.
float around(float start, float centre, float size) {
  return centre + mod(start - centre + size * 0.5, size) - size * 0.5;
}
void main() {`,
      )
      .replace(
        '#include <begin_vertex>',
        `float swirl = time * 0.9 + drift.y;
vec3 transformed = vec3(
  around(position.x + carried * 0.94 + sin(swirl) * 2.5, middle.x, ${BLIZZARD_SIZE.toFixed(1)}),
  middle.y + mod(position.y - time * drift.x, ${BLIZZARD_HEIGHT.toFixed(1)}),
  around(position.z + carried * 0.34 + cos(swirl * 0.8) * 2.5, middle.z, ${BLIZZARD_SIZE.toFixed(1)})
);
// None falls under a roof: a flake under one is put far down, out of sight.
if (roofed > 0.5) {
  float roof = texelFetch(overhead, ivec2(mod(floor(transformed.xz), ${COVER}.0)), 0).r;
  if (transformed.y < roof + ${UNDER_ROOF.toFixed(1)}) transformed.y -= ${OUT_OF_SIGHT.toFixed(1)};
}`,
      )
      // A flake right in front of the camera is drawn no bigger than one 4 m away, so none fills the screen.
      .replace(
        '#include <logdepthbuf_vertex>',
        'gl_PointSize = min(gl_PointSize, size * scale / 4.0);\n#include <logdepthbuf_vertex>',
      );
  };
  const blizzardFlakes = new THREE.Points(blizzardGeometry, blizzardMaterial);
  blizzardFlakes.frustumCulled = false;
  scene.add(blizzardFlakes);

  const aurora = createAurora(scene);

  function updateShootingStar(dt, centre) {
    meteor.next -= dt;
    if (meteor.life <= 0 && meteor.next <= 0 && day < 0.25 && rain < 0.2 && storm < 0.2) {
      const angle = random() * Math.PI * 2;
      meteor.from.set(centre.x + Math.sin(angle) * 600, 380 + random() * 200, centre.z + Math.cos(angle) * 600);
      meteor.velocity.set(-Math.sin(angle + 1.2) * 260, -70, -Math.cos(angle + 1.2) * 260);
      meteor.life = 0.9;
      meteor.next = 8 + random() * 14;
    }
    if (meteor.life > 0) {
      meteor.life -= dt;
      meteor.from.addScaledVector(meteor.velocity, dt);
      const p = shootingStar.geometry.attributes.position;
      p.setXYZ(0, meteor.from.x, meteor.from.y, meteor.from.z);
      p.setXYZ(
        1,
        meteor.from.x - meteor.velocity.x * 0.18,
        meteor.from.y - meteor.velocity.y * 0.18,
        meteor.from.z - meteor.velocity.z * 0.18,
      );
      p.needsUpdate = true;
    }
    shootingStar.material.opacity = Math.max(0, Math.sin((Math.max(0, meteor.life) / 0.9) * Math.PI)) * (1 - day);
    shootingStar.visible = meteor.life > 0;
  }

  return {
    setPreset(value) {
      if (SKY_PRESETS.includes(value)) preset = value;
    },
    // The rain as it falls on the car: none of it under cover.
    getState: () => ({
      preset,
      time,
      day,
      sunset,
      rain,
      rainfall: rainfall * (1 - shelter),
      wetness,
      mist,
      // And the blizzard's wind as the car hears it: none of it underground.
      blizzard: storm * (1 - shelter),
    }),
    setTime(seconds) {
      time = seconds;
    },
    /** The roofs a car can drive under (see world/roofs.js), as a list that may grow: no rain or snow falls under them. */
    setRoofs(list) {
      roofs = list;
      roofCount = -1;
    },
    /** The shelters a person stands under (porches, bus shelters, a lift's station), read as roofs for the rain and snow only; a list that may grow. */
    setShelters(list) {
      shelters = list;
      roofCount = -1;
    },
    /** Sets how wet the ground is, from 0 to 1 (for the development hooks). */
    setWetness(value) {
      wetness = Math.min(1, Math.max(0, value));
      WETNESS.value = wetness;
    },
    /** Back to the automatic cycle, on a dry morning. */
    wakeUp() {
      preset = 'auto';
      time = dryMorning(1, 0.83);
    },
    /**
     * `centre` is where the car is: the sun, rain and fireflies are centred on it. `indoors` is the
     * light where it is under cover (see tunnelLight in landmarks/vallavik.js): there the lamps
     * light it, whatever the sky is doing, and nothing falls on it.
     */
    update(dt, centre, running, indoors = null) {
      shelter = indoors?.cover ?? 0;
      if (running) time += dt;
      const target = skyConditions(time, preset);
      // In the forest each spell of rain comes sooner and stays longer, so it rains there more often.
      forest += (forestness(centre.x, centre.z) - forest) * (1 - Math.exp(-dt * 0.5));
      if (preset === 'auto') target.rain = Math.max(target.rain, forest * forestRain(time));
      const blend = 1 - Math.exp(-dt * 0.8);
      day += (target.day - day) * blend;
      sunset += (target.sunset - sunset) * blend;
      rain += (target.rain - rain) * blend;
      blizzard += (target.blizzard - blizzard) * blend;
      mist += (target.mist - mist) * (1 - Math.exp(-dt * 0.3));
      winter += (winterness(centre.x, centre.z) - winter) * (1 - Math.exp(-dt * 2));
      // In the snowy places the rain falls as snow, so its streaks and its sound fade out as the car goes in.
      const snowy = Math.min(1, winter * 1.4);
      rainfall = rain * (1 - snowy);
      if (running) {
        // Rain wets the ground, but snow does not; the sun dries it faster than the cloud and the night.
        const dry = 1 / (DRYING.slowest + (DRYING.quickest - DRYING.slowest) * day * (1 - rain));
        wetness += ((1 - wetness) * (rainfall / WETTING) - dry * (1 - rainfall)) * dt;
        wetness = Math.min(1, Math.max(0, wetness));
        WETNESS.value = wetness;
      }
      // And a blizzard blows only there, as far in as the snow lies.
      storm = blizzard * snowy;
      // The grey of a wet sky, which a blizzard brings too, only a little paler.
      const grey = Math.max(rain, storm * 0.6);
      coast += (lofotenness(centre.x, centre.z) - coast) * (1 - Math.exp(-dt * 2));
      polar += (onIce(centre.x, centre.z) - polar) * (1 - Math.exp(-dt * 0.7));
      jungle +=
        (jungleAir(centre.x, centre.z, centre.y ?? terrainHeight(centre.x, centre.z)) - jungle) *
        (1 - Math.exp(-dt * 0.8));
      // Its colour is the day's: at night it is as dark as anywhere, and the rain greys it.
      const green = jungle * Math.max(day, sunset * 0.7) * (1 - sunset * 0.3) * (1 - grey);
      // By day only: at night the snow is lit by the moon and stars, and the sky stays dark.
      const cold = winter * day;
      // The pink and peach of the low sun, by day, over the cold blue.
      const low = coast * day;

      const haze = scene.fog.color
        .copy(COLORS.nightHaze)
        .lerp(COLORS.dayHaze, day)
        .lerp(COLORS.sunsetHaze, sunset * 0.85)
        .lerp(wet.copy(COLORS.wetNightHaze).lerp(COLORS.rainHaze, day), grey * 0.8)
        .lerp(COLORS.winterHaze, cold * 0.85)
        .lerp(COLORS.coastHaze, low * 0.7 * (1 - storm * 0.6))
        .lerp(COLORS.jungleHaze, green * 0.8)
        .lerp(COLORS.stormHaze, storm * 0.9 * (0.3 + 0.7 * day));
      scene.background.copy(haze);
      show(haze, HAZE.color);
      cool
        .copy(haze)
        .lerp(COLORS.dayCool, day * (1 - sunset) * (1 - grey) * (1 - cold) * (1 - low) * (1 - jungle * 0.8) * 0.8)
        .lerp(COLORS.sunsetCool, sunset * 0.85);
      show(cool, HAZE.coolColor);
      air
        .copy(COLORS.nightAir)
        .lerp(COLORS.dayAir, day)
        .lerp(COLORS.sunsetAir, sunset * 0.85)
        .lerp(wet.copy(COLORS.wetNightAir).lerp(COLORS.rainAir, day), grey * 0.8)
        .lerp(COLORS.winterAir, cold * 0.85)
        .lerp(COLORS.coastAir, low * 0.7 * (1 - storm * 0.6))
        .lerp(COLORS.jungleAir, green * 0.85)
        .lerp(haze, storm * 0.9);
      show(air, HAZE.airColor);
      // A blizzard thickens the air more than rain does, but the road stays clear some 60 m ahead. The coast's
      // low sun lights the haze round it, so there the haze is kept thin: the mountains stay dark grey in it.
      scene.fog.density =
        (CLEAR_AIR + winter * 0.0007 + Math.max(rain * 0.0035, storm * 0.0042)) *
        (1 - low * 0.3) *
        (1 + JUNGLE_AIR * jungle * (1 - sunset * 0.5)) *
        (1 + EVENING_AIR * sunset);
      GLOW.air.value = scene.fog.density;
      sky.zenith.value
        .copy(COLORS.nightZenith)
        .lerp(COLORS.dayZenith, day)
        .lerp(COLORS.sunsetZenith, sunset * 0.7)
        .lerp(wet.copy(COLORS.wetNightZenith).lerp(COLORS.rainZenith, day), grey * 0.8)
        .lerp(COLORS.winterZenith, cold * 0.7)
        .lerp(COLORS.coastZenith, low * 0.65)
        .convertLinearToSRGB();
      sky.zenith.value.toArray(HAZE.mirror);
      HAZE.mirror[3] = 0.1 + day * 0.36 - sunset * 0.25;
      // What mirrors the sky is given the light that shows as that colour.
      HAZE.zenith[0] = lightShowing(sky.zenith.value.r);
      HAZE.zenith[1] = lightShowing(sky.zenith.value.g);
      HAZE.zenith[2] = lightShowing(sky.zenith.value.b);
      glow
        .copy(COLORS.nightGlow)
        .lerp(COLORS.dayGlow, day)
        .lerp(COLORS.sunsetGlow, sunset)
        .lerp(COLORS.rainGlow, grey * 0.8 * day)
        .lerp(COLORS.winterGlow, cold * 0.7)
        .lerp(COLORS.coastGlow, low * 0.6)
        .lerp(COLORS.stormGlow, storm * 0.5 * day);
      show(glow, HAZE.sunColor);
      // Never so dark that nothing can be seen: the snow gives back a little of the stars at night.
      // By day the sky's own light is kept low, and the shade has a light of its own (see below).
      ambient.intensity = 0.34 + day * 0.21 + sunset * 0.3 + grey * 0.45 * day + cold * 0.7 + coast * (1 - day) * 0.15;
      // It is a little darker under the forest's trees.
      ambient.intensity *= 1 - 0.1 * forest;
      ambient.color
        .copy(COLORS.skyNight)
        .lerp(COLORS.skyDay, day)
        .lerp(COLORS.skyEvening, sunset * 0.55)
        .lerp(COLORS.winterSky, winter * 0.75 * (0.4 + 0.6 * day))
        .lerp(COLORS.coastSky, low * 0.6);
      ambient.groundColor
        .copy(COLORS.groundNight)
        .lerp(COLORS.groundDay, day)
        .lerp(COLORS.winterGround, winter * 0.8 * day)
        .lerp(COLORS.coastGround, low * 0.6);
      // The light in the shade: blue-violet by day, deeper at dusk, greyer under cloud, and at night
      // a deep blue that falls on everything. The snow has its blue shade from the sky already.
      shade
        .copy(COLORS.shadeNight)
        .lerp(COLORS.shadeDay, day)
        .lerp(COLORS.shadeEvening, sunset * 0.8)
        .lerp(COLORS.shadeRain, grey * 0.7 * day)
        .multiplyScalar((1.5 - day * 0.2 + sunset * 0.2 - grey * 0.4 * day) * (1 - 0.6 * winter) * (1 - 0.1 * forest));
      shade.toArray(SHADE.light);
      SHADE.light[3] = 1 - smoothstep(day, 0.05, 0.5);
      if (shelter > 0) {
        ambient.intensity += (INDOORS - ambient.intensity) * shelter;
        ambient.color.lerp(indoors.color, shelter);
        ambient.groundColor.lerp(indoors.color, shelter * 0.85);
        // Under cover the lamps light the car, and there is none of the sky's shade.
        for (let i = 0; i < 4; i++) SHADE.light[i] *= 1 - shelter;
      }

      // The sun is never high, and low on the horizon in the evening, where the haze glows round it.
      const elevation = 0.03 + day * 0.42 * (1 - 0.65 * coast) - sunset * 0.06;
      const sunDirection = sky.sunDirection.value.set(
        SUN_BEARING.x * Math.cos(elevation),
        Math.sin(elevation),
        SUN_BEARING.y * Math.cos(elevation),
      );
      glowDirection
        .copy(MOON_DIRECTION)
        .lerp(sunDirection, smoothstep(day, 0.12, 0.4))
        .normalize()
        .toArray(HAZE.sunDirection);
      // The sun's disc, when it is out.
      const shining = smoothstep(day, 0.08, 0.2) * (1 - smoothstep(grey, 0.3, 0.6));
      sky.sunColor.value
        .copy(COLORS.discDay)
        .lerp(COLORS.discEvening, sunset)
        .convertLinearToSRGB()
        .multiplyScalar(shining);
      sky.cloudColor.value
        .copy(COLORS.nightCloud)
        .lerp(COLORS.dayCloud, day)
        .lerp(COLORS.sunsetCloud, sunset * 0.8)
        .lerp(COLORS.rainCloud, grey * day)
        .lerp(COLORS.winterCloud, cold * 0.6)
        .lerp(COLORS.coastCloud, low * 0.7)
        .convertLinearToSRGB();
      // The morning mist lies up to a few metres above the lake's shore, and not at all in snow.
      HAZE.mist[0] = mist * (1 - cold * 0.5);
      HAZE.mist[1] = 3.5;
      // Down in the forest's gorge and out by its bog it lies a few metres over their floor
      // instead, and thicker; it fades out of the low ground before it comes into the hollow, so
      // nothing is seen to rise or sink.
      const floor = forestHollow(centre.x, centre.z);
      hollow += ((floor?.amount ?? 0) - hollow) * (1 - Math.exp(-dt * 0.4));
      if (floor) {
        const top = terrainHeight(floor.x, floor.z) + floor.above;
        mistTop = hollow < 0.5 ? top : mistTop + (top - mistTop) * (1 - Math.exp(-dt * 0.5));
      }
      if (hollow > 0.01) {
        HAZE.mist[0] *= hollow < 0.5 ? 1 - hollow * 2 : (hollow * 2 - 1) * 2.6;
        if (hollow >= 0.5) HAZE.mist[1] = mistTop;
      }
      // The haze glows round the sun, wider and stronger as it sinks, and that whole side of the sky leans
      // to its colour; under cloud there is only the lean, and at night a faint one towards the moon.
      HAZE.glow[0] = shining * (0.55 + sunset * 0.3) + (1 - day) * 0.3;
      HAZE.glow[1] = 26 - sunset * 16;
      HAZE.glow[2] = 0.3 + sunset * 0.25;
      sky.cloudCover.value = 0.3 + grey * 0.7;
      sky.time.value = time;

      // The light comes from the same side, a little higher, so the evening shadows are long.
      const ground = terrainHeight(centre.x, centre.z);
      const light = 0.32 + day * 0.58 * (1 - 0.5 * coast) - sunset * 0.22;
      sun.intensity = Math.max(0.25, 0.3 + day * 3.5 + sunset * 2 - grey * 2.5) * (1 - 0.12 * forest);
      sun.color
        .copy(COLORS.sunNight)
        .lerp(COLORS.sunDay, day)
        .lerp(COLORS.sunEvening, sunset)
        .lerp(COLORS.sunRain, grey * 0.7 * day)
        .lerp(COLORS.winterSun, cold * 0.7)
        .lerp(COLORS.coastSun, low * 0.8);
      sun.target.position.set(centre.x, ground, centre.z);
      sun.position.set(
        centre.x + SUN_BEARING.x * Math.cos(light) * 200,
        ground + Math.sin(light) * 200,
        centre.z + SUN_BEARING.y * Math.cos(light) * 200,
      );
      sun.target.updateMatrixWorld();

      moon.position.set(centre.x + 340, 420, centre.z - 820);
      moon.visible = day < 0.45;
      stars.position.set(centre.x, 0, centre.z);
      stars.material.opacity = (1 - smoothstep(day, 0.05, 0.4)) * 0.85 * (1 - grey);
      stars.visible = day < 0.9;
      updateShootingStar(running ? dt : 0, centre);
      // The northern lights, on clear nights on the coast and over the frozen sea.
      // There they hang to the north, ahead of the ship.
      const lights = Math.max(coast, polar) * smoothstep(1 - day, 0.45, 0.8) * (1 - grey);
      aurora.update(time, centre, lights, polar > coast ? 1.7 : 0);

      const open = 1 - shelter;
      // The roofs near enough to be over some of the rain or snow about the car. A roof built since the
      // ground was read may be over some of it, so then it is read again.
      if (roofs.length + shelters.length !== roofCount) {
        roofCount = roofs.length + shelters.length;
        readX.fill(UNREAD);
      }
      nearby.length = 0;
      for (const list of [roofs, shelters]) {
        for (const roof of list) {
          if ((roof.x - centre.x) ** 2 + (roof.z - centre.z) ** 2 < (roof.reach + COVER * 0.7) ** 2) nearby.push(roof);
        }
      }
      const roofed = nearby.length > 0;
      rainLines.visible = rainfall * open > 0.02;
      rainLines.material.opacity = rainfall * open * 0.55;
      if (rainLines.visible) {
        for (let i = 0, k = 0; i < RAIN_COUNT; i++, k += 6) {
          const seed = rainSeeds[i];
          const x = around(seed.x, centre.x, 75);
          const z = around(seed.z, centre.z, 75);
          let y = ground + ((((seed.y - time * seed.speed) % 35) + 35) % 35);
          if (roofed && sheltered(x, y, z)) y -= OUT_OF_SIGHT;
          rainPositions[k] = x;
          rainPositions[k + 1] = y;
          rainPositions[k + 2] = z;
          rainPositions[k + 3] = x - 0.18;
          rainPositions[k + 4] = y + 1.3;
          rainPositions[k + 5] = z + 0.08;
        }
        rainGeometry.attributes.position.needsUpdate = true;
      }

      snowfall.visible = winter * open > 0.02;
      snowfall.material.opacity = Math.min(1, winter * 1.4) * 0.8 * open;
      if (snowfall.visible) {
        snowSeeds.forEach((flake, i) => {
          const x = around(flake.x, centre.x, 70) + Math.sin(time * 0.5 + flake.phase) * 1.2;
          const z = around(flake.z, centre.z, 70) + Math.cos(time * 0.4 + flake.phase) * 1.2;
          const y = ground + ((((flake.y - time * flake.speed) % 24) + 24) % 24);
          snowPositions[i * 3] = x;
          snowPositions[i * 3 + 1] = roofed && sheltered(x, y, z) ? y - OUT_OF_SIGHT : y;
          snowPositions[i * 3 + 2] = z;
        });
        snowGeometry.attributes.position.needsUpdate = true;
      }

      blizzardFlakes.visible = storm * open > 0.02;
      blizzardFlakes.material.opacity = Math.min(1, storm * 1.5) * 0.95 * open;
      if (blizzardFlakes.visible) {
        // How far the wind has carried the air by now: it gusts, so it is the sum of its speeds.
        storming.carried.value = 6 * time - 5 * Math.cos(time * 0.5);
        storming.time.value = time;
        storming.middle.value.set(centre.x, ground, centre.z);
        // Every square of the ground the flakes can be over is read, before they are drawn.
        storming.roofed.value = roofed ? 1 : 0;
        if (roofed) {
          const half = BLIZZARD_SIZE / 2;
          for (let x = Math.floor(centre.x - half); x <= centre.x + half; x++) {
            for (let z = Math.floor(centre.z - half); z <= centre.z + half; z++) roofOver(x, z);
          }
          if (overheadChanged) overheadMap.needsUpdate = true;
          overheadChanged = false;
        }
      }

      // There are none out over snow.
      const flying = (1 - day) * (1 - grey) * open * (1 - Math.max(winter, coast, polar));
      flies.visible = day < 0.5 && flying > 0.02;
      setGlow(flies.material, flying * 0.85);
      if (flies.visible) {
        flySeeds.forEach((fly, i) => {
          const x = around(fly.x, centre.x, 100) + Math.sin(time * 0.3 + fly.phase) * 1.4;
          const z = around(fly.z, centre.z, 100);
          flyPositions[i * 3] = x;
          flyPositions[i * 3 + 1] = terrainHeight(x, z) + fly.y + Math.sin(time + fly.phase) * 0.5;
          flyPositions[i * 3 + 2] = z;
        });
        flyGeometry.attributes.position.needsUpdate = true;
      }
    },
  };
}
