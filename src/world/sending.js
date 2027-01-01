// Getting what is built while the car is driving to the graphics card a little at a time. A shape goes there the
// first time it is drawn, and a place has a few megabytes of them: were it simply shown once it is
// built, all of it would have to go over before that one frame could be drawn. So each of its shapes is
// drawn once beforehand, where nobody sees it and with none of its triangles, which sends it all the same.
// Only what is about to be drawn: a far land is fifty megabytes, most of which is never driven near, so
// the rest of it waits until the camera is. And only so much of it in a frame, however soon the page is
// done with it: the graphics card still has to take it in, and no clock here says how long that takes.
import * as THREE from 'three';
import { aboutToShow } from './sight.js';

/** About how much is sent in one slice, in bytes: well under a millisecond's worth. */
const SHARE = 300 * 1024;
/** And once this much has been sent in a frame, the rest waits for the next one. */
const MOST = 1024 * 1024;
/** What is this near the camera, in metres, is sent whichever way it looks: it may turn round at any moment. */
const ABOUT = 200;
/** And what can be seen, or will be once the camera has gone this much further, is sent from however far off. */
const FURTHER = 40;
/** How many of the shapes that wait are looked at in a frame, to see whether the camera has come near. */
const LOOKS = 60;

/** The meshes in the scene that wait to be sent, as the camera isn't near them. */
const unsent = new WeakSet();
/** Whether `mesh` is there to be drawn but still waits to be sent: it had better not be drawn, or all of it goes there at once. */
export const awaitsSending = mesh => unsent.has(mesh);

const bytesOf = attribute => (attribute ? (attribute.data ?? attribute).array?.byteLength : 0) ?? 0;

