# The rack of hay out in the deer's meadow: two crossed frames with slats leaning between them, filled with hay, under a
# little roof of boards covered with felt.
#
# Traced from a feeding rack in a wood in Poland ("Paśnik 7856", a photograph on Wikimedia Commons, from one end). What
# was measured from it, its slats being 0.07 m wide:
#   the frames    at either end two planks of 0.16 by 0.06 m, 1.7 m apart at the ground, crossing 0.95 m up and 1.55 m
#                 apart under the roof; the frames 2.5 m apart
#   the slats     nine on each side, 0.3 m apart, from a rail where the frames cross up to the eaves
#   the braces    on each side two planks from the frames' feet down to one point in the middle, near the ground
#   the roof      two slopes of boards, 3.3 m long and 2.1 m across, its ridge 2.45 m up, covered with grey-brown felt
#                 that hangs over the edge
# The hay is laid in as in another ("Raufe in einem Wald in Deutschland"); the one traced was empty for the summer.
#
#   hayrack       all of it
#   far           the same with half as many slats
#
# Its origin is on the ground in its middle, its ridge along X.
#
# Blender -b --factory-startup -P models/hayrack.py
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

WOOD, UNDER = ['#8a6a50', '#96755a', '#7d5f48'], '#8d6541'
FELT, FELT_EDGE = '#6f665a', '#5b5349'
HAY = ['#a68c50', '#b0975a', '#988046']

END, CROSS, EAVE, RIDGE, ACROSS, LONG = 1.25, 0.95, 1.98, 2.5, 1.05, 1.65
SPREAD, TOP = 0.85, 0.78


def leaning(x, side, h):
    """A place on the plank that comes up on the `side` of +Z or -Z at `h`: the other way below where they cross."""
    return Vector((x, h, side * (TOP * (h - CROSS) / (EAVE - CROSS) if h > CROSS else -SPREAD * (CROSS - h) / CROSS)))


start()
house = House()


def rack(house, count, soft):
    for sx in (-1, 1):
        for side in (-1, 1):
            # One plank of each pair stands outside the other.
            x = sx * (END + 0.033 * side)
            for a, b in ((-0.2, CROSS), (CROSS, EAVE + 0.1)):
                house.beam(leaning(x, side, a), leaning(x, side, b), 0.06, 0.16, WOOD[(sx + side) % 3], up=(0, 0, 1), soft=False)
    for side in (-1, 1):
        rail = leaning(0, side, CROSS + 0.06) + Vector((0, 0, side * 0.08))
        house.box((-END - 0.3, rail.y - 0.06, rail.z - 0.025), (END + 0.3, rail.y + 0.06, rail.z + 0.025), WOOD[1])
        house.box((-END - 0.2, EAVE - 0.09, side * (TOP + 0.03) - 0.025), (END + 0.2, EAVE + 0.02, side * (TOP + 0.03) + 0.025), WOOD[2])
        for k in range(count):
            x = (k - (count - 1) / 2) * 2.2 / (count - 1)
            house.beam(leaning(x, side, CROSS + 0.02) + Vector((0, 0, side * 0.03)), leaning(x, side, EAVE) - Vector((0, 0, side * 0.02)), 0.07, 0.04,
                       toned(WOOD[k % 3], 0.92 + 0.16 * chance(k, side)), up=(0, 0, 1), soft=False)
        low = Vector((0.02 * side, 0.13, -side * 0.72))
        for sx in (-1, 1):
            house.beam(leaning(sx * (END - 0.05), side, CROSS - 0.12) + Vector((0, 0, -side * 0.06)), low + Vector((sx * 0.03, 0, 0)), 0.05, 0.12, WOOD[0], soft=False)


def roof(house, hung):
    down = Vector((0, EAVE + 0.02 - RIDGE, ACROSS))
    for side in (-1, 1):
        lean = Vector((0, down.y, side * down.z))
        out = Vector((0, ACROSS, side * (RIDGE - EAVE - 0.02))).normalized()
        for thick, off, long, tone, edge in ((0.03, 0.0, LONG - 0.04, UNDER, UNDER), (0.02, 0.031, LONG, FELT, FELT_EDGE)):
            top, foot = Vector((0, RIDGE, 0)), Vector((0, RIDGE, 0)) + lean * (1.0 if off else 0.985)
            rings = [[Vector((x, 0, 0)) + point for point in (top + out * off, foot + out * off, foot + out * (off + thick), top + out * (off + thick))] for x in (-long, long)]
            if side > 0:
                rings.reverse()
            house.loft(rings, tone, ends=edge)
        edge = Vector((0, RIDGE, 0)) + lean + out * 0.02
        # The felt turned down over the edge.
        if hung:
            house.box((-LONG + 0.004, edge.y - 0.09, edge.z - 0.012), (LONG - 0.004, edge.y + 0.02, edge.z + 0.014), FELT_EDGE)


rack(house, 9, True)
roof(house, True)

# --- The hay: pressed between the slats below, heaped and ragged above.
rings = []
for i, x in enumerate((-1.16, -0.95, -0.5, 0.0, 0.5, 0.95, 1.16)):
    full = 1 if 0 < i < 6 else 0.75
    high = CROSS + (0.62 + 0.18 * chance(i, 3)) * full
    ring = []
    for s, h in ((-0.05, CROSS + 0.07), (0.8, CROSS + 0.34), (0.86, CROSS + 0.5), (0.42, high), (-0.42, high + 0.06 * chance(i, 5)), (-0.86, CROSS + 0.52), (-0.8, CROSS + 0.34)):
        wide = TOP * (min(h, high) - CROSS) / (EAVE - CROSS) + 0.05
        ring.append(Vector((x, min(h, high), s * wide)))
    rings.append(ring)
house.loft(rings, HAY[0], 30, ends=HAY[2])
for k in range(16):
    # Wisps that hang out between the slats, and some on the ground below.
    side = -1 if k % 2 else 1
    x = -1.05 + 2.1 * chance(k, 7)
    if k < 11:
        h = CROSS + 0.16 + 0.4 * chance(k, 9)
        at = leaning(x, side, h)
        tip = at + Vector((0.1 * (chance(k, 11) - 0.5), -0.1 - 0.12 * chance(k, 13), side * 0.14))
        root = [at + Vector((-0.07, 0.02, -side * 0.06)), at + Vector((0.07, 0.03, -side * 0.06)), at + Vector((0, -0.07, -side * 0.06))]
        faces = [([root[0], root[1], tip], HAY[1]), ([root[1], root[2], tip], HAY[2]), ([root[2], root[0], tip], HAY[0]), ([root[0], root[2], root[1]], HAY[0])]
        house.solid(faces if side < 0 else [(list(reversed(f)), c) for f, c in faces])
    else:
        z, r = side * 0.5 * chance(k, 15), 0.16 + 0.14 * chance(k, 17)
        ring = [Vector((x + r * 1.3 * math.cos(t * math.pi / 3), -0.05, z + r * math.sin(t * math.pi / 3))) for t in range(6)]
        peak = Vector((x, 0.07, z))
        house.solid([([ring[(t + 1) % 6], ring[t], peak], HAY[t % 3]) for t in range(6)] + [(ring, HAY[0])])

body = house.node('body')
bake_shade([body], reach=0.6, darkest=0.55)

simple = House()
rack(simple, 5, False)
roof(simple, False)
simple.loft([rings[0], rings[2], rings[4], rings[6]], HAY[0], 30, ends=HAY[2])
far = far_node(simple, 'far')
seen_as([far], [body])
export('prop', __file__)
