// The things drawn as single dots rather than as shapes: the stars, the falling snow, the halos round
// flashing lamps. A dot's size is so many of the picture's, so when the picture is drawn with fewer of
// them (see sharpen in game.js) the dots are made smaller with it, and look the same size.

/** The share of its full number of dots to a side that the picture is drawn with, for shaders to read. */
export const DOT_SHARE = { value: 1 };

const sized = [];

/** Has a PointsMaterial keep its size to the eye. Returns it. */
export function keepSize(material) {
  sized.push({ material, size: material.size });
  material.size *= DOT_SHARE.value;
  return material;
}

/** Told the share when it changes. */
export function sizeDots(share) {
  DOT_SHARE.value = share;
  for (const { material, size } of sized) material.size = size * share;
}
