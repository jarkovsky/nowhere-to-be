# A tapir: a heavy grey-brown barrel on short legs, higher behind than in front, with a paler
# face, round ears edged in white and a nose drawn out into a short trunk. Its `stripes` are a
# calf's, the pale dashes along its sides that it loses as it grows: the mother is drawn without.
#   Blender -b --factory-startup -P models/tapir.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

from mathutils import Vector
from mathutils.bvhtree import BVHTree

COLOURS = ['#6a574a', '#a08a77', '#2b2420', '#f0e8d6', '#54443a', '#ead9b0']
COAT, FACE, DARK, WHITE, MANE, STRIPE = range(6)

NECK = (0, 0.7, 1.12)
ELBOW = (0.2, 0.5, 0.66)
STIFLE = (0.21, -0.6, 0.72)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.98, 0.98, 0.07),
        at(-0.9, 0.98, 0.24, 0.24, 0.3),
        at(-0.62, 0.98, 0.34, 0.35, 0.4, n=2.2),
        at(-0.1, 0.93, 0.375, 0.34, 0.41, n=2.2),
        at(0.36, 0.93, 0.35, 0.33, 0.38, n=2.2),
        at(0.66, 1.0, 0.27, 0.31, 0.33),
        at(0.84, 1.08, 0.12),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='cone', far=(5, [0, 2, 3, 4, 6]), slot=COAT)
    if not coarse:
        body.tube([at(-0.93, 1.1, 0.04), at(-1.03, 0.99, 0.036, 0.03), at(-1.05, 0.88, 0.01)], sides=5, slot=MANE, start='cone', end='point')

    head = Shape(coarse)
    head.tube([
        at(0.52, 1.04, 0.23, 0.28, 0.27),
        at(0.78, 1.18, 0.2, 0.26, 0.24),
        at(0.98, 1.25, 0.175, 0.2, 0.2),
        at(1.18, 1.17, 0.14, 0.155, 0.16),
        at(1.36, 1.03, 0.1, 0.11, 0.105),
        at(1.5, 0.9, 0.074, 0.08, 0.07),
        at(1.57, 0.79, 0.058, 0.055, 0.05),
    ], sides=10, sub=2, start='cone', end=('dome', 0.02), far=(5, [0, 2, 4, 6]),
        slot=lambda u, angle, p: FACE if 1.8 < u < 4.6 and angle > 88 else MANE if angle < 20 and u < 2.6 else COAT)
    if not coarse:
        side = Shape()
        side.tube([at(0.87, 1.36, 0.05, 0.03, x=0.115), at(0.86, 1.47, 0.078, 0.03, x=0.17), at(0.855, 1.56, 0.066, 0.026, x=0.205)],
                  sides=6, slot=COAT, start='cone', end=('dome', 0.03))
        side.tube([at(0.853, 1.54, 0.072, 0.034, x=0.198), at(0.853, 1.595, 0.05, 0.03, x=0.218)], sides=6, slot=WHITE, start='flat', end=('dome', 0.02))
        side.ball((0.135, 1.14, 1.245), (0.02, 0.032, 0.03), sides=6, rings=3, slot=DARK)
        head.add(side.mirror())
        head.tube([at(1.06, 1.05, 0.09, 0.06), at(1.26, 0.955, 0.07, 0.05), at(1.37, 0.9, 0.045)], sides=6, slot=FACE, start='cone', end='dome')

    front = Shape(coarse)
    x, y, top = ELBOW
    front.tube([
        at(y, top + 0.04, 0.13, 0.15, 0.15, x=x), at(y, 0.42, 0.098, 0.105, 0.11, x=x), at(y - 0.01, 0.2, 0.078, 0.085, 0.08, x=x),
        at(y + 0.01, 0.09, 0.088, 0.1, 0.08, x=x, hard=True), at(y + 0.025, 0.0, 0.1, 0.125, 0.085, x=x),
    ], sides=7, slot=lambda u, angle, p: DARK if u > 3 else MANE if u > 1.2 else COAT, start=('cone', 0.08), end='flat', far=(3, [0, 4]))
    hind = Shape(coarse)
    x, y, top = STIFLE
    hind.tube([
        at(y, top + 0.04, 0.14, 0.2, 0.2, x=x), at(y - 0.03, 0.48, 0.1, 0.125, 0.13, x=x), at(y - 0.1, 0.28, 0.074, 0.08, 0.085, x=x),
        at(y - 0.08, 0.09, 0.084, 0.095, 0.08, x=x, hard=True), at(y - 0.06, 0.0, 0.096, 0.12, 0.085, x=x),
    ], sides=7, slot=lambda u, angle, p: DARK if u > 3 else MANE if u > 1.2 else COAT, start=('cone', 0.08), end='flat', far=(3, [0, 2, 4]))
    shapes = {'body': body, 'head': head, 'leg.fl': front, 'leg.rl': hind}
    if coarse:
        return shapes
    # Each dash lies on the skin, wherever that is there.
    skin = BVHTree.FromPolygons(body.points, body.faces)

    def on_skin(y, z):
        spot = skin.ray_cast(Vector((2, y, z)), Vector((-1, 0, 0)))[0]
        return at(y, z, 0.012, 0.024, x=spot.x) if spot else None

    stripes = Shape()
    for row, z in enumerate((0.76, 0.92, 1.08)):
        count = (7, 7, 6)[row]
        for k in range(count):
            y = -0.78 + (k + (row % 2) * 0.4) * 0.215
            long = 0.17 if (k + row) % 3 else 0.08
            dash = [on_skin(y + step * long * 0.5, z + 0.03 * (y + 0.1) ** 2) for step in (-1, 0, 1)]
            if all(dash):
                stripes.tube(dash, sides=4, slot=STRIPE, start='point', end='point')
    shapes['stripes'] = stripes.mirror()
    return shapes


origins = {
    'head': NECK,
    'leg.fl': (-ELBOW[0], ELBOW[1], ELBOW[2]), 'leg.fr': ELBOW,
    'leg.rl': (-STIFLE[0], STIFLE[1], STIFLE[2]), 'leg.rr': STIFLE,
}


def build_left(coarse):
    """The legs are built on the right and shown on the left too: one shape for each pair."""
    shapes = build(coarse)
    for leg, x in (('leg.fl', ELBOW[0]), ('leg.rl', STIFLE[0])):
        shapes[leg].moved((-2 * x, 0, 0))
    return shapes


assemble(__file__, COLOURS, build_left, origins, copies={'leg.fr': 'leg.fl', 'leg.rr': 'leg.rl'}, kind='alone',
         shade={'stripes': dict(reach=0.05)}, shadow=(0.42, 0.7, 0.14))
