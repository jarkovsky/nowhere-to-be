# A rope bridge from one rock to another: a walk of two planks side by side, lashed to crossbars that hang in a net of
# rope from two thick hand ropes, all of it sagging between an iron frame let into the rock at each end.
#
# Traced from the rope bridge at Carrick-a-Rede, in County Antrim, which is 20 m long and 30 m over the sea:
#   https://commons.wikimedia.org/wiki/File:Carrick-a-Rede_Rope_Bridge_-_geograph.org.uk_-_2857223.jpg
#   https://commons.wikimedia.org/wiki/File:Carrick-a-Rede_Rope_Bridge_-_geograph.org.uk_-_3677402.jpg
# What the photographs give, taking someone on it as 1.7 m tall:
#   - the walk is two planks, 0.6 m across in all, its lengths butted every three metres or so
#   - the crossbars lie 0.5 m apart and reach 0.3 m out past the planks on either side
#   - from the end of each crossbar two ropes go up, leaning apart, and are crossed by the next ones: a row of
#     diamonds, 1 m high, looped over a hand rope as thick as a wrist
#   - planks and crossbars are bleached pale, the ropes a grey straw colour, the iron at the ends galvanised
#
# This one is 16.13 m long and sags 0.9 m. Its origin is in the middle, level with the planks at its ends. It runs
# along Z; X is across it and Y up (see kit/house).
#
# Blender -b --factory-startup -P models/ropebridge.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402
from mathutils import Vector  # noqa: E402

LONG, SAG, HALF, TALL = 16.13, 0.9, 0.6, 1.02
BARS, PARTS = 32, 16
PLANKS = ['#c3ae8c', '#b39e7d', '#cbb796', '#a99574']
ROPE, THICK, OLD, IRON = '#b9aa8a', '#c6b898', '#94846c', '#8d9493'


def at(t, x=0.0, lift=0.0):
    """A point `t` of the way over, `x` across and `lift` over the planks. The hand ropes sag as the planks do."""
    return Vector((x, lift - SAG * 4 * t * (1 - t), (t - 0.5) * LONG))


def rope(house, points, radius, colour, sides=4):
    house.pipe(points, radius, colour, sides, 180 if sides == 3 else 80)


start()
house = House()
# The crossbars, and the planks over them: two rows, each length of its own tone, butted over a bar.
for k in range(BARS + 1):
    t = k / BARS
    house.beam(at(t, -HALF, -0.085), at(t, HALF, -0.085), 0.075, 0.06, toned(OLD, 0.9 + 0.2 * chance(k, 2.1)))
for row, x in enumerate((-0.155, 0.155)):
    for k in range(PARTS // 2):
        t0, t1 = k * 2 / PARTS, (k + 1) * 2 / PARTS
        tone = toned(PLANKS[int(chance(k, row, 4.7) * 4)], 0.95 + 0.1 * chance(k, row))
        rings = []
        for t in (t0 + 0.0006, (t0 + t1) / 2, t1 - 0.0006):
            c = at(t, x)
            rings.append([c + Vector((u, v, 0)) for u, v in ((-0.148, -0.05), (0.148, -0.05), (0.148, 0.0), (-0.148, 0.0))])
        house.loft(rings, tone)
for side in (-1, 1):
    # The hand rope and the one the bars' ends are tied to.
    rope(house, [at(k / PARTS, side * (HALF + 0.12), TALL) for k in range(PARTS + 1)], 0.034, THICK, 4)
    rope(house, [at(k / PARTS, side * HALF, -0.03) for k in range(PARTS + 1)], 0.022, ROPE)
    # The net: from each bar's end a rope leaning on and one leaning back, crossing those of its neighbours.
    for k in range(BARS + 1):
        for lean in (-1, 1):
            t = (k + lean * 0.95) / BARS
            if 0 <= t <= 1:
                a, b = at(k / BARS, side * HALF, -0.05), at(t, side * (HALF + 0.12 + 0.004 * lean), TALL + 0.02)
                rope(house, [a, b], 0.0135, toned(ROPE, 0.92 + 0.12 * chance(k, lean, side)), 3)
    # The iron at each end: a post let into the rock and a stay behind it.
    for end in (0.0, 1.0):
        out = 1 if end else -1
        foot = at(end, side * (HALF + 0.12)) + Vector((0, 0, out * 0.06))
        house.beam(foot - Vector((0, 0.9, 0)), foot + Vector((0, TALL + 0.12, 0)), 0.09, 0.09, IRON, up=(0, 0, 1))
        house.beam(foot + Vector((0, TALL, 0)), foot + Vector((0, -0.5, out * 1.0)), 0.045, 0.045, toned(IRON, 0.92), up=(1, 0, 0))
# The sill at each end.
for end in (0.0, 1.0):
    out = 1 if end else -1
    c = at(end)
    house.box((-HALF - 0.3, -0.42, c.z + min(0.02 * out, 0.5 * out)), (HALF + 0.3, -0.005, c.z + max(0.02 * out, 0.5 * out)), OLD, bevel=0.02)
bridge = house.node('bridge')
bake_shade([bridge], floor=False, reach=0.4, darkest=0.62)

# From far off: the walk with its bars as one board, the hand ropes, and a few ropes up to them.
FEW = 10
for k in range(FEW):
    a, b = at(k / FEW), at((k + 1) / FEW)
    house.loft([[c + Vector((u, v, 0)) for u, v in ((-0.33, -0.1), (0.33, -0.1), (0.33, 0.0), (-0.33, 0.0))] for c in (a, b)], PLANKS[1])
for side in (-1, 1):
    rope(house, [at(k / FEW, side * (HALF + 0.12), TALL) for k in range(FEW + 1)], 0.045, THICK, 3)
    for k in range(FEW + 1):
        rope(house, [at(k / FEW, side * 0.5, -0.05), at(k / FEW, side * (HALF + 0.12), TALL)], 0.04, ROPE, 3)
for end, out in ((0.0, -1), (1.0, 1)):
    z = at(end).z
    house.box((-HALF - 0.3, -0.42, min(z, z + 0.5 * out)), (HALF + 0.3, -0.005, max(z, z + 0.5 * out)), OLD)
    for side in (-1, 1):
        house.beam((side * (HALF + 0.12), -0.9, z + 0.06 * out), (side * (HALF + 0.12), TALL + 0.12, z + 0.06 * out), 0.1, 0.1, IRON, up=(0, 0, 1))
far = far_node(house, 'far')
seen_as([far], [bridge])

export('prop', __file__)
