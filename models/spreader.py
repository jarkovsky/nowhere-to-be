# A grit and salt spreader that rides on a lorry's bed in winter: a long hopper narrowing to its floor with
# a tarpaulin over the top, tanks of brine along both flanks, and at the back the chute with the disc under
# it that throws the grit about.
#
#   body       the spreader: nothing on it is seen to turn
#   beacon     where an amber beacon stands over its tail, on its foot
#
# It is built in the lorry's own frame, that of sixwheeler.py: the bed's floor is at z = 1.62, its boards
# stand up to 2.2 and its tail is at y = -3.86.
# Blender -b --factory-startup -P models/spreader.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.vehicle.field import arm, ladder, striped  # noqa: E402
from kit.works.base import add_mesh, add_point, bake_shade, export, start  # noqa: E402
from kit.works.solids import FRONT, SIDE, Shape, rounded  # noqa: E402

ORANGE, DEEP = '#e0782c', '#b85f22'
BRINE, TARP, TARP_DARK = '#d3da96', '#3f6189', '#34527a'
FRAME, STEEL, PALE, RED = '#3b4041', '#8b9190', '#d3d6d1', '#c2302a'

FLOOR = 1.62
FORE, AFT = 0.72, -3.1
HALF, RIM = 1.16, 3.12


def hopper(shape):
    walls = [(-0.4, FLOOR + 0.1), (0.4, FLOOR + 0.1), (HALF, RIM - 0.26), (HALF, RIM), (-HALF, RIM), (-HALF, RIM - 0.26)]
    shape.prism(walls, AFT, FORE, ORANGE, FRONT)
    # The tarpaulin, bowed a little over its hoops, and rolled up along one side.
    bow = [(-HALF - 0.03, RIM - 0.02), (HALF + 0.03, RIM - 0.02), (HALF + 0.03, RIM + 0.03), (0.55, RIM + 0.12), (0, RIM + 0.15), (-0.55, RIM + 0.12), (-HALF - 0.03, RIM + 0.03)]
    if shape.simple:
        shape.prism([bow[0], bow[1], bow[4]], AFT - 0.02, FORE + 0.03, TARP, FRONT)
        return
    bow = [p + ((False, False) if i < 2 else (True, 1 < i < 6)) for i, p in enumerate(bow)]
    shape.prism(bow, AFT - 0.02, FORE + 0.03, TARP, FRONT)
    shape.cylinder((HALF + 0.02, AFT - 0.06, RIM + 0.06), (HALF + 0.02, FORE + 0.07, RIM + 0.06), 0.065, TARP_DARK, 8)
    for y in (AFT + 0.02, (FORE + AFT) / 2, FORE - 0.02):
        # The frames that stiffen it, down each side to the runners it stands on.
        for s in (-1, 1):
            arm(shape, [(s * (HALF + 0.02), y, RIM - 0.04), (s * (HALF + 0.02), y, FLOOR + 0.04)], [(0.1, 0.07)] * 2, DEEP, side=(0, 1, 0), soft=0)


def tanks(shape):
    middle = (FORE + AFT) / 2
    for s in (-1, 1):
        for y0, y1 in ((AFT + 0.12, middle - 0.09), (middle + 0.09, FORE - 0.12)):
            x0, x1 = sorted((s * 0.55, s * (HALF + 0.02)))
            if shape.simple:
                shape.box((x0, y0, 1.78), (x1, y1, 2.78), BRINE)
                continue
            shape.prism(rounded([(y0, 1.78, 0.03), (y1, 1.78, 0.03), (y1, 2.82, 0.1), (y0, 2.82, 0.1)], 2), x0, x1, BRINE, SIDE, 0.035)
        x = s * (HALF + 0.035)
        if not shape.simple:
            # The strap that holds them.
            shape.box((min(x, x - s * 0.04), AFT, 2.45), (max(x, x - s * 0.04), FORE, 2.53), DEEP)


