# The loggers' cabin: one room of dark logs under a steep roof of shingles that runs on past the front wall over a
# porch, on two peeled logs.
#
# Traced from the forest service's Indian Flats cabin in Montana:
# commons.wikimedia.org/wiki/File:Indian_Flats_Cabin_(27220585575).jpg. Taken from it, the man on the porch as the
# measure:
#   the walls       round logs, nearly black with age, nine to a wall, hewn a little flat, their ends sawn off just
#                   past the corners
#   the roof        as steep as it is wide, of grey split shingles, its foot at head height; it hangs a hand's length
#                   over the sides and as far over the front as the porch is deep
#   the gable       open: a tie across it on the two posts, a second one higher up, dark boards well behind them
#   the door        right of the middle, in a pale frame; a log bench left of it under the eave
#   the window      in the side wall, with a pair of pale board shutters, one of them folded back
#   the porch       one pale slab, a hand over the grass
# The stovepipe is not in the picture: there has to be one. It is 4.6 m wide and its room 3.8 m deep, as the game has
# its place.
#
# X is to the right as one looks at the front, Y up, Z out of the front (see kit/house).
#
# Blender -b --factory-startup -P models/logcabin.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import DARK, PANES, House, Opening, Place, chance, toned, walls  # noqa: E402
from kit.lakeland import casement, log_slab  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

WIDE, DEEP = 4.2, 3.4
W, D = WIDE / 2, DEEP / 2
SILL, PITCH, COURSES = 0.16, 0.235, 8
EAVE, RIDGE, PORCH = SILL + PITCH * COURSES + 0.02, 4.15, 1.75
LOGS, CHINK, GRAIN = ['#5a4636', '#4f3d2f', '#63503e', '#544232'], '#3d3027', '#a5855c'
SHINGLES = ['#8d857a', '#7f776d', '#999186', '#877e72']
PEELED, PALE, BOARD, SLAB, IRON = '#7c5c40', '#c9ad7d', '#4b3b2e', '#a8a296', '#45423f'

start()
house = House()
on = walls(WIDE, DEEP)
sides = [(SILL + k * PITCH, SILL + k * PITCH + PITCH - 0.03) for k in range(COURSES)]
ends = [(a + PITCH / 2, b + PITCH / 2) for a, b in sides]
for name, courses, half, salt in (('front', sides, W, 1), ('back', sides, W, 2), ('left', ends, D, 3), ('right', ends, D, 4)):
    if name in ('left', 'right'):
        courses = courses[:-1]
    log_slab(house, on[name], half, courses, LOGS, CHINK, GRAIN, 0.16, 0.05, round_by=0.05, thick=0.2, sunk=0.0, salt=salt)
# What the walls stand on, and the slab of the porch.
house.box((-W + 0.03, -0.35, -D + 0.03), (W - 0.03, SILL + 0.14, D - 0.03), toned(SLAB, 0.8))
house.box((-W - 0.1, -0.4, D + 0.02), (W + 0.1, 0.13, D + PORCH), SLAB, bevel=0.03)

# The gables, of upright boards from the top log to the roof.
slope = (RIDGE - EAVE) / W
for name in ('front', 'back'):
    place = on[name]
    count = 12
    for k in range(count):
        u0, u1 = -W + 0.04 + (2 * W - 0.08) * k / count, -W + 0.04 + (2 * W - 0.08) * (k + 1) / count - 0.012
        top = lambda u: RIDGE - 0.05 - abs(u) * slope
        out = 0.012 * (k % 2)
        ring = [(u0, EAVE - 0.06), (u1, EAVE - 0.06), (u1, top(u1)), (u0, top(u0))]
        house.loft([[place(u, v, -0.08) for u, v in ring], [place(u, v, out) for u, v in ring]], toned(BOARD, 0.9 + 0.2 * chance(k, 4)))

# The door and the window beside it that is not there in the front: the light is in the side walls.
front = on['front']
house.box((0.12, 0.12, 0.02), (1.06, 2.0, 0.1), PALE, front)
house.box((0.2, 0.14, 0.09), (0.98, 1.91, 0.115), '#6b4f35', front)
for v in (0.5, 1.5):
    house.box((0.24, v, 0.11), (0.94, v + 0.12, 0.14), '#7c5d40', front)
house.box((0.88, 1.0, 0.11), (0.93, 1.14, 0.17), IRON, front, soft=True)
for name, u, pane in (('left', 0.1, PANES[1]), ('right', -0.25, PANES[0])):
    casement(house, on[name], u, 1.32, 0.9, 0.86, pane, PALE, PALE, out=0.1, border=0.07, bars=(1, 1), back=0.3)
    for side in (-1, 1):
        u0, u1 = sorted((u + side * 0.47, u + side * 0.93))
        house.shutter(on[name], u0, 0.9, u1, 1.74, toned(PALE, 0.95 + 0.06 * side), 0.085)

