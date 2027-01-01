# A bathing hut: a little house of lapped boards in broad level stripes, its floor on an axle with two iron-shod wheels
# that it was once drawn down to the water on, its front on two blocks, with steps up to the door.
#
# Traced from "Blankenberge strandcabine 29-07-2024 9-56-42.jpg" on Wikimedia Commons, which shows one from behind, with
# the width of its back, 1.6 m, as the measure. Taken from it:
#   - eight stripes of two boards each, white at the foot and under the gable, the boards lapped
#   - two upright windows in the back with broad frames, their heads a third of the way down
#   - a white gable behind a dark board, a roof of two thin slopes that stands out a hand's breadth
#   - wheels of ten spokes outside the walls, the floor 0.45 m over the sand
# The door and the steps are as huts of that kind have them. The writing in the gable is left off.
#
#   hut       all but the stripes
#   stripes   every second stripe, the door, the window frames and the gable's boards, in white: the game paints them
#   far, far.stripes   the two from far off
#
# Its door looks along +Z, Y up; the sand is at 0 (see kit/house).
#
# Blender -b --factory-startup -P models/bathinghut.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node  # noqa: E402
from kit.house import House, Place, toned  # noqa: E402
from kit.valley import hoop  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

WHITE, CREAM, FELT, IRON, GREY, GLASS, FRAME = '#ffffff', '#efe9da', '#6a6c6b', '#3c3e3f', '#8c8474', '#8fa6ad', '#7b6a55'
HALF, DEEP, FLOOR, BANDS, BAND = 0.8, 0.9, 0.45, 8, 0.235
EAVE, RIDGE = FLOOR + BANDS * BAND, FLOOR + BANDS * BAND + 0.5

start()
hut, stripes = House(), House()


def course(house, low, high, tone, proud=0.016):
    """A board right round the hut, its foot standing out over the one below."""
    rings = []
    for y, out in ((low - 0.006, proud), (high, 0.002)):
        x, z = HALF + out, DEEP + out
        rings.append([Vector((-x, y, -z)), Vector((x, y, -z)), Vector((x, y, z)), Vector((-x, y, z))])
    house.loft(rings, tone)


def frame(house, place, u, v, wide, high, board, tone, out=0.045):
    """Four boards round an opening."""
    a, b = wide / 2, high / 2
    house.box((u - a - board, v - b, 0), (u - a, v + b, out), tone, place)
    house.box((u + a, v - b, 0), (u + a + board, v + b, out), tone, place)
    house.box((u - a - board - 0.01, v + b, 0), (u + a + board + 0.01, v + b + board, out + 0.006), tone, place)
    house.box((u - a - board - 0.01, v - b - board * 0.8, 0), (u + a + board + 0.01, v - b, out + 0.018), tone, place)


front, back = Place((0, 0, DEEP), (1, 0, 0)), Place((0, 0, -DEEP), (-1, 0, 0))
for k in range(BANDS):
    for half in (0, 1):
        low = FLOOR + (k + half / 2) * BAND
        white = k % 2 == 0
        course(hut if white else stripes, low, low + BAND / 2, toned(CREAM if white else WHITE, 1 - 0.025 * half))
# The gables, and the two slopes of the roof with a cap over where they meet.
for place in (front, back):
    hut.plate(place, [(-HALF, EAVE - 0.01), (HALF, EAVE - 0.01), (0, RIDGE)], -0.1, 0.006, CREAM)
slope = Vector((HALF, EAVE - RIDGE, 0)).normalized()
over = 0.13
for side in (-1, 1):
    down = Vector((slope.x * side, slope.y, 0))
    up = Vector((-down.y * side, down.x * side, 0))
    top, foot = Vector((0, RIDGE, 0)), Vector((0, RIDGE, 0)) + down * (HALF / slope.x + over)
    rings = [[p + Vector((0, 0, z)) for p in (top, foot, foot + up * 0.035, top + up * 0.035)] for z in (-DEEP - 0.12, -DEEP / 3, DEEP / 3, DEEP + 0.12)]
    hut.loft(rings, FELT)
    # The seams of the felt.
    for z in (-DEEP / 3, DEEP / 3):
        hut.beam(top + up * 0.038 + Vector((0, 0, z)), foot + up * 0.038 + Vector((0, 0, z)), 0.035, 0.012, toned(FELT, 0.85), up=(0, 0, 1))
hut.beam((0, RIDGE + 0.03, -DEEP - 0.125), (0, RIDGE + 0.03, DEEP + 0.125), 0.12, 0.03, toned(FELT, 0.9))
# The boards along the two ends of the roof, the pair of them in one piece.
foot = (HALF / slope.x + over) * slope
for z in (-DEEP - 0.1, DEEP + 0.1):
    line = [(-foot.x, RIDGE + foot.y), (0, RIDGE), (foot.x, RIDGE + foot.y)]
    outline = [(x, y + 0.008) for x, y in line] + [(x, y - 0.105) for x, y in reversed(line)]
    stripes.plate(lambda u, v, d, z=z: Vector((u, v, z + d)), outline, -0.016, 0.016, WHITE)
# The door with its boards, hinges and knob, and the two windows behind.
frame(stripes, front, 0, FLOOR + 0.84, 0.66, 1.56, 0.07, toned(WHITE, 0.93))
for k in range(5):
    hut.box((-0.33 + k * 0.132 + 0.003, FLOOR + 0.065, 0), (-0.33 + (k + 1) * 0.132 - 0.003, FLOOR + 1.62, 0.03), toned(CREAM, 0.99 - 0.03 * (k % 2)), front)
for v in (0.35, 1.3):
    stripes.box((-0.31, FLOOR + v - 0.045, 0.03), (0.31, FLOOR + v + 0.045, 0.045), toned(WHITE, 0.9), front)