def works(shape):
    """The housing of the drive behind the hopper, and what hangs out over the tail."""
    if shape.simple:
        shape.box((-0.9, -3.72, FLOOR + 0.04), (0.9, AFT, 2.62), ORANGE)
        shape.cylinder((0, -4.22, 0.8), (0, -3.8, 1.95), 0.17, PALE, 8)
        shape.cylinder((0, -4.24, 0.7), (0, -4.24, 0.84), 0.42, STEEL, 12)
        return
    side = rounded([(AFT + 0.02, FLOOR + 0.04, 0.02), (-3.74, FLOOR + 0.04, 0.04), (-3.74, 2.42, 0.08), (-3.5, 2.78, 0.1), (AFT + 0.02, 2.78, 0.02)], 2)
    shape.prism(side, -0.92, 0.92, ORANGE, SIDE, 0.02)
    # The warning boards on its back, and a lamp on a short post over each.
    for s in (-1, 1):
        striped(shape, (s * 0.62, -3.742, 2.24), (1, 0, 0), (0, 0, 1), 0.42, 0.3)
        shape.box((s * 0.62 - 0.1, -3.765, 1.94), (s * 0.62 + 0.1, -3.735, 2.02), RED)
    # The mouth of the conveyor over the tailboard, the chute down from it, and the disc.
    shape.prism(rounded([(-3.7, 1.98, 0.02), (-4.22, 2.0, 0.08), (-4.26, 2.34, 0.08), (-3.7, 2.5, 0.02)], 2), -0.24, 0.24, DEEP, SIDE, 0.015)
    shape.lathe([(0.2, 0), (0.2, 0.12), (0.155, 0.2, True), (0.14, 1.12, True), (0.14, 1.16)], PALE, 12, (0, -4.05, 2.04), (0, -0.17, -1))
    disc = (0, -4.25, 0.7)
    shape.lathe([(0.4, 0), (0.42, 0.03, True), (0.3, 0.07, True), (0.1, 0.1)], STEEL, 16, disc, (0, 0, 1))
    shape.lathe([(0.46, 0.17), (0.49, 0.17), (0.49, 0.21), (0.46, 0.21)], ORANGE, 16, disc, (0, 0, 1), ring=True)
    shape.cylinder((0, -4.25, 0.78), (0, -4.25, 0.98), 0.07, FRAME, 8)
    for x, y in ((-0.3, 0.36), (0.3, 0.36), (0, -0.475)):
        # The stays that hold its guard to the chute.
        shape.pipe([(x, -4.25 + y, 0.89), (x * 0.45, -4.22 + y * 0.35, 1.14)], 0.018, FRAME, 4)
    for s in (-1, 1):
        # Two arms from the tail carry the chute.
        arm(shape, [(s * 0.42, -3.82, 1.45), (s * 0.13, -4.12, 1.36)], [(0.06, 0.08)] * 2, FRAME, soft=0)
    # The way up to see how much is left.
    ladder(shape, (0.98, -3.93, 1.0), (0.98, -3.8, 3.05), (0.36, 0, 0), 6, ORANGE, 0.022)
    for x in (0.8, 1.16):
        shape.pipe([(x, -3.8, 3.05), (x, -3.62, 3.16), (x, AFT - 0.02, 3.1)], 0.022, ORANGE, 5)
        shape.pipe([(x, -3.9, 1.5), (x, -3.68, 1.5)], 0.022, ORANGE, 4)


#: Where the amber beacon over the tail stands.
BEACON = (-0.74, -3.38, 2.98)

start()
add_point('beacon', BEACON)
shape = Shape()
hopper(shape)
tanks(shape)
works(shape)
x, y, z = BEACON
shape.box((x - 0.025, y - 0.025, 2.74), (x + 0.025, y + 0.025, z - 0.03), FRAME)
shape.cylinder((x, y, z - 0.06), (x, y, z), 0.085, FRAME, 9)
# The runners it stands on along the bed.
for s in (-1, 1):
    shape.box((s * 0.98 - 0.07, -3.7, FLOOR + 0.006), (s * 0.98 + 0.07, FORE + 0.1, FLOOR + 0.12), FRAME)
bake_shade([add_mesh('body', shape)], darkest=0.62)

shape = Shape(simple=True)
hopper(shape)
tanks(shape)
works(shape)
bake_shade([add_mesh('far', shape)], darkest=0.65)
export('prop', __file__)
