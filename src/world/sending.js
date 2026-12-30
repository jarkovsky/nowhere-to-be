// Getting what is built while the car is driving to the graphics card a little at a time. A shape goes there the
// first time it is drawn, and a place has a few megabytes of them: were it simply shown once it is
// built, all of it would have to go over before that one frame could be drawn. So each of its shapes is
// drawn once beforehand, where nobody sees it and with none of its triangles, which sends it all the same.
import * as THREE from 'three';

/** About how much is sent in one slice, in bytes: well under a millisecond's worth. */
const SHARE = 300 * 1024;

const bytesOf = attribute => (attribute ? (attribute.data ?? attribute).array?.byteLength : 0) ?? 0;

/** Sends what `renderer` will draw with, for whatever is built while the game runs. */
export function createSender(renderer) {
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
    renderer.render(scene, eye);
    renderer.setRenderTarget(target);
    mesh.geometry.setDrawRange(start, count);
    info.autoReset = counting;
    Object.assign(info.render, { calls, triangles, points, lines });
  }

  return {
    /** Sends everything under `root`, a slice at a time (see core/slices.js), but for the instanced meshes with nothing in them yet. */
    *sending(root) {
      const meshes = [];
      root.traverse(object => {
        if (object.isMesh && !(object.isInstancedMesh && object.count === 0)) meshes.push(object);
      });
      let sent = 0;
      for (const mesh of meshes) {
        const { index, attributes } = mesh.geometry;
        let size = bytesOf(index) + bytesOf(mesh.instanceMatrix) + bytesOf(mesh.instanceColor);
        for (const name in attributes) size += bytesOf(attributes[name]);
        if (sent && sent + size > SHARE) {
          yield 'sent';
          sent = 0;
        }
        send(mesh);
        sent += size;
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
