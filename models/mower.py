# A disc mower on a tractor's three-point linkage: a long low bed of cutting discs, roofed with yellow
# canvas that hangs to the ground behind and at both ends to keep the stones in and is rolled up in front,
# red covers at its rounded ends, and over the middle the big red hood of the frame that carries it.
#
#   body   all of it: nothing on it is seen to turn
#
# It is built in the tractor's own frame: the ends of the lower links are at (0.44 either side, -2.36, 0.5).
# Blender -b --factory-startup -P models/mower.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.vehicle.field import arm, striped  # noqa: E402
from kit.yard.shapes import bent, rod  # noqa: E402
from kit.works.base import add_mesh, bake_shade, export, start  # noqa: E402
from kit.works.plant import nub  # noqa: E402
from kit.works.solids import ABOVE, SIDE, Shape, rounded  # noqa: E402

RED, DEEP = '#cf352b', '#a92c25'
CANVAS, FOLD, WHITE = '#f0c62c', '#dcae1f', '#f1efe6'
STEEL, DARK, CHROME, GUARD = '#6d7274', '#2d3032', '#c9cdc6', '#e0b52a'

#: Half the width it cuts, where the canvas ends and the round ends begin, and the bed from front to back.
HALF, BAY, FRONT_EDGE, REAR_EDGE = 1.78, 1.34, -2.98, -4.3
#: How low the canvas hangs, how high its edge is and how high the ridge of the roof.
HEM, EDGE, RIDGE = 0.15, 0.56, 0.7


def cover(shape):
    """The canvas between the two ends: a low roof, a skirt that hangs behind it in soft folds, and in
    front a short flap, so that the discs are seen under it."""
    rings, simple = [], shape.simple
    count = 2 if simple else 11
    for k in range(count):
        x = -BAY + 2 * BAY * k / (count - 1)
        # The folds of the skirt: deepest at the hem.
        wave = 0 if simple else 0.022 * (1 if k % 2 else -1)
        ring = [(REAR_EDGE - 0.02 - wave, HEM + 0.012 * (k % 3)), (REAR_EDGE + 0.01, EDGE - 0.08), (REAR_EDGE + 0.06, EDGE), (-3.86, RIDGE - 0.05), (-3.4, RIDGE), (-3.06, RIDGE - 0.06), (FRONT_EDGE, EDGE), (FRONT_EDGE + 0.04, 0.4), (FRONT_EDGE - 0.06, 0.4), (-3.4, 0.42), (REAR_EDGE + 0.05, HEM + 0.02)]
        rings.append([(x, y, z) for y, z in (ring if not simple else [ring[0], ring[2], ring[4], ring[6], ring[9]])])
    size = len(rings[0])
    shape.loft(rings, CANVAS, [True] * size, [True] * size, [True] * count)
    if simple:
        return
    # A pale band along the roof, and the seam over the skirt.
    shape.pane([(-BAY, -3.9, RIDGE - 0.056), (BAY, -3.9, RIDGE - 0.056), (BAY, -3.68, RIDGE - 0.024), (-BAY, -3.68, RIDGE - 0.024)], (0, -0.14, 1), WHITE, 0.012)
    rod(shape, (-BAY, FRONT_EDGE - 0.03, EDGE - 0.04), (BAY, FRONT_EDGE + 0.05, EDGE + 0.04), FOLD)


def ends(shape):
    """A round red cover on each end of the bed, with its own canvas hanging under it, and the white rail
    that runs round behind the lot."""
    simple = shape.simple
    for s in (-1, 1):
        def plan(out):
            points = [(BAY - 0.02, REAR_EDGE - 0.01 - out), (HALF + out, REAR_EDGE - 0.01 - out, 0.4), (HALF + out, FRONT_EDGE + 0.02 + out, 0.3), (BAY - 0.02, FRONT_EDGE + 0.02 + out)]
            points = [(p[0], p[1]) for p in points] if simple else rounded(points, 4)
            points = [(s * p[0], *p[1:]) for p in points]
            return points if s > 0 else points[::-1]
        since = shape.mark()
        shape.prism(plan(-0.02), HEM, EDGE - 0.06, CANVAS, ABOVE)
        if simple:
            shape.prism(plan(0.0), EDGE - 0.06, EDGE + 0.05, RED, ABOVE)
            continue
        since = shape.mark()
        shape.prism(plan(0.0), EDGE - 0.07, EDGE + 0.05, RED, ABOVE, 0.025)
        # It rises to the ridge of the roof, and falls away to its end.
        bent(shape, since, lambda x, y, z: (x, y, z + (0.1 * max(0.0, 1 - abs(y + 3.5) / 0.8) if z > EDGE else 0)))
        rail = [(BAY + 0.06, FRONT_EDGE + 0.1), (HALF - 0.12, FRONT_EDGE + 0.1), (HALF + 0.06, FRONT_EDGE - 0.12), (HALF + 0.06, REAR_EDGE + 0.36), (HALF - 0.06, REAR_EDGE + 0.06), (HALF - 0.36, REAR_EDGE - 0.06), (0.0, REAR_EDGE - 0.06)]
        shape.pipe([(s * x, y, EDGE - 0.02) for x, y in rail], 0.024, WHITE, 5)
        # A board in red and white bars stands on the roof at each side, held by a plate with a hook.
        rod(shape, (s * 0.98, -4.02, 0.6), (s * 1.34, -3.96, 0.9), RED)
        striped(shape, (s * 1.16, -4.045, 0.79), (1, 0, 0), (0, 0.1, 1), 0.38, 0.28)
        rod(shape, (s * 0.96, -3.96, 0.64), (s * 1.02, -3.62, 0.8), RED)
        rod(shape, (s * 1.3, -3.96, 0.64), (s * 1.36, -3.62, 0.8), RED)


