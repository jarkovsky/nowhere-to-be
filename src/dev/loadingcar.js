// Draws the title screen's car from the game's own model: the off-roader from its right side,
// front to the right of the picture, and one of its wheels on its own, so the page can turn the
// wheels as the car drives along its trail (see scripts/loadingcar.mjs, which saves the pictures,
// and the `.loading` rules in style.css, which hold the sizes it prints).
import * as THREE from 'three';
import { createCar } from '../vehicles/car.js';

/** Each pixel of a picture is the average of this many by this many drawn, for smooth edges. */
const SUPERSAMPLE = 3;
/** Clear pixels left round each picture, so nothing is cut at its edge. */
const MARGIN = 2;

/**
 * The pictures at `scale` pixels to the metre: `body` and `wheel` are image URLs of `type`, and the
 * sizes say where the wheels go, all in pixels of the body's picture with (0, 0) its top left.
 */
export async function drawLoadingCar({
  scale = 110,
  vehicle = 'offroader',
  color = 'orange',
  type = 'image/webp',
} = {}) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);

  const car = createCar({ mud: false, headlight: false });
  car.customize(color, [], vehicle);
  const scene = new THREE.Scene();
  // The same light as the garage's pictures, with the sun over the camera's shoulder.
  const sky = new THREE.HemisphereLight('#eef5ee', '#788567', 1.8);
  const sun = new THREE.DirectionalLight('#fff0cc', 2.4);
  sun.position.set(2.2, 2.4, -1.1);
  scene.add(sky, sun, sun.target, car.root);
  scene.updateMatrixWorld(true);

  /** Draws what is in the scene between z0 and z1 (front to back) and y0 and y1, and returns its picture. */
  function shoot(z0, z1, y0, y1) {
    const width = Math.ceil((z1 - z0) * scale) + MARGIN * 2;
    const height = Math.ceil((y1 - y0) * scale) + MARGIN * 2;
    const camera = new THREE.OrthographicCamera(
      -width / 2 / scale,
      width / 2 / scale,
      height / 2 / scale,
      -height / 2 / scale,
      0.1,
      40,
    );
    // From the car's right, where its front (-Z) is to the right of the picture.
    camera.position.set(20, (y0 + y1) / 2, (z0 + z1) / 2);
    camera.lookAt(0, (y0 + y1) / 2, (z0 + z1) / 2);
    renderer.setPixelRatio(1);
    renderer.setSize(width * SUPERSAMPLE, height * SUPERSAMPLE, false);
    renderer.render(scene, camera);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(renderer.domElement, 0, 0, width, height);
    return { url: canvas.toDataURL(type, 0.92), width, height, z0: z0 - MARGIN / scale, y1: y1 + MARGIN / scale };
  }

  const box = new THREE.Box3();
  const part = new THREE.Box3();
  /** The box round what is shown of `object`: the flag and the tent are there too, put away. */
  const measure = object => {
    box.makeEmpty();
    object.traverseVisible(mesh => {
      if (!mesh.isMesh) return;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      box.union(part.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld));
    });
    return box.clone();
  };

  // The body without its wheels, in a picture that reaches down to the ground and to the tyres' ends.
  const all = measure(car.root);
  for (const wheel of car.wheels) wheel.pivot.visible = false;
  const body = shoot(all.min.z, all.max.z, 0, all.max.y);

  // One wheel on its own, lit evenly from the camera so it looks the same whichever way up it is.
  car.body.visible = false;
  const right = car.wheels.filter(wheel => wheel.pivot.position.x > 0);
  const shown = right[0];
  shown.pivot.visible = true;
  sky.groundColor.copy(sky.color);
  sun.position.set(20, shown.pivot.position.y, shown.pivot.position.z);
  sun.target.position.copy(shown.pivot.position);
  sun.target.updateMatrixWorld();
  const round = measure(shown.pivot);
  const half = Math.max(round.max.y - round.min.y, round.max.z - round.min.z) / 2;
  const { y, z } = shown.pivot.position;
  const wheel = shoot(z - half, z + half, y - half, y + half);

  renderer.dispose();
  const px = metres => Math.round(metres * scale * 100) / 100;
  return {
    body: body.url,
    wheel: wheel.url,
    sizes: {
      width: body.width,
      height: body.height,
      wheel: wheel.width,
      // Where each wheel's middle is, from the left and from the top of the body's picture.
      wheels: right
        .map(({ pivot, radius }) => ({
          x: px(body.width / scale - (pivot.position.z - body.z0)),
          y: px(body.y1 - pivot.position.y),
          radius: px(radius),
        }))
        .sort((a, b) => a.x - b.x),
    },
  };
}
