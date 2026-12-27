# The depot by the trail: a long workshop of four bays under one low roof of blue sheet metal, each with a pair
# of tall timber doors standing open onto the yard. It is made of the two pieces it repeats: `bay`,
# 5.5 m of it with its doors, its piece of the roof and the dark room behind, drawn four times; and `end`, the gable
# wall that closes it on the right, drawn again as its own mirror image on the left.
#
# Its places are those of the depot in src/world/landmarks/depot.js: the front wall stands at Z 0 and the
# back at -12; a bay has its middle at X 0, and the end stands where the whole has it (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector

from kit import export, start
from kit.house import DARK, LAMP, PANES, House, Opening, Place, even_walls, rect, toned, walls, window
from kit.works.base import bake_shade

WALL, WHITE, BAND, DOOR = '#efe3c4', '#f6f1e4', '#3f78a8', '#d9a441'
METAL = ['#5d7f97', '#638599', '#587a92']
INSIDE, CONCRETE, ZINC = '#47443e', '#a9a597', '#8e9aa1'
BAY, DEEP, EAVE, RIDGE, HIGH, OPEN = 2.75, 12.0, 5.4, 7.6, 4.7, 1.75
WAY = 2.15
OVER = 0.6
run, rise = DEEP / 2, RIDGE - EAVE
slant = math.hypot(run, rise)


def sheets(house, x0, x1, seams):
    """The roof from `x0` to `x1`: both slopes of sheet metal, a seam standing up between every two sheets, the ridge's cap and the gutters."""
    for side in (-1, 1):
        down = Vector((0, -rise, side * run)) / slant
        out = Vector((0, run, side * rise)) / slant
        top, reach = Vector((x0, RIDGE, -run)), slant * (run + OVER) / run
        house.slope(top, (1, 0, 0), down, x1 - x0, reach, METAL, 2, pieces=2 if x1 - x0 > 3 else 1, thick=0.1, step=0.02,
                    under='#7d7a70', edge=toned(METAL[0], 0.7), salt=side + int(x0))
        for u in seams:
            at = Vector((u, RIDGE, -run)) + out * 0.105
            house.bar(at + down * 0.15, at + down * (reach - 0.01) + out * 0.012, out, 0.08, 0.055, METAL[1])
        z = -run + side * (run + OVER + 0.03)
        y = EAVE - OVER * rise / run + 0.08
        house.gutter((x0 - 0.004, y, z), (x1 + 0.004, y, z), (0, 0, side), ZINC, 0.1)
    y = RIDGE + 0.12
    ring = [(-0.34, y - 0.125), (0, y), (0.34, y - 0.125), (0.34, y - 0.06), (0, y + 0.075), (-0.34, y - 0.06)]
    house.loft([[(x, v, -run + z) for z, v in ring] for x in (x0 - 0.008, x1 + 0.008)], METAL[2])


start()
house = House()
#: Where a bay is cut off, no two of its parts end quite level, so that none of their ends shares a plane with another's.
A, B, C, D = 0.003, 0.006, 0.009, 0.012
front, back = Place((0, 0, 0), (1, 0, 0)), Place((0, 0, -DEEP), (-1, 0, 0))

# The front: a pier to each side of the doorway and the wall over it, with a concrete lintel and guards at the foot.
house.plate(front, [(-BAY, 0), (-WAY, 0), (-WAY, HIGH), (WAY, HIGH), (WAY, 0), (BAY, 0), (BAY, EAVE), (-BAY, EAVE)], -0.3, 0.0, WALL)
house.box((-WAY - 0.2, HIGH, -0.2), (WAY + 0.2, HIGH + 0.24, 0.05), CONCRETE, front)
for side in (-1, 1):
    a, b = sorted((side * (WAY - 0.04), side * (BAY + A)))
    house.box((a, 0, -0.34), (b, 0.6, 0.09), CONCRETE, front, bevel=0.04)
# The back, with a workshop window in the middle of it.
hole, finish = window(back, 0, 2.95, 1.6, 1.25, PANES[1], WHITE, 0.06, casing=(0.08, WHITE), out=0.025, deep=0.12, bars=(2, 1), plain=True)
house.slab_wall(back, [(0.1, -BAY, BAY), (EAVE, -BAY, BAY)], [hole], WALL, 0.3, (1.2, EAVE - 0.7))
finish(house)
house.sill(back, -1.0, 1.0, 2.24, 0.13, CONCRETE)
house.box((-BAY - A, 0, -0.2), (BAY + A, 0.5, 0.07), CONCRETE, back)
for place in (front, back):
    house.box((-BAY - B, EAVE - 0.4, -0.2), (BAY + B, EAVE - 0.06, 0.025), BAND, place)
sheets(house, -BAY, BAY, [-BAY + 5.5 * (k + 0.5) / 7 for k in range(7)])