def bed(shape):
    """What cuts: a flat bar with six discs on it, and at each end a red drum that throws the grass in."""
    if shape.simple:
        rod(shape, (-1.6, -3.7, 0.05), (1.6, -3.04, 0.16), DEEP)
        return
    rod(shape, (-1.66, -3.7, 0.045), (1.66, -3.3, 0.13), DARK)
    for k in range(6):
        x = (k - 2.5) * 0.56
        shape.lathe([(0, 0), (0.15, 0), (0.25, 0.03, True), (0.1, 0.09), (0, 0.095)], RED, 9, (x, -3.27, 0.1), (0, 0, 1), phase=k * 0.5)
        rod(shape, (x - 0.33, -3.29, 0.1), (x + 0.33, -3.25, 0.115), STEEL)
        nub(shape, [(-3.02, 0.07), (-3.1, 0.02), (-3.7, 0.02), (-3.8, 0.07)], x - 0.09, x + 0.09, DARK)
    for s in (-1, 1):
        shape.lathe([(0, 0), (0.24, 0), (0.17, 0.1, True), (0.15, 0.3), (0, 0.3)], DEEP, 9, (s * 1.5, -3.27, 0.12), (0, 0, 1))


def hood(shape):
    """The frame that carries the bed from its middle, under two red shells that come together at the back
    like a beak, with the springs that take its weight in the gap between them."""
    simple = shape.simple
    crown = [(-2.42, 0.78), (-2.42, 1.12, 0.05), (-2.54, 1.34, 0.12), (-2.9, 1.36, 0.2), (-3.62, 1.05, 0.3), (-3.98, 0.82, 0.08), (-3.96, 0.7, 0.04), (-3.5, 0.72, 0.1), (-3.05, 0.92, 0.2)]
    def drawn(x, y, z):
        """Narrow behind, and drawn in towards the top."""
        back = max(0.0, -2.8 - y) / 1.2
        return (x * (1 - 0.26 * back * back) * (1 - 0.3 * max(0.0, z - 0.95) / 0.4), y, z)
    if simple:
        since = shape.mark()
        nub(shape, [(p[0], p[1]) for p in crown if p[1] != 0.92 and p[1] != 0.7], -0.3, 0.3, RED)
        bent(shape, since, drawn)
        return
    for s in (-1, 1):
        since = shape.mark()
        x0, x1 = sorted((s * 0.105, s * 0.31))
        shape.prism(rounded(crown, 3), x0, x1, RED, SIDE, 0.035)
        bent(shape, since, drawn)
        # A pale flash along each side.
        side = [(-2.62, 1.0), (-2.72, 1.18), (-2.98, 1.17), (-3.5, 0.93), (-3.4, 0.88), (-3.0, 1.03)]
        shape.pane([(s * drawn(0.31, y, z)[0], y, z) for y, z in side], (s, 0, 0.22), WHITE, 0.012, 0.05)
        # The springs, yellow, on chromed rods.
        rod(shape, (s * 0.022, -3.5, 1.03), (s * 0.082, -2.62, 1.1), DARK)
        shape.cylinder((s * 0.053, -2.56, 1.36), (s * 0.053, -3.12, 1.24), 0.038, CANVAS, 7)
        shape.cylinder((s * 0.053, -3.12, 1.24), (s * 0.053, -3.6, 1.06), 0.02, CHROME, 5)
        # The arms from under the hood to the ends of the bed, and the shaft to each drum in its ribbed sleeve.
        rod(shape, (s * 0.2, -3.62, RIDGE - 0.06), (s * 1.42, -3.5, RIDGE + 0.05), RED)
        shape.lathe([(0.055, 0), (0.09, 0.05), (0.06, 0.1), (0.09, 0.15), (0.06, 0.2), (0.09, 0.25), (0.055, 0.3), (0.04, 0.31), (0.04, 0.95)], DARK, 7, (s * 0.3, -3.36, RIDGE + 0.07), (s, 0, -0.02))
        rod(shape, (s * 1.2, -3.44, RIDGE - 0.06), (s * 1.36, -3.26, RIDGE + 0.14), RED)
    # The beak, across the end of the gap.
    nub(shape, [(-3.62, 0.74), (-3.62, 0.97), (-3.72, 0.98), (-4.0, 0.83), (-3.99, 0.71)], -0.15, 0.15, RED)
    rod(shape, (-0.22, -3.8, RIDGE - 0.1), (0.22, -3.3, RIDGE + 0.06), DEEP)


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
    shape.lathe([(0.075, 0), (0.075, 0.16), (0.05, 0.2), (0.05, 0.98), (0.08, 1.02), (0.08, 1.14)], GUARD, 8, (0.0, -2.12, 0.66), (0, -1, 0.12))
    # Two hoses over to the tractor.
    for x in (-0.045, 0.045):
        shape.pipe([(x, -2.6, 1.2), (x * 1.6, -2.4, 1.44), (x * 2.2, -2.2, 1.36), (x * 2.4, -2.08, 1.15)], 0.014, DARK, 3)


def mower(shape):
    cover(shape)
    ends(shape)
    bed(shape)
    hood(shape)
    headstock(shape)
    return shape


start()
bake_shade([add_mesh('body', mower(Shape()))], darkest=0.6)
bake_shade([add_mesh('far', mower(Shape(simple=True)))], darkest=0.6)
export('prop', __file__)
