import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TINTED_COLOR, foliageMaterial } from '../src/world/detail.js';

test("the trees' own tints only go on the parts marked tinted, so the trunks keep their colour", () => {
  // If three's colour chunk changes, the line to change may no longer be found.
  assert.ok(TINTED_COLOR.includes('mix( vec3( 1.0 ), instanceColor.xyz, tinted )'));
  const shader = {
    uniforms: {},
    vertexShader: THREE.ShaderLib.lambert.vertexShader,
    fragmentShader: THREE.ShaderLib.lambert.fragmentShader,
  };
  foliageMaterial('trees').onBeforeCompile(shader);
  assert.ok(shader.vertexShader.includes('instanceColor.xyz, tinted'));
  assert.ok(!shader.vertexShader.includes('#include <color_vertex>'));
});

test('long grass is pushed over by a car as a crop is, and the low plants are not', () => {
  const shader = {
    uniforms: {},
    vertexShader: THREE.ShaderLib.lambert.vertexShader,
    fragmentShader: THREE.ShaderLib.lambert.fragmentShader,
  };
  const long = foliageMaterial('meadow', 150);
  long.onBeforeCompile(shader);
  assert.ok('PUSHED_OVER' in long.defines);
  // It bows ahead of a car as the crops' stalks do, and swings back as the car lets go.
  assert.ok(shader.vertexShader.includes('vec3 lay = trampledCrop( root );'));
  assert.ok(shader.vertexShader.includes('trampleSprung( root.xz )'));
  assert.ok(shader.uniforms.trampleTime, 'the clock the swing goes by');
  for (const kind of ['grass', 'trees', 'boughs']) assert.ok(!('PUSHED_OVER' in foliageMaterial(kind, 150).defines));
});