# The roof, on past the front wall; and what carries it there.
roof = house.gable_roof(WIDE, DEEP, EAVE, RIDGE, SHINGLES, 9, over=0.42, ends=0.42, front=PORCH - 0.05, pieces=5, thick=0.07, step=0.035, under='#5b4838', edge=toned(SHINGLES[1], 0.75))
house.ridge_cap(roof, toned(SHINGLES[1], 0.9), wide=0.24, thick=0.035, more=0.04)
post = D + PORCH - 0.24
for side in (-1, 1):
    x = side * (W - 0.02)
    house.pipe([(x, 0.1, post), (x, EAVE - 0.2, post)], 0.105, toned(PEELED, 1.0 + 0.06 * side), 7)
    # The top log of each side wall runs on to lie on its post.
    house.pipe([(x - side * 0.04, EAVE - 0.14, D - 0.1), (x - side * 0.04, EAVE - 0.14, post + 0.2)], 0.1, PEELED, 6)
house.pipe([(-W + 0.08, EAVE - 0.04, post), (W - 0.08, EAVE - 0.04, post)], 0.09, PEELED, 7)
high = EAVE + 0.58 * (RIDGE - EAVE)
half = (RIDGE - high) / slope - 0.05
house.box((-half, high - 0.07, post - 0.05), (half, high + 0.07, post + 0.04), PEELED)
house.pipe([(0, RIDGE - 0.17, D - 0.1), (0, RIDGE - 0.17, post + 0.3)], 0.09, PEELED, 6)
for z in (D + 0.5, D + 1.0):
    for side in (-1, 1):
        a, b = Vector((side * 0.1, RIDGE - 0.1 * slope - 0.1, z)), Vector((side * (W + 0.2), RIDGE - (W + 0.2) * slope - 0.12, z))
        house.beam(a, b, 0.07, 0.1, toned(PEELED, 0.8), soft=False)

# A bench of half a log by the door, and the stovepipe.
ring = [(0.17 * math.cos(a), 0.46 + 0.17 * math.sin(a)) for a in (math.pi * k / 4 + math.pi for k in range(5))]
house.loft([[(x, y, D + 0.36 + z) for z, y in ring] for x in (-1.75, -0.3)], [toned(PEELED, 0.85)] * 4 + [PALE], ends=GRAIN)
for x in (-1.5, -0.55):
    house.box((x - 0.07, 0.1, D + 0.26), (x + 0.07, 0.36, D + 0.46), toned(PEELED, 0.8))
pipe = (-1.05, -0.75)
house.pipe([(pipe[0], 2.6, pipe[1]), (pipe[0], 4.45, pipe[1])], 0.085, IRON, 8)
house.lathe((pipe[0], 4.45, pipe[1]), [(0.06, 0.0), (0.16, 0.05), (0.15, 0.08), (0.0, 0.17)], IRON, 8)
body = house.node('body')
bake_shade([body], reach=1.0, darkest=0.5)

# From far off: the walls as a block, the gables, the roof's two slopes, the posts with their tie, the slab, the
# door and the pipe. The game sets the panes on the walls.
simple = House()
simple.box((-W + 0.02, -0.35, -D + 0.02), (W - 0.02, SILL + 0.1, D - 0.02), SLAB)
light = lambda u: [Opening([(u - 0.93, 0.9), (u + 0.93, 0.9), (u + 0.93, 1.74), (u - 0.93, 1.74)], [(0, 0, PALE)], PALE)]
simple.gabled(2 * W + 0.1, 2 * D + 0.1, SILL + 0.06, EAVE, RIDGE - 0.02, LOGS[0], {'left': light(0.1), 'right': light(-0.25)})
over = W + 0.42
for side in (-1, 1):
    ring = [(0, RIDGE), (side * over, RIDGE - over * slope), (side * over, RIDGE - over * slope + 0.13), (0, RIDGE + 0.17)]
    simple.loft([[(x, y, z) for x, y in ring] for z in (-D - 0.42, D + PORCH - 0.05)], SHINGLES[0])
    x = side * (W - 0.02)
    simple.box((x - 0.1, 0.1, post - 0.1), (x + 0.1, EAVE, post + 0.1), PEELED)
simple.box((-W + 0.1, EAVE - 0.14, post - 0.09), (W - 0.1, EAVE + 0.06, post + 0.09), PEELED)
simple.box((-W - 0.1, -0.4, D), (W + 0.1, 0.13, D + PORCH), SLAB)
simple.box((0.12, 0.13, D), (1.06, 2.0, D + 0.1), '#6b4f35')
simple.box((-1.75, 0.3, D + 0.2), (-0.3, 0.46, D + 0.52), PALE)
for x in (-1.5, -0.55):
    simple.box((x - 0.07, 0.1, D + 0.26), (x + 0.07, 0.32, D + 0.46), PEELED)
simple.box((pipe[0] - 0.09, 2.6, pipe[1] - 0.09), (pipe[0] + 0.09, 4.58, pipe[1] + 0.09), IRON)
far = far_node(simple, 'far')
seen_as([far], [body])
export('landmark', __file__)
