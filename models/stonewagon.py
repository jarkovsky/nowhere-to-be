# The flat wagon by the quarry's yard, set down on a length of track of its own where the old line ends.
#
# Checked against a photograph of a bogie flat wagon in the sidings of a working quarry, and drawn at half its length for
# a line of narrower gauge: two bogies with diamond side frames and a pair of coil springs in the middle of each, a deep
# steel sill down either side that is deeper in its middle, trussed underneath, stakes in pockets and buffers. No
# photograph of a whole narrow-gauge one was to be had: the deck of thick planks, worn by the stone that is set down
# on it, and the handbrake's wheel on its post are from no reference.
#
#   wagon   6.7 m long along Z with its deck 1.2 m up, on 8 m of track with its foot at the origin
#
# The deck, the stakes and the track are where src/world/landmarks/quarry.js has the crane set down its blocks.
#
# Blender -b --factory-startup -P models/stonewagon.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

RUST, DEEP, IRON, WORN, DARK = '#7d4a35', '#663c2c', '#45423f', '#8d8c88', '#2c2b2a'
PLANKS, SLEEPER, RAIL, PALE = ['#8b6b4a', '#7d5f41', '#96765a'], '#665038', '#6f5d50', '#d9d5c8'
GAUGE, DECK, HALF, LONG = 0.72, 1.2, 1.25, 3.35

start()
house = House()


def disc(x0, x1, y, z, r, tone, sides=12, crease=40):
    house.loft([[Vector((x, y + r * math.cos(2 * math.pi * k / sides), z + r * math.sin(2 * math.pi * k / sides))) for k in range(sides)] for x in sorted((x0, x1))], tone, crease)


def side_on(profile, x0, x1, tone, ends=None):
    house.loft([[Vector((x, y, z)) for z, y in profile] for x in sorted((x0, x1))], tone, ends=ends)


# --- Its track -----------------------------------------------------------------------------------------------------------------------------------
for k in range(11):
    z = -3.8 + 0.76 * k
    lean = 0.05 * (chance(k, 2) - 0.5)
    house.beam((-1.15, -0.02, z - lean), (1.15, -0.02, z + lean), 0.24, 0.16, toned(SLEEPER, 0.88 + 0.24 * chance(k, 1)), soft=False)
for side in (-1, 1):
    x = side * GAUGE
    rail = [(-0.075, 0.05), (-0.075, 0.07), (-0.016, 0.085), (-0.016, 0.145), (-0.036, 0.155), (-0.036, 0.185), (0.036, 0.185), (0.036, 0.155), (0.016, 0.145), (0.016, 0.085), (0.075, 0.07), (0.075, 0.05)]
    house.loft([[Vector((x + a, y, z)) for a, y in rail] for z in (-4.0, 4.0)], [RAIL] * 5 + [WORN] + [RAIL] * 6)
    for k in range(11):
        z = -3.8 + 0.76 * k
        house.box((x - 0.11, 0.05, z - 0.05), (x + 0.11, 0.09, z + 0.05), DARK, soft=True)
# A block of wood under a wheel at each end, so that it stays where it is.
side_on([(3.26, 0.185), (3.5, 0.185), (3.5, 0.34)], GAUGE - 0.07, GAUGE + 0.07, PLANKS[0])
side_on([(-3.26, 0.185), (-3.5, 0.185), (-3.5, 0.34)], GAUGE - 0.07, GAUGE + 0.07, PLANKS[0])

