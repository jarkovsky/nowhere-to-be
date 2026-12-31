# The balloon that goes up from the sand flat at dawn: an envelope 21 m tall of twenty gores, each swelling out
# between its tapes, in level bands of the land's own colours, over a wicker basket with leather about its rim,
# a burner on four rods, and the lines down to it. Traced from photographs of an ordinary one of its kind.
# The ground is at 0, under the basket.
#
#   envelope   turns, leans and grows about its mouth: it can be drawn small and flat as it fills
#   basket     the basket, the burner and the lines
#   flame      the burner's flame, about its foot: drawn only while it burns
#   far        all of it, from afar
#
# Blender -b --factory-startup -P models/dawnballoon.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

CREAM, APRICOT, VERMILION, DEEP, SKY = '#efe0c2', '#e2a263', '#c65c3d', '#7f3a38', '#5d8f94'
SCOOP, WICKER, WEAVE, HIDE, STEEL, ROPE = '#a8402f', '#b0834f', '#95693c', '#5f3a27', '#b9bab6', '#6b5a48'
MOUTH = 4.6
GORES = 20

#: The envelope from its mouth up: how high above the mouth, how wide, and the colour of the band from there up.
PROFILE = [
    (0.0, 1.3, SCOOP), (1.0, 1.85, DEEP), (2.4, 2.8, DEEP), (4.1, 3.98, VERMILION), (6.0, 5.24, APRICOT), (7.9, 6.4, CREAM), (9.6, 7.2, SKY),
    (10.7, 7.55, CREAM), (12.4, 7.72, APRICOT), (14.3, 7.4, VERMILION), (15.9, 6.6, VERMILION), (17.3, 5.35, DEEP), (18.5, 3.7, DEEP), (19.25, 1.95, SCOOP), (19.5, 0.7, SCOOP),
]


