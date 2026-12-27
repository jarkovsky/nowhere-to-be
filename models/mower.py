# A rear disc mower on a tractor's three-point linkage: a bed as wide as the tractor's pass under a yellow
# canvas cover that keeps the stones in, carried at its middle by a red boom that arches over from the
# headstock.
#
#   body   all of it: nothing on it is seen to turn
#
# It is built in the tractor's own frame: the ends of the lower links are at (0.44 either side, -2.36, 0.5).
# Blender -b --factory-startup -P models/mower.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector  # noqa: E402

from kit.vehicle.field import arm, striped  # noqa: E402
from kit.works.base import add_mesh, bake_shade, export, start  # noqa: E402
from kit.works.solids import SIDE, Shape, rounded  # noqa: E402

RED, DEEP = '#cf352b', '#a92c25'
CANVAS, WHITE = '#f0c62c', '#f1efe6'
STEEL, DARK, CHROME, GUARD = '#6d7274', '#2d3032', '#c9cdc6', '#e0b52a'

HALF, FRONT_EDGE, REAR_EDGE = 1.78, -2.98, -4.32
HEM, TOP = 0.17, 0.9


def cover(shape):
    """The canvas, stretched over a frame along the top and hanging down all round to a hem that
    waves a little. It draws in at both ends, where it turns the corners."""
    middle, rings = (FRONT_EDGE + REAR_EDGE) / 2, []
    stations = (-1, 0, 1) if shape.simple else range(-7, 8)
    last = stations[-1]
    for k in stations:
        t = k / last
        end = abs(t) == 1
        x = t * (HALF if end else HALF + 0.15)
        if not shape.simple and abs(k) == last - 1:
            x = math.copysign(HALF - 0.05, t)
        draw = 0.12 if end else 0.0
        wave = 0 if end or shape.simple else 0.03 * math.sin(k * 2.1) + 0.012 * math.sin(k * 4.4)
        drop = 0.025 if end else 0.0
        half = (FRONT_EDGE - REAR_EDGE) / 2
        ring = [
            (half - draw + 0.045 + wave, HEM + 0.01 * math.sin(k * 3.0)), (half - draw, TOP - 0.1), (half - draw - 0.05, TOP - 0.025 - drop), (half - draw - 0.13, TOP - drop),
            (-half + draw + 0.13, TOP - drop), (-half + draw + 0.05, TOP - 0.025 - drop), (-half + draw, TOP - 0.1), (-half + draw - 0.045 - wave, HEM + 0.01 * math.sin(k * 2.2))]
        if shape.simple:
            ring = [ring[0], ring[2], ring[5], ring[7]]
        rings.append([(x, middle + y, z) for y, z in ring])
    if shape.simple:
        shape.loft(rings, CANVAS)
        return
    shape.loft(rings, CANVAS, [False, True, True, True, True, True, True, False], [True, True, True, False, True, True, True, False], [False] + [True] * 13 + [False])


def bed(shape):
    """What is seen under the hem: the cutter bar on its skids."""
    if shape.simple:
        shape.box((-1.7, -4.2, 0.08), (1.7, -3.1, 0.2), DARK)
        return
    shape.box((-1.66, -3.75, 0.08), (1.66, -3.3, 0.2), DARK)
    for k in range(5):
        x = -1.5 + k * 0.75
        shape.cylinder((x, -3.4, 0.055), (x, -3.4, 0.1), 0.3, STEEL, 7)
        shape.prism([(-3.2, 0.09), (-3.3, 0.02), (-3.8, 0.02), (-3.95, 0.08)], x - 0.07, x + 0.07, DARK, SIDE)


def boom(shape):
    path = [(-2.52, 0.92, 0.2, 0.3), (-2.66, 1.17, 0.21, 0.27), (-2.88, 1.29, 0.21, 0.25), (-3.13, 1.25, 0.2, 0.24), (-3.4, 1.12, 0.19, 0.22), (-3.62, 0.99, 0.2, 0.18)]
    if shape.simple:
        path = path[::2] + path[-1:]
    arm(shape, [(0, y, z) for y, z, _, _ in path], [(w, h) for _, _, w, h in path], RED)
    # Its foot on the bed, and the spreader beam along the top.
    shape.box((-0.24, -3.8, TOP - 0.02), (0.24, -3.5, TOP + 0.06), RED, 0 if shape.simple else 0.015)
    if shape.simple:
        return
    shape.box((-1.5, -3.735, TOP - 0.02), (1.5, -3.565, TOP + 0.022), WHITE)
    for s in (-1, 1):
        x0, x1 = sorted((s * 0.115, s * 0.15))
        shape.prism(rounded([(-3.45, TOP + 0.05, 0.02), (-3.8, TOP + 0.05, 0.02), (-3.74, TOP + 0.17, 0.05), (-3.58, TOP + 0.24, 0.06)], 2), x0, x1, RED, SIDE)
        # The straps over the cover that hold it down.
        for x in (0.75, 1.4):
            shape.box((s * x - 0.03, -4.2, TOP - 0.02), (s * x + 0.03, -3.1, TOP + 0.012), DEEP)
    shape.cylinder((-0.17, -3.63, 1.05), (0.17, -3.63, 1.05), 0.035, STEEL, 8)
    # The ram that lifts the bed off the ground, on top of the boom's knee.
    shape.cylinder((0.17, -2.62, 0.94), (0.17, -3.1, 0.97), 0.045, DARK, 7)
    shape.cylinder((0.17, -3.1, 0.97), (0.17, -3.56, 1.0), 0.022, CHROME, 6)


