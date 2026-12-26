# A grey wolf: a deep chest and a thick ruff at the neck, a broad head carried level with its
# back, long legs with big paws and a heavy tail that hangs low. Larger than life, like every
# animal here.
#   Blender -b --factory-startup -P models/wolf.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#8a8983', '#d6d1c4', '#6c6e69', '#2b2622']
FUR, PALE, LEG, DARK = range(4)

NECK = (0, 0.66, 1.22)
TAIL = (0, -0.74, 1.14)
ELBOW = (0.17, 0.5, 0.82)
STIFLE = (0.17, -0.5, 0.88)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.84, 1.1, 0.06),
        at(-0.78, 1.1, 0.17, 0.2, 0.2),
        at(-0.56, 1.05, 0.25, 0.3, 0.26, n=2.2),
        at(-0.1, 1.05, 0.25, 0.27, 0.27),
        at(0.34, 1.0, 0.28, 0.37, 0.34, n=2.2),
        at(0.62, 1.04, 0.23, 0.3, 0.32),
        at(0.8, 1.06, 0.07),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 4, 6]),
        slot=lambda u, angle, p: PALE if angle > 128 and u > 2.5 else FUR)

    head = Shape(coarse)
    head.tube([
        at(0.6, 1.2, 0.27, 0.31, 0.33),
        at(0.88, 1.36, 0.24, 0.26, 0.28),
        at(1.1, 1.48, 0.245, 0.19, 0.21),
        at(1.3, 1.45, 0.175, 0.135, 0.15),
        at(1.52, 1.37, 0.108, 0.088, 0.098),
        at(1.68, 1.33, 0.088, 0.072, 0.078),
    ], sides=8, start='cone', end=('dome', 0.04), far=(4, [0, 2, 3, 5]),
        slot=lambda u, angle, p: DARK if u > 4.75 else PALE if angle > 100 and u > 0.6 else FUR)
    if not coarse:
        ear = Shape()
        ear.tube([at(1.05, 1.6, 0.1, 0.035, x=0.15), at(1.04, 1.73, 0.075, 0.028, x=0.18), at(1.03, 1.85, 0.01, 0.01, x=0.195)],
                 sides=4, start='flat', end='point', slot=lambda u, angle, p: LEG if u > 1 else FUR)
        head.add(ear.mirror())
        eye = Shape().ball((0.175, 1.23, 1.53), (0.018, 0.034, 0.028), sides=4, rings=2, slot=DARK)
        head.add(eye.mirror())

    front = Shape(coarse)
    x, y, top = ELBOW
    front.tube([
        at(y, top, 0.09, 0.12, 0.12, x=x),
        at(y, 0.46, 0.064, 0.07, 0.074, x=x),
        at(y, 0.14, 0.055, 0.058, 0.062, x=x),
        at(y + 0.015, 0.07, 0.066, 0.078, 0.062, x=x),
        at(y + 0.035, 0.0, 0.072, 0.108, 0.062, x=x),
    ], sides=6, slot=LEG, start=('cone', 0.07), end='flat', far=(3, [0, 4]))
    hind = Shape(coarse)
    x, y, top = STIFLE
    hind.tube([
        at(y, top, 0.1, 0.17, 0.17, x=x),
        at(y - 0.12, 0.62, 0.076, 0.098, 0.098, x=x),
        at(y - 0.24, 0.42, 0.06, 0.064, 0.074, x=x),
        at(y - 0.21, 0.14, 0.055, 0.058, 0.062, x=x),
        at(y - 0.195, 0.07, 0.066, 0.078, 0.062, x=x),
        at(y - 0.175, 0.0, 0.072, 0.108, 0.062, x=x),
    ], sides=6, slot=LEG, start=('cone', 0.07), end='flat', far=(3, [0, 2, 5]))

    tail = Shape(coarse)
    tail.tube([
        at(-0.72, 1.14, 0.09), at(-0.92, 1.0, 0.13), at(-1.1, 0.78, 0.145), at(-1.24, 0.56, 0.1), at(-1.3, 0.45, 0.03),
    ], sides=6, sub=2, start='cone', end='point', far=(3, [0, 2, 4]),
        slot=lambda u, angle, p: DARK if u > 3.2 else FUR)

    return {'body': body, 'head': head, 'leg.fl': front, 'leg.rl': hind, 'tail': tail}


origins = {
    'head': NECK, 'tail': TAIL,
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
         shadow=(0.6, 0.84, 0.14))
