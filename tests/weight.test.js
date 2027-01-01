// What the shapes of the world weigh (see scripts/weight.mjs), and that what makes them light is right wherever it is
// done: a tablet has the graphics card's memory and the page's in one, and not much of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { letGoOfShades } from '../src/world/build.js';
import { isReady } from '../src/world/packing.js';
import { total, weighWorld } from '../scripts/weight.mjs';

/**
 * The most the world inside the border may weigh, in MB: on the graphics card, and what stays in memory; all of it, the
 * land itself, and any one place. What it weighs now and a little more.
 */
const LIMITS = {
  everything: { card: 210, kept: 154 },
  scenery: { card: 36, kept: 24 },
  // The ambulances, the police cars and those parked by them are instances of the vehicles' own shapes, which aren't put in short.
  newtownstation: { card: 15, kept: 14.5 },
  place: { card: 14, kept: 10 },
};
const WHAT_TO_DO =
  'See where it goes with `npm run weight`, and `npm run weight -- <place>` mesh by mesh. What stands many times in one ' +
  'place is drawn as instances of one shape, what is never seen from near by needs fewer triangles, and a shader of its ' +
  'own or corners that move keep a shape from being made small (see letGoOfShades in src/world/build.js). Only then is a limit raised.';

const roots = [];
const weights = await weighWorld({
  shorten(root) {
    letGoOfShades(root);
    roots.push(root);
  },
});

test('the shapes of the world weigh no more than they may', () => {
  const over = [];
  const sum = { card: 0, kept: 0 };
  for (const [name, weight] of Object.entries(weights)) {
    for (const what of ['card', 'kept']) {
      const weighs = total(weight[what]) / 1e6;
      const limit = (LIMITS[name] ?? LIMITS.place)[what];
      sum[what] += weighs;
      if (weighs > limit) over.push(`${name}: ${weighs.toFixed(1)} MB ${what}, at most ${limit}`);
    }
  }
  for (const what of ['card', 'kept'])
    if (sum[what] > LIMITS.everything[what])
      over.push(`everything: ${sum[what].toFixed(1)} MB ${what}, at most ${LIMITS.everything[what]}`);
  assert.deepEqual(over, [], WHAT_TO_DO);
});

test('whatever draws a shape that is kept in short knows how', () => {
  const wrong = new Set();
  const { lambert } = THREE.ShaderLib;
  /** What is left of a lit shader's first half once `material` has had its way with it. */
  const shaderOf = material => {
    const shader = { ...lambert, uniforms: {}, defines: {} };
    material.onBeforeCompile(shader, {});
    return shader.vertexShader;
  };
  for (const root of roots) {
    root.traverse(mesh => {
      if (!mesh.isMesh) return;
      const shapes = new Set([mesh.geometry, ...(mesh.userData.shapes ?? [])]);
      const name = `${root.name}: ${mesh.name || [mesh.material].flat()[0].name || mesh.type}`;
      for (const { attributes, userData } of shapes) {
        if (userData?.grid) {
          if (!isReady(mesh)) wrong.add(`${name} is given a packed shape later than it was packed`);
          for (const material of [mesh.material].flat())
            if (/\bposition\b/.test(shaderOf(material)))
              wrong.add(`${name} takes the corners of a packed shape as metres`);
        }
        const color = attributes?.color;
        if (!color?.data || color.normalized) continue;
        for (const material of [mesh.material].flat()) {
          if (!material.vertexColors) continue;
          const own = shaderOf(material);
          if (material.isShaderMaterial || !/<color_vertex>|rootOfColor/.test(own))
            wrong.add(`${name} takes the colours its own way`);
          const { glow } = attributes;
          if (glow?.data && /\bglow\b/.test(own) && !own.includes('glowHere'))
            wrong.add(`${name} takes the glow its own way`);
        }
      }
    });
  }
  assert.deepEqual([...wrong], []);
});
