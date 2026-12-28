# A chamois in its winter coat: slight and dark brown, on long thin legs, its neck held upright, a white face
# with a dark stripe through each eye, a white throat and rump, and two short black horns that stand straight up and
# hook back at the tips. Larger than life, like every animal here (1.05 m at the shoulder).
#   Blender -b --factory-startup -P models/chamois.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.wild import details, joints, legs

COLOURS = ['#7d6350', '#f2ead9', '#594638', '#2c2520', '#92765f']
FUR, WHITE, DARK, BLACK, BACK = range(5)

NECK = (0, 0.4, 0.88)
ELBOW = (0.105, 0.34, 0.6)
STIFLE = (0.11, -0.34, 0.63)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.58, 0.88, 0.04),
        at(-0.52, 0.87, 0.12, 0.13, 0.15),
        at(-0.34, 0.84, 0.175, 0.2, 0.2, n=2.2),
        at(-0.02, 0.81, 0.19, 0.2, 0.225, n=2.1),
        at(0.26, 0.82, 0.185, 0.215, 0.27, n=2.1),
        at(0.42, 0.85, 0.15, 0.2, 0.27),
        at(0.53, 0.87, 0.08, 0.1, 0.12),
        at(0.57, 0.87, 0.04),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 4, 5, 7]),
        slot=lambda u, angle, p: WHITE if u < 1 and angle > 60 else BACK if angle > 130 and 1.4 < u < 4.4 else FUR)

    head = Shape(coarse)
    head.tube([
        at(0.36, 0.88, 0.125, 0.16, 0.19),
        at(0.48, 1.06, 0.092, 0.11, 0.13),
        at(0.56, 1.24, 0.082, 0.085, 0.1),
        at(0.65, 1.31, 0.086, 0.075, 0.09),
        at(0.79, 1.26, 0.06, 0.052, 0.062),
        at(0.89, 1.21, 0.045, 0.038, 0.042),
    ], sides=8, start='cone', end=('dome', 0.025), far=(4, [0, 2, 3, 5]),
        slot=lambda u, angle, p: (DARK if 60 < angle < 100 and u < 4.6 else WHITE) if u > 2.4 else WHITE if angle > 120 and u > 0.9 else FUR)
    if not coarse:
        head.add(details(((0.07, 0.59, 1.34), 0.17), (0.073, 0.7, 1.325), (0, 0.915, 1.215), (FUR, BLACK)))
    horns = Shape(coarse)
    horns.tube([at(0.65, 1.36, 0.02, x=0.04), at(0.665, 1.5, 0.018, x=0.048), at(0.65, 1.62, 0.015, x=0.056), at(0.6, 1.66, 0.012, x=0.06), at(0.56, 1.61, 0.004, x=0.06)],
               sides=5, start='flat', end='point', slot=BLACK, far=(3, [0, 2, 4]))
    horns.mirror()

    fore, hind = legs(coarse, ELBOW, STIFLE, 0.92, (FUR, DARK, DARK, BLACK))
    if not coarse:
        body.tube([at(-0.53, 0.97, 0.03, 0.025), at(-0.6, 0.93, 0.03, 0.025), at(-0.62, 0.84, 0.006)], sides=4, start='cone', end='point', slot=BLACK)
    return {'body': body, 'head': head, 'horns': horns, 'leg.fr': fore, 'leg.rr': hind}


assemble(__file__, COLOURS, build, shadow=(0.4, 0.62, 0.1), parents={'horns': 'head'}, **joints(NECK, ELBOW, STIFLE, horns=NECK))