def skin(house, sides, swell, profile, crease):
    """The envelope: `swell` is how far each gore stands out between its two tapes, as a part of its radius."""
    def ring(y, r, by=1.0):
        points = []
        for k in range(sides * (2 if swell else 1)):
            turn = 2 * math.pi * k / (sides * (2 if swell else 1))
            reach = r * by * (1 + (swell if swell and k % 2 else 0))
            points.append(Vector((math.sin(turn) * reach, MOUTH + y, math.cos(turn) * reach)))
        return points

    rings = [ring(y, r) for y, r, _ in profile]
    inside = [ring(profile[1][0], profile[1][1], 0.93), ring(profile[0][0] + 0.02, profile[0][1], 0.95)]
    faces = []
    count = len(rings[0])
    for (one, two), (_, _, tone) in zip(zip(rings, rings[1:]), profile):
        for i in range(count):
            j = (i + 1) % count
            gore = (i // 2 if swell else i)
            # Every other gore of the broad bands is a shade off, as cloth from another bolt.
            shade = toned(tone, 1.0 if gore % 2 else 0.93)
            faces.append(([one[i], one[j], two[j], two[i]], shade))
    faces.append((rings[-1], DEEP))
    for one, two in ((inside[0], inside[1]), (inside[1], rings[0])):
        for i in range(count):
            j = (i + 1) % count
            faces.append(([one[i], one[j], two[j], two[i]], '#6e2a22'))
    faces.append((inside[0], '#4a2019'))
    house.solid(faces, crease)


start()
house = House()
skin(house, GORES, 0.032, PROFILE, 60)
envelope = house.node('envelope', origin=(0, MOUTH, 0))

# --- The basket: 1.5 m by 1.15, its corners rounded, its weave in rows ----------------------------------------
def oblong(y, w, d, cut=0.16):
    return [Vector((x, y, z)) for x, z in ((-w + cut, -d), (w - cut, -d), (w, -d + cut), (w, d - cut), (w - cut, d), (-w + cut, d), (-w, d - cut), (-w, -d + cut))]


rows, tones = [], []
for k in range(6):
    y = 0.12 + k * 0.165
    rows += [oblong(y, 0.73 + 0.02 * k / 5, 0.56 + 0.02 * k / 5), oblong(y + 0.15, 0.76 + 0.02 * k / 5, 0.59 + 0.02 * k / 5)]
faces = [(rows[0], HIDE)]
for i in range(len(rows) - 1):
    for a in range(8):
        b = (a + 1) % 8
        faces.append(([rows[i][a], rows[i][b], rows[i + 1][b], rows[i + 1][a]], WICKER if i % 2 == 0 else WEAVE))
rim = [oblong(1.12, 0.82, 0.65), oblong(1.22, 0.8, 0.63), oblong(1.22, 0.67, 0.5), oblong(0.3, 0.66, 0.49)]
for one, two, tone in ((rows[-1], rim[0], HIDE), (rim[0], rim[1], HIDE), (rim[1], rim[2], HIDE), (rim[2], rim[3], '#7a5731')):
    for a in range(8):
        b = (a + 1) % 8
        faces.append(([one[a], one[b], two[b], two[a]], tone))
faces.append((rim[3], '#6d4d2c'))
house.solid(faces)
house.loft([oblong(0.0, 0.7, 0.53), oblong(0.13, 0.77, 0.6)], HIDE)
for x in (-0.42, 0.42):
    house.box((x - 0.05, -0.02, -0.62), (x + 0.05, 0.05, 0.62), ROPE)
# Bottles of gas in two of its corners.
for x, z in ((-0.42, 0.26), (0.42, -0.26)):
    house.lathe((x, 0.3, z), [(0.15, 0), (0.15, 0.78), (0.1, 0.88), (0.05, 0.96)], STEEL, 8)
# Four rods up to the burner's frame, and the burner: two cans over a coil.
for sx in (-1, 1):
    for sz in (-1, 1):
        house.beam((sx * 0.7, 1.18, sz * 0.53), (sx * 0.52, 2.45, sz * 0.4), 0.05, 0.05, HIDE)
for z in (-0.4, 0.4):
    house.beam((-0.55, 2.46, z), (0.55, 2.46, z), 0.05, 0.05, STEEL)
for x in (-0.52, 0.52):
    house.beam((x, 2.472, -0.42), (x, 2.472, 0.42), 0.042, 0.05, STEEL)
house.beam((-0.52, 2.445, 0), (0.52, 2.445, 0), 0.06, 0.042, STEEL)
for x in (-0.2, 0.2):
    house.lathe((x, 2.36, 0), [(0.1, 0), (0.15, 0.06), (0.15, 0.42), (0.12, 0.42), (0.1, 0.2, '#3a3431')], STEEL, 9)
# The lines, from the frame's corners out to the mouth, two to a corner.
for k in range(8):
    turn = 2 * math.pi * (k + 0.5) / 8
    corner = Vector((0.52 if math.sin(turn) > 0 else -0.52, 2.46, 0.4 if math.cos(turn) > 0 else -0.4))
    out = Vector((math.sin(turn), 0, math.cos(turn)))
    house.bar(corner, out * 1.33 + Vector((0, MOUTH + 0.05, 0)), out, 0.035, 0.025, ROPE)
basket = house.node('basket')

flame = [(0.05, 0), (0.19, 0.35), (0.24, 0.8), (0.17, 1.6), (0.07, 2.4), (0.0, 3.1)]
house.lathe((0, 2.8, 0), [(r, h, '#8fb7e8' if k == 0 else '#ffd27a' if k < 3 else '#ff9a4a') for k, (r, h) in enumerate(flame)], '#ffc36a', 7, crease=180)
burn = house.node('flame', origin=(0, 2.8, 0))

skin(house, 12, 0, [PROFILE[i] for i in (0, 1, 3, 4, 5, 6, 7, 8, 9, 11, 12, 14)], 45)
house.box((-0.76, 0, -0.6), (0.76, 1.2, 0.6), WEAVE)
for sx in (-1, 1):
    house.beam((sx * 0.6, 1.2, 0), (sx * 1.1, MOUTH + 0.1, 0), 0.05, 0.05, ROPE)
far = house.node('far')

bake_shade([envelope], reach=2.5, darkest=0.62, floor=False)
bake_shade([basket], reach=0.6, darkest=0.55, floor=False)
bake_shade([far], reach=2.5, darkest=0.7, floor=False)
export('prop', __file__)
