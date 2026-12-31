// What has to be told when the picture is drawn with fewer dots (see sharpen in game.js), to look as it did.
// The things drawn as single dots rather than as shapes, the stars, the falling snow, the halos round
// flashing lamps, are so many of the picture's dots across, and are made smaller with it. And what lies
// flat on something else, a road on the ground, is held in front of it by so many of them (see pulled).

/** The share of its full number of dots to a side that the picture is drawn with, for shaders to read. */
export const DOT_SHARE = { value: 1 };

const sized = [];

/** Has a PointsMaterial keep its size to the eye. Returns it. */
export function keepSize(material) {
  sized.push({ material, size: material.size });
  material.size *= DOT_SHARE.value;
  return material;
}

/**
 * How many dots high the picture is that what lies flat was laid for: a tablet's, at its sharpest. And the share
 * of its pull towards the camera (see pulled) that the picture there is now is drawn with.
 */
const LAID_FOR = 1250;
let pull = 1;

/** Told the share when it changes, and how many dots `high` the whole picture is, with none left out. */
export function sizeDots(share, high = LAID_FOR) {
  DOT_SHARE.value = share;
  for (const { material, size } of sized) material.size = size * share;
  pull = Math.min(1, high / LAID_FOR) * share;
}

/**
 * Has a material with a polygonOffset, for what lies flat on something else, pull it as far towards the camera
 * whatever the picture's dots. The graphics chip pulls a surface by so many dots' worth of how it slopes away, and
 * with half the dots to a side each is worth twice as much: a road then came up over whatever lies on it a few
 * centimetres higher, the bark round a tree or the lines of a car park. So the fewer dots, the fewer it is pulled
 * by. Its copies do the same. Returns it.
 */
export function pulled(material) {
  const factor = material.polygonOffsetFactor;
  Object.defineProperty(material, 'polygonOffsetFactor', { get: () => factor * pull, enumerable: true });
  material.clone = () => {
    const copy = Object.getPrototypeOf(material).clone.call(material);
    copy.polygonOffsetFactor = factor;
    return pulled(copy);
  };
  return material;
}
