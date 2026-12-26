# A red fox: a slim body on thin dark legs, a broad head with a pointed muzzle, large upright ears,
# a white chest and a thick brush of a tail with a white tip. Larger than life, like every animal
# here.
#   Blender -b --factory-startup -P models/fox.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#d0773b', '#f1e8d2', '#2b2622']
FUR, WHITE, DARK = range(3)

NECK = (0, 0.4, 0.74)
TAIL = (0, -0.52, 0.76)
ELBOW = (0.115, 0.38, 0.52)
STIFLE = (0.12, -0.32, 0.56)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.6, 0.72, 0.05),
        at(-0.54, 0.72, 0.13, 0.15, 0.16),
        at(-0.4, 0.69, 0.2, 0.25, 0.21, n=2.2),
        at(-0.05, 0.7, 0.2, 0.22, 0.21),
        at(0.26, 0.67, 0.21, 0.26, 0.24, n=2.2),
        at(0.45, 0.7, 0.17, 0.21, 0.23),
        at(0.56, 0.7, 0.05),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 4, 6]),
        slot=lambda u, angle, p: WHITE if angle > 126 and u > 2.5 else FUR)

    head = Shape(coarse)
    head.tube([
        at(0.38, 0.74, 0.17, 0.19, 0.2),
        at(0.58, 0.9, 0.15, 0.16, 0.17),
        at(0.74, 1.01, 0.185, 0.135, 0.15),
        at(0.89, 0.99, 0.13, 0.095, 0.105),
        at(1.03, 0.93, 0.068, 0.054, 0.06),
        at(1.13, 0.9, 0.046, 0.04, 0.044),
    ], sides=8, start='cone', end=('dome', 0.035), far=(4, [0, 2, 3, 5]),
        slot=lambda u, angle, p: DARK if u > 4.6 else WHITE if angle > 100 and u > 0.5 else FUR)
    if not coarse:
        ear = Shape()
        ear.tube([at(0.71, 1.08, 0.085, 0.03, x=0.11), at(0.7, 1.2, 0.062, 0.024, x=0.135), at(0.69, 1.34, 0.008, 0.008, x=0.148)],
                 sides=4, start='flat', end='point', slot=lambda u, angle, p: DARK if u > 1 else FUR)
        head.add(ear.mirror())
        eye = Shape().ball((0.13, 0.85, 1.05), (0.016, 0.03, 0.026), sides=4, rings=2, slot=DARK)
        head.add(eye.mirror())

    front = Shape(coarse)
    x, y, top = ELBOW
    front.tube([
        at(y, top, 0.062, 0.078, 0.078, x=x),
        at(y, 0.27, 0.046, 0.05, 0.052, x=x, hard=True),
        at(y, 0.1, 0.04, 0.042, 0.044, x=x),
        at(y + 0.01, 0.05, 0.046, 0.054, 0.044, x=x),
        at(y + 0.025, 0.0, 0.05, 0.074, 0.044, x=x),
    ], sides=6, slot=lambda u, angle, p: DARK if u > 1 else FUR, start=('cone', 0.05), end='flat', far=(3, [0, 4]))
    hind = Shape(coarse)
    x, y, top = STIFLE
    hind.tube([
        at(y, top, 0.07, 0.11, 0.11, x=x),
        at(y - 0.08, 0.4, 0.054, 0.068, 0.068, x=x),
        at(y - 0.16, 0.27, 0.045, 0.047, 0.053, x=x, hard=True),
        at(y - 0.14, 0.1, 0.04, 0.042, 0.044, x=x),
        at(y - 0.13, 0.05, 0.046, 0.054, 0.044, x=x),
        at(y - 0.115, 0.0, 0.05, 0.074, 0.044, x=x),
    ], sides=6, slot=lambda u, angle, p: DARK if u > 2 else FUR, start=('cone', 0.05), end='flat', far=(3, [0, 2, 5]))

    tail = Shape(coarse)
    tail.tube([
        at(-0.5, 0.76, 0.07), at(-0.72, 0.7, 0.13), at(-1.02, 0.62, 0.175), at(-1.3, 0.59, 0.15),
        at(-1.48, 0.6, 0.075), at(-1.56, 0.61, 0.02),
    ], sides=8, sub=2, start='cone', end='point', far=(4, [0, 2, 3, 5]),
        slot=lambda u, angle, p: WHITE if u > 3.2 else FUR)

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
         shadow=(0.35, 0.52, 0.14))
