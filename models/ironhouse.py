# A house of the island's harbour town, clad from its footing to its gables in corrugated iron: a storey and a half on a
# basement of whitened concrete, steep sheets on its roof, and in the middle of its long side a gable that stands on the
# eaves, flush with the wall. The door is in the right gable, up a landing with a rail.
#
# Traced from the blue house on the main street of Hafnarfjörður, Iceland, from a photograph on Wikimedia Commons kept
# while it was drawn in .probe/refs/ironhouse (hverf02: three-quarter, the long side on the street and the right gable),
# and for the sides it does not show from its neighbours there and in Ísafjörður (hverf14, isaf11). Taken from them, a
# door's 2.1 m being the measure:
#   - 7.6 m along the street by 6.2 m; the basement 0.85 m out of the ground, the iron 3.3 m from there to the eaves, the
#     ridge at 6.85 m
#   - the gable on the eaves 2.1 m wide, its own eaves 1.45 m over the house's, its ridge half a metre under the main one
#   - windows 0.95 by 1.5 m in white casings, a board over each, two lights under one; three along the street, one in the
#     gable over them, two upstairs in each end, and low ones in the basement under those of the street
#   - one white chimney stack, broad along the ridge, left of the middle
# What is assumed: the back and the left end, which are on no photograph, have windows as the sides that are; and the
# lamp, which hangs over the door's far side there, hangs over the near one.
#
#   walls, roof   white: the game paints them the colours of each house
#   house         the rest. Its front is the long side with the gable
#
# X to the right as you stand in front of it, Y up, Z out of the front (see kit/house).
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.coast import far_node, lantern, sash, seen_as  # noqa: E402
from kit.house import DARK, PANES, House, toned, walls  # noqa: E402
from kit.iron import CONCRETE, TRIM, corner, light, pipe, ribs, sheets  # noqa: E402
from kit.surface import SHADE  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

W, D = 7.6, 6.2
FLOOR, EAVE, RIDGE = 0.85, 4.15, 6.85
HALF, GEAVE, GRIDGE = 1.05, 5.6, 6.4            # the gable on the eaves
GZ, GD = D / 2 - 1.3, 2.6                        # its middle, and how far it goes back into the roof
OVER, ENDS = 0.3, 0.22
IRON_WALL, IRON_ROOF = ['#ffffff', '#f2f2f2'], ['#ffffff', '#f0f0f0']
DOOR, METAL, BRICKS = '#7a4a2e', '#37393a', '#dedad0'
STEEP = (RIDGE - EAVE) / (D / 2)


def gable(u):
    return RIDGE - abs(u) * STEEP


def over(u):
    """How high the front wall goes: up into the gable over its middle."""
    return GRIDGE - abs(u) * (GRIDGE - GEAVE) / HALF if abs(u) < HALF else EAVE


start()
house = House()
on = walls(W, D)
front, back, left, right = (on[name] for name in ('front', 'back', 'left', 'right'))

# --- The walls ------------------------------------------------------------------------------------------------------------
house.gabled(W, D, FLOOR - 0.03, EAVE, RIDGE, IRON_WALL[1], {}, axis='x')
house.gabled(HALF * 2, GD, EAVE, GEAVE, GRIDGE, IRON_WALL[1], {}, x=0.0, z=GZ, axis='z')
for a, b in ((-W / 2, -HALF), (-HALF, HALF), (HALF, W / 2)):
    ribs(house, front, a, b, FLOOR - 0.03, over if a == -HALF else EAVE, IRON_WALL[0])
ribs(house, back, -W / 2, W / 2, FLOOR - 0.03, EAVE, IRON_WALL[0])
for place in (left, right):
    ribs(house, place, -D / 2, D / 2, FLOOR - 0.03, gable, IRON_WALL[0])
painted = house.node('walls')

# --- The roof: the front slope is cut where the gable stands on the eaves ---------------------------------------------------
LENGTH = W + ENDS * 2
CUT = (W / 2 + ENDS - HALF - 0.1, W / 2 + ENDS + HALF + 0.1)


