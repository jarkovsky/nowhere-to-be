// Shapes are modelled in Blender, not typed in code (AGENTS.md). This holds what is still typed to the record in
// models/typed.json, file by file, and tries the count itself on small files written out here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lowered, readRecord, sourcesIn, standing, typedShapes } from '../scripts/typed.mjs';

/** A small world of files to count in: a builder, a shed that is a thing, a place that asks for it, and the ground. */
const BUILD = `
import * as THREE from 'three';
export class PartsBuilder {
  box(w, h, d) { return this.add(new THREE.BoxGeometry(w, h, d)); }
  add(geometry) { return geometry; }
}`;
const SHED = `
import * as THREE from 'three';
import { PartsBuilder } from './build.js';
export function shed(parts) {
  parts.box(4, 3, 5);
  parts.add(new THREE.ConeGeometry(3, 1, 4));
}
export const empty = () => new PartsBuilder();`;
const YARD = `
import { shed } from './shed.js';
export function yard(parts) {
  shed(parts);
  for (let i = 0; i < 3; i++) parts.beam(i, 0, i + 1, 1);
}`;
const GROUND = `
import * as THREE from 'three';
export function ground(corners) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(corners, 3));
  return [geometry, new THREE.PlaneGeometry(9, 9)];
}`;
const FILES = { 'src/build.js': BUILD, 'src/shed.js': SHED, 'src/yard.js': YARD, 'src/ground.js': GROUND };
const RECORD = {
  thing: { 'src/shed.js': 2, 'src/yard.js': 2 },
  mixed: { 'src/build.js': { shapes: 1, why: 'the builder, which the land is typed with too' } },
  land: { 'src/ground.js': 'the ground' },
};

const world = (changes = {}) => new Map(Object.entries({ ...FILES, ...changes }).filter(([, text]) => text !== null));
const counts = (sources, record = RECORD) =>
  Object.fromEntries([...typedShapes(sources, record)].map(([file, shapes]) => [file, shapes.length]));
const faultsOf = (changes, record = RECORD) => standing(world(changes), record).faults;

test('the game types no more shapes in any file than models/typed.json records for it', () => {
  const started = performance.now();
  const { faults, rows } = standing(sourcesIn(), readRecord());
  assert.deepEqual(faults, [], `\n\n${faults.join('\n\n')}\n`);
  assert.ok(rows.length > 50, 'the record and the count have come apart: hardly a file is counted');
  // It reads every file of the game and builds nothing: a few seconds on a busy machine, well under one alone.
  assert.ok(performance.now() - started < 30_000, 'counting the typed shapes has become slow');
});

test('a shape is counted where it is made and where it is asked for, and the land is not counted', () => {
  assert.deepEqual(counts(world()), { 'src/build.js': 1, 'src/shed.js': 2, 'src/yard.js': 2 });
  const shapes = typedShapes(world(), RECORD);
  assert.deepEqual(
    shapes.get('src/shed.js').map(shape => shape.what),
    ['.box()', 'new ConeGeometry'],
  );
  assert.deepEqual(
    shapes.get('src/yard.js').map(shape => [shape.line, shape.what]),
    [
      [4, 'shed()'],
      [5, '.beam()'],
    ],
  );
  // Recorded as nothing at all, the ground's corners and its plane are shapes like any other.
  assert.equal(counts(world(), {})['src/ground.js'], 2);
});

test('one shape more than the record allows fails, and says which file, how many and what to do', () => {
  const [fault, ...others] = faultsOf({ 'src/shed.js': `${SHED}\nexport const door = parts => parts.box(1, 2, 0.1);` });
  assert.deepEqual(others, []);
  assert.match(fault, /^src\/shed\.js types 3 shapes, 1 more than the 2 that models\/typed\.json records for it\./);
  assert.match(fault, /Model it in Blender instead \(AGENTS\.md, "Shapes are modelled, not typed"\)/);
});

test('a helper asked for once more counts, though no shape is typed where it is asked for', () => {
  const [fault] = faultsOf({ 'src/yard.js': `${YARD}\nexport const second = parts => shed(parts);` });
  assert.match(fault, /^src\/yard\.js types 3 shapes, 1 more than the 2/);
  // A helper of its own, with the shape one step further down, counts just the same.
  const through = `${YARD}\nconst lean = parts => shed(parts);\nexport const third = parts => lean(parts);`;
  assert.match(faultsOf({ 'src/yard.js': through })[0], /^src\/yard\.js types 4 shapes, 2 more than the 2/);
});