hut.plate(front, [(0.0, FLOOR + 1.42), (0.055, FLOOR + 1.5), (0.0, FLOOR + 1.58), (-0.055, FLOOR + 1.5)], 0.02, 0.034, IRON)
hut.lathe((0.25, FLOOR + 0.8, DEEP + 0.06), [(0, -0.026), (0.026, 0), (0, 0.026)], IRON, sides=6)
hut.box((0.243, FLOOR + 0.79, 0.02), (0.257, FLOOR + 0.81, 0.06), IRON, front)
for u in (-0.3, 0.3):
    frame(stripes, back, u, EAVE - 0.5, 0.2, 0.52, 0.05, toned(WHITE, 0.93))
    hut.box((u - 0.1, EAVE - 0.76, 0), (u + 0.1, EAVE - 0.24, 0.022), GLASS, back)
    hut.box((u - 0.1, EAVE - 0.51, 0.02), (u + 0.1, EAVE - 0.49, 0.032), CREAM, back)
# Under the floor: two bearers, the axle with its wheels, the blocks before.
for x in (-0.55, 0.55):
    hut.box((x - 0.05, FLOOR - 0.13, -DEEP - 0.05), (x + 0.05, FLOOR, DEEP + 0.05), FRAME)
    hut.box((x - 0.1, -0.3, DEEP - 0.35), (x + 0.1, FLOOR - 0.125, DEEP - 0.12), toned(GREY, 0.95 + 0.1 * (x > 0)))
WHEEL, RADIUS = -DEEP + 0.45, 0.4
hut.beam((-0.99, RADIUS - 0.02, WHEEL), (0.99, RADIUS - 0.02, WHEEL), 0.06, 0.06, IRON)
hut.box((-0.62, RADIUS - 0.1, WHEEL - 0.05), (0.62, FLOOR - 0.12, WHEEL + 0.05), FRAME)
for side in (-1, 1):
    at = Vector((side * 0.9, RADIUS - 0.02, WHEEL))
    hoop(hut, at, (1, 0, 0), RADIUS - 0.028, 0.03, [FRAME], sides=20, round=4)
    hoop(hut, at, (1, 0, 0), RADIUS + 0.003, 0.014, [IRON], sides=20, round=4)
    hut.pipe([at - Vector((0.07, 0, 0)), at + Vector((0.07, 0, 0))], 0.062, FRAME, sides=8)
    for k in range(10):
        a = math.radians(18 + 36 * k)
        d = Vector((0, math.sin(a), math.cos(a)))
        hut.pipe([at + d * 0.05, at + d * (RADIUS - 0.04)], 0.015, CREAM, sides=4)
# The steps: two strings and three treads.
for x in (-0.3, 0.3):
    hut.beam((x, FLOOR - 0.02, DEEP + 0.03), (x, -0.14, DEEP + 0.56), 0.035, 0.11, FRAME)
for k in range(3):
    y, z = FLOOR - 0.09 - 0.14 * k, DEEP + 0.11 + 0.155 * k
    hut.box((-0.34, y, z - 0.03), (0.34, y + 0.03, z + 0.15), toned(GREY, 1.1 + 0.05 * (k % 2)))
near = [hut.node('hut'), stripes.node('stripes')]
bake_shade(near, reach=0.8, darkest=0.5)

# From far off: the stripes as bands, the roof as one piece, the wheels as discs, all of it as dark as the boards and the
# gables are under the roof and in the grooves near by.
for k in range(BANDS):
    low = FLOOR + k * BAND
    course(hut if k % 2 == 0 else stripes, low, low + BAND, toned(CREAM if k % 2 == 0 else WHITE, 0.82), 0.01)
ends = [Vector((-HALF - 0.11, EAVE - 0.06, 0)), Vector((HALF + 0.11, EAVE - 0.06, 0)), Vector((0, RIDGE + 0.045, 0))]
hut.loft([[p + Vector((0, 0, z)) for p in ends] for z in (-DEEP - 0.11, DEEP + 0.11)], FELT, ends=toned(CREAM, 0.56))
stripes.box((-0.4, FLOOR + 0.03, 0.0), (0.4, FLOOR + 1.68, 0.045), toned(WHITE, 0.9), front)
hut.box((-0.33, FLOOR + 0.07, 0.03), (0.33, FLOOR + 1.6, 0.06), CREAM, front)
for u in (-0.3, 0.3):
    hut.box((u - 0.14, EAVE - 0.79, 0), (u + 0.14, EAVE - 0.2, 0.04), GLASS, back)
for side in (-1, 1):
    at = Vector((side * 0.9, RADIUS - 0.02, WHEEL))
    hut.pipe([at - Vector((0.03, 0, 0)), at + Vector((0.03, 0, 0))], RADIUS, toned(FRAME, 1.1), sides=10)
hut.box((-0.6, FLOOR - 0.13, DEEP - 0.35), (0.6, FLOOR, DEEP - 0.12), FRAME)
for x in (-0.55, 0.55):
    hut.box((x - 0.1, -0.3, DEEP - 0.34), (x + 0.1, FLOOR - 0.02, DEEP - 0.13), GREY)
hut.loft([[Vector((x, FLOOR - 0.06, DEEP)), Vector((x, FLOOR - 0.06, DEEP + 0.2)), Vector((x, -0.1, DEEP + 0.57)), Vector((x, -0.1, DEEP + 0.4))] for x in (-0.32, 0.32)], GREY)
far = [far_node(hut, 'far'), far_node(stripes, 'far.stripes')]
bake_shade(far, reach=0.8, darkest=0.55)
export('prop', __file__)