def roofs(to, thick=0.05, fold=0.045):
    main = sheets(to, (-W / 2 - ENDS, RIDGE, 0), (1, 0, 0), D / 2, RIDGE - EAVE, LENGTH, OVER, IRON_ROOF[0],
                  {1: [(0.0, CUT[0], 1.0), (CUT[0], CUT[1], 0.42), (CUT[1], LENGTH, 1.0)]}, thick, fold)
    small = sheets(to, (0, GRIDGE, 0.35), (0, 0, 1), HALF, GRIDGE - GEAVE, D / 2 - 0.35 + ENDS, 0.2, IRON_ROOF[0], None, thick, fold)
    return main, small


main, small = roofs(house)
for part in (main, small):
    house.ridge_cap(part, IRON_ROOF[1], wide=0.18, thick=0.03, more=0.0)
covered = house.node('roof')

# --- The windows and the door ---------------------------------------------------------------------------------------------
LOW, UP = FLOOR + 0.95, EAVE + 0.2
for u, glass in ((-2.5, PANES[0]), (0.0, PANES[1]), (2.5, DARK)):
    light(house, front, u, LOW, 0.95, 1.5, glass)
    sash(house, front, u, FLOOR - 0.42, 0.8, 0.5, DARK, '#5f6f78', bars=(0, 0), casing=0.07, out=0.1)
light(house, front, 0.0, UP, 0.9, 1.3, PANES[2])
for place, glasses in ((left, (PANES[3], DARK)), (right, (DARK, PANES[0]))):
    for u, glass in zip((-0.78, 0.78), glasses):
        light(house, place, u, UP - 0.15, 0.85, 1.35, glass)
light(house, left, -1.5, LOW, 0.95, 1.5, PANES[1])
light(house, left, 1.5, LOW, 0.95, 1.5, DARK)
for u, glass in ((-2.2, PANES[2]), (1.9, PANES[0])):
    light(house, back, u, LOW, 0.95, 1.5, glass)
ENTRY = 1.9
sash(house, right, ENTRY, FLOOR + 1.06, 0.95, 2.1, DOOR, TRIM, bars=(0, 0), casing=0.11)
for v in (FLOOR + 1.35, FLOOR + 1.85):
    sash(house, right, ENTRY, v - 0.02, 0.55, 0.32, PANES[2], toned(DOOR, 0.8), bars=(1, 0), casing=0.05, out=0.1, deep=0.085)
house.box((ENTRY - 0.34, FLOOR + 0.25, 0.05), (ENTRY + 0.34, FLOOR + 0.85, 0.085), toned(DOOR, 0.85), right)
house.sill(right, ENTRY - 0.72, ENTRY + 0.72, FLOOR + 2.34, 0.34, TRIM, thick=0.07, back=0.0)
lantern(house, right, ENTRY - 0.95, FLOOR + 2.0, METAL)

# --- Its basement, and the landing before the door with its steps along the wall ------------------------------------------------
foot = (W / 2 + 0.03, D / 2 + 0.03)
house.box((-foot[0], -1.0, -foot[1]), (foot[0], FLOOR, foot[1]), CONCRETE[0], bevel=0.03, top=CONCRETE[1])
HIGH = FLOOR - 0.06
# Drawn in the right wall's own place: u towards the back, d out from it.
house.box((ENTRY - 0.75, -0.95, 0.0), (ENTRY + 0.75, HIGH, 1.15), CONCRETE[1], right, bevel=0.03, top=CONCRETE[0])
for k in range(3):
    u = ENTRY - 0.75 - 0.3 * (k + 1)
    house.box((u, -0.95, 0.0), (u + 0.32, HIGH - 0.2 * (k + 1), 1.12 - 0.02 * k), CONCRETE[1], right, top=CONCRETE[0])
RAIL = [(ENTRY - 1.5, 0.2), (ENTRY - 0.7, HIGH), (ENTRY + 0.7, HIGH)]
for (a, low), (b, high), wide in zip(RAIL, RAIL[1:], (0.045, 0.04)):
    house.beam(right(a, low + 0.9, 1.05), right(b, high + 0.9, 1.05), wide, wide, METAL)
    house.beam(right(a, low + 0.48, 1.05), right(b, high + 0.48, 1.05), wide - 0.015, wide - 0.015, METAL)
for u, low in RAIL:
    house.beam(right(u, low - 0.1, 1.05), right(u, low + 0.93, 1.05), 0.055, 0.055, METAL, up=(0, 0, 1))
