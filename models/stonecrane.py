# The small crane in the quarry's yard that lifts cut blocks between a stack and a wagon.
#
# Traced from a self-raising site crane photographed on a building site: a cross of yellow beams on four jacks, on
# it a ring, and all the rest turns on that: a frame with the winches in a blue housing, a tall pile of concrete slabs
# behind, round at the back, a mast of lattice that stands on a foot of two curved plates, and a jib on top of it
# whose ropes run back over the mast's head and down to the slabs. Here it is made low, for blocks by the track.
#
#   base   the cross and its jacks, on the ground; the track and the stack are to its left and right
#   turn   all that turns, its origin on the ground in the middle: the jib out to +Z, 7.6 m up and 5.8 m long
#   hook   the tongs that hold a block by its sides, their origin where the top of the block comes, 2.9 m out
#   line   a metre of rope up from there, to be drawn out
#
# The heights and how far out the hook hangs are those in src/world/landmarks/quarry.js.
#
# Blender -b --factory-startup -P models/stonecrane.py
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

YELLOW, DEEP, BLUE, STEEL = '#e3ab2c', '#c48d1e', '#2f5f9e', '#858b8d'
DARK, ROPE, SLAB, WORN, RED, PALE = '#33383a', '#3a3b3a', '#aaa79b', '#8f8c81', '#b8402f', '#d9dad5'
JIB, TIP, OUT = 7.6, 5.8, 2.9

start()


def turned(house, x, y, z, r, thick, axis, tone, sides=14):
    """A drum or a wheel about X ('x') or upright ('y')."""
    ring = lambda d: [Vector((x + d, y + r * math.cos(a), z + r * math.sin(a))) if axis == 'x' else Vector((x + r * math.sin(a), y + d, z + r * math.cos(a)))
                      for a in (2 * math.pi * k / sides for k in range(sides))]
    house.loft([ring(-thick / 2), ring(thick / 2)], tone, 40)


# --- The cross it stands on ----------------------------------------------------------------------------------------------------------------------
base = House()
for turn in (1, -1):
    way = Vector((1, 0, turn)).normalized()
    side = Vector((-way.z, 0, way.x))
    for sign in (1, -1):
        rings = []
        for s, low, high, half in ((0.0, 0.3, 0.62, 0.17), (0.7, 0.3, 0.62, 0.17), (1.38, 0.34, 0.5, 0.11)):
            at = way * (s * sign)
            rings.append([at + side * (a * half) + Vector((0, y, 0)) for a, y in ((-1, low), (1, low), (1, high), (-1, high))])
        base.loft(rings, YELLOW if turn > 0 else toned(YELLOW, 0.96))
        foot = way * (1.28 * sign)
        base.pipe([foot + Vector((0, 0.1, 0)), foot + Vector((0, 0.66, 0))], 0.055, STEEL, 8)
        base.pipe([foot + Vector((0, 0.66, 0)), foot + Vector((0, 0.72, 0))], 0.085, DARK, 6)
        base.lathe((foot.x, 0.04, foot.z), [(0.17, 0.0), (0.17, 0.03), (0.07, 0.1), (0.0, 0.1)], DARK, 10)
        base.box((foot.x - 0.24, -0.06, foot.z - 0.24), (foot.x + 0.24, 0.05, foot.z + 0.24), '#7c5c3e')
base.lathe((0, 0.58, 0), [(0.62, 0.0), (0.62, 0.1), (0.54, 0.1), (0.54, 0.17), (0.0, 0.17)], DARK, 20)
base_node = base.node('base')

# --- What turns: the frame, the winches, the slabs --------------------------------------------------------------------------------------------------
house = House()
for side in (-1, 1):
    a, b = sorted((side * 0.34, side * 0.52))
    house.loft([[Vector((x, y, z)) for z, y in ((-1.3, 0.76), (-1.3, 0.98), (0.2, 1.02), (0.78, 1.2), (0.78, 0.86), (0.6, 0.76))] for x in (a, b)], YELLOW)
