// Wooden trail signs with painted lettering, and a map board at the trailhead.
import * as THREE from 'three';
import {
  ROAD,
  ROAD_HALF_WIDTH,
  CAMP_TRAIL,
  TRACKS,
  BRIDGE,
  WATERFALL,
  LAKE,
  CREEK,
  BROOK,
  OXBOW,
  SPRING,
  CAMP,
  DEPOT,
  FARM,
  TOWER,
  WINDMILL,
  JETTY,
  LAKELAND,
  ROCKTOWN,
  FOOTHILLS,
  FOREST,
  FROZENSEA,
  GORGE,
  NEWTOWN,
  CHATA,
  TUNNEL,
  SPAWN,
  PLACES,
  RAILWAY,
  ROADWORKS,
  SUMMIT,
  FARMSTEAD,
  LINKS,
  AIRFIELD,
  RING_ROAD,
  OUTER_ROAD,
  GRAVEL_HALF_WIDTH,
  ROUGH,
  FISHING,
  CRASH,
  MINE,
  LOGGING,
  VALLAVIK,
  HARBOUR,
} from '../layout.js';
import { BEACH, MOUNTAINS } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { model } from '../models.js';
import { building } from './homes.js';
import { ABOUT, drawModel } from './onemodel.js';

const FONT = '"Manrope", "DM Sans", system-ui, sans-serif';
const WOOD = '#7a5436';
const PAINT = '#f1e3c0';
const painters = [];

/** A texture painted by `paint(ctx, width, height)`, painted again once the web font has loaded. */
export function canvasTexture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const redraw = () => {
    paint(canvas.getContext('2d'), width, height);
    texture.needsUpdate = true;
  };
  redraw();
  painters.push(redraw);
  return texture;
}

// Draw once with a fallback font, then again when the web font is ready.
if (typeof document !== 'undefined' && document.fonts) {
  document.fonts
    .load(`800 64px ${FONT}`)
    .then(() => painters.forEach(redraw => redraw()))
    .catch(() => {});
}

function drawArrow(ctx, x, y, size, direction) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate({ right: 0, left: Math.PI, up: -Math.PI / 2 }[direction]);
  ctx.beginPath();
  ctx.moveTo(-size * 0.55, -size * 0.12);
  ctx.lineTo(size * 0.1, -size * 0.12);
  ctx.lineTo(size * 0.1, -size * 0.4);
  ctx.lineTo(size * 0.6, 0);
  ctx.lineTo(size * 0.1, size * 0.4);
  ctx.lineTo(size * 0.1, size * 0.12);
  ctx.lineTo(-size * 0.55, size * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function paintBoard(text, arrow) {
  return (ctx, w, h) => {
    ctx.fillStyle = WOOD;
    ctx.fillRect(0, 0, w, h);
    // Wood grain and a painted border.
    ctx.strokeStyle = 'rgba(40, 25, 15, 0.18)';
    ctx.lineWidth = 3;
    for (let y = 18; y < h; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y + Math.sin(y) * 4);
      ctx.bezierCurveTo(w * 0.3, y - 6, w * 0.6, y + 8, w, y + Math.cos(y) * 4);
      ctx.stroke();
    }
    ctx.strokeStyle = PAINT;
    ctx.lineWidth = 7;
    ctx.strokeRect(16, 16, w - 32, h - 32);
    ctx.fillStyle = PAINT;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    let size = 92;
    ctx.font = `800 ${size}px ${FONT}`;
    const room = w - (arrow ? 250 : 110);
    while (ctx.measureText(text).width > room && size > 40) ctx.font = `800 ${(size -= 4)}px ${FONT}`;
    const textX = arrow === 'left' ? w / 2 + 60 : arrow ? w / 2 - 60 : w / 2;
    ctx.fillText(text, textX, h / 2 + 4);
    if (arrow) drawArrow(ctx, arrow === 'left' ? 110 : w - 110, h / 2, Math.min(170, h * 0.8), arrow);
  };
}

/** A painted metal plate: dark lettering on white, with a thin border. */
function paintPlate(text, ink = '#2f3d55') {
  return (ctx, w, h) => {
    ctx.fillStyle = '#f4f2ea';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.fillStyle = ink;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    // One line under another, where the text has more than one.
    const lines = text.split('\n');
    let size = 96;
    ctx.font = `800 ${size}px ${FONT}`;
    while (lines.some(line => ctx.measureText(line).width > w - 90) && size > 40)
      ctx.font = `800 ${(size -= 4)}px ${FONT}`;
    lines.forEach((line, i) => ctx.fillText(line, w / 2, h / 2 + 4 + (i - (lines.length - 1) / 2) * size * 1.2));
  };
}

/** A blue road sign with a white plane on it, for the way to the airfield. No words needed. */
function paintAirfieldSign(arrow) {
  return (ctx, w, h) => {
    ctx.fillStyle = '#f4f2ea';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2d5fa8';
    ctx.beginPath();
    ctx.roundRect(14, 14, w - 28, h - 28, 26);
    ctx.fill();
    ctx.fillStyle = '#f4f2ea';
    // The plane, seen from above, nose up.
    ctx.save();
    ctx.translate(w / 2, h * 0.36);
    const u = w / 300;
    ctx.scale(u, u);
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-10, -12);
    ctx.lineTo(-100, 18);
    ctx.lineTo(-100, 34);
    ctx.lineTo(-10, 18);
    ctx.lineTo(10, 18);
    ctx.lineTo(100, 34);
    ctx.lineTo(100, 18);
    ctx.lineTo(10, -12);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-8, 50);
    ctx.lineTo(-38, 68);
    ctx.lineTo(-38, 78);
    ctx.lineTo(38, 78);
    ctx.lineTo(38, 68);
    ctx.lineTo(8, 50);
    ctx.fill();
    ctx.restore();
    if (arrow) drawArrow(ctx, w / 2, h * 0.79, w * 0.42, arrow);
  };
}

/** The blue ground of a road sign, on a pale plate. */
function blueSign(ctx, w, h) {
  ctx.fillStyle = '#f4f2ea';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#2d5fa8';
  ctx.beginPath();
  ctx.roundRect(14, 14, w - 28, h - 28, 26);
  ctx.fill();
}

/**
 * A blue road sign with a white mountain on it and the dark mouth of a tunnel in its foot, the
 * lit road running in, for the way to the mountain tunnel. No words needed.
 */
function paintTunnelSign(arrow) {
  return (ctx, w, h) => {
    blueSign(ctx, w, h);
    ctx.save();
    const u = w / 300;
    ctx.scale(u, u);
    ctx.fillStyle = '#f4f2ea';
    ctx.beginPath();
    ctx.moveTo(34, 186);
    ctx.lineTo(112, 58);
    ctx.lineTo(150, 100);
    ctx.lineTo(184, 44);
    ctx.lineTo(266, 186);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1c2f52';
    ctx.beginPath();
    ctx.moveTo(110, 186);
    ctx.lineTo(110, 152);
    ctx.arc(150, 152, 40, Math.PI, 0);
    ctx.lineTo(190, 186);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8fd0ff';
    ctx.beginPath();
    ctx.moveTo(134, 186);
    ctx.lineTo(145, 146);
    ctx.lineTo(155, 146);
    ctx.lineTo(166, 186);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#f4f2ea';
    if (arrow) drawArrow(ctx, w / 2, h * 0.84, w * 0.34, arrow);
  };
}

/** A blue road sign with a white ferry on the waves, for the way to the fjord and its ferry. No words needed. */
function paintFerrySign(arrow) {
  return (ctx, w, h) => {
    blueSign(ctx, w, h);
    ctx.save();
    const u = w / 300;
    ctx.scale(u, u);
    ctx.fillStyle = '#f4f2ea';
    // The hull, the cabin on it and the funnel.
    ctx.beginPath();
    ctx.moveTo(46, 116);
    ctx.lineTo(254, 116);
    ctx.lineTo(226, 158);
    ctx.lineTo(76, 158);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(88, 80, 116, 40, 7);
    ctx.fill();
    ctx.fillRect(150, 46, 30, 38);
    ctx.fillStyle = '#2d5fa8';
    for (const x of [102, 132, 162]) ctx.fillRect(x, 92, 18, 14);
    // The waves under it.
    ctx.strokeStyle = '#f4f2ea';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = 52; x < 250; x += 48) {
      ctx.moveTo(x, 180);
      ctx.quadraticCurveTo(x + 12, 168, x + 24, 180);
      ctx.quadraticCurveTo(x + 36, 192, x + 48, 180);
    }
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#f4f2ea';
    if (arrow) drawArrow(ctx, w / 2, h * 0.84, w * 0.34, arrow);
  };
}

