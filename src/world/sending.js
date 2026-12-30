// Getting what is built while the car is driving to the graphics card a little at a time. A shape goes there the
// first time it is drawn, and a place has a few megabytes of them: were it simply shown once it is
// built, all of it would have to go over before that one frame could be drawn. So each of its shapes is
// drawn once beforehand, where nobody sees it and with none of its triangles, which sends it all the same.
// Only what is about to be drawn: a far land is fifty megabytes, most of which is never driven near, so
// the rest of it waits until the camera is.
import * as THREE from 'three';
import { aboutToShow } from './sight.js';

/** About how much is sent in one slice, in bytes: well under a millisecond's worth. */
const SHARE = 300 * 1024;
/** What is this near the camera, in metres, is sent whichever way it looks: it may turn round at any moment. */
const ABOUT = 200;
/** And what can be seen, or will be once the camera has gone this much further, is sent from however far off. */
const FURTHER = 40;
/** How many of the shapes that wait are looked at in a frame, to see whether the camera has come near. */
const LOOKS = 60;

const bytesOf = attribute => (attribute ? (attribute.data ?? attribute).array?.byteLength : 0) ?? 0;

/** How much a mesh is drawn with, in bytes. */
function sizeOf(mesh) {
  const { index, attributes } = mesh.geometry;
  let size = bytesOf(index) + bytesOf(mesh.instanceMatrix) + bytesOf(mesh.instanceColor);
  for (const name in attributes) size += bytesOf(attributes[name]);
  return size;
}

/** Sends what `renderer` will draw with, seen from `camera`, for whatever is built while the game runs. */
export function createSender(renderer, camera) {
  const scene = new THREE.Scene();
  scene.matrixWorldAutoUpdate = false;
  const eye = new THREE.Camera();
  const nowhere = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  // One stand-in for each kind of mesh, each with a material of its own, so none is made anew for another's sake.
  const standIn = mesh => {
    mesh.material = new THREE.MeshBasicMaterial({ colorWrite: false, depthTest: false, depthWrite: false });
    mesh.frustumCulled = false;
    return mesh;
  };
  const plain = standIn(new THREE.Mesh());
  const many = standIn(new THREE.InstancedMesh(undefined, undefined, 0));
  const tinted = standIn(new THREE.InstancedMesh(undefined, undefined, 0));
  tinted.setColorAt(0, new THREE.Color());
  // Their shaders are made while the game loads, with the rest.
  scene.children = [plain, many, tinted];
  renderer.setRenderTarget(nowhere);
  renderer.compile(scene, eye);
  renderer.setRenderTarget(null);

  function send(mesh) {
    const as = !mesh.isInstancedMesh ? plain : mesh.instanceColor ? tinted : many;
    as.geometry = mesh.geometry;
    if (mesh.isInstancedMesh) {
      as.instanceMatrix = mesh.instanceMatrix;
      as.instanceColor = mesh.instanceColor;
    }
    scene.children = [as];
    // It is no part of the frame, nor of what the frame is counted to have cost.
    const { info } = renderer;
    const { calls, triangles, points, lines } = info.render;
    const [target, counting] = [renderer.getRenderTarget(), info.autoReset];
    const { start, count } = mesh.geometry.drawRange;
    info.autoReset = false;
    mesh.geometry.setDrawRange(0, 0);
    renderer.setRenderTarget(nowhere);
    try {
      renderer.render(scene, eye);
    } finally {
      // Whatever happens to one shape, the picture is drawn where it was.
      renderer.setRenderTarget(target);
      mesh.geometry.setDrawRange(start, count);
      info.autoReset = counting;
      Object.assign(info.render, { calls, triangles, points, lines });
    }
  }

  /** The meshes not sent yet, { mesh, root, at }, `at` the sphere it lies in, and the one to be looked at next. */
  let waiting = [];
  let turn = 0;
  const frustum = new THREE.Frustum();
  const seen = new THREE.Matrix4();
  const lookOut = () =>
    frustum.setFromProjectionMatrix(seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const isDue = at => at.center.distanceTo(camera.position) - at.radius < ABOUT || aboutToShow(frustum, at, FURTHER);

  /** Where `mesh` lies, or null where that isn't known or changes: what is filled in round the camera as it goes. */
  function placeOf(mesh) {
    if (mesh.isInstancedMesh || !mesh.frustumCulled) return null;
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    mesh.updateWorldMatrix(true, false);
    return mesh.geometry.boundingSphere.clone().applyMatrix4(mesh.matrixWorld);
  }

  /** Has nothing under `root` wait any longer: once it is let go of, some of it can't be sent again (see drop in ground.js). */
  function forget(root) {
    waiting = waiting.filter(entry => entry.root !== root);
  }

  return {
    /**
     * Sends what is under `root` and near the camera or in the picture, a slice at a time (see core/slices.js),
     * and has the rest wait for goOn; with `none`, all of it.
     */
    *sending(root, none = false) {
      forget(root);
      const meshes = [];
      root.traverse(object => {
        if (object.isMesh) meshes.push(object);
      });
      lookOut();
      let [sent, looked] = [0, 0];
      for (const mesh of meshes) {
        if (++looked % 200 === 0) yield 'looking';
        const at = placeOf(mesh);
        // One of many things with nothing in it yet is filled in, and sent, once the camera is there.
        if (!at && mesh.count === 0) continue;
        if (none || (at && !isDue(at))) {
          if (at) waiting.push({ mesh, root, at });
          continue;
        }
        const size = sizeOf(mesh);
        if (sent && sent + size > SHARE) {
          yield 'sent';
          sent = 0;
        }
        send(mesh);
        sent += size;
      }
    },
    forget,
    /** Called once a frame: sends a little of what waits, if the camera has come near it or it is about to be seen. */
    goOn() {
      if (!waiting.length) return;
      lookOut();
      let sent = 0;
      for (let looks = Math.min(LOOKS, waiting.length); looks > 0 && sent < SHARE; looks--) {
        if (turn >= waiting.length) turn = 0;
        const { mesh, at } = waiting[turn];
        if (!isDue(at)) {
          turn++;
          continue;
        }
        waiting[turn] = waiting[waiting.length - 1];
        waiting.pop();
        send(mesh);
        sent += sizeOf(mesh);
      }
    },
    /**
     * Asks the graphics card what it needs to know of each shader under `root`, once they are compiled, one
     * a slice: it is asked the first time a shader is drawn with, and the page waits for the answer.
     */
    *meeting(root) {
      const materials = new Set();
      root.traverse(object => {
        for (const material of [object.material, object.customDepthMaterial].flat())
          if (material) materials.add(material);
      });
      for (const material of materials) {
        for (const program of renderer.properties.get(material).programs?.values() ?? []) {
          program.getUniforms();
          program.getAttributes();
          yield 'met';
        }
      }
    },
  };
}