/** How much a mesh is drawn with, in bytes. */
function sizeOf(mesh) {
  const { index, attributes } = mesh.geometry;
  let size = bytesOf(index) + bytesOf(mesh.instanceMatrix) + bytesOf(mesh.instanceColor);
  for (const name in attributes) size += bytesOf(attributes[name]);
  // The light of the panes may be in the same list as the colours (see shades.js).
  const { glow, color } = attributes;
  if (glow?.data && glow.data === color?.data) size -= bytesOf(glow);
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
  // What a large shape is sent with beforehand, one of its lists of numbers at a time.
  const bare = new THREE.BufferGeometry();
  bare.boundingSphere = new THREE.Sphere();
  bare.setDrawRange(0, 0);
  // Their shaders are made while the game loads, with the rest.
  scene.children = [plain, many, tinted];
  renderer.setRenderTarget(nowhere);
  renderer.compile(scene, eye);
  renderer.setRenderTarget(null);

  /** How much has been sent since goOn was last called, in bytes. */
  let sentNow = 0;

  /** Draws `as`, one of the stand-ins, with none of its triangles. */
  function draw(as) {
    scene.children = [as];
    // It is no part of the frame, nor of what the frame is counted to have cost.
    const { info } = renderer;
    const { calls, triangles, points, lines } = info.render;
    const [target, counting] = [renderer.getRenderTarget(), info.autoReset];
    const { start, count } = as.geometry.drawRange;
    info.autoReset = false;
    as.geometry.setDrawRange(0, 0);
    renderer.setRenderTarget(nowhere);
    try {
      renderer.render(scene, eye);
    } finally {
      // Whatever happens to one shape, the picture is drawn where it was.
      renderer.setRenderTarget(target);
      as.geometry.setDrawRange(start, count);
      info.autoReset = counting;
      Object.assign(info.render, { calls, triangles, points, lines });
    }
  }

  /**
   * A stand-in for `mesh` alone, one of many copies. The renderer takes where they stand off the graphics card once the mesh
   * it was given to draw is let go of, and has only been given this one if `mesh` never came into the picture.
   */
  function standInFor(mesh) {
    const { material } = mesh.instanceColor ? tinted : many;
    const as = Object.assign(new THREE.InstancedMesh(mesh.geometry, material, 0), { frustumCulled: false });
    as.instanceMatrix = mesh.instanceMatrix;
    as.instanceColor = mesh.instanceColor;
    const letGo = () => {
      mesh.removeEventListener('dispose', letGo);
      as.dispose();
    };
    mesh.addEventListener('dispose', letGo);
    return as;
  }

  /** Sends all that `mesh` is drawn with that isn't there yet. */
  function send(mesh) {
    unsent.delete(mesh);
    if (mesh.isInstancedMesh) return draw(standInFor(mesh));
    plain.geometry = mesh.geometry;
    draw(plain);
  }

  /** Sends one of the lists of numbers a shape is made of, by itself: its `index`, or one of its attributes. */
  function sendAlone(attribute, index) {
    bare.attributes = index ? {} : { position: attribute };
    bare.index = index ? attribute : null;
    plain.geometry = bare;
    draw(plain);
    bare.attributes = {};
    bare.index = null;
  }

  /** The pictures that have been sent. */
  const pictures = new WeakSet();

  // A list is always sent whole, as the renderer has no other way: the longest there is takes two megabytes. Only smaller
  // meshes would make it less, and more of them would cost every frame they are drawn in.
  /** Sends `mesh`, one with a great many corners or pictures of its own in several slices, and gives how much the last of them sent. */
  function* inShares(mesh) {
    for (const material of [mesh.material].flat()) {
      for (const name in material) {
        const picture = material[name];
        // One that hasn't come yet is sent once it is drawn with, whenever that is.
        if (!picture?.isTexture || !picture.version || pictures.has(picture)) continue;
        pictures.add(picture);
        renderer.initTexture(picture);
        sentNow += (picture.image?.width ?? 0) * (picture.image?.height ?? 0) * 4;
        yield 'sent';
      }
    }
    let size = sizeOf(mesh);
    if (size > SHARE) {
      const { index, attributes } = mesh.geometry;
      for (const attribute of [index, ...Object.values(attributes)]) {
        if (
          !attribute ||
          (attribute === attributes.glow && attribute.data && attribute.data === attributes.color?.data)
        )
          continue;
        // Asked before, as it may be let go of once it is there (see lettingGoOfShades in build.js).
        const part = bytesOf(attribute);
        sendAlone(attribute, attribute === index);
        sentNow += part;
        size -= part;
        yield 'sent';
      }
    }
    // With all its lists there this costs next to nothing, and has them let go of with the shape.
    send(mesh);
    sentNow += size;
    return size;
  }

  /** The meshes not sent yet, { mesh, root, at, soon }, `at` the sphere it lies in, and the one to be looked at next. */
  let waiting = [];
  let turn = 0;
  /** The one being sent, `{ root, slices }`, if it takes more than one frame. */
  let going = null;
  const frustum = new THREE.Frustum();
  const seen = new THREE.Matrix4();
  const lookOut = () =>
    frustum.setFromProjectionMatrix(seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const isDue = ({ at, soon }) => {
    const away = at.center.distanceTo(camera.position) - at.radius;
    if (away > at.within + FURTHER) return false;
    return away < ABOUT || ((!soon || soon(camera.position)) && aboutToShow(frustum, at, FURTHER));
  };

  const bounds = new THREE.Box3();
  /** The sphere the copies of `mesh` lie in. Worked out for the sender alone: some may not be in their places yet. */
  function aboutCopies(mesh) {
    const known = mesh.boundingSphere;
    if (!known) mesh.computeBoundingSphere();
    const sphere = mesh.boundingSphere.clone();
    mesh.boundingSphere = known;
    return sphere;
  }

  /** Where `mesh` lies, or null where that isn't known or changes: what is filled in round the camera as it goes. */
  function placeOf(mesh, top) {
    if (!mesh.frustumCulled || mesh.count === 0) return null;
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    mesh.updateWorldMatrix(true, false);
    const { boundingSphere, boundingBox } = mesh.geometry;
    const at = (mesh.isInstancedMesh ? aboutCopies(mesh) : boundingSphere.clone()).applyMatrix4(mesh.matrixWorld);
    // The writing on a sign has a picture of its own, and there are a hundred signs: it is only drawn from near by.
    at.within = mesh.userData.within ?? Infinity;
    // A town in one mesh lies in a sphere that stands out over every hill, though none of the houses do.
    at.top = Math.min(top, at.center.y + at.radius);
    if (boundingBox && !mesh.isInstancedMesh)
      at.top = Math.min(at.top, bounds.copy(boundingBox).applyMatrix4(mesh.matrixWorld).max.y);
    return at;
  }

  /** Has nothing under `root` wait any longer: once it is let go of, some of it can't be sent again (see drop in ground.js). */
  function forget(root) {
    waiting = waiting.filter(entry => {
      if (entry.root !== root) return true;
      unsent.delete(entry.mesh);
      return false;
    });
    if (going?.root === root) going = null;
  }

  return {
    /**
     * Sends what is under `root` and near the camera or in the picture, a slice at a time (see core/slices.js),
     * and has the rest wait for goOn; with `none`, all of it. Nothing under it stands higher than `top`, and it is not
     * in the picture, however near its shapes are to being, unless `soon({ x, y, z })` for where the camera is. What
     * lies where `there(sphere)` was drawn already, and is no longer to be kept from being drawn.
     */
    *sending(root, { none = false, top = Infinity, soon = null, there = () => false } = {}) {
      forget(root);
      const meshes = [];
      root.traverse(object => {
        if (object.isMesh) meshes.push(object);
      });
      lookOut();
      let [sent, looked] = [0, 0];
      for (const mesh of meshes) {
        if (++looked % 200 === 0) yield 'looking';
        const at = placeOf(mesh, top);
        // One of many things with nothing in it yet is filled in, and sent, once the camera is there.
        if (!at && mesh.count === 0) continue;
        if (none || (at && !isDue({ at, soon }))) {
          if (at) {
            waiting.push({ mesh, root, at, soon });
            if (!there(at)) unsent.add(mesh);
          }
          continue;
        }
        if (sent && sent + sizeOf(mesh) > SHARE) {
          yield 'sent';
          sent = 0;
        }
        sent += yield* inShares(mesh);
      }
    },
    forget,
    /** True once so much has been sent in this frame that more had better wait for the next. */
    full: () => sentNow >= MOST,
    /** Called once a frame: sends a little of what waits, if the camera has come near it or it is about to be seen. */
    goOn() {
      sentNow = 0;
      if (going) {
        if (going.slices.next().done) going = null;
        return;
      }
      if (!waiting.length) return;
      lookOut();
      for (let looks = Math.min(LOOKS, waiting.length); looks > 0 && sentNow < SHARE; looks--) {
        if (turn >= waiting.length) turn = 0;
        const { mesh, root } = waiting[turn];
        if (!isDue(waiting[turn])) {
          turn++;
          continue;
        }
        waiting[turn] = waiting[waiting.length - 1];
        waiting.pop();
        const slices = inShares(mesh);
        if (slices.next().done) continue;
        going = { root, slices };
        return;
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
