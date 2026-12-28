# An arctic fox in its winter white: rounder than the red fox and shorter in the leg, with a short muzzle, small
# rounded ears nearly lost in the fur of a broad head, dark eyes and nose, and a great soft brush of a tail. Larger than
# life, like every animal here.
#   Blender -b --factory-startup -P models/arcticfox.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#fbf9f3', '#e9e6df', '#e4e0da', '#26262a']
WHITE, SHADED, INNER, DARK = range(4)

NECK = (0, 0.38, 0.68)
TAIL = (0, -0.5, 0.68)
ELBOW = (0.12, 0.34, 0.45)
STIFLE = (0.125, -0.32, 0.47)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.58, 0.63, 0.05),
        at(-0.52, 0.62, 0.16, 0.18, 0.18),
        at(-0.34, 0.6, 0.24, 0.26, 0.25, n=2.1),
        at(-0.02, 0.59, 0.24, 0.24, 0.26),
        at(0.26, 0.61, 0.235, 0.25, 0.28),
        at(0.45, 0.65, 0.19, 0.21, 0.24),
        at(0.56, 0.66, 0.06),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 4, 6]),
        slot=lambda u, angle, p: SHADED if angle > 136 else WHITE)

    head = Shape(coarse)
    head.tube([
        at(0.36, 0.7, 0.18, 0.19, 0.22),
        at(0.54, 0.81, 0.175, 0.17, 0.2),
        at(0.68, 0.89, 0.215, 0.165, 0.195),
        at(0.79, 0.87, 0.165, 0.125, 0.155),
        at(0.88, 0.83, 0.088, 0.074, 0.082),
        at(0.94, 0.818, 0.06, 0.05, 0.054),
    ], sides=10, start='cone', end=('dome', 0.03), far=(4, [0, 2, 3, 5]), slot=WHITE)
    ear = Shape(coarse)
    ear.tube([at(0.65, 1.0, 0.068, 0.032, x=0.13), at(0.645, 1.06, 0.06, 0.03, x=0.15), at(0.64, 1.1, 0.04, 0.02, x=0.158)],
             sides=6, start='flat', end=('dome', 0.024), slot=INNER, far=(3, None))
    if not coarse:
        head.add(ear.mirror())
    if not coarse:
        head.ball((0, 0.977, 0.834), (0.034, 0.022, 0.028), sides=6, rings=3, slot=DARK)
        head.add(Shape().ball((0.118, 0.812, 0.92), (0.023, 0.026, 0.028), sides=5, rings=3, slot=DARK).mirror())

    front = Shape(coarse)
    x, y, top = ELBOW
    front.tube([
        at(y, top + 0.02, 0.075, 0.09, 0.09, x=x), at(y, 0.26, 0.058, 0.062, 0.062, x=x), at(y, 0.1, 0.052, 0.054, 0.056, x=x),
        at(y + 0.01, 0.05, 0.058, 0.068, 0.056, x=x), at(y + 0.025, 0.0, 0.06, 0.086, 0.056, x=x),
    ], sides=6, slot=lambda u, angle, p: SHADED if u > 1 else WHITE, start=('cone', 0.05), end='flat', far=(3, [0, 4]))
    hind = Shape(coarse)
    x, y, top = STIFLE
    hind.tube([
        at(y, top + 0.02, 0.09, 0.13, 0.13, x=x), at(y - 0.07, 0.35, 0.068, 0.08, 0.08, x=x), at(y - 0.13, 0.24, 0.056, 0.058, 0.064, x=x),
        at(y - 0.115, 0.1, 0.052, 0.054, 0.056, x=x), at(y - 0.105, 0.05, 0.058, 0.068, 0.056, x=x), at(y - 0.09, 0.0, 0.06, 0.086, 0.056, x=x),
    ], sides=6, slot=lambda u, angle, p: SHADED if u > 1 else WHITE, start=('cone', 0.05), end='flat', far=(3, [0, 2, 5]))

    tail = Shape(coarse)
    tail.tube([
        at(-0.46, 0.68, 0.08), at(-0.66, 0.62, 0.145), at(-0.92, 0.53, 0.185), at(-1.16, 0.49, 0.175), at(-1.34, 0.5, 0.11), at(-1.43, 0.51, 0.03),
    ], sides=8, sub=2, start='cone', end='point', far=(4, [0, 2, 3, 5]), slot=lambda u, angle, p: SHADED if angle > 130 else WHITE)
    return {'body': body, 'head': head, 'leg.fr': front, 'leg.rr': hind, 'tail': tail}


def left(spot):
    return (-spot[0], spot[1], spot[2])


assemble(__file__, COLOURS, build, kind='herd', shadow=(0.3, 0.46, 0.08), copies={'leg.fl': 'leg.fr', 'leg.rl': 'leg.rr'},
         origins={'head': NECK, 'tail': TAIL, 'leg.fr': ELBOW, 'leg.fl': left(ELBOW), 'leg.rr': STIFLE, 'leg.rl': left(STIFLE)})
