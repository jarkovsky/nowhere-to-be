# A snow plough's blade for the front of a lorry: four curved orange plates side by side, set at a slant
# to throw the snow to the right, with a black rubber apron along the top that keeps it off the windscreen,
# on a frame that hangs from a plate bolted to the lorry's nose.
#
#   body   the blade, its frame and the two marker flags
#   snow   the roll of snow it pushes along, thickest at the end it falls away from
#
# It is built in the lorry's own frame: the plate stands against its bumper at y = 4.35, as
# sixwheeler.py has it.
# Blender -b --factory-startup -P models/snowplough.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Matrix, Vector  # noqa: E402

from kit.vehicle.field import arm, sheet  # noqa: E402
from kit.works.base import add_mesh, bake_shade, export, start  # noqa: E402
from kit.works.solids import SIDE, Shape, rounded  # noqa: E402

ORANGE, DEEP = '#e0782c', '#b85f22'
RUBBER, FRAME, STEEL, CHROME = '#303436', '#3b4041', '#8b9190', '#c9cdc6'
RED, WHITE, FLAG = '#cf3a2c', '#f1efe6', '#ee6a24'
SNOW = '#f4f6f8'

NOSE = 4.35
#: The blade in its own frame: its length along X, its hollow face to +Y. It is turned by SLANT, its right end back.
BLADE = Matrix.Translation((0, NOSE + 1.07, 0)) @ Matrix.Rotation(-0.48, 4, 'Z')
HALF, PLATES = 1.66, 4
#: The curve of the plates from the cutting edge up, as (forward, up).
CURVE = [(0.1, 0.14), (0.0, 0.32), (-0.06, 0.54), (-0.055, 0.78), (0.03, 1.0), (0.17, 1.16)]
APRON = [(0.115, 1.1), (0.26, 1.29), (0.46, 1.36), (0.6, 1.33)]


def placed(points, x):
    return [BLADE @ Vector((x, y, z)) for y, z in points]


def plates(shape):
    if shape.simple:
        ends = [placed(CURVE[::2] + CURVE[-1:], x) for x in (-HALF, HALF)]
        sheet(shape, ends, 0.05, ORANGE, DEEP)
        sheet(shape, [placed(APRON[::3], x) for x in (-HALF - 0.05, HALF + 0.05)], 0.05, RUBBER)
        return
    wide = 2 * HALF / PLATES
    for k in range(PLATES):
        x0, x1 = -HALF + wide * k + 0.007, -HALF + wide * (k + 1) - 0.007
        sheet(shape, [placed(CURVE, x0), placed(CURVE, x1)], 0.045, ORANGE, DEEP)
        # The edge that wears, bolted along the foot of each.
        with shape.at(BLADE):
            shape.prism([(0.075, 0.27), (0.15, 0.06), (0.185, 0.06), (0.11, 0.275)], x0 - 0.004, x1 + 0.004, RUBBER, SIDE)
            # A rib up the back of each plate at either side, following its curve.
            for x in (x0 + 0.05, x1 - 0.09):
                back = [(y - 0.03, z) for y, z in CURVE[1:-1]] + [(0.09, 1.1)]
                shape.prism(back + [(-0.12, 1.02), (-0.2, 0.78), (-0.2, 0.5), (-0.12, 0.3)], x, x + 0.04, DEEP, SIDE)
    for k in range(1, PLATES):
        # A strip behind each joint, or the daylight would show through it.
        x = -HALF + wide * k
        sheet(shape, [placed([(y - 0.012, z) for y, z in CURVE], x + s * 0.02) for s in (-1, 1)], 0.02, DEEP)
    # The apron is in two lengths that lap in the middle.
    sheet(shape, [placed(APRON, x) for x in (-HALF - 0.05, -0.8, 0.02)], 0.03, RUBBER)
    sheet(shape, [placed([(y + 0.006, z + 0.035) for y, z in APRON], x) for x in (-0.04, 0.8, HALF + 0.05)], 0.03, RUBBER)
    with shape.at(BLADE):
        for s in (-1, 1):
            # Red and white along the apron's outer ends, for whoever comes the other way.
            for k in range(4):
                a = s * (HALF - 0.02 - k * 0.16)
                x0, x1 = sorted((a, a - s * 0.13))
                lift = 0.035 if s > 0 else 0
                sheet(shape, [[(x, y, z + lift + 0.025) for y, z in APRON[1:3]] for x in (x0, x1)], 0.014, WHITE if k % 2 else RED)


