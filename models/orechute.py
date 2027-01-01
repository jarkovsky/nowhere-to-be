# The chute in the mountain's mine that fills the wagons: a wooden trough lined with steel that comes down out of a hole
# in the rock, framed in heavy timber, to over the rails. Two planks to a side are held by iron straps that go round under
# the trough; a trestle carries it, two rods hold up its lip, and over that hangs a gate like half a barrel, lifted by a long lever with a
# weight on it, as the chutes of the old metal mines were shut. Ore lies in it, held back by the gate.
#
#   chute   its lip over the rails' middle at the origin, which is at the height of the ledge it stands on, its back to -Z
#           where the rock is: the hole's face is 2.98 m behind the lip at the height of its frame
#
# The heights are those in src/world/landmarks/mtnmine.js: the train goes under it, no higher than 1.9 m.
#
# Blender -b --factory-startup -P models/orechute.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.pit import nut, staple, timber  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

OAK, PLANK, SAWN = '#6b5038', '#7a5c3c', '#a98a62'
STEEL, IRON, WORN, YELLOW, DARK = '#6a7073', '#3f4447', '#8d9294', '#e2b23a', '#171513'
ORE = ['#6c6a66', '#7a756d', '#5f5c58', '#8a7f6c']
LIP, TOP = 2.35, 4.4
BACK, HOLE = -3.376, -2.98
LONG = math.hypot(TOP - LIP, BACK)
SLOPE = math.atan2(TOP - LIP, -BACK)


def on(t, up, side=0.0):
    """A place `t` of the way up the trough, `up` square to its floor and `side` across it."""
    return Vector((side, LIP + (TOP - LIP) * t + math.cos(SLOPE) * up, BACK * t + math.sin(SLOPE) * up))


def along(house, t0, t1, u0, u1, v0, v1, tone):
    """A plank or a sheet lying along the trough."""
    house.loft([[on(t, v, u) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))] for t in (t0, t1)], tone)


start()
house = House()
# --- The trough ------------------------------------------------------------------------------------------------------------------------------
along(house, 0, 1, -0.6, 0.6, -0.04, 0.0, OAK)
along(house, -0.02, 1, -0.55, 0.55, 0.0, 0.02, WORN)
for side in (-1, 1):
    for k, (v0, v1) in enumerate(((-0.03, 0.245), (0.255, 0.53))):
        along(house, 0.01 * k, 1, *sorted((side * 0.555, side * 0.645)), v0, v1, toned(PLANK, 0.95 + 0.12 * k))
    along(house, 0, 1, *sorted((side * 0.53, side * 0.67)), 0.53, 0.56, STEEL)
    along(house, 0, 1, *sorted((side * 0.535, side * 0.557)), 0.02, 0.24, WORN)
for t in (0.05, 0.36, 0.67):
    half = 0.06 / LONG
    along(house, t - half, t + half, -0.7, 0.7, -0.075, -0.035, IRON)
    for side in (-1, 1):
        along(house, t - half, t + half, *sorted((side * 0.64, side * 0.675)), -0.075, 0.5, IRON)
        for v in (0.1, 0.38):
            nut(house, on(t, v, side * 0.675), (side, 0, 0), 0.026, STEEL)
# The ore behind the gate, as high as the planks where it comes out of the hole.
rows = []
for i in range(7):
    t = 0.1 + 0.86 * i / 6
    high = 0.24 + 0.16 * (i / 6) + 0.1 * (chance(i, 2) - 0.5)
    rows.append([on(t, 0.01, -0.53), on(t, 0.01, 0.53)] + [on(t + 0.03 * (chance(i, k) - 0.5), high * (0.8 + 0.5 * chance(i, k, 3)) * (1 if k not in (0, 4) else 0.8), 0.53 - 1.06 * k / 4) for k in range(5)])
faces = [(rows[0], ORE[0]), (rows[-1], ORE[1])]
for i, (one, two) in enumerate(zip(rows, rows[1:])):
    for k in range(len(one)):
        j = (k + 1) % len(one)
        tone = ORE[int(chance(i, k, 5) * 4)]
        faces += [([one[k], one[j], two[j]], tone), ([one[k], two[j], two[k]], toned(tone, 0.9 + 0.2 * chance(i, k, 8)))]
house.solid(faces)

# --- The gate --------------------------------------------------------------------------------------------------------------------------------
# A plate bent round the shaft, its arms, the lever and its weight.
SHAFT = on(0.14, 0.74)
ring = []
for r in (0.66, 0.625):
    ring.append([SHAFT + Vector((0, -r * math.cos(a), r * math.sin(a))) for a in (0.0, 0.22, 0.44, 0.66, 0.88)])