# --- The bogies -------------------------------------------------------------------------------------------------------------------------------------
TOP = 0.185
R = 0.33
for middle in (-2.35, 2.35):
    for dz in (-0.58, 0.58):
        z, y = middle + dz, TOP + R
        house.pipe([(-0.98, y, z), (0.98, y, z)], 0.055, IRON, 8)
        for side in (-1, 1):
            # The flange inside the rail, the tread on it, the dish of the wheel and its hub.
            x = side * GAUGE
            rows = [(-0.075, R + 0.02, IRON), (-0.045, R + 0.028, IRON), (-0.03, R, WORN), (0.06, R, WORN), (0.06, R * 0.8, DARK), (0.035, R * 0.34, DARK), (0.12, R * 0.3, IRON)]
            rings = [[Vector((x + side * across, y + r * math.cos(2 * math.pi * k / 13), z + r * math.sin(2 * math.pi * k / 13))) for k in range(13)] for across, r, _ in rows]
            faces = [(rings[0], IRON), (rings[-1], IRON)]
            for n, (one, two) in enumerate(zip(rings, rings[1:])):
                faces += [([one[k], one[(k + 1) % 13], two[(k + 1) % 13], two[k]], rows[n][2]) for k in range(13)]
            house.solid(faces, 40)
            # The box its axle runs in.
            house.box((min(side * 0.86, side * 1.03), y - 0.11, z - 0.1), (max(side * 0.86, side * 1.03), y + 0.1, z + 0.1), DEEP, bevel=0.02)
            house.box((min(side * 1.02, side * 1.05), y - 0.08, z - 0.07), (max(side * 1.02, side * 1.05), y + 0.05, z + 0.07), IRON)
    for side in (-1, 1):
        # The side frame: two bars bent into a long diamond, tied by two posts, with the springs between them.
        a, b = side * 0.9, side * 1.0
        y = TOP + R
        side_on([(middle - 0.74, y + 0.1), (middle - 0.3, y + 0.27), (middle + 0.3, y + 0.27), (middle + 0.74, y + 0.1), (middle + 0.74, y + 0.16), (middle + 0.3, y + 0.335), (middle - 0.3, y + 0.335), (middle - 0.74, y + 0.16)], a, b, RUST)
        side_on([(middle - 0.74, y - 0.11), (middle - 0.3, y - 0.27), (middle + 0.3, y - 0.27), (middle + 0.74, y - 0.11), (middle + 0.74, y - 0.05), (middle + 0.3, y - 0.2), (middle - 0.3, y - 0.2), (middle - 0.74, y - 0.05)], a, b, RUST)
        for dz in (-0.27, 0.27):
            house.box((min(a, b) + 0.01, y - 0.22, middle + dz - 0.035), (max(a, b) - 0.01, y + 0.29, middle + dz + 0.035), DEEP)
        for dz in (-0.1, 0.1):
            house.lathe((side * 0.95, y - 0.19, middle + dz), [(0.06, 0.0), (0.085, 0.05), (0.06, 0.1), (0.085, 0.15), (0.06, 0.2), (0.085, 0.25), (0.06, 0.32)], IRON, 7, 180)
        house.box((min(side * 0.85, side * 1.05), y + 0.13, middle - 0.24), (max(side * 0.85, side * 1.05), y + 0.24, middle + 0.24), DEEP)
    house.box((-0.95, TOP + R + 0.14, middle - 0.17), (0.95, TOP + R + 0.33, middle + 0.17), RUST)
    house.lathe((0, TOP + R + 0.3, middle), [(0.26, 0.0), (0.26, 0.09), (0.18, 0.16), (0.0, 0.16)], IRON, 10)

# --- The frame ------------------------------------------------------------------------------------------------------------------------------------------
for side in (-1, 1):
    a, b = side * 1.06, side * 1.2
    side_on([(-LONG, 0.9), (-1.5, 0.86), (-1.1, 0.7), (1.1, 0.7), (1.5, 0.86), (LONG, 0.9), (LONG, 1.1), (-LONG, 1.1)], a, b, RUST)
    # The flanges along its edges, and the pockets for the stakes with the stakes in them.
    house.box((min(side * 1.06, side * 1.235), 1.06, -LONG), (max(side * 1.06, side * 1.235), 1.1, LONG), DEEP)
    for z in (-3.2, -1.1, 1.1, 3.2):
        house.box((min(side * 1.19, side * 1.31), 0.92, z - 0.085), (max(side * 1.19, side * 1.31), 1.07, z + 0.085), DEEP)
        high = 2.1 if abs(z) > 2 else 1.5
        house.beam((side * 1.255, 0.86, z), (side * 1.255, high, z), 0.085, 0.085, toned(PLANKS[2], 0.9), up=(0, 0, 1), soft=False)
    # The rods of the truss under it, over two queen posts.
    house.pipe([(side * 0.7, 0.94, -2.0), (side * 0.7, 0.52, -0.7), (side * 0.7, 0.52, 0.7), (side * 0.7, 0.94, 2.0)], 0.022, IRON, 5)
    for z in (-0.7, 0.7):
        house.box((side * 0.7 - 0.04, 0.5, z - 0.04), (side * 0.7 + 0.04, 0.98, z + 0.04), DEEP)
    # Its number in white, and the plate of its maker with nothing on it.
    for k, wide in enumerate((0.16, 0.1, 0.14)):
        z = -0.6 + 0.26 * k
        house.box((min(side * 1.19, side * 1.206), 0.82, z), (max(side * 1.19, side * 1.206), 0.94, z + wide), PALE)
    house.box((min(side * 1.19, side * 1.21), 0.8, 0.5), (max(side * 1.19, side * 1.21), 0.95, 0.76), IRON)