def headstock(shape):
    y = -2.44
    if shape.simple:
        shape.box((-0.5, y - 0.12, 0.42), (0.5, y + 0.04, 0.62), RED)
        shape.box((-0.13, y - 0.16, 0.6), (0.13, y + 0.12, 1.08), RED)
        return
    for s in (-1, 1):
        # Two cheeks lean in from the lower links to the top link's pin.
        arm(shape, [(s * 0.42, y - 0.03, 0.5), (s * 0.3, y - 0.03, 0.72), (s * 0.1, y + 0.02, 1.0)], [(0.07, 0.17), (0.07, 0.15), (0.06, 0.13)], RED, side=(1, 0, 0.6 * s))
        x0, x1 = sorted((s * 0.055, s * 0.09))
        shape.prism(rounded([(y - 0.14, 0.8, 0.03), (y + 0.06, 0.88, 0.03), (-2.22, 0.93, 0.04), (-2.22, 1.03, 0.04), (y - 0.1, 1.12, 0.05)], 1), x0, x1, RED, SIDE)
        for x in (0.37, 0.5):
            x0, x1 = sorted((s * (x - 0.016), s * (x + 0.016)))
            shape.prism(rounded([(y - 0.1, 0.4, 0.04), (-2.31, 0.42, 0.06), (-2.31, 0.58, 0.06), (y - 0.1, 0.62, 0.04)], 1), x0, x1, RED, SIDE)
        shape.cylinder((s * 0.33, -2.36, 0.5), (s * 0.54, -2.36, 0.5), 0.024, STEEL, 6)
    arm(shape, [(-0.52, y - 0.06, 0.5), (0.52, y - 0.06, 0.5)], [(0.13, 0.14)] * 2, RED, side=(0, 1, 0))
    shape.cylinder((-0.12, -2.26, 0.98), (0.12, -2.26, 0.98), 0.022, STEEL, 6)
    # The shaft that drives it, in its yellow guard, from the tractor to the gearbox on the bed.
    shape.lathe([(0.075, 0), (0.075, 0.16), (0.05, 0.2), (0.05, 0.98), (0.08, 1.02), (0.08, 1.14)], GUARD, 8, (0.0, -2.12, 0.66), (0, -1, 0.27))
    shape.box((-0.14, -3.42, TOP - 0.03), (0.14, -3.2, TOP + 0.13), DARK)
    for x in (-0.045, 0.045):
        shape.pipe([(x, -2.72, 1.3), (x * 1.3, -2.6, 1.46), (x * 2, -2.34, 1.42), (x * 2.4, -2.08, 1.2)], 0.014, DARK, 4)


def boards(shape):
    """Red and white boards at the corners, and the rail bent round each end that spares the canvas."""
    for s in (-1, 1):
        striped(shape, (s * 1.36, REAR_EDGE - 0.036, 0.56), (1, 0, 0), (0, 0.14, 1), 0.27, 0.34)
        striped(shape, (s * (HALF + 0.004), -3.95, 0.56), (0, s, 0), (0, 0, 1), 0.27, 0.34)
        x = HALF + 0.05
        shape.pipe([(s * (x - 0.45), REAR_EDGE + 0.03, TOP - 0.04), (s * (x - 0.12), REAR_EDGE - 0.05, TOP - 0.03), (s * x, REAR_EDGE + 0.08, TOP - 0.03), (s * x, FRONT_EDGE - 0.14, TOP - 0.03), (s * (x - 0.14), FRONT_EDGE - 0.1, TOP - 0.05)], 0.02, WHITE, 5)


start()
shape = Shape()
cover(shape)
bed(shape)
boom(shape)
headstock(shape)
boards(shape)
bake_shade([add_mesh('body', shape)], darkest=0.6)

shape = Shape(simple=True)
cover(shape)
bed(shape)
boom(shape)
headstock(shape)
bake_shade([add_mesh('far', shape)], darkest=0.6)
export('prop', __file__)
