# A desert bighorn ram: a wild sheep of the canyon walls, lean and long in the leg, in a short grey-brown coat with
# a white rump, belly and muzzle, and a pair of ridged horns as heavy as the rest of its head, that sweep up, back
# and out, down past its cheeks and forward again. A ewe or a lamb is the same without its `horns`. Larger than
# life, like every animal here (1.25 m at the shoulder).
#   Blender -b --factory-startup -P models/bighorn.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.wild import details, joints, legs

COLOURS = ['#a48a74', '#efe6d6', '#86705e', '#2f2822', '#b39a76', '#a3885f', '#8f7764']
FUR, WHITE, SHANK, BLACK, HORN, RIDGE, SPINE = range(7)

NECK = (0, 0.46, 1.06)
ELBOW = (0.13, 0.38, 0.72)
STIFLE = (0.135, -0.38, 0.75)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.68, 1.06, 0.05),
        at(-0.61, 1.04, 0.16, 0.18, 0.18),
        at(-0.41, 1.0, 0.22, 0.24, 0.24, n=2.2),
        at(-0.06, 0.975, 0.235, 0.225, 0.255, n=2.1),
        at(0.26, 0.98, 0.24, 0.285, 0.335, n=2.1),
        at(0.47, 1.02, 0.19, 0.24, 0.32),
        at(0.59, 1.04, 0.1, 0.13, 0.15),
        at(0.64, 1.04, 0.05),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 5, 7]),
        slot=lambda u, angle, p: WHITE if angle > 144 and 1.3 < u < 4.4 else SPINE if angle < 26 and u > 1.2 else FUR)
    body.patch(lambda p: p.y < -0.5 - 0.9 * (p.z - 1.03) ** 2 - 0.35 * abs(p.x), WHITE)

    head = Shape(coarse)
    head.tube([
        at(0.4, 1.04, 0.155, 0.2, 0.25),
        at(0.55, 1.2, 0.125, 0.14, 0.2),
        at(0.65, 1.37, 0.105, 0.105, 0.14),
        at(0.76, 1.44, 0.115, 0.095, 0.125),
        at(0.93, 1.375, 0.086, 0.068, 0.09),
        at(1.07, 1.3, 0.066, 0.056, 0.062),
    ], sides=8, start='cone', end=('dome', 0.035), far=(4, [0, 2, 3, 5]),
        slot=lambda u, angle, p: WHITE if u > 4.72 or (angle > 128 and u > 3.8) else FUR)
    if not coarse:
        head.add(details(((0.1, 0.69, 1.42), 0.17), (0.098, 0.84, 1.445), (0, 1.108, 1.315), (FUR, BLACK)))

    horns = Shape(coarse)
    curl = []
    # Round a middle just behind the eye, seen from the side: the turn, how far out from it, how far off to
    # the side, and how thick.
    for turn, reach, out, thick in ((58, 0.13, 0.06, 0.085), (92, 0.205, 0.1, 0.1), (134, 0.25, 0.175, 0.095), (178, 0.258, 0.25, 0.08),
                                    (220, 0.245, 0.3, 0.062), (258, 0.222, 0.325, 0.043), (292, 0.205, 0.335, 0.026), (316, 0.2, 0.345, 0.01)):
        a = math.radians(turn)
        curl.append(at(0.68 + reach * math.cos(a), 1.4 + reach * math.sin(a), thick * 0.82, thick, x=out))
    horns.tube(curl, sides=6, sub=3, start='flat', end='point', far=(4, [0, 1, 3, 5, 7]),
               slot=lambda u, angle, p: RIDGE if int(u * 3) % 2 else HORN)
    horns.mirror()

    fore, hind = legs(coarse, ELBOW, STIFLE, 0.9, (FUR, SHANK, SHANK, BLACK))
    if not coarse:
        body.tube([at(-0.62, 1.15, 0.03, 0.026), at(-0.69, 1.11, 0.03, 0.026), at(-0.715, 1.02, 0.008)], sides=4, start='cone', end='point', slot=SPINE)
    return {'body': body, 'head': head, 'horns': horns, 'leg.fr': fore, 'leg.rr': hind}


assemble(__file__, COLOURS, build, shadow=(0.5, 0.76, 0.14), parents={'horns': 'head'}, **joints(NECK, ELBOW, STIFLE, horns=NECK))