house.box((-0.22, 0.86, -LONG + 0.1), (0.22, 1.1, LONG - 0.1), DEEP)
for z in (-0.7, 0.7):
    house.box((-1.07, 0.9, z - 0.07), (1.07, 1.1, z + 0.07), DEEP)
# The tank of the brake in its two straps, and its rod to the bogie.
for z in (-0.3, 0.2):
    house.box((-0.53, 0.84, z - 0.025), (-0.47, 1.115, z + 0.025), DARK)
house.pipe([(-0.5, 0.78, -0.46), (-0.5, 0.78, 0.36)], 0.13, IRON, 10)
house.pipe([(-0.5, 0.78, 0.34), (-0.3, 0.74, 2.25)], 0.02, IRON, 4)
for end in (-1, 1):
    a, b = sorted((end * (LONG - 0.05), end * (LONG + 0.08)))
    house.box((-1.215, 0.84, a), (1.215, 1.12, b), RUST)
    for x in (-0.85, 0.85):
        ring = lambda z, r: [Vector((x + r * math.cos(2 * math.pi * k / 10), 0.98, 0) ) + Vector((0, r * math.sin(2 * math.pi * k / 10), end * z)) for k in range(10)]
        house.loft([ring(LONG + 0.06, 0.13), ring(LONG + 0.1, 0.13), ring(LONG + 0.14, 0.085), ring(LONG + 0.26, 0.085)], DEEP, 40)
        house.loft([ring(LONG + 0.255, 0.18), ring(LONG + 0.285, 0.18), ring(LONG + 0.3, 0.12)], WORN, 40)
    # The coupling, hanging.
    house.box((-0.05, 0.9, min(end * (LONG + 0.05), end * (LONG + 0.2))), (0.05, 1.04, max(end * (LONG + 0.05), end * (LONG + 0.2))), IRON)
    house.pipe([(-0.04, 0.98, end * (LONG + 0.17)), (-0.05, 0.72, end * (LONG + 0.2)), (0.05, 0.72, end * (LONG + 0.2)), (0.04, 0.98, end * (LONG + 0.17))], 0.018, IRON, 4, 180)
# The handbrake at one end: a post, its wheel and a step for who turns it.
post = Vector((-0.45, 0, LONG + 0.13))
house.pipe([post + Vector((0, 0.8, 0)), post + Vector((0, 1.94, 0))], 0.022, IRON, 6)
rim = [post + Vector((0.19 * math.cos(2 * math.pi * k / 12), 1.92, 0.19 * math.sin(2 * math.pi * k / 12))) for k in range(13)]
house.pipe(rim[:7], 0.016, WORN, 4, 180)
house.pipe(rim[6:], 0.016, WORN, 4, 180)
for k in range(2):
    a = math.pi * k / 2 + 0.3
    way = Vector((math.cos(a), 0, math.sin(a))) * 0.18
    house.beam(post + Vector((0, 1.92, 0)) - way, post + Vector((0, 1.92, 0)) + way, 0.02, 0.02, WORN)

