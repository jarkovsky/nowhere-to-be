// What the shapes of the world weigh: how many bytes of them the graphics card is given and how many stay in
// memory, once everything is built and has been drawn. `npm run weight` prints it by place and by what it goes on,
// and tests/weight.test.js holds it under its limits.
//
//   npm run weight                 the world, and its heaviest places
//   npm run weight -- porttown     one place, mesh by mesh
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import '../tests/dom.js';
import { letGoOfShades } from '../src/world/build.js';

/** What the lists of numbers a shape is made of are counted as. */
export const KINDS = ['positions', 'normals', 'colours', 'index', 'instances', 'other'];
const KIND_OF = { position: 'positions', normal: 'normals', color: 'colours' };

/** The lists of numbers `mesh` is drawn with, each with what it is counted as. */
function listsOf({ geometry, instanceMatrix, instanceColor }) {
  const lists = Object.entries(geometry.attributes).map(([name, list]) => [
    KIND_OF[name] ?? (list.isInstancedBufferAttribute ? 'instances' : 'other'),
    list,
  ]);
  return [...lists, ['index', geometry.index], ['instances', instanceMatrix], ['instances', instanceColor]]
    .filter(([, list]) => list)
    .map(([kind, list]) => [kind, list.data ?? list]);
}

const nothing = () => Object.fromEntries(KINDS.map(kind => [kind, 0]));
/** All of what was counted, in bytes. */
export const total = counted => Object.values(counted).reduce((sum, bytes) => sum + bytes, 0);

/**
 * Something that weighs what is under one `root` after another: the bytes that go to the graphics card, `card`, and
 * those that stay in memory once they are there, `kept`, by kind. What two roots share counts for the first.
 */
export function createScales() {
  const counted = new Set();
  return root => {
    const [card, kept] = [nothing(), nothing()];
    const meshes = [];
    root.traverse(mesh => {
      if (!mesh.geometry) return;
      const own = { mesh, card: 0, kept: 0 };
      for (const [kind, list] of listsOf(mesh)) {
        if (counted.has(list) || !list.array) continue;
        counted.add(list);
        const { byteLength } = list.array;
        card[kind] += byteLength;
        own.card += byteLength;
        // As the renderer does once it has sent them.
        list.onUploadCallback();
        if (!list.array) continue;
        kept[kind] += byteLength;
        own.kept += byteLength;
      }
      const { shade } = mesh.geometry.userData;
      if (shade && !counted.has(shade)) {
        counted.add(shade);
        kept.other += shade.byteLength;
        own.kept += shade.byteLength;
      }
      if (own.card) meshes.push(own);
    });
    return { card, kept, meshes };
  };
}

/** Builds the world inside the border, as the game does, and weighs it: { name: { card, kept, meshes } }, the land itself as `scenery`. */
export async function weighWorld({ shorten = letGoOfShades } = {}) {
  const { buildLandmarks, landmarkCensus } = await import('../src/world/landmarks/index.js');
  const { createLater } = await import('../src/world/later.js');
  const { buildScenery } = await import('../src/world/scenery.js');
  const scene = new THREE.Scene();
  const weigh = createScales();
  const weights = {};
  const drawn = (name, root) => {
    shorten(root);
    weights[name] = weigh(root);
  };
  const late = [];
  const later = createLater(root => root && late.push(root));
  const scenery = buildScenery(scene, later);
  const landmarks = buildLandmarks(scene, [...scenery.obstacles], later, landmarkCensus());
  drawn('scenery', scene.getObjectByName('scenery'));
  for (const [name, { group }] of Object.entries(landmarks.places)) if (group) drawn(name, group);
  later.all(0, 0);
  for (const root of late) drawn(root.name || 'unnamed', root);
  return weights;
}

const MB = bytes => (bytes / 1e6).toFixed(1).padStart(8);

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const weights = await weighWorld();
  const [wanted] = process.argv.slice(2);
  if (wanted) {
    for (const { mesh, card, kept } of weights[wanted].meshes.sort((a, b) => b.card - a.card).slice(0, 40)) {
      const { attributes, index } = mesh.geometry;
      const lists = `${attributes.position.count} corners${index ? `, ${index.count / 3} triangles` : ''}`;
      console.log(MB(card), MB(kept), ` ${mesh.name || mesh.material?.name || mesh.type} ${lists} x${mesh.count ?? 1}`);
    }
  } else {
    const names = Object.keys(weights).sort((a, b) => total(weights[b].card) - total(weights[a].card));
    const sum = what =>
      Object.fromEntries(KINDS.map(kind => [kind, names.reduce((all, name) => all + weights[name][what][kind], 0)]));
    console.log(`${''.padEnd(18)}${['card', ...KINDS, 'kept'].map(title => title.padStart(10)).join('')}   MB`);
    const row = (name, card, kept) =>
      console.log(
        name.padEnd(18) +
          [total(card), ...KINDS.map(kind => card[kind]), total(kept)].map(bytes => `  ${MB(bytes)}`).join(''),
      );
    row('everything', sum('card'), sum('kept'));
    for (const name of names.slice(0, 30)) row(name, weights[name].card, weights[name].kept);
  }
}