outline = ring[0] + ring[1][::-1]
house.loft([[p + Vector((x, 0, 0)) for p in outline] for x in (-0.53, 0.53)], STEEL)
for side in (-1, 1):
    for a in (0.1, 0.78):
        house.beam(SHAFT + Vector((side * 0.47, 0, 0)), SHAFT + Vector((side * 0.47, -0.63 * math.cos(a), 0.63 * math.sin(a))), 0.05, 0.035, IRON, up=(1, 0, 0), soft=False)
    plate = [on(0.14 + dt, v, side * 0.66) for dt, v in ((-0.07, 0.3), (0.07, 0.3), (0.035, 0.82), (-0.035, 0.82))]
    house.loft([plate, [p + Vector((side * 0.05, 0, 0)) for p in plate]], IRON)
house.pipe([SHAFT - Vector((0.8, 0, 0)), SHAFT + Vector((0.96, 0, 0))], 0.045, STEEL, 8)
arm = Vector((0.88, 0, 0))
house.beam(SHAFT + arm + Vector((0, -0.07, 0.24)), SHAFT + arm + Vector((0, 0.34, -1.22)), 0.05, 0.08, STEEL, soft=False)
house.box(SHAFT + arm + Vector((-0.09, 0.17, -1.2)), SHAFT + arm + Vector((0.09, 0.47, -0.94)), YELLOW, bevel=0.03)
house.pipe([SHAFT + arm + Vector((0, -0.05, 0.2)), SHAFT + arm + Vector((0.01, -0.62, 0.22))], 0.01, WORN, 4)
house.pipe([SHAFT + arm + Vector((-0.07, -0.63, 0.22)), SHAFT + arm + Vector((0.09, -0.63, 0.22))], 0.022, PLANK, 5)

# --- The hole it comes out of ------------------------------------------------------------------------------------------------------------------
house.box((-0.72, TOP - 0.12, HOLE - 0.42), (0.72, TOP + 1.1, HOLE - 0.06), DARK)
timber(house, (-1.24, TOP + 1.27, HOLE + 0.05), (1.24, TOP + 1.27, HOLE + 0.05), 0.5, 0.32, OAK, salt=3, steps=3, end=SAWN)
timber(house, (-1.12, TOP - 0.42, HOLE + 0.02), (1.12, TOP - 0.42, HOLE + 0.02), 0.4, 0.24, OAK, salt=9, steps=2, end=SAWN)
for side in (-1, 1):
    timber(house, (side * 0.92, TOP - 0.34, HOLE + 0.04), (side * 0.92, TOP + 1.13, HOLE + 0.04), 0.27, 0.42, OAK, up=(0, 0, 1), salt=side + 5, steps=2)
    staple(house, (side * 0.94, TOP + 0.92, HOLE + 0.25), (side * 0.7, TOP + 1.3, HOLE + 0.3), (0, 0, 1), IRON)

# --- The trestle and the rods --------------------------------------------------------------------------------------------------------------------
STAND = -1.55
UNDER = LIP + (TOP - LIP) * STAND / BACK - 0.14
timber(house, (-1.02, UNDER - 0.11, STAND), (1.02, UNDER - 0.11, STAND), 0.24, 0.22, OAK, salt=12, steps=2, end=SAWN)
timber(house, (-1.05, 0.07, STAND), (1.05, 0.07, STAND), 0.26, 0.16, OAK, salt=15, end=SAWN)
for side in (-1, 1):
    timber(house, (side * 0.84, 0.13, STAND), (side * 0.78, UNDER - 0.2, STAND), 0.21, 0.21, OAK, up=(0, 0, 1), salt=side + 18, steps=2)
    timber(house, (side * 0.76, UNDER - 0.9, STAND), (side * 0.26, UNDER - 0.2, STAND), 0.12, 0.12, PLANK, up=(0, 0, 1), salt=side + 22)
    nut(house, (side * 0.78, UNDER - 0.34, STAND + 0.1), (0, 0, 1), 0.034, IRON)
    house.pipe([on(0.05, 0.52, side * 0.69), Vector((side * 1.06, TOP + 1.2, HOLE + 0.2))], 0.022, IRON, 5)
    nut(house, on(0.05, 0.5, side * 0.68), (side, 0, 0), 0.04, STEEL)
timber(house, (-0.76, 0.36, STAND + 0.13), (0.74, UNDER - 0.5, STAND + 0.13), 0.06, 0.15, PLANK, up=(0, 1, 0), salt=25)

chute = house.node('chute')
bake_shade([chute], reach=0.7, darkest=0.5)
export('landmark', __file__)