# --- The deck -------------------------------------------------------------------------------------------------------------------------------------------------
count = 17
each = (2 * LONG) / count
for k in range(count):
    z = -LONG + each * (k + 0.5)
    over = 0.03 * chance(k, 4)
    low = 0.02 + 0.012 * chance(k, 8)
    tone = toned(PLANKS[int(chance(k, 6) * 3)], 0.9 + 0.2 * chance(k, 3))
    house.box((-HALF + 0.045 - over, 1.1, z - each / 2 + 0.008), (HALF - 0.045 + over, DECK - low, z + each / 2 - 0.008), tone)
    for x in (-1.12, 1.12):
        house.box((x - 0.022, DECK - low - 0.01, z - 0.022), (x + 0.022, DECK - low + 0.006, z + 0.022), IRON, soft=True)
# Two bearers laid across, for the slings to come out under a block.
for z in (-2.2, 0.0, 2.2):
    for dz in (-0.3, 0.3):
        house.box((-0.9, DECK - 0.04, z + dz - 0.05), (0.9, DECK, z + dz + 0.05), toned(PLANKS[2], 1.1))
wagon = house.node('wagon')
bake_shade([wagon], reach=0.6, darkest=0.5)

# --- From far off -------------------------------------------------------------------------------------------------------------------------------------
house = plain = House()
plain.box((-1.1, -0.1, -3.9), (1.1, 0.04, 3.9), SLEEPER)
for side in (-1, 1):
    plain.box((side * GAUGE - 0.05, 0.03, -4.0), (side * GAUGE + 0.05, 0.185, 4.0), RAIL)
    for middle in (-2.35, 2.35):
        for dz in (-0.58, 0.58):
            disc(side * 0.65, side * 0.8, TOP + R, middle + dz, R + 0.01, WORN, 8)
        y = TOP + R
        side_on([(middle - 0.74, y - 0.11), (middle - 0.3, y - 0.27), (middle + 0.3, y - 0.27), (middle + 0.74, y - 0.11), (middle + 0.74, y + 0.14), (middle + 0.3, y + 0.33), (middle - 0.3, y + 0.33), (middle - 0.74, y + 0.14)], side * 0.88, side * 1.03, RUST)
        plain.box((min(side * 0.9, side * 1.045), y - 0.19, middle - 0.24), (max(side * 0.9, side * 1.045), y + 0.13, middle + 0.24), IRON)
    side_on([(-LONG, 0.9), (-1.5, 0.86), (-1.1, 0.7), (1.1, 0.7), (1.5, 0.86), (LONG, 0.9), (LONG, 1.1), (-LONG, 1.1)], side * 1.04, side * 1.21, RUST)
    for z in (-3.2, -1.1, 1.1, 3.2):
        plain.box((side * 1.255 - 0.045, 0.9, z - 0.045), (side * 1.255 + 0.045, 2.1 if abs(z) > 2 else 1.5, z + 0.045), PLANKS[2])
for middle in (-2.35, 2.35):
    plain.box((-0.95, 0.66, middle - 0.2), (0.95, 0.95, middle + 0.2), RUST)
plain.pipe([(-0.5, 0.78, -0.46), (-0.5, 0.78, 0.36)], 0.13, IRON, 5)
plain.box((-0.53, 0.84, -0.1), (-0.47, 1.1, 0.0), DARK)
plain.box((-1.24, 1.09, -LONG), (1.24, DECK - 0.02, LONG), PLANKS[1])
for end in (-1, 1):
    plain.box((-1.2, 0.84, min(end * (LONG - 0.05), end * (LONG + 0.09))), (1.2, 1.12, max(end * (LONG - 0.05), end * (LONG + 0.09))), RUST)
    for x in (-0.85, 0.85):
        plain.box((x - 0.14, 0.85, min(end * LONG, end * (LONG + 0.3))), (x + 0.14, 1.11, max(end * LONG, end * (LONG + 0.3))), DEEP)
plain.pipe([post + Vector((0, 1.1, 0)), post + Vector((0, 1.94, 0))], 0.035, IRON, 3)
plain.box(tuple(post + Vector((-0.17, 1.9, -0.17))), tuple(post + Vector((0.17, 1.935, 0.17))), WORN)
far = far_node(plain, 'far')
seen_as([far], [wagon])
export('landmark', __file__)