house.beam(right(ENTRY + 0.7, HIGH + 0.9, 1.05), right(ENTRY + 0.7, HIGH + 0.9, 0.05), 0.035, 0.035, METAL)

# --- Its white boards, gutters and pipes, and the chimney ------------------------------------------------------------------------
for sx in (-1, 1):
    for sz in (-1, 1):
        corner(house, sx * W / 2, sz * D / 2, sx, sz, FLOOR - 0.01, EAVE - 0.02)
    corner(house, sx * HALF, D / 2, sx, 1, EAVE + 0.02, GEAVE - 0.02, wide=0.1, out=0.05)
house.barge(main, TRIM, high=0.2, thick=0.045, up=0.02)
house.barge(small, TRIM, high=0.18, thick=0.045, up=0.02, back=False)
edge = EAVE - OVER * STEEP + 0.03
for a, b in ((-W / 2 - 0.15, -HALF - 0.12), (HALF + 0.12, W / 2 + 0.15)):
    house.gutter((a, edge, D / 2 + OVER), (b, edge, D / 2 + OVER), (0, 0, 1), '#d8d6ce', 0.07)
house.gutter((-W / 2 - 0.15, edge, -D / 2 - OVER), (W / 2 + 0.15, edge, -D / 2 - OVER), (0, 0, -1), '#d8d6ce', 0.07)
pipe(house, front, W / 2 - 0.27, FLOOR - 0.6, edge, '#d8d6ce')
pipe(house, back, W / 2 - 0.27, FLOOR - 0.6, edge, '#d8d6ce')
STACK = (-0.9, -0.25, RIDGE + 0.95)
house.chimney(STACK[0], STACK[1], RIDGE - 0.9, STACK[2], 1.0, 0.55, BRICKS, toned(BRICKS, 0.85))

body = house.node('house')
bake_shade([painted, covered, body], reach=1.0, darkest=0.55)
darken_low(body, 0.0, 0.9, 0.12)
for corner_shade in body.data.attributes[SHADE].data:
    corner_shade.value = max(corner_shade.value, 0.35)

# --- From far away ---------------------------------------------------------------------------------------------------------------
simple = House()
simple.gabled(W + 0.04, D + 0.04, FLOOR - 0.03, EAVE, RIDGE, IRON_WALL[1], {}, axis='x', levels=(EAVE - 0.6,))
simple.gabled(HALF * 2 + 0.05, GD, EAVE - 0.3, GEAVE, GRIDGE, IRON_WALL[1], {}, x=0.0, z=GZ + 0.05, axis='z')
plain = far_node(simple, 'far.walls')
simple.gable_roof(D, W, EAVE, RIDGE, IRON_ROOF, 1, axis='x', over=OVER, ends=ENDS, pieces=1, thick=0.09, step=0, under=IRON_ROOF[1])
simple.gable_roof(HALF * 2, D / 2 - 0.35, GEAVE, GRIDGE, IRON_ROOF, 1, z=(D / 2 + 0.35) / 2, axis='z', over=0.2, ends=0.0, front=ENDS,
                  pieces=1, thick=0.09, step=0, under=IRON_ROOF[1])
cover = far_node(simple, 'far.roof')
simple.box((-foot[0], -1.0, -foot[1]), (foot[0], FLOOR, foot[1]), CONCRETE[0])
simple.box((STACK[0] - 0.56, RIDGE - 0.9, STACK[1] - 0.33), (STACK[0] + 0.56, STACK[2], STACK[1] + 0.33), BRICKS)
simple.box((ENTRY - 0.75, -0.95, 0.0), (ENTRY + 0.75, HIGH, 1.15), CONCRETE[1], right)
simple.loft([[right(ENTRY - 0.75, -0.95, d), right(ENTRY - 0.75, HIGH - 0.1, d), right(ENTRY - 1.65, 0.1, d), right(ENTRY - 1.65, -0.95, d)]
             for d in (0.0, 1.1)], CONCRETE[1])
simple.box((ENTRY - 0.58, FLOOR, 0.02), (ENTRY + 0.58, FLOOR + 2.2, 0.1), DOOR, right)
seen_as([plain, cover, far_node(simple, 'far')], [painted, covered, body], painted=[plain, cover])

export('prop', __file__)