# The room behind: its floor, its ceiling, its back wall and the wall between it and the next.
house.box((-BAY + A, 0, -DEEP + 0.3), (BAY - A, 0.09, -0.3), INSIDE)
house.box((-BAY + B, EAVE - 0.15, -DEEP + 0.3), (BAY - B, EAVE - 0.05, -0.3), INSIDE)
house.box((-BAY + C, 0.05, -DEEP + 0.28), (BAY - C, EAVE - 0.1, -DEEP + 0.37), INSIDE)
for side in (-1, 1):
    a, b = sorted((side * (BAY - 0.1), side * (BAY - D)))
    house.box((a, 0.05, -DEEP + 0.3), (b, EAVE - 0.1, -0.28), INSIDE)

# The doors, swung right open: boards with two lights over a braced panel, the same on both sides.
for side in (-1, 1):
    turn = -OPEN if side < 0 else math.pi + OPEN
    away = Vector((math.cos(turn), 0, -math.sin(turn)))
    hinge = Vector((side * WAY, 0, 0.1))
    for face in (1, -1):
        # The leaf as it is seen from this side of it, to the right from its left edge.
        right = away * face
        place = Place(hinge if face > 0 else hinge + away * WAY, right)
        lights = [Opening(rect(u, 3.3, u + 0.72, 4.3), [(0.07, 0, WHITE), (0, -0.03, WHITE)], DARK) for u in (0.28, 1.15)]
        panel = Opening(rect(0.2, 0.36, WAY - 0.2, 3.02), [(0, 0, WHITE), (0, -0.035, DOOR)], DOOR)
        house.slab_wall(place.moved(d=0.065), [(0.1, 0, WAY - 0.02), (4.6, 0, WAY - 0.02)], [panel] + lights, DOOR, 0.066)
        low, high = place(0.22, 0.38, 0.03), place(WAY - 0.22, 3.0, 0.03)
        if (face > 0) != (side > 0):
            low, high = place(WAY - 0.22, 0.38, 0.03), place(0.22, 3.0, 0.03)
        house.bar(low, high, place.out, 0.2, 0.035, WHITE)
# The lamp over them, under a round shade on a bracket.
house.beam((0, HIGH + 0.42, 0), (0, HIGH + 0.42, 0.42), 0.05, 0.05, '#5b6a72')
house.lathe((0, HIGH + 0.14, 0.42), [(0.3, 0), (0.26, 0.07), (0.09, 0.2), (0.05, 0.3)], '#5b6a72', 10)
house.lathe((0, HIGH + 0.07, 0.42), [(0.1, 0), (0.17, 0.03), (0.2, 0.08)], LAMP, 8)
bay = house.node('bay')

# The end of the building: its gable wall with two workshop windows and a small one, the last of the roof and its white boards.
house = House()
X = BAY * 4
right = Place((X + 0.5, 0, -run), (0, 0, -1))
holes = []
for u, v, w, h, glass, bars in ((-3, 2.95, 1.6, 1.25, PANES[0], (2, 1)), (3, 2.95, 1.6, 1.25, DARK, (2, 1)), (0, 6.05, 0.8, 0.75, PANES[2], (1, 0))):
    hole, finish = window(right, u, v, w, h, glass, WHITE, 0.06, casing=(0.08, WHITE), out=0.025, deep=0.12, bars=bars, plain=True)
    holes.append((hole, finish, u, v - h / 2, w / 2))
house.slab_wall(right, [(0, -run, run), (EAVE, -run, run), (RIDGE, 0, 0)], [hole for hole, *_ in holes], WALL, 0.5, (1.2, EAVE - 0.7))
for _, finish, u, v, w in holes:
    finish(house)
    house.sill(right, u - w - 0.2, u + w + 0.2, v - 0.06, 0.13, CONCRETE)
house.box((-run - 0.07, 0, -0.5 - A), (run + 0.07, 0.5, 0.07), CONCRETE, right, bevel=0.03)
house.box((-run - 0.025, EAVE - 0.4, -0.5 - B), (run + 0.025, EAVE - 0.06, 0.025), BAND, right)
# A white pier up each corner.
for side in (-1, 1):
    a, b = sorted((side * (run + 0.035), side * (run - 0.4)))
    house.box((a, 0.45, -0.5 + A), (b, EAVE - 0.35, 0.035), WHITE, right)
sheets(house, X, X + 0.5 + OVER, [X + 0.45])
house.barge(dict(start=Vector((X, RIDGE, -run)), end=Vector((X + 0.5 + OVER, RIDGE, -run)), along=Vector((1, 0, 0)), reach=slant * (run + OVER) / run,
                 down=[Vector((0, -rise, side * run)) / slant for side in (-1, 1)], steep=slant / run, top=0.11 * slant / run),
            WHITE, high=0.26, thick=0.06, up=0.05, back=False)
eaves = EAVE - OVER * rise / run
house.pipe([(X + 0.3, eaves + 0.05, 0.63), (X + 0.3, eaves - 0.08, 0.63), (X + 0.3, eaves - 0.5, 0.1), (X + 0.3, 0.1, 0.1)], 0.06, ZINC, 5)
end = house.node('end')

bake_shade([bay], reach=1.3, darkest=0.55)
bake_shade([end], reach=1.3, darkest=0.55)
for node in (bay, end):
    even_walls(node, WALL, [(0, 0.76), (1.2, 1), (EAVE - 0.7, 1), (EAVE, 0.68)])
export('prop', __file__)