house.box((-0.6, 0.74, -0.5), (0.6, 0.84, 0.5), DEEP)
house.box((-0.72, 0.8, -1.34), (0.72, 0.97, -0.62), DEEP)
# The slabs: each round behind, with a lip on it, no two quite in line.
COUNT, LOW, EACH = 9, 0.98, 0.2
plan = [(-0.86, -0.52)] + [(1.4 * math.sin(a), -1.4 * math.cos(a) + 0.02) for a in (math.radians(-38 + 76 * k / 6) for k in range(7))] + [(0.86, -0.52)]
for k in range(COUNT):
    y = LOW + EACH * k
    dx, dz = 0.02 * (chance(k, 1) - 0.5), 0.02 * (chance(k, 2) - 0.5)
    ring = lambda h, by: [Vector((x * (1 - by) + dx, h, (z + 0.9) * (1 - by) - 0.9 + dz)) for x, z in plan]
    house.loft([ring(y, 0.0), ring(y + EACH - 0.04, 0.0), ring(y + EACH - 0.001, 0.045)], toned(SLAB, 0.94 + 0.12 * chance(k, 5)))
high = LOW + EACH * COUNT
for x in (-0.4, 0.4):
    house.beam((x, 0.9, -0.48), (x, high + 0.1, -0.48), 0.07, 0.07, STEEL, up=(0, 0, 1))
    house.pipe([(x, high - 0.01, -0.9), (x, high + 0.12, -0.9), (x, high + 0.12, -0.7), (x, high - 0.01, -0.7)], 0.018, DARK, 4, 180)
# The winches in their housing, which has a round back, a grille and a lid; the drum beside it.
house.loft([[Vector((x, y, z)) for z, y in ((-0.44, 0.84), (-0.46, 1.5), (-0.34, 1.72), (-0.1, 1.76), (0.12, 1.66), (0.24, 1.4), (0.24, 0.84))] for x in (-0.56, 0.3)], BLUE, 30, ends=toned(BLUE, 1.1))
for side in (-0.57, 0.31):
    for k in range(4):
        house.box((side - 0.012, 1.0 + 0.1 * k, -0.34), (side + 0.012, 1.045 + 0.1 * k, 0.02), DARK)
house.box((-0.585, 1.44, -0.26), (-0.55, 1.58, 0.04), PALE)
turned(house, 0.44, 1.26, -0.14, 0.24, 0.16, 'x', ROPE)
for x in (0.35, 0.53):
    turned(house, x, 1.26, -0.14, 0.33, 0.03, 'x', DEEP)

# --- The mast ----------------------------------------------------------------------------------------------------------------------------------
# Its foot: two curved plates with holes' rims on them, a rung between, and the strut that holds it from behind.
MZ, HALF, FOOT, HEAD = 0.5, 0.25, 2.5, 7.3
for side in (-1, 1):
    a, b = sorted((side * 0.25, side * 0.31))
    house.loft([[Vector((x, y, z)) for z, y in ((0.42, 0.92), (0.74, 0.92), (0.9, 1.35), (0.92, 1.8), (0.8, 2.3), (0.76, 2.66), (0.24, 2.66), (0.3, 2.1), (0.34, 1.5))] for x in (a, b)], YELLOW)
    for y, z, r in ((1.42, 0.62, 0.11), (1.86, 0.6, 0.13)):
        turned(house, side * 0.315, y, z, r, 0.012, 'x', DARK, 12)
    house.beam((side * 0.42, 1.0, -0.4), (side * 0.3, 2.56, 0.3), 0.07, 0.1, YELLOW)
for y, z in ((1.12, 0.62), (2.05, 0.6)):
    house.box((-0.26, y - 0.05, z - 0.05), (0.26, y + 0.05, z + 0.05), DEEP, soft=True)


def lattice(corner, panels, thick, brace, tone, skip=()):
    """Four legs through the rings of corners that `corner(t)` gives from t 0 to 1, tied and braced in `panels`."""
    levels = [corner(k / panels) for k in range(panels + 1)]
    for leg in range(4):
        house.beam(levels[0][leg], levels[-1][leg], thick, thick, tone, up=(0.3, 0.1, 0.94) if abs((levels[-1][leg] - levels[0][leg]).normalized().y) > 0.5 else (0, 1, 0))
    for k, ring in enumerate(levels):
        for leg in range(4):
            if leg in skip:
                continue
            j = (leg + 1) % 4
            if k:
                house.beam(ring[leg], ring[j], brace, brace, tone, up=(0.31, 0.5, 0.81))
            if k < panels:
                a, b = (leg, j) if (k + leg) % 2 else (j, leg)
                house.beam(ring[a], levels[k + 1][b], brace, brace, tone, up=(0.31, 0.5, 0.81))


square = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
lattice(lambda t: [Vector((a * HALF, FOOT + (HEAD - FOOT) * t, MZ + b * HALF)) for a, b in square], 6, 0.085, 0.045, YELLOW)
# A plate on it here and there, as it has; the ladder goes up inside.
for k in (1, 4):
    y = FOOT + (HEAD - FOOT) * k / 6
    house.box((-HALF + 0.03, y + 0.12, MZ + HALF - 0.01), (HALF - 0.03, y + 0.44, MZ + HALF + 0.02), DEEP)
house.box((-0.3, HEAD - 0.06, MZ - 0.32), (0.3, HEAD + 0.1, MZ + 0.34), DEEP)
# The head over it: two legs to a wheel the ropes go over, and a strut out behind it.
PEAK = Vector((0, 8.95, MZ - 0.15))
for side in (-1, 1):
    house.beam((side * 0.25, HEAD + 0.05, MZ + 0.2), PEAK + Vector((side * 0.06, 0, 0)), 0.07, 0.07, YELLOW, up=(1, 0, 0))
    house.beam((side * 0.25, HEAD + 0.05, MZ - 0.26), PEAK + Vector((side * 0.06, 0, 0)), 0.06, 0.06, YELLOW, up=(1, 0, 0))
    house.beam((side * 0.22, HEAD + 0.02, MZ - 0.26), (side * 0.1, 8.0, -0.92), 0.06, 0.06, YELLOW, up=(1, 0, 0))
    house.beam((side * 0.08, 8.72, 0.32), (side * 0.1, 8.0, -0.92), 0.045, 0.045, YELLOW, up=(1, 0, 0))
turned(house, 0, PEAK.y, PEAK.z, 0.16, 0.05, 'x', DARK, 12)
turned(house, 0, 8.0, -0.95, 0.15, 0.05, 'x', DARK, 12)

# --- The jib ---------------------------------------------------------------------------------------------------------------------------------------
# Two chords below, on which the trolley runs, and one above, drawn in to the tip.
NEAR = MZ + 0.3
upper = lambda t: Vector((0, JIB + 0.62 - 0.26 * t, NEAR + (TIP - 0.1 - NEAR) * t))
lower = lambda side, t: Vector((side * (0.27 - 0.07 * t), JIB + 0.12, NEAR - 0.06 + (TIP - NEAR) * t))
house.beam(upper(0), upper(1), 0.07, 0.07, YELLOW)
for side in (-1, 1):
    house.beam(lower(side, 0), lower(side, 1), 0.07, 0.08, YELLOW)
    house.beam(lower(side, 1), upper(1), 0.05, 0.05, YELLOW, up=(1, 0, 0))
    house.beam((side * 0.25, HEAD + 0.05, MZ + 0.3), lower(side, 0) + Vector((0, 0, 0.1)), 0.09, 0.16, DEEP)
    for k in range(7):
        a, b = k / 7, (k + 1) / 7
        house.beam(lower(side, a), upper((a + b) / 2), 0.036, 0.036, YELLOW, up=(1, 0, 0))
        house.beam(upper((a + b) / 2), lower(side, b), 0.036, 0.036, YELLOW, up=(1, 0, 0))
for k in range(8):
    house.beam(lower(-1, k / 7), lower(1, k / 7), 0.036, 0.036, YELLOW)
house.beam(upper(0), (0, HEAD + 0.1, MZ + 0.2), 0.06, 0.06, YELLOW, up=(1, 0, 0))
# A board with the load it may lift, the lamp at its tip, and a stop.
house.box((-0.22, JIB + 0.02, TIP - 0.06), (0.22, JIB + 0.34, TIP), RED)
house.lathe((0, JIB + 0.4, TIP - 0.1), [(0.05, 0.0), (0.05, 0.1), (0.0, 0.14)], '#c43a2c', 8)
house.box((-0.012, JIB + 0.18, 1.9), (0.03, JIB + 0.46, 2.5), PALE)
# The trolley over the hook, with the rope's two wheels.
for side in (-1, 1):
    house.box((side * 0.25 - 0.02, JIB - 0.04, OUT - 0.24), (side * 0.25 + 0.02, JIB + 0.24, OUT + 0.24), DARK)
    for z in (-0.17, 0.17):
        turned(house, side * 0.21, JIB + 0.2, OUT + z, 0.06, 0.05, 'x', STEEL, 8)
