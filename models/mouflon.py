# A mouflon ram: a wild sheep with a short chestnut coat, a pale saddle on each flank, a white muzzle, belly and
# stockings, a dark ruff down its throat, and heavy horns that curl back, down and round again beside its
# cheeks. A lamb is the same without its `horns`. Larger than life, like every animal here (1.15 m at the shoulder).
#   Blender -b --factory-startup -P models/mouflon.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import math

from kit.animal import assemble
from kit.forms import Shape, at
from kit.wild import details, joints, legs

COLOURS = ['#866650', '#ece2cf', '#5f4a3d', '#33291f', '#b39c74', '#8f7a57', '#c9b59a']
FUR, WHITE, RUFF, BLACK, HORN, RIDGE, SADDLE = range(7)

NECK = (0, 0.46, 0.98)
ELBOW = (0.125, 0.36, 0.62)
STIFLE = (0.13, -0.36, 0.65)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.64, 0.97, 0.05),
        at(-0.57, 0.95, 0.15, 0.17, 0.18),
        at(-0.38, 0.91, 0.215, 0.24, 0.24, n=2.2),
        at(-0.04, 0.88, 0.245, 0.25, 0.28, n=2.1),
        at(0.26, 0.89, 0.235, 0.27, 0.33, n=2.1),
        at(0.46, 0.93, 0.19, 0.24, 0.33),
        at(0.58, 0.95, 0.1, 0.13, 0.15),
        at(0.63, 0.95, 0.05),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 5, 7]),
        slot=lambda u, angle, p: WHITE if angle > 140 and 1.4 < u < 4.6 or u < 0.5 else FUR)
    body.recolour(lambda p, slot: RUFF if slot == FUR and p.y > 0.05 and p.z < 0.78 else None)
    body.patch(lambda p: ((p.y + 0.12 + (p.z - 0.95) * 0.3) / 0.19) ** 2 + ((p.z - 0.98) / 0.17) ** 2 < 1 and abs(p.x) > 0.1, SADDLE)

    head = Shape(coarse)
    head.tube([
        at(0.4, 0.96, 0.15, 0.2, 0.25),
        at(0.56, 1.1, 0.125, 0.15, 0.23),
        at(0.68, 1.25, 0.1, 0.1, 0.15),
        at(0.78, 1.3, 0.102, 0.088, 0.11),
        at(0.93, 1.24, 0.075, 0.064, 0.078),
        at(1.04, 1.18, 0.058, 0.05, 0.054),
    ], sides=8, start='cone', end=('dome', 0.03), far=(4, [0, 2, 3, 5]),
        slot=lambda u, angle, p: WHITE if u > 4 else RUFF if angle > 100 and u < 2.6 else FUR)
    if not coarse:
        head.add(details(((0.085, 0.7, 1.33), 0.2), (0.084, 0.84, 1.315), (0, 1.075, 1.185), (FUR, BLACK)))

    horns = Shape(coarse)
    round_ = []
    for turn, reach, out, thick in ((68, 0.15, 0.05, 0.05), (112, 0.185, 0.115, 0.058), (160, 0.2, 0.18, 0.054), (208, 0.2, 0.215, 0.047),
                                    (256, 0.195, 0.225, 0.038), (304, 0.185, 0.215, 0.026), (348, 0.17, 0.19, 0.008)):
        a = math.radians(turn)
        round_.append(at(0.7 + reach * math.cos(a), 1.24 + reach * math.sin(a), thick, x=out))
    horns.tube(round_, sides=6, sub=2, start='flat', end='point', far=(3, [0, 2, 4, 6]),
               slot=lambda u, angle, p: RIDGE if int(u * 2) % 2 else HORN)
    horns.mirror()

    fore, hind = legs(coarse, ELBOW, STIFLE, 1.0, (FUR, FUR, WHITE, BLACK))
    if not coarse:
        body.tube([at(-0.58, 1.06, 0.035, 0.03), at(-0.66, 1.02, 0.036, 0.03), at(-0.69, 0.92, 0.008)], sides=4, start='cone', end='point', slot=RUFF)
    return {'body': body, 'head': head, 'horns': horns, 'leg.fr': fore, 'leg.rr': hind}


assemble(__file__, COLOURS, build, shadow=(0.42, 0.66, 0.14), parents={'horns': 'head'}, **joints(NECK, ELBOW, STIFLE, horns=NECK))