/**
 * A rust-red road sign with a cream mountain on it, and a little car climbing the winding trail
 * up it, for the way to the rough trail and its lookout. No words needed.
 */
function paintRoughSign(arrow) {
  return (ctx, w, h) => {
    ctx.fillStyle = '#f4f2ea';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b8673a';
    ctx.beginPath();
    ctx.roundRect(14, 14, w - 28, h - 28, 26);
    ctx.fill();
    ctx.save();
    const u = w / 300;
    ctx.scale(u, u);
    ctx.fillStyle = '#f4f2ea';
    ctx.beginPath();
    ctx.moveTo(36, 186);
    ctx.lineTo(118, 52);
    ctx.lineTo(154, 108);
    ctx.lineTo(186, 72);
    ctx.lineTo(264, 186);
    ctx.closePath();
    ctx.fill();
    // The trail zigzags up the mountain, as a rust-red line with a dash in it.
    ctx.strokeStyle = '#b8673a';
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.lineWidth = 9;
    ctx.beginPath();
    [
      [96, 186],
      [186, 160],
      [112, 134],
      [176, 108],
      [128, 86],
    ].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    // The car, seen from the side and tipped uphill, on the second stretch of it.
    ctx.translate(150, 125);
    ctx.rotate(-0.4);
    ctx.fillStyle = '#3b2a1e';
    ctx.beginPath();
    ctx.roundRect(-20, -17, 40, 15, 5);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-12, -27, 22, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#f4f2ea';
    ctx.beginPath();
    ctx.roundRect(-8, -24, 14, 8, 2);
    ctx.fill();
    ctx.fillStyle = '#3b2a1e';
    for (const x of [-11, 11]) {
      ctx.beginPath();
      ctx.arc(x, -2, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#f4f2ea';
    if (arrow) drawArrow(ctx, w / 2, h * 0.84, w * 0.34, arrow);
  };
}

/** A white road sign with the red roadworks triangle on it, a worker digging, for the way to the roadworks. */
function paintRoadworksSign(arrow) {
  return (ctx, w, h) => {
    ctx.fillStyle = '#f4f2ea';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    const u = w / 300;
    ctx.scale(u, u);
    ctx.beginPath();
    ctx.moveTo(150, 22);
    ctx.lineTo(231, 162);
    ctx.lineTo(69, 162);
    ctx.closePath();
    ctx.fillStyle = '#f4f2ea';
    ctx.fill();
    ctx.strokeStyle = '#c8302a';
    ctx.lineWidth = 22;
    ctx.lineJoin = 'round';
    ctx.stroke();
    // The worker shovels earth onto a pile, in the middle of the triangle.
    ctx.translate(150, 115);
    ctx.fillStyle = ctx.strokeStyle = '#23262a';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(24, 34, 18, Math.PI, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-18, -22, 7, 0, Math.PI * 2);
    ctx.fill();
    const stroke = (width, ...points) => {
      ctx.lineWidth = width;
      ctx.beginPath();
      points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    };
    stroke(9, [-17, -13], [-10, 10]);
    stroke(7, [-22, 33], [-10, 10], [1, 33]);
    stroke(6, [-16, -8], [4, 2]);
    stroke(4, [-4, -16], [16, 20]);
    ctx.beginPath();
    ctx.moveTo(11, 18);
    ctx.lineTo(22, 15);
    ctx.lineTo(26, 26);
    ctx.lineTo(15, 30);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#23262a';
    if (arrow) drawArrow(ctx, w / 2, h * 0.8, w * 0.36, arrow);
  };
}

/** A white road sign with a blue border and a fish over waves on it, for the way to the fishing hut. */
function paintFishingSign(arrow) {
  return (ctx, w, h) => {
    ctx.fillStyle = '#f4f2ea';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    const u = w / 300;
    ctx.scale(u, u);
    ctx.strokeStyle = '#2d6a8f';
    ctx.lineWidth = 14;
    ctx.lineJoin = 'round';
    ctx.strokeRect(22, 22, 256, 160);
    // The fish: an oval body, a tail, an eye and a stripe.
    ctx.fillStyle = '#2d6a8f';
    ctx.beginPath();
    ctx.ellipse(140, 88, 62, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(190, 88);
    ctx.lineTo(236, 56);
    ctx.lineTo(236, 120);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f4f2ea';
    ctx.beginPath();
    ctx.arc(108, 78, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(146, 60, 8, 56);
    // Waves under it.
    ctx.strokeStyle = '#2d6a8f';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = 52; x < 250; x += 48) {
      ctx.moveTo(x, 150);
      ctx.quadraticCurveTo(x + 12, 138, x + 24, 150);
      ctx.quadraticCurveTo(x + 36, 162, x + 48, 150);
    }
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#23262a';
    if (arrow) drawArrow(ctx, w / 2, h * 0.8, w * 0.36, arrow);
  };
}

/**
 * A brown sign, the colour of the signs to places worth a visit, with a cream picture on it and
 * the arrow below. `draw(ctx, u)` paints the picture in a box 300 across, centred on (150, 110).
 */
export function paintVisit(draw) {
  return arrow => (ctx, w, h) => {
    ctx.fillStyle = '#f4f2ea';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#7a4d2e';
    ctx.beginPath();
    ctx.roundRect(14, 14, w - 28, h - 28, 26);
    ctx.fill();
    ctx.save();
    const u = w / 300;
    ctx.scale(u, u);
    ctx.fillStyle = ctx.strokeStyle = '#f4ecd6';
    ctx.lineCap = ctx.lineJoin = 'round';
    draw(ctx);
    ctx.restore();
    ctx.fillStyle = '#f4ecd6';
    if (arrow) drawArrow(ctx, w / 2, h * 0.79, w * 0.4, arrow);
  };
}

/** A small plane seen from above, nose down and slewed on its side, one wing gone, for the crash site. */
const paintCrashSign = paintVisit(ctx => {
  ctx.translate(150, 100);
  ctx.rotate(0.55);
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 66, 0, 0, Math.PI * 2);
  ctx.fill();
  // The wing on the left, and the stump of the one that came off.
  ctx.beginPath();
  ctx.moveTo(-10, -10);
  ctx.lineTo(-96, 12);
  ctx.lineTo(-96, 30);
  ctx.lineTo(-10, 16);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(10, -10);
  ctx.lineTo(30, -6);
  ctx.lineTo(24, 14);
  ctx.lineTo(10, 16);
  ctx.fill();
  // The tail.
  ctx.beginPath();
  ctx.moveTo(-8, 46);
  ctx.lineTo(-36, 62);
  ctx.lineTo(-36, 72);
  ctx.lineTo(36, 72);
  ctx.lineTo(36, 62);
  ctx.lineTo(8, 46);
  ctx.fill();
  // The torn wing, a little way off.
  ctx.save();
  ctx.translate(86, 30);
  ctx.rotate(-0.4);
  ctx.fillRect(-4, -48, 20, 96);
  ctx.restore();
});

/** An ore cart on a stretch of rail, for the old mine. */
const paintMineSign = paintVisit(ctx => {
  ctx.translate(150, 112);
  ctx.beginPath();
  ctx.moveTo(-82, -42);
  ctx.lineTo(82, -42);
  ctx.lineTo(62, 28);
  ctx.lineTo(-62, 28);
  ctx.closePath();
  ctx.fill();
  // The load, heaped above the rim.
  ctx.beginPath();
  ctx.arc(-40, -44, 26, Math.PI, 0);
  ctx.arc(8, -50, 32, Math.PI, 0);
  ctx.arc(52, -44, 24, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#7a4d2e';
  for (const x of [-38, 38]) {
    ctx.beginPath();
    ctx.arc(x, 44, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4ecd6';
    ctx.beginPath();
    ctx.arc(x, 44, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a4d2e';
  }
  ctx.fillStyle = '#f4ecd6';
  ctx.fillRect(-110, 62, 220, 8);
});

/** A pile of felled logs seen end on, three over two over one more, for the logging camp. */
const paintLoggingSign = paintVisit(ctx => {
  ctx.translate(150, 100);
  for (const [x, y, r] of [
    [-62, 40, 34],
    [0, 40, 34],
    [62, 40, 34],
    [-31, -18, 34],
    [31, -18, 34],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    // The rings in the cut end.
    ctx.save();
    ctx.strokeStyle = '#7a4d2e';
    ctx.lineWidth = 5;
    for (const ring of [22, 11]) {
      ctx.beginPath();
      ctx.arc(x, y, ring, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
});

/** A parasol standing in the sand over the waves of the sea, for the beach. */
const paintBeachSign = paintVisit(ctx => {
  ctx.translate(150, 100);
  // The parasol, a little to one side, its cloth in gores.
  ctx.save();
  ctx.rotate(0.12);
  ctx.beginPath();
  ctx.moveTo(-74, -6);
  ctx.bezierCurveTo(-62, -82, 62, -82, 74, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-4, -78, 8, 128);
  ctx.strokeStyle = '#7a4d2e';
  ctx.lineWidth = 6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 2, -64);
    ctx.quadraticCurveTo(side * 27, -48, side * 28, -6);
    ctx.stroke();
  }
  ctx.restore();
  // The sea.
  ctx.lineWidth = 9;
  for (const [y, from, to] of [
    [60, -96, 96],
    [80, -70, 70],
  ]) {
    ctx.beginPath();
    for (let x = from; x <= to; x += 4) ctx.lineTo(x, y + 6 * Math.sin(x / 9));
    ctx.stroke();
  }
});

/** A castle's tower and a length of its wall on an island, over the waves of a lake, for the lakeland. */
const paintLakesSign = paintVisit(ctx => {
  ctx.translate(150, 104);
  // The island.
  ctx.beginPath();
  ctx.ellipse(0, 44, 92, 30, 0, Math.PI, 0);
  ctx.fill();
  // The tower with its battlements, and the wall beside it.
  ctx.fillRect(-14, -62, 44, 80);
  for (const x of [-14, 2, 18]) ctx.fillRect(x, -76, 12, 16);
  ctx.fillRect(-64, -14, 52, 32);
  for (const x of [-64, -44]) ctx.fillRect(x, -26, 12, 14);
  ctx.fillStyle = '#7a4d2e';
  ctx.fillRect(4, -40, 9, 20);
  ctx.fillStyle = '#f4ecd6';
  // The water.
  ctx.lineWidth = 8;
  for (const y of [58, 78]) {
    ctx.beginPath();
    ctx.moveTo(-104, y);
    for (let x = -104; x < 104; x += 52) ctx.bezierCurveTo(x + 13, y - 12, x + 39, y + 12, x + 52, y);
    ctx.stroke();
  }
});

/** Two peaks, the higher capped with snow down to a ragged line, and a pole beside them, for the mountains. */
const paintPeakSign = paintVisit(ctx => {
  ctx.translate(150, 104);
  // The lower peak behind, and the higher one in front.
  ctx.beginPath();
  ctx.moveTo(-110, 74);
  ctx.lineTo(-42, -12);
  ctx.lineTo(10, 74);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-60, 74);
  ctx.lineTo(18, -72);
  ctx.lineTo(102, 74);
  ctx.fill();
  // The rock below the snow on the higher peak, in the sign's brown, under a ragged snowline.
  ctx.fillStyle = '#7a4d2e';
  ctx.beginPath();
  ctx.moveTo(-34, 26);
  ctx.lineTo(-14, 6);
  ctx.lineTo(2, 20);
  ctx.lineTo(18, -2);
  ctx.lineTo(34, 18);
  ctx.lineTo(50, 4);
  ctx.lineTo(72, 30);
  ctx.lineTo(66, 54);
  ctx.lineTo(-24, 54);
  ctx.fill();
  ctx.fillStyle = '#f4ecd6';
  // The ground in front, and a tall pole with its band.
  ctx.fillRect(-110, 70, 220, 10);
  ctx.fillRect(-92, 0, 8, 72);
  ctx.fillStyle = '#7a4d2e';
  ctx.fillRect(-92, 10, 8, 12);
});

/**
 * A dam's curved wall across a steep valley, the water high behind it and the sheet of the
 * spillway down its middle, and a round tower on a crag above the water: to the gorge.
 */
const paintDamSign = paintVisit(ctx => {
  ctx.translate(150, 104);
  // The valley's steep sides.
  ctx.beginPath();
  ctx.moveTo(-112, -60);
  ctx.lineTo(-64, 74);
  ctx.lineTo(-112, 74);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(112, -40);
  ctx.lineTo(70, 74);
  ctx.lineTo(112, 74);
  ctx.fill();
  // The wall, bowed a little, broad at its foot and level along its crest.
  ctx.beginPath();
  ctx.moveTo(-82, -6);
  ctx.quadraticCurveTo(0, 6, 86, -6);
  ctx.lineTo(70, 74);
  ctx.quadraticCurveTo(0, 82, -64, 74);
  ctx.closePath();
  ctx.fill();
  // The spillway's water down its middle, in the sign's brown.
  ctx.fillStyle = '#7a4d2e';
  ctx.fillRect(-12, 6, 24, 72);
  ctx.fillStyle = '#f4ecd6';
  // The round tower on its crag beyond, over the water.
  ctx.fillRect(14, -66, 22, 50);
  for (const x of [14, 26]) ctx.fillRect(x, -76, 10, 12);
  ctx.fillRect(-4, -20, 58, 10);
});

/**
 * A house with a pitched roof, and over it a tower crane, its jib reaching out across the house with
 * a load hanging from its hook: to the new town.
 */
const paintCraneSign = paintVisit(ctx => {
  ctx.translate(150, 104);
  // The ground, and the house on it with its roof, a door and two windows left in the sign's brown.
  ctx.fillRect(-112, 66, 224, 10);
  ctx.fillRect(-6, 14, 92, 54);
  ctx.beginPath();
  ctx.moveTo(-16, 18);
  ctx.lineTo(40, -22);
  ctx.lineTo(96, 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7a4d2e';
  ctx.fillRect(30, 38, 18, 30);
  ctx.fillRect(4, 28, 16, 14);
  ctx.fillRect(60, 28, 16, 14);
  ctx.fillStyle = '#f4ecd6';
  // The crane: its mast, the jib out over the house and its short tail, the tie from the top.
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-74, 68);
  ctx.lineTo(-74, -64);
  ctx.moveTo(-96, -60);
  ctx.lineTo(70, -60);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-74, -86);
  ctx.lineTo(40, -62);
  ctx.moveTo(-74, -86);
  ctx.lineTo(-96, -62);
  ctx.moveTo(-74, -86);
  ctx.lineTo(-74, -64);
  // The rope down from the jib to the load.
  ctx.moveTo(52, -58);
  ctx.lineTo(52, -40);
  ctx.stroke();
  ctx.fillRect(40, -42, 24, 14);
  ctx.fillRect(-90, 52, 32, 16);
});

/** The icebreaker bow on, its high bridge over a broad hull, in ice cracked all round it: to the ice harbour. */
const paintIceSign = paintVisit(ctx => {
  ctx.translate(150, 104);
  // The hull, broad and round, and the superstructure up to the bridge with its wings and the mast.
  ctx.beginPath();
  ctx.moveTo(-58, -8);
  ctx.lineTo(58, -8);
  ctx.quadraticCurveTo(54, 34, 26, 46);
  ctx.lineTo(-26, 46);
  ctx.quadraticCurveTo(-54, 34, -58, -8);
  ctx.fill();
  ctx.fillRect(-40, -44, 80, 32);
  ctx.fillRect(-56, -66, 112, 18);
  ctx.fillRect(-4, -90, 8, 26);
  // The ice either side, in broken plates.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 60, 34);
    ctx.lineTo(side * 112, 28);
    ctx.lineTo(side * 112, 52);
    ctx.lineTo(side * 46, 54);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(side * 6, 58);
    ctx.lineTo(side * 74, 62);
    ctx.lineTo(side * 58, 80);
    ctx.lineTo(side * 12, 78);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(side * 84, 62);
    ctx.lineTo(side * 112, 60);
    ctx.lineTo(side * 112, 80);
    ctx.lineTo(side * 68, 80);
    ctx.fill();
  }
  // Its windows, in the sign's brown.
  ctx.fillStyle = '#7a4d2e';
  for (let k = 0; k < 5; k++) ctx.fillRect(-48 + k * 20, -62, 15, 9);
  for (let k = 0; k < 4; k++) ctx.fillRect(-32 + k * 18, -34, 10, 9);
});

/** A small steam engine seen side on, with a puff of steam over its chimney, for the foothills. */
/** A cargo ship with containers stacked on its deck and its bridge at the stern, on the water: to the harbour. */
const paintShipSign = paintVisit(ctx => {
  ctx.translate(150, 104);
  ctx.beginPath();
  ctx.moveTo(-110, 6);
  ctx.lineTo(110, 6);
  ctx.lineTo(88, 44);
  ctx.lineTo(-92, 44);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(52, -50, 34, 56);
  ctx.fillRect(62, -70, 12, 20);
  for (let k = 0; k < 5; k++) ctx.fillRect(-92 + k * 27, k % 2 ? -30 : -16, 23, k % 2 ? 36 : 22);
  ctx.fillRect(-110, 62, 220, 8);
  // The bridge's windows, in the sign's brown.
  ctx.fillStyle = '#7a4d2e';
  ctx.fillRect(56, -42, 26, 8);
});

const paintSteamSign = paintVisit(ctx => {
  ctx.translate(150, 104);
  // The cab, the boiler and the chimney, and the rails it stands on.
  ctx.fillRect(28, -46, 54, 82);
  ctx.beginPath();
  ctx.roundRect(-86, -14, 118, 50, 16);
  ctx.fill();
  ctx.fillRect(-70, -48, 20, 40);
  ctx.fillRect(-78, -54, 36, 12);
  ctx.fillRect(18, -58, 74, 14);
  ctx.fillRect(-100, 70, 200, 8);
  // Its windows and wheels, in the sign's brown.
  ctx.fillStyle = '#7a4d2e';
  ctx.fillRect(42, -32, 26, 24);
  for (const [x, r] of [
    [-60, 18],
    [-16, 18],
    [52, 22],
  ]) {
    ctx.beginPath();
    ctx.arc(x, 48, r + 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f4ecd6';
  for (const [x, r] of [
    [-60, 18],
    [-16, 18],
    [52, 22],
  ]) {
    ctx.beginPath();
    ctx.arc(x, 48, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // A puff of steam.
  for (const [x, y, r] of [
    [-56, -72, 12],
    [-36, -84, 15],
    [-10, -90, 11],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
});

/** A fir tree and a stag with spreading antlers beside it, for the forest. */
const paintForestSign = paintVisit(ctx => {
  ctx.translate(150, 104);
  // The fir: a trunk and four tiers, narrowing to the top.
  ctx.fillRect(-82, 40, 12, 34);
  for (const [y, half] of [
    [48, 46],
    [20, 38],
    [-8, 29],
    [-36, 19],
  ]) {
    ctx.beginPath();
    ctx.moveTo(-76 - half, y);
    ctx.lineTo(-76, y - 44);
    ctx.lineTo(-76 + half, y);
    ctx.closePath();
    ctx.fill();
  }
  // The stag side on, facing the fir, its head up under its antlers.
  ctx.beginPath();
  ctx.ellipse(40, 22, 44, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const x of [8, 22, 58, 72]) ctx.fillRect(x - 4, 30, 9, 46);
  ctx.beginPath();
  ctx.moveTo(-4, 14);
  ctx.lineTo(4, -22);
  ctx.lineTo(18, -18);
  ctx.lineTo(16, 16);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -24, 15, 9, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 6;
  for (const [x0, y0, x1, y1] of [
    [6, -30, 20, -62],
    [20, -62, 40, -80],
    [14, -46, 36, -54],
    [20, -62, 14, -84],
    [2, -30, -12, -58],
    [-12, -58, -32, -70],
    [-6, -44, -26, -44],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
});

/** A rust-red car climbing a steep mountain, for the start of the forest's hard trail. */
const paintClimbSign = paintVisit(ctx => {
  ctx.translate(150, 104);
  ctx.beginPath();
  ctx.moveTo(-110, 74);
  ctx.lineTo(-20, -70);
  ctx.lineTo(18, -24);
  ctx.lineTo(44, -48);
  ctx.lineTo(110, 74);
  ctx.closePath();
  ctx.fill();
  // The car, tipped up the slope, in rust red with dark wheels.
  ctx.save();
  ctx.translate(-48, 14);
  ctx.rotate(-1.0);
  ctx.fillStyle = '#b5502e';
  ctx.beginPath();
  ctx.roundRect(-34, -26, 68, 22, 5);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-16, -42, 36, 20, 5);
  ctx.fill();
  ctx.fillStyle = '#3a2a22';
  for (const x of [-20, 20]) {
    ctx.beginPath();
    ctx.arc(x, -2, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
});

/** Three tall towers of sandstone with rounded tops, standing out of the pines, for the rock town. */
const paintRockTownSign = paintVisit(ctx => {
  ctx.translate(150, 104);
  const tower = (x, top, width) => {
    ctx.beginPath();
    ctx.moveTo(x - width / 2, 74);
    ctx.lineTo(x - width / 2 + 4, top + width / 2);
    ctx.quadraticCurveTo(x, top - width / 3, x + width / 2 - 4, top + width / 2);
    ctx.lineTo(x + width / 2, 74);
    ctx.closePath();
    ctx.fill();
  };
  tower(-56, -38, 40);
  tower(0, -82, 46);
  tower(56, -20, 38);
  // The cracks that part the rock into its blocks.
  ctx.strokeStyle = '#7a4d2e';
  ctx.lineWidth = 5;
  for (const [x, y] of [
    [-56, 4],
    [0, -30],
    [0, 20],
    [56, 30],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x - 14, y);
    ctx.lineTo(x + 14, y);
    ctx.stroke();
  }
  // The pines at their feet.
  ctx.fillStyle = '#f4ecd6';
  for (const x of [-96, -28, 28, 96]) {
    ctx.beginPath();
    ctx.moveTo(x, 34);
    ctx.lineTo(x - 13, 74);
    ctx.lineTo(x + 13, 74);
    ctx.closePath();
    ctx.fill();
  }
});

/** Which way an arrow should point for someone reading the sign from the front or back. */
function arrowFor(from, yaw, to, back) {
  const vx = to.x - from.x;
  const vz = to.z - from.z;
  const sign = back ? -1 : 1;
  const right = sign * (vx * Math.cos(yaw) - vz * Math.sin(yaw));
  const ahead = -sign * (vx * Math.sin(yaw) + vz * Math.cos(yaw));
  if (ahead > Math.abs(right) * 1.2) return 'up';
  return right > 0 ? 'right' : 'left';
}

/** A board between two posts in its plainest shape: how it is drawn far off, and where there is no model of it. */
function plainBoard(parts, { x, y, z, ry }, width = 3.6, height = 0.95, postHeight = 2.1) {
  for (const side of [-1, 1]) {
    const px = x + Math.cos(ry) * side * (width / 2 + 0.1);
    const pz = z - Math.sin(ry) * side * (width / 2 + 0.1);
    const top = postHeight + 0.12;
    parts.box(0.2, top + 0.8, 0.2, '#6a4a31', { x: px, y: y + (top - 0.8) / 2, z: pz, ry });
    parts.box(0.26, 0.06, 0.26, '#5a3e29', { x: px, y: y + top + 0.03, z: pz, ry }); // cap
  }
  parts.box(width, height, 0.12, WOOD, { x, y: y + postHeight - height / 2, z, ry });
}

/** The same of a square sign. The pole stops at its bottom edge, so it covers none of the picture. */
function plainPlate(parts, { x, y, z, ry }) {
  parts.box(0.12, 1.6, 0.12, '#8e938d', { x, y: y + 0.8, z, ry });
  parts.box(1.3, 1.3, 0.06, '#d9d6cc', { x, y: y + 2.2, z, ry });
}

/**
 * Stands the sign made in Blender that is kept as `name` at the place given, and says whether there is one.
 * `parts.stands`, if the PartsBuilder has it, takes the places of those that are drawn in one go (see signStands);
 * otherwise the sign goes in with the rest of the parts.
 */
function stand(parts, name, place) {
  const made = building(name);
  if (!made) return false;
  if (parts.stands) parts.stands[name].push(place);
  else made.add(parts, place);
  return true;
}

/** Nearer than this to the camera, a sign is drawn as it was made in Blender; further off it is a few boxes. */
const SIGN_NEAR = 90;

/** What is on a sign comes out over this share of the way to it from where it begins to: a small one's from 125 m off to 90. */
const EASE = 0.28;

/**
 * All the signs whose places are in `stands`, by the name of their model, as a few meshes drawn many times over.
 * They stand all over the valley, so only those near the camera have their bolts, clamps and stones. Gives back a
 * function that sorts them again for where the camera is.
 */
function signStands(scene, stands) {
  const kinds = [];
  for (const [name, plain] of [
    ['trailsign', plainBoard],
    ['roadsign', plainPlate],
  ]) {
    const places = stands[name];
    if (!places.length) continue;
    const [whole, simple] = [new PartsBuilder(), new PartsBuilder()];
    building(name).add(whole);
    plain(simple, { x: 0, y: 0, z: 0, ry: 0 });
    const at = new THREE.Object3D();
    const matrices = places.map(({ x, y, z, ry }) => {
      at.position.set(x, y, z);
      at.rotation.y = ry;
      at.updateMatrix();
      return at.matrix.clone();
    });
    const [near, far] = [whole, simple].map(parts => {
      const { geometry, material, castShadow, receiveShadow } = parts.mesh();
      const mesh = new THREE.InstancedMesh(geometry, material, places.length);
      mesh.name = `${name}s`;
      Object.assign(mesh, { castShadow, receiveShadow });
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.computeBoundingSphere();
      scene.add(mesh);
      return mesh;
    });
    // Too far off for a shadow anyone would miss, and each would be drawn again for it.
    far.castShadow = false;
    far.count = 0;
    far.visible = false;
    kinds.push({ places, matrices, near, far });
  }
  return (x, z) => {
    for (const { places, matrices, near, far } of kinds) {
      near.count = far.count = 0;
      places.forEach((place, i) => {
        const mesh = (place.x - x) ** 2 + (place.z - z) ** 2 < SIGN_NEAR ** 2 ? near : far;
        mesh.setMatrixAt(mesh.count++, matrices[i]);
      });
      for (const mesh of [near, far]) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
      }
    }
  };
}

/**
 * A board between two posts, which stand clear of its ends so they hide none of it. `yaw`
 * points the front face; the back carries the same text with the arrow mirrored so it
 * still points the right way.
 */
function addSign(scene, parts, { x, z, yaw, text, destination, width = 3.6, height = 0.95, postHeight = 2.1 }) {
  const y = terrainHeight(x, z);
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  const usual = width === 3.6 && height === 0.95 && postHeight === 2.1;
  if (!usual || !stand(parts, 'trailsign', { x, y, z, ry: yaw }))
    plainBoard(parts, { x, y, z, ry: yaw }, width, height, postHeight);
  for (const back of [false, true]) {
    const arrow = destination ? arrowFor({ x, z }, yaw, destination, back) : null;
    const material = new THREE.MeshLambertMaterial({
      map: canvasTexture(1024, Math.round((1024 * height) / width), paintBoard(text, arrow)),
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.04, height - 0.04), material);
    const push = back ? -0.065 : 0.065;
    face.position.set(x + sin * push, y + postHeight - height / 2, z + cos * push);
    face.rotation.y = yaw + (back ? Math.PI : 0);
    scene.add(face);
  }
}

/** A square sign on a pole with `picture` on it, showing the way to `destination`, readable from both sides. */
export function pictureSign(scene, parts, { x, z, yaw }, picture, destination) {
  const y = terrainHeight(x, z);
  const size = 1.3;
  if (!stand(parts, 'roadsign', { x, y, z, ry: yaw })) plainPlate(parts, { x, y, z, ry: yaw });
  for (const back of [false, true]) {
    const arrow = arrowFor({ x, z }, yaw, destination, back);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(size - 0.04, size - 0.04),
      new THREE.MeshLambertMaterial({ map: canvasTexture(256, 256, picture(arrow)) }),
    );
    const push = back ? -0.035 : 0.035;
    face.position.set(x + Math.sin(yaw) * push, y + 2.2, z + Math.cos(yaw) * push);
    face.rotation.y = yaw + (back ? Math.PI : 0);
    scene.add(face);
  }
}

/** A sign by the trail at distance `s`, facing traffic driving in the trail's direction. */
function trailSign(scene, parts, s, side, text, destination) {
  const p = ROAD.offset(s, side * (ROAD_HALF_WIDTH + 2.6));
  const yaw = Math.atan2(-p.dx, -p.dz) + side * 0.35;
  addSign(scene, parts, { x: p.x, z: p.z, yaw, text, destination });
}

function paintMap(ctx, w, h) {
  const scale = 1.25;
  const cx = w / 2 + 10;
  const cy = h / 2 + 18;
  const px = x => cx + x * scale;
  const pz = z => cy + z * scale;
  ctx.fillStyle = '#efe4c6';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = WOOD;
  ctx.lineWidth = 18;
  ctx.strokeRect(0, 0, w, h);
  ctx.fillStyle = '#cfd6b0';
  ctx.beginPath();
  ctx.ellipse(px(0), pz(0), 330 * scale, 245 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8fbcbf';
  ctx.beginPath();
  // The shore sits about a third further out than the lake's core ellipse.
  ctx.ellipse(px(LAKE.x), pz(LAKE.z), LAKE.rx * 1.3 * scale, LAKE.rz * 1.3 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8fbcbf';
  ctx.lineWidth = 5;
  ctx.beginPath();
  CREEK.samples.forEach((p, i) => (i ? ctx.lineTo(px(p.x), pz(p.z)) : ctx.moveTo(px(p.x), pz(p.z))));
  BROOK.samples.forEach((p, i) => (i ? ctx.lineTo(px(p.x), pz(p.z)) : ctx.moveTo(px(p.x), pz(p.z))));
  ctx.stroke();
  // The oxbow, as wide as it is: along one bank and back along the other.
  ctx.fillStyle = '#8fbcbf';
  ctx.beginPath();
  const banks = OXBOW.path.samples.filter(({ s }) => OXBOW.halfWidth(s) > 0);
  for (const side of [1, -1]) {
    for (const { s } of side > 0 ? banks : [...banks].reverse()) {
      const p = OXBOW.path.offset(s, side * OXBOW.halfWidth(s));
      ctx.lineTo(px(p.x), pz(p.z));
    }
  }
  ctx.fill();
  const trail = (path, width, dash = [14, 9], color = '#8a6440') => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    path.samples.forEach((p, i) => (i ? ctx.lineTo(px(p.x), pz(p.z)) : ctx.moveTo(px(p.x), pz(p.z))));
    if (path.closed) ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
  };
  // The railway: a dark line with cross ties.
  ctx.strokeStyle = '#4c4f4a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  RAILWAY.samples.forEach((p, i) => (i ? ctx.lineTo(px(p.x), pz(p.z)) : ctx.moveTo(px(p.x), pz(p.z))));
  ctx.stroke();
  ctx.lineWidth = 2;
  for (let s = 0; s < RAILWAY.length; s += 6) {
    const p = RAILWAY.at(s);
    ctx.beginPath();
    ctx.moveTo(px(p.x - p.dz * 4), pz(p.z + p.dx * 4));
    ctx.lineTo(px(p.x + p.dz * 4), pz(p.z - p.dx * 4));
    ctx.stroke();
  }
  // The paved roads out to the ring, as solid grey lines running off the edge.
  ctx.strokeStyle = '#7d7f79';
  ctx.lineWidth = 7;
  for (const { path } of LINKS) {
    ctx.beginPath();
    path.samples.forEach((p, i) => (i ? ctx.lineTo(px(p.x), pz(p.z)) : ctx.moveTo(px(p.x), pz(p.z))));
    ctx.stroke();
  }
  trail(ROAD, 6);
  trail(CAMP_TRAIL, 4);
  for (const track of TRACKS) trail(track.path, 3, [5, 7]);
  ctx.fillStyle = '#7d8e86';
  ctx.beginPath();
  ctx.moveTo(px(TUNNEL.x - 22), pz(TUNNEL.z + 16));
  ctx.lineTo(px(TUNNEL.x), pz(TUNNEL.z - 26));
  ctx.lineTo(px(TUNNEL.x + 22), pz(TUNNEL.z + 16));
  ctx.fill();
  const labels = {
    waterfall: 'Whispering Falls',
    bridge: 'Bridge',
    tunnel: 'Echo Mountain',
    campsite: 'Camp',
    farm: 'Farm',
    tower: 'Fire Tower',
    oxbow: 'Deep ford',
    windmill: 'Windmill',
    jetty: 'Jetty',
    chata: 'Masarykova chata',
    bunker: 'Bunkers',
    halt: 'Railway halt',
    roadworks: 'Roadworks',
    helipad: 'Helipad',
    chapel: 'Chapel',
    orchard: 'Orchard',
    lookout: 'Lookout',
    summit: 'Velká Deštná',
    fields: 'Upland farm',
    airfield: 'Airfield',
    rockhill: 'Rocky hill',
    fjord: 'Fjord',
    lofoten: 'Lofoten',
    village: 'Fire station',
    depot: 'Depot',
    horses: 'Horses',
    goats: 'Goats',
    desert: 'Desert',
    fishing: 'Fishing hut',
    crash: 'Plane wreck',
    mine: 'Old mine',
    logging: 'Logging camp',
    lakes: 'Pastviny',
  };
  /** Draws text in the current font and alignment, and returns the box it fills. */
  const write = (text, x, y, size) => {
    ctx.fillText(text, x, y);
    const width = ctx.measureText(text).width;
    const x0 = ctx.textAlign === 'left' ? x : ctx.textAlign === 'right' ? x - width : x - width / 2;
    return { x0, x1: x0 + width, y0: y - size * 0.8, y1: y + size * 0.25 };
  };
  const dot = (x, y, r) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    return { x0: x - r, x1: x + r, y0: y - r, y1: y + r };
  };
  ctx.fillStyle = '#3f4f45';
  ctx.font = `800 40px ${FONT}`;
  ctx.textAlign = 'left';
  // Everything written on the map so far, so the labels at its edge can keep clear of it.
  const taken = [write('VALLEY TRAIL', 40, 62, 40)];
  ctx.font = `700 26px ${FONT}`;
  ctx.textAlign = 'center';
  // Labels sit above their dot, except where that would crowd a neighbour: then below it, or beside it.
  const below = ['bridge', 'jetty', 'bunker', 'helipad'];
  const beside = ['oxbow'];
  const margin = 46;
  const clampX = x => Math.min(w - margin, Math.max(margin, x));
  const clampY = y => Math.min(h - margin, Math.max(34, y));
  const beyond = [];
  // The lakeland is one name on the board, at its hamlet: its bridge and its castle are not written.
  for (const place of PLACES.filter(({ id }) => labels[id])) {
    const [x, y] = [px(place.x), pz(place.z)];
    if (clampX(x) !== x || clampY(y) !== y) beyond.push(place);
    else if (beside.includes(place.id)) {
      ctx.textAlign = 'left';
      taken.push(dot(x, y, 7), write(labels[place.id], x + 14, y + 9, 26));
      ctx.textAlign = 'center';
    } else taken.push(dot(x, y, 7), write(labels[place.id], x, y + (below.includes(place.id) ? 32 : -16), 26));
  }
  ctx.fillStyle = '#c75b32';
  taken.push(dot(px(SPAWN.x), pz(SPAWN.z), 11), write('You are here', px(SPAWN.x), pz(SPAWN.z) + 38, 26));
  ctx.fillStyle = '#3f4f45';

  // Places beyond the valley are off the edge of the map: an arrow at the edge points the way,
  // moved along the edge as far as it takes to keep its label clear of everything else.
  const overlaps = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
  for (const place of beyond) {
    const [x, y] = [px(place.x), pz(place.z)];
    // It slides along the edge it lies furthest beyond, and from a corner down the other edge too.
    const pastX = Math.max(margin - x, x - (w - margin));
    const pastY = Math.max(34 - y, y - (h - margin));
    const steps = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6];
    const slides = [
      ...steps.map(step => (pastY >= pastX ? [step, 0] : [0, step])),
      ...(pastX > 0 && pastY > 0 ? steps.map(step => (pastY >= pastX ? [0, step] : [step, 0])) : []),
    ];
    const spots = slides.map(([sx, sy]) => {
      const ex = clampX(clampX(x) + sx * 30);
      const ey = clampY(clampY(y) + sy * 30);
      const right = ex > w / 2;
      const width = ctx.measureText(labels[place.id]).width;
      const [x0, x1] = right ? [ex - 26 - width, ex + 18] : [ex - 18, ex + 26 + width];
      return { ex, ey, right, box: { x0, x1, y0: ey - 18, y1: ey + 18 } };
    });
    const { ex, ey, right, box } = spots.find(spot => !taken.some(t => overlaps(t, spot.box))) ?? spots[0];
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(Math.atan2(y - ey, x - ex));
    // A shaft and a head, so the way it points is plain even on a slant.
    ctx.fillRect(-16, -3.5, 18, 7);
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(0, -11);
    ctx.lineTo(0, 11);
    ctx.fill();
    ctx.restore();
    ctx.textAlign = right ? 'right' : 'left';
    ctx.fillText(labels[place.id], ex + (right ? -26 : 26), ey + 9);
    taken.push(box);
  }
}

function addMapBoard(scene, parts) {
  const s = ROAD.nearest(SPAWN.x, SPAWN.z).s - 9;
  const p = ROAD.offset(s, ROAD_HALF_WIDTH + 3.2);
  const yaw = Math.atan2(-p.dx, -p.dz) + 0.9;
  const y = terrainHeight(p.x, p.z);
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  const width = 3.4;
  const height = 2.3;
  const found = model('mapboard');
  if (found) {
    const board = drawModel(found, { at: ABOUT, far: 90 });
    board.name = 'map-board';
    board.position.set(p.x, y, p.z);
    board.rotation.y = yaw;
    scene.add(board);
  } else mapBoardInCode(parts, p, y, yaw, width, height);
  const map = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshLambertMaterial({ map: canvasTexture(1024, 692, paintMap) }),
  );
  map.position.set(p.x + sin * 0.09, y + 2, p.z + cos * 0.09);
  map.rotation.y = yaw;
  scene.add(map);
}

/** The board itself built in code, where there is no model of it. */
function mapBoardInCode(parts, p, y, yaw, width, height) {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  for (const side of [-1, 1]) {
    const px = p.x + cos * side * (width / 2 + 0.1);
    const pz = p.z - sin * side * (width / 2 + 0.1);
    parts.box(0.24, 3.9, 0.24, '#6a4a31', { x: px, y: y + 1.45, z: pz, ry: yaw });
  }
  parts.box(width + 0.4, height + 0.3, 0.16, WOOD, { x: p.x, y: y + 2, z: p.z, ry: yaw });
  for (const side of [-1, 1]) {
    parts.box(width + 1, 0.08, 0.95, '#5d6e5f', {
      x: p.x + sin * side * 0.4,
      y: y + 3.45,
      z: p.z + cos * side * 0.4,
      ry: yaw,
      rx: side * 0.5,
    });
  }
}

export function buildSigns(scene, { tunnelPortal, hutBoard }) {
  const parts = new PartsBuilder();
  parts.stands = { trailsign: [], roadsign: [] };
  const junction = ROAD.nearest(CAMP_TRAIL.samples[0].x, CAMP_TRAIL.samples[0].z).s;
  trailSign(scene, parts, junction - 10, -1, 'CAMPSITE', CAMP);
  trailSign(scene, parts, DEPOT.s - 24, -1, 'DEPOT', DEPOT);
  trailSign(scene, parts, BRIDGE.s - 16, 1, 'WHISPERING FALLS', WATERFALL);
  // Signs where the side tracks leave the trail.
  const destinations = {
    farm: ['FARM', FARM],
    tower: ['FIRE TOWER', TOWER],
    windmill: ['WINDMILL', WINDMILL],
    shore: ['JETTY', JETTY],
    chata: ['MASARYKOVA CHATA', CHATA],
    summit: ['VELKÁ DEŠTNÁ', SUMMIT],
    fields: ['UPLAND FARM', FARMSTEAD],
    spring: ['SPRING', SPRING],
  };
  // Tracks out in the outlands leave the gravel road rather than the trail, and have no sign.
  for (const track of TRACKS.filter(track => track.id in destinations)) {
    const [text, destination] = destinations[track.id];
    const fromStart = track.id !== 'shore'; // the shore path ends at the trail rather than starting there
    const inward = track.path.at(fromStart ? 14 : track.path.length - 14);
    const { s, side } = ROAD.nearest(inward.x, inward.z);
    trailSign(scene, parts, s - 12, Math.sign(side) || 1, text, destination);
  }
  addMapBoard(scene, parts);

  // Plane signs where the east road leaves the trail, and on the ring either side of the airfield road.
  const airfield = { x: AIRFIELD.x, z: (AIRFIELD.z0 + AIRFIELD.z1) / 2 };
  const east = LINKS.find(link => link.id === 'east').path;
  const start = ROAD.nearest(east.at(14).x, east.at(14).z);
  const side = Math.sign(start.side) || 1;
  const before = ROAD.offset(start.s - 16, side * (ROAD_HALF_WIDTH + 2.4));
  pictureSign(
    scene,
    parts,
    { ...before, yaw: Math.atan2(-before.dx, -before.dz) + side * 0.35 },
    paintAirfieldSign,
    airfield,
  );
  const join = LINKS.find(link => link.id === 'airfield').path.at(0);
  const at = RING_ROAD.nearest(join.x, join.z).s;
  for (const along of [-18, 18]) {
    const p = RING_ROAD.offset(at + along, ROAD_HALF_WIDTH + 2.4);
    pictureSign(scene, parts, { ...p, yaw: Math.atan2(-p.dx, -p.dz) }, paintAirfieldSign, airfield);
  }

  // Roadworks signs on the trail before the west road, which is the way up to them, and on the
  // ring either side of the new road, on its side.
  const west = LINKS.find(link => link.id === 'west').path;
  const up = ROAD.nearest(west.at(14).x, west.at(14).z);
  const upSide = Math.sign(up.side) || 1;
  const toWest = ROAD.offset(up.s - 26, upSide * (ROAD_HALF_WIDTH + 2.4));
  const yawWest = Math.atan2(-toWest.dx, -toWest.dz) + upSide * 0.35;
  pictureSign(scene, parts, { ...toWest, yaw: yawWest }, paintRoadworksSign, ROADWORKS.site);
  const opening = RING_ROAD.nearest(ROADWORKS.path.at(20).x, ROADWORKS.path.at(20).z);
  for (const along of [-30, 30]) {
    const p = RING_ROAD.offset(opening.s + along, Math.sign(opening.side) * (ROAD_HALF_WIDTH + 2.4));
    pictureSign(scene, parts, { ...p, yaw: Math.atan2(-p.dx, -p.dz) }, paintRoadworksSign, ROADWORKS.site);
  }

  // Mountain signs by the outer road at each end of the rough trail, on the side it leaves by,
  // a little way along the road from where it does, on whichever side of the trail is further
  // from it, facing along the road.
  for (const at of [0, ROUGH.path.length]) {
    const end = ROUGH.path.at(at);
    const inward = ROUGH.path.at(at ? at - 14 : 14);
    const side = Math.sign(OUTER_ROAD.nearest(inward.x, inward.z).side) || 1;
    const from = OUTER_ROAD.nearest(end.x, end.z).s;
    const [p] = [9, -9]
      .map(along => OUTER_ROAD.offset(from + along, side * (GRAVEL_HALF_WIDTH + 2.2)))
      .sort((a, b) => ROUGH.path.nearest(b.x, b.z).distance - ROUGH.path.nearest(a.x, a.z).distance);
    pictureSign(scene, parts, { ...p, yaw: Math.atan2(p.dx, p.dz) }, paintRoughSign, ROUGH.lookout);
  }
  // Fish signs on the outer road either side of the track to the fishing hut, on its side.
  const hutTrack = TRACKS.find(track => track.id === 'fishing').path;
  const turnOff = OUTER_ROAD.nearest(hutTrack.at(0).x, hutTrack.at(0).z);
  const turnSide = Math.sign(OUTER_ROAD.nearest(hutTrack.at(14).x, hutTrack.at(14).z).side) || 1;
  for (const along of [-16, 16]) {
    const p = OUTER_ROAD.offset(turnOff.s + along, turnSide * (GRAVEL_HALF_WIDTH + 2.4));
    pictureSign(scene, parts, { ...p, yaw: Math.atan2(-p.dx, -p.dz) }, paintFishingSign, FISHING);
  }
  // Signs where the tracks to the places off the beaten track leave the road, a picture on each:
  // one a little before the turning and one a little after, on the side the track is on.
  const visits = [
    { id: 'crash', road: RING_ROAD, half: ROAD_HALF_WIDTH + 2.4, picture: paintCrashSign, place: CRASH },
    { id: 'mine', road: RING_ROAD, half: ROAD_HALF_WIDTH + 2.4, picture: paintMineSign, place: MINE },
    { id: 'logging', road: OUTER_ROAD, half: GRAVEL_HALF_WIDTH + 2.4, picture: paintLoggingSign, place: LOGGING },
    // The road into the lakeland is signed the same way, to the hamlet at its end.
    {
      path: LAKELAND.road,
      road: OUTER_ROAD,
      half: GRAVEL_HALF_WIDTH + 2.4,
      picture: paintLakesSign,
      place: LAKELAND.square,
    },
    // And the road into the rock town, to its square.
    {
      path: ROCKTOWN.road,
      road: OUTER_ROAD,
      half: GRAVEL_HALF_WIDTH + 2.4,
      picture: paintRockTownSign,
      place: ROCKTOWN.square,
    },
    // And the road into the foothills, to the village square, with a steam engine on it.
    {
      path: FOOTHILLS.road,
      road: OUTER_ROAD,
      half: GRAVEL_HALF_WIDTH + 2.4,
      picture: paintSteamSign,
      place: FOOTHILLS.square,
    },
    // And the road into the forest, to the forester's lodge, with a fir and a stag on it.
    {
      path: FOREST.road,
      road: OUTER_ROAD,
      half: GRAVEL_HALF_WIDTH + 2.4,
      picture: paintForestSign,
      place: FOREST.lodge,
    },
    // And the road to the harbour, with a ship on it.
    {
      path: HARBOUR.road,
      road: OUTER_ROAD,
      half: GRAVEL_HALF_WIDTH + 2.4,
      picture: paintShipSign,
      place: HARBOUR.pass,
    },
    // And the road over the pass to the gorge, with a dam on it.
    {
      path: GORGE.road,
      road: OUTER_ROAD,
      half: GRAVEL_HALF_WIDTH + 2.4,
      picture: paintDamSign,
      place: GORGE.pass,
    },
    // And the road up the valley to the new town, with a crane over a house on it.
    {
      path: NEWTOWN.road,
      road: OUTER_ROAD,
      half: GRAVEL_HALF_WIDTH + 2.4,
      picture: paintCraneSign,
      place: NEWTOWN.pass,
    },
  ];
  // And the road out of the new town's far corner down to the beach, with a parasol over the waves on it.
  visits.push({
    path: BEACH.road,
    road: NEWTOWN.streets.loopSouth,
    half: ROAD_HALF_WIDTH + 1.6,
    picture: paintBeachSign,
    place: BEACH.finds.castle,
  });
  // And the road across the rock town's heath to the ice harbour, with the icebreaker on it.
  visits.push({
    path: FROZENSEA.south.road,
    road: ROCKTOWN.paths.loop,
    half: 1.7 + 2.6,
    picture: paintIceSign,
    place: FROZENSEA.south,
  });
  // And the road up into the mountains, to the hut on the plateau, with a snowy peak on it.
  visits.push({
    path: MOUNTAINS.road,
    road: OUTER_ROAD,
    half: GRAVEL_HALF_WIDTH + 2.4,
    picture: paintPeakSign,
    place: MOUNTAINS.hut,
  });
  for (const { id, road, half, picture, place, path = TRACKS.find(track => track.id === id).path } of visits) {
    const near = road.nearest(path.at(14).x, path.at(14).z);
    const side = Math.sign(near.side) || 1;
    for (const along of [-16, 16]) {
      const p = road.offset(near.s + along, side * half);
      pictureSign(scene, parts, { ...p, yaw: Math.atan2(-p.dx, -p.dz) }, picture, place);
    }
  }

  // The hard trail in the rock town leaves the square at a gateway of its own, signed as the rough
  // trail is: a mountain sign either side of it, facing the way out.
  {
    const trail = TRACKS.find(track => track.id === 'crawl').path;
    for (const side of [-1, 1]) {
      const p = trail.offset(6, side * 4.6);
      pictureSign(scene, parts, { ...p, yaw: Math.atan2(p.dx, p.dz) }, paintRoughSign, trail.at(60));
    }
  }

  // The forest's hard trail leaves the lodge's yard between two signs of a car climbing a mountain.
  {
    const trail = TRACKS.find(track => track.id === 'forest-trail').path;
    for (const side of [-1, 1]) {
      const p = trail.offset(9, side * 4.6);
      pictureSign(scene, parts, { ...p, yaw: Math.atan2(p.dx, p.dz) }, paintClimbSign, trail.at(60));
    }
  }

  // The gorge's hard trail leaves the yard at the dam's far end between two signs of a car climbing a mountain.
  {
    const trail = TRACKS.find(track => track.id === 'gorge-trail').path;
    for (const side of [-1, 1]) {
      const p = trail.offset(9, side * 4.6);
      pictureSign(scene, parts, { ...p, yaw: Math.atan2(p.dx, p.dz) }, paintClimbSign, trail.at(60));
    }
  }

  // A board on the summit, facing the end of the track.
  const summitTrack = TRACKS.find(track => track.id === 'summit').path;
  const arrival = summitTrack.at(summitTrack.length);
  const toTrack = Math.atan2(arrival.x - SUMMIT.x, arrival.z - SUMMIT.z);
  addSign(scene, parts, {
    x: SUMMIT.x + Math.sin(toTrack + 0.6) * 7,
    z: SUMMIT.z + Math.cos(toTrack + 0.6) * 7,
    yaw: toTrack,
    text: 'VELKÁ DEŠTNÁ 1115 m',
  });

  // The mountain tunnel: a tunnel sign on the road either side of where each of its roads leaves
  // it, and in the hall, either side of each way out, a lit picture of where that one leads: the
  // ferry, the rough trail up to the lookout, the airfield.
  const hallCentre = { x: VALLAVIK.x, z: VALLAVIK.z };
  const leadsTo = { fjord: paintFerrySign, west: paintRoughSign, ring: paintAirfieldSign };
  for (const arm of VALLAVIK.arms) {
    const inward = arm.path.at(14);
    const armSide = Math.sign(arm.road.nearest(inward.x, inward.z).side) || 1;
    const half = arm.road === RING_ROAD ? ROAD_HALF_WIDTH : GRAVEL_HALF_WIDTH;
    for (const along of [-18, 18]) {
      const p = arm.road.offset(arm.join.s + along, armSide * (half + 2.4));
      pictureSign(scene, parts, { ...p, yaw: Math.atan2(-p.dx, -p.dz) }, paintTunnelSign, hallCentre);
    }
    const { hall, bore, level } = VALLAVIK;
    const PLATE = 2.4;
    for (const beside of [-1, 1]) {
      const angle = arm.angle + beside * (Math.asin(bore.radius / hall.radius) + 0.11);
      const r = hall.radius - 1;
      const [x, y, z] = [VALLAVIK.x + Math.cos(angle) * r, level + 5.4, VALLAVIK.z + Math.sin(angle) * r];
      // Facing the middle of the hall, with the arrow pointing at the way out beside it.
      const yaw = Math.atan2(-Math.cos(angle), -Math.sin(angle));
      parts.box(PLATE + 0.24, PLATE + 0.24, 0.1, '#2b2f36', { x, y, z, ry: yaw });
      const plate = new THREE.Mesh(
        new THREE.PlaneGeometry(PLATE, PLATE),
        // Lit from inside, as the lamps in there are: it shows the same by day and by night.
        new THREE.MeshBasicMaterial({ map: canvasTexture(256, 256, leadsTo[arm.id](beside > 0 ? 'left' : 'right')) }),
      );
      plate.position.set(x + Math.sin(yaw) * 0.07, y, z + Math.cos(yaw) * 0.07);
      plate.rotation.y = yaw;
      scene.add(plate);
    }
  }

  // A name board over the tunnel entrance.
  const { x, y, z, yaw } = tunnelPortal;
  const facing = yaw + Math.PI;
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 1.3),
    new THREE.MeshLambertMaterial({ map: canvasTexture(1024, 208, paintBoard('ECHO MOUNTAIN', null)) }),
  );
  board.position.set(x - Math.sin(yaw) * 0.6, y, z - Math.cos(yaw) * 0.6);
  board.rotation.y = facing;
  scene.add(board);

  // The hut's name, on the white board on its top floor.
  const high = Math.round((1024 * hutBoard.height) / hutBoard.width);
  const name = new THREE.Mesh(
    new THREE.PlaneGeometry(hutBoard.width, hutBoard.height),
    new THREE.MeshLambertMaterial({ map: canvasTexture(1024, high, paintPlate('MASARYKOVA\nCHATA')) }),
  );
  name.position.set(hutBoard.x, hutBoard.y, hutBoard.z);
  name.rotation.y = hutBoard.yaw;
  scene.add(name);

  scene.add(parts.mesh());
  const sortStands = signStands(scene, parts.stands);

  // Each face with writing or a picture on it is drawn on its own, so it is only drawn near
  // enough to make out (further for a bigger one), or a view out over the valley would take in
  // dozens. Past that, the board is plain, and what is on it comes out little by little, as a sharp
  // screen would show it change. The board behind is there first, and what is seen through goes over both.
  const faces = scene.children
    .filter(o => o.material?.map)
    .map(face => ({ face, reach: Math.max(125, 50 * face.geometry.parameters.width) }));
  for (const { face } of faces) {
    face.material.transparent = true;
    face.renderOrder = -1;
  }
  // Nor is its picture sent to the graphics card from further off (see sending.js).
  for (const { face, reach } of faces) face.userData.within = reach;
  const last = { x: Infinity, z: Infinity };
  const sorted = { x: Infinity, z: Infinity };
  return {
    /**
     * Before every frame, the first included, with where it is seen from: a frame sends every picture it draws to the
     * graphics card. They are looked at again once that has moved a metre.
     */
    look({ x, z }) {
      if ((x - last.x) ** 2 + (z - last.z) ** 2 < 1) return;
      last.x = x;
      last.z = z;
      for (const { face, reach } of faces) {
        const near = 1 - Math.hypot(face.position.x - x, face.position.z - z) / reach;
        face.visible = near > 0;
        face.material.opacity = Math.min(1, near / EASE);
      }
      if ((x - sorted.x) ** 2 + (z - sorted.z) ** 2 < 100) return;
      sorted.x = x;
      sorted.z = z;
      sortStands(x, z);
    },
  };
}