house.box((-0.26, JIB - 0.03, OUT - 0.2), (0.26, JIB + 0.03, OUT + 0.2), DARK)
# The ropes: from the jib over the head, back to the strut and down to the slabs; the hoisting rope up inside.
for side in (-1, 1):
    rope = [upper(0.72) + Vector((side * 0.02, 0.02, 0)), PEAK + Vector((side * 0.03, 0.16, 0)), Vector((side * 0.06, 8.05, -1.08)), Vector((side * 0.3, high + 0.1, -0.84))]
    house.pipe(rope, 0.02, ROPE, 4, 180)
house.pipe([(0.44, 1.5, -0.14), (0.16, FOOT, MZ - 0.1), (0.1, HEAD + 0.3, MZ), (0.06, JIB + 0.02, 1.2), (0.06, JIB + 0.02, OUT - 0.1)], 0.014, ROPE, 3, 180)
turn = house.node('turn')

# --- The hook and the tongs ------------------------------------------------------------------------------------------------------------------------------
# They hold the block by its two sides, 1.1 m apart along Z, as a pair of scissors: the more it weighs the tighter.
house = House()
house.box((-0.09, 0.62, -0.09), (0.09, 1.0, 0.09), YELLOW, bevel=0.03)
for side in (-1, 1):
    turned(house, side * 0.1, 0.84, 0, 0.13, 0.03, 'x', DARK, 12)
house.pipe([(0, 0.66, 0), (0, 0.5, 0.0), (0, 0.42, 0.06), (0, 0.34, 0.0), (0, 0.4, -0.07)], 0.03, STEEL, 6, 180)
for x, lean in ((-0.05, 1), (0.05, -1)):
    knee, grip = Vector((x, 0.1, lean * 0.66)), Vector((x, -0.42, lean * 0.585))
    house.beam((x, 0.42, -lean * 0.3), knee, 0.05, 0.09, RED, up=(0, 1, 0))
    house.beam(knee + Vector((0, 0.05, 0)), grip, 0.06, 0.09, RED, up=(0, 0, 1))
    house.box((-0.3, -0.5, min(lean * 0.555, lean * 0.61)), (0.3, -0.34, max(lean * 0.555, lean * 0.61)), DARK)
    house.pipe([(x, 0.42, -lean * 0.3), (0, 0.5, 0)], 0.022, STEEL, 5, 180)
turned(house, 0, 0.283, 0, 0.05, 0.16, 'x', STEEL, 8)
hook = house.node('hook')
house = House()
for x in (-0.06, 0.06):
    house.pipe([(x, 0, 0), (x, 1, 0)], 0.014, ROPE, 4, 180)
line = house.node('line')
bake_shade([base_node, turn], reach=0.6, darkest=0.55)
bake_shade([hook], reach=0.25, darkest=0.65)

# --- From far off -------------------------------------------------------------------------------------------------------------------------------------
plain = House()
for turned_by in (1, -1):
    way = Vector((1, 0, turned_by)).normalized()
    plain.beam(way * -1.38 + Vector((0, 0.46, 0)), way * 1.38 + Vector((0, 0.46, 0)), 0.3, 0.3, YELLOW, soft=False)
    for sign in (1, -1):
        foot = way * (1.28 * sign)
        plain.box((foot.x - 0.2, -0.06, foot.z - 0.2), (foot.x + 0.2, 0.12, foot.z + 0.2), DARK)
        plain.pipe([foot + Vector((0, 0.1, 0)), foot + Vector((0, 0.72, 0))], 0.07, STEEL, 3)
plain.lathe((0, 0.58, 0), [(0.62, 0.0), (0.58, 0.17)], DARK, 8)
far = far_node(plain, 'far.base')
seen_as([far], [base_node])
export('landmark', __file__)
