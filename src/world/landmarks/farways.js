// The ways out to the far lands, as far as the border: the road up from where it leaves the land it
// starts in and through the gap in the mountains, the fence either side of it there, and a picture
// sign either side of the turning. Beyond the border each land lays its own (see farbuild.js).
import * as THREE from 'three';
import { PartsBuilder, vertexColorMaterial } from '../build.js';
import { GRAVEL, TRACKS, insideNearFence } from '../layout.js';
import { neckLines, postGeometry, postsAndRails, railGeometry, waySlices } from '../wayside.js';
import { paintVisit, pictureSign } from './signs.js';

/** The strip stops this far short of the border, and the land's own goes on from there. */
export const SHORT_OF_BORDER = 6;

/** A swamp tree, its foot spread wide in the water and moss hanging from its limbs, with a heron beside it. */
const paintSwampSign = paintVisit(ctx => {
  ctx.translate(150, 104);
  ctx.beginPath();
  ctx.moveTo(-72, 56);
  ctx.quadraticCurveTo(-48, 40, -46, -34);
  ctx.lineTo(-30, -34);
  ctx.quadraticCurveTo(-28, 40, -4, 56);
  ctx.closePath();
  ctx.fill();
  for (const [x, y, rx] of [
    [-38, -56, 46],
    [-66, -36, 32],
    [-10, -34, 32],
  ]) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, 17, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineWidth = 5;
  for (const [x, long] of [
    [-86, 26],
    [-68, 38],
    [-6, 38],
    [12, 24],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x, -30);
    ctx.lineTo(x, -30 + long);
    ctx.stroke();
  }
  // The heron: its legs, its body, its bent neck and its beak.
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(60, 56);
  ctx.lineTo(60, 16);
  ctx.moveTo(70, 56);
  ctx.lineTo(68, 16);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(66, 6, 25, 11, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(48, 0);
  ctx.quadraticCurveTo(30, -18, 46, -30);
  ctx.quadraticCurveTo(54, -40, 44, -48);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(48, -54);
  ctx.lineTo(16, -44);
  ctx.lineTo(46, -42);
  ctx.closePath();
  ctx.fill();
  // The water.
  for (const y of [62, 76]) {
    ctx.beginPath();
    ctx.moveTo(-104, y);
    for (let x = -104; x < 104; x += 26)
      (ctx.quadraticCurveTo(x + 6.5, y - 6, x + 13, y), ctx.quadraticCurveTo(x + 19.5, y + 6, x + 26, y));
    ctx.stroke();
  }
});

/** Two big leaves over a waterfall into a pool, for the rainforest. */
const paintJungleSign = paintVisit(ctx => {
  ctx.translate(150, 104);
  // The rock either side, and the water falling between.
  ctx.beginPath();
  ctx.moveTo(-104, -40);
  ctx.lineTo(-24, -40);
  ctx.lineTo(-30, 44);
  ctx.lineTo(-104, 60);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(104, -40);
  ctx.lineTo(24, -40);
  ctx.lineTo(30, 44);
  ctx.lineTo(104, 60);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 6;
  for (const x of [-12, 0, 12]) {
    ctx.beginPath();
    ctx.moveTo(x, -38);
    ctx.lineTo(x, 42);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(0, 62, 54, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // The leaves, each with its rib.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.translate(20, -44);
    ctx.rotate(-0.3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(34, -46, 96, -12);
    ctx.quadraticCurveTo(46, 14, 0, 0);
    ctx.fill();
    ctx.strokeStyle = '#7a4d2e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(8, -4);
    ctx.quadraticCurveTo(44, -20, 82, -13);
    ctx.stroke();
    ctx.restore();
  }
});

/** A moose before a range of peaks, for the northwoods. */
const paintNorthSign = paintVisit(ctx => {
  ctx.translate(150, 104);
  // The peaks behind.
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.moveTo(-108, 60);
  ctx.lineTo(-62, -44);
  ctx.lineTo(-34, -4);
  ctx.lineTo(8, -84);
  ctx.lineTo(50, -10);
  ctx.lineTo(70, -36);
  ctx.lineTo(108, 60);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  // The moose side on: its humped body, its long legs, its heavy head, and its wide antlers.
  ctx.beginPath();
  ctx.moveTo(60, 10);
  ctx.quadraticCurveTo(20, -4, -18, -22);
  ctx.quadraticCurveTo(-40, -18, -42, 14);
  ctx.quadraticCurveTo(-10, 36, 58, 34);
  ctx.closePath();
  ctx.fill();
  for (const x of [-34, -20, 40, 53]) ctx.fillRect(x - 4, 18, 9, 58);
  ctx.beginPath();
  ctx.moveTo(-26, -20);
  ctx.lineTo(-52, -26);
  ctx.lineTo(-84, 0);
  ctx.quadraticCurveTo(-84, 14, -70, 12);
  ctx.lineTo(-38, 8);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 6;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(-48, -26);
    ctx.scale(side, 1);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(12, -12);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8, -8);
    ctx.quadraticCurveTo(40, -8, 46, -40);
    ctx.lineTo(36, -26);
    ctx.lineTo(32, -42);
    ctx.lineTo(24, -26);
    ctx.lineTo(16, -38);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
});

/** A stone arch on a ledge with the sun low behind it, for the canyonlands. */
const paintArchSign = paintVisit(ctx => {
  ctx.translate(150, 104);
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.arc(8, 14, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // The arch: thick at its feet, thinner over the top.
  ctx.beginPath();
  ctx.moveTo(-94, 58);
  ctx.lineTo(-84, 6);
  ctx.quadraticCurveTo(-72, -46, -34, -62);
  ctx.lineTo(18, -66);
  ctx.quadraticCurveTo(70, -58, 80, -4);
  ctx.lineTo(92, 58);
  ctx.lineTo(46, 58);
  ctx.quadraticCurveTo(52, 2, 34, -20);
  ctx.quadraticCurveTo(10, -44, -22, -32);
  ctx.quadraticCurveTo(-50, -14, -44, 58);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-108, 58, 216, 12);
});

/** An elephant under a flat-topped tree, for the savanna. */
const paintSavannaSign = paintVisit(ctx => {
  ctx.translate(150, 104);
  // The tree: a leaning trunk that forks, and its crown spread flat.
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(74, 66);
  ctx.quadraticCurveTo(74, 10, 58, -34);
  ctx.moveTo(73, 14);
  ctx.quadraticCurveTo(84, -12, 92, -34);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-6, -40);
  ctx.quadraticCurveTo(10, -76, 58, -74);
  ctx.quadraticCurveTo(104, -72, 112, -40);
  ctx.quadraticCurveTo(54, -28, -6, -40);
  ctx.fill();
  // The elephant, side on: its back, its legs, its head with the trunk hanging down.
  ctx.beginPath();
  ctx.moveTo(38, 66);
  ctx.lineTo(38, 18);
  ctx.quadraticCurveTo(34, -10, 0, -12);
  ctx.quadraticCurveTo(-26, -14, -40, -4);
  ctx.quadraticCurveTo(-74, -22, -86, 8);
  ctx.quadraticCurveTo(-96, 36, -92, 64);
  ctx.lineTo(-83, 64);
  ctx.quadraticCurveTo(-84, 40, -72, 28);
  ctx.quadraticCurveTo(-56, 34, -46, 26);
  ctx.lineTo(-42, 66);
  ctx.lineTo(-22, 66);
  ctx.lineTo(-20, 38);
  ctx.lineTo(16, 38);
  ctx.lineTo(18, 66);
  ctx.closePath();
  ctx.fill();
  // The edge of its ear and its tusk, left as the board.
  ctx.save();
  ctx.strokeStyle = '#7a4d2e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-42, -4);
  ctx.quadraticCurveTo(-22, 8, -36, 26);
  ctx.quadraticCurveTo(-50, 24, -54, 8);
  ctx.stroke();
  ctx.restore();
  ctx.fillRect(-108, 66, 216, 8);
});

/** A geyser before a hill, for the highlands. */
const paintGeyserSign = paintVisit(ctx => {
  ctx.translate(150, 104);
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.moveTo(-40, 62);
  ctx.lineTo(28, -44);
  ctx.lineTo(48, -26);
  ctx.lineTo(62, -36);
  ctx.lineTo(110, 62);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  // The water going up, wider the higher it is, and its cloud drifting to one side.
  ctx.beginPath();
  ctx.moveTo(-54, 50);
  ctx.quadraticCurveTo(-54, 0, -66, -36);
  ctx.lineTo(-26, -36);
  ctx.quadraticCurveTo(-38, 0, -38, 50);
  ctx.closePath();
  ctx.fill();
  for (const [x, y, r] of [
    [-62, -44, 20],
    [-36, -56, 24],
    [-8, -62, 17],
    [12, -72, 11],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Its pool, and the drops that fall beside it.
  ctx.beginPath();
  ctx.ellipse(-46, 56, 46, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 5;
  for (const [x, y] of [
    [-82, -8],
    [-76, 18],
    [-12, -14],
    [-18, 14],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 12);
    ctx.stroke();
  }
  ctx.fillRect(-108, 66, 216, 7);
});

const PICTURES = {
  swamp: paintSwampSign,
  rainforest: paintJungleSign,
  northwoods: paintNorthSign,
  canyonlands: paintArchSign,
  savanna: paintSavannaSign,
  highlands: paintGeyserSign,
};

/** The way a far land's road leaves, `{ path, half }`: a gravel road, or a track. */
export function turningOf(land) {
  const [first] = land.road.samples;
  const gravel = GRAVEL.find(path => path.isNear(first.x, first.z, 4));
  if (gravel) return { path: gravel, half: 3.4 };
  return { path: TRACKS.map(entry => entry.path).find(path => path.isNear(first.x, first.z, 4)), half: 1.17 };
}

/** Builds the way out to `land`, a slice at a time. */
export const farWaySlices = land =>
  function* (group) {
    const { road, border } = land;
    const turning = turningOf(land);
    const meets = [{ road: turning.path, half: turning.half }];
    group.add(...(yield* waySlices(land.ways[0], { to: border - SHORT_OF_BORDER, meets })));

    // The fence, from where the road goes out through the one round the land it starts in.
    const lines = neckLines(land, 0, border - SHORT_OF_BORDER);
    const { posts, rails } = postsAndRails(lines, (x, z) => !insideNearFence(x, z, -1.8));
    for (const [items, geometry] of [
      [posts, postGeometry()],
      [rails, railGeometry()],
    ]) {
      const mesh = new THREE.InstancedMesh(geometry, vertexColorMaterial, items.length);
      items.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    yield 'fence';

    // A picture sign a little way along the way it leaves in either direction, on its own side, and clear of the wheels.
    const parts = new PartsBuilder();
    const near = turning.path.nearest(road.at(14).x, road.at(14).z);
    const side = Math.sign(near.side) || 1;
    for (const along of [-16, 16]) {
      const p = turning.path.offset(near.s + along, side * (Math.max(turning.half, 2) + 2.4));
      pictureSign(group, parts, { ...p, yaw: Math.atan2(-p.dx, -p.dz) }, PICTURES[land.id], road.at(60));
    }
    group.add(parts.mesh());
  };