test('shapes typed in a file the record does not have fail, until it is recorded as land with its reason', () => {
  const pond = `import * as THREE from 'three';\nexport const pond = () => new THREE.CircleGeometry(6, 24);`;
  const [fault] = faultsOf({ 'src/pond.js': pond });
  assert.match(fault, /^src\/pond\.js types 1 shape and is not in models\/typed\.json\./);
  assert.match(fault, /record it under "land" with the reason/);
  assert.deepEqual(
    faultsOf({ 'src/pond.js': pond }, { ...RECORD, land: { ...RECORD.land, 'src/pond.js': 'water' } }),
    [],
  );
  const [unsaid] = faultsOf({ 'src/pond.js': pond }, { ...RECORD, land: { ...RECORD.land, 'src/pond.js': '' } });
  assert.match(unsaid, /^src\/pond\.js is recorded as land with no reason/);
});

test('a land file that asks for a thing fails, and one that uses the builder does not', () => {
  const builder = `${GROUND}\nexport const bank = parts => parts.box(9, 1, 2);`;
  assert.deepEqual(faultsOf({ 'src/ground.js': builder }), []);
  const asks = `${GROUND}\nimport { shed } from './shed.js';\nexport const hut = parts => shed(parts);`;
  const [fault] = faultsOf({ 'src/ground.js': asks });
  assert.match(fault, /^src\/ground\.js is recorded as land, and asks for 1 typed shape made elsewhere \(line 9\)/);
});

test('tools and the functions that only rearrange a shape are not counted', () => {
  const viewer = `import * as THREE from 'three';\nexport const marker = () => new THREE.SphereGeometry(1);`;
  const tool = { 'src/dev/': 'tools for working on the game' };
  assert.deepEqual(faultsOf({ 'src/dev/viewer.js': viewer }, { ...RECORD, tool }), []);
  const copied = `
import * as THREE from 'three';
export function halves(model) {
  const half = new THREE.BufferGeometry();
  half.setAttribute('position', model.getAttribute('position').clone());
  return half;
}
export const both = model => [halves(model), halves(model)];`;
  assert.equal(counts(world({ 'src/copy.js': copied }))['src/copy.js'], 3);
  const copies = { 'src/copy.js': { halves: "a model's shape cut in two" } };
  assert.equal(counts(world({ 'src/copy.js': copied }), { ...RECORD, copies })['src/copy.js'], undefined);
});

test('a method is followed to its class, and by its name alone only when every class agrees on it', () => {
  const kit = `
import * as THREE from 'three';
export class Kit {
  wall(length) { return new THREE.BoxGeometry(length, 3, 0.3); }
  name() { return 'kit'; }
}`;
  const house = `
import { Kit } from './kit.js';
const kit = new Kit();
export const front = () => [kit.wall(5), kit.name()];
export const side = other => [other.wall(4), other.name(), other.push(1), console.log(other)];`;
  const sources = world({ 'src/kit.js': kit, 'src/house.js': house });
  assert.deepEqual(
    typedShapes(sources, RECORD)
      .get('src/house.js')
      .map(shape => shape.line),
    [4, 5],
  );
  // Once another class has a `wall` that makes nothing, a wall asked of something unknown is nobody's.
  const fence = `export class Fence {\n  wall() {\n    return null;\n  }\n}`;
  assert.equal(
    typedShapes(world({ 'src/kit.js': kit, 'src/house.js': house, 'src/fence.js': fence }), RECORD).get('src/house.js')
      .length,
    1,
  );
});

test('the shapes in a function recorded as a fallback are counted, and told apart', () => {
  const both = `${SHED}\nexport const shedInCode = parts => parts.box(4, 3, 5);`;
  const record = {
    ...RECORD,
    thing: { ...RECORD.thing, 'src/shed.js': 3 },
    fallbackIn: { 'src/shed.js': { shedInCode: 'the shed (shed)' } },
  };
  const { faults, rows } = standing(world({ 'src/shed.js': both }), record);
  assert.deepEqual(faults, []);
  assert.deepEqual(rows.find(row => row.file === 'src/shed.js').fallbacks, { shedInCode: 1 });
});

test('removing shapes passes, and lowering the record takes it down to what is left and never up', () => {
  const less = { 'src/shed.js': SHED.replace('  parts.box(4, 3, 5);\n', ''), 'src/yard.js': null };
  assert.deepEqual(faultsOf(less), []);
  const { record, changes } = lowered(world(less), RECORD);
  assert.deepEqual(record.thing, { 'src/shed.js': 1 });
  assert.deepEqual(record.mixed, RECORD.mixed);
  assert.deepEqual(record.land, RECORD.land);
  assert.equal(changes.length, 2);
  // More shapes than the record has, and a file it does not have: lowering changes nothing, and the test still fails.
  const more = { 'src/shed.js': `${SHED}\nexport const door = parts => parts.box(1, 2, 0.1);`, 'src/new.js': SHED };
  const kept = lowered(world(more), RECORD);
  assert.deepEqual(kept.record, RECORD);
  assert.deepEqual(kept.changes, []);
  assert.equal(faultsOf(more).length, 2);
});