def frame(shape):
    if shape.simple:
        shape.box((-0.5, NOSE + 0.02, 0.5), (0.5, NOSE + 0.12, 1.1), FRAME)
        shape.box((-0.4, NOSE + 0.1, 0.5), (0.4, 5.4, 0.64), DEEP)
        return
    # The plate on the lorry's nose, with its two hooks over the top.
    shape.box((-0.5, NOSE + 0.015, 0.46), (0.5, NOSE + 0.1, 1.06), FRAME, 0.02)
    for s in (-1, 1):
        shape.prism(rounded([(NOSE + 0.08, 0.5, 0.03), (NOSE + 0.3, 0.5, 0.06), (NOSE + 0.3, 0.68, 0.06), (NOSE + 0.08, 0.9, 0.03)], 1), *sorted((s * 0.36, s * 0.42)), FRAME, SIDE)
        # The two arms it is lifted by.
        arm(shape, [(s * 0.39, NOSE + 0.24, 0.58), (s * 0.39, NOSE + 0.66, 0.55)], [(0.09, 0.12)] * 2, DEEP)
        shape.cylinder((s * 0.3, NOSE + 0.24, 0.58), (s * 0.48, NOSE + 0.24, 0.58), 0.045, STEEL, 8)
    # The crossbeam the blade turns on, and the ram above it that lifts the lot.
    shape.box((-0.56, NOSE + 0.6, 0.46), (0.42, NOSE + 0.74, 0.66), DEEP, 0.02)
    shape.cylinder((0, NOSE + 0.88, 0.38), (0, NOSE + 0.88, 0.76), 0.09, STEEL, 10)
    shape.box((-0.13, NOSE + 0.7, 0.42), (0.13, NOSE + 0.92, 0.72), DEEP, 0.02)
    shape.cylinder((0, NOSE + 0.1, 0.98), (0, NOSE + 0.42, 0.84), 0.055, FRAME, 8)
    shape.cylinder((0, NOSE + 0.42, 0.84), (0, NOSE + 0.68, 0.72), 0.028, CHROME, 7)
    # Along the back of the blade two tubes tie the plates together, and rams either side of the pivot slant it.
    with shape.at(BLADE):
        for y, z in ((-0.14, 0.42), (-0.14, 0.86)):
            shape.box((-HALF + 0.06, y - 0.06, z - 0.06), (HALF - 0.06, y + 0.06, z + 0.06), DEEP, 0.015)
    for s in (-1, 1):
        a = Vector((s * 0.4, NOSE + 0.68, 0.6))
        b = BLADE @ Vector((s * 0.95, -0.18, 0.44))
        half = a + (b - a) * 0.6
        shape.cylinder(a, half, 0.045, FRAME, 7)
        shape.cylinder(half, b, 0.025, CHROME, 6)


def flags(shape):
    for s in (-1, 1):
        x = s * (HALF - 0.05)
        foot, top = BLADE @ Vector((x, 0.03, 1.05)), BLADE @ Vector((x + s * 0.06, 0.02, 1.98))
        shape.pipe([foot, top], 0.017, FRAME, 4)
        if shape.simple:
            continue
        # A little pennant that hangs from the top of each.
        back = BLADE.to_3x3() @ Vector((0, -1, 0))
        ring = [top + Vector((0, 0, -0.02)), top + Vector((0, 0, -0.4)), top + back * 0.26 + Vector((0, 0, -0.42))]
        side = BLADE.to_3x3() @ Vector((1, 0, 0))
        shape.loft([[p - side * 0.008 for p in ring], [p + side * 0.008 for p in ring]], FLAG)


def snow(shape):
    """The roll in front of the blade: low at the left end where it is cut, and rising to where it falls away at the right."""
    stations = [(-1.6, 0.14, 0.2), (-1.1, 0.34, 0.38), (-0.55, 0.42, 0.5), (0.0, 0.56, 0.62), (0.55, 0.66, 0.72), (1.1, 0.8, 0.84), (1.6, 0.82, 0.86), (1.95, 0.66, 0.76), (2.2, 0.42, 0.56), (2.36, 0.12, 0.3)]
    if shape.simple:
        stations = stations[::3]
    rings = []
    for k, (x, high, deep) in enumerate(stations):
        wave = 0 if shape.simple else 0.05 * math.sin(k * 2.4)
        # Past the end of the blade it has no plate behind it, and slumps back.
        back = 0.0 if x < HALF else -0.35
        ring = [(back + 0.02, 0.04), (0.12 + deep * 0.95 + wave, 0.04), (0.12 + deep * 0.98, high * 0.34), (0.1 + deep * 0.76, high * 0.74 + wave), (0.08 + deep * 0.42, high + wave), (back * 0.6 + 0.05, high * 0.9), (back - 0.02 if back else 0.0, high * 0.45)]
        rings.append([BLADE @ Vector((x, y, z)) for y, z in ring])
    last = len(rings)
    shape.loft(rings, SNOW, [False, False] + [True] * 5, [False] + [True] * 5 + [False], [True] * last)


start()
shape = Shape()
plates(shape)
frame(shape)
flags(shape)
body = add_mesh('body', shape)
shape = Shape()
snow(shape)
roll = add_mesh('snow', shape)
bake_shade([body], darkest=0.62)
bake_shade([roll], darkest=0.8)

shape = Shape(simple=True)
plates(shape)
frame(shape)
flags(shape)
snow(shape)
bake_shade([add_mesh('far', shape)], darkest=0.7)
export('prop', __file__)
