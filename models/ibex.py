# An ibex: a stocky wild goat of the high rocks, grey-brown with dark legs and a paler belly, a thick neck, a
# scrap of a beard, and long ridged horns that sweep up and back over its shoulders. A kid is the same without
# its `horns`. Larger than life, like every animal here (1.25 m at the shoulder).
#   Blender -b --factory-startup -P models/ibex.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.wild import details, joints, legs

COLOURS = ['#ab967e', '#cfc1a9', '#8a7868', '#2e2721', '#a99779', '#85755d', '#b8977a']
FUR, PALE, DARK, BLACK, HORN, RIDGE, RUMP = range(7)

NECK = (0, 0.5, 1.02)
ELBOW = (0.145, 0.42, 0.66)
STIFLE = (0.15, -0.42, 0.7)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.72, 1.0, 0.05),
        at(-0.65, 0.98, 0.17, 0.19, 0.2),
        at(-0.42, 0.95, 0.24, 0.26, 0.27, n=2.2),
        at(-0.04, 0.92, 0.27, 0.27, 0.31, n=2.1),
        at(0.32, 0.93, 0.26, 0.31, 0.36, n=2.1),
        at(0.54, 0.98, 0.22, 0.28, 0.36),
        at(0.66, 1.0, 0.12, 0.16, 0.18),
        at(0.72, 1.0, 0.05),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 4, 5, 7]),
        slot=lambda u, angle, p: PALE if angle > 140 and 1.4 < u < 4.4 else DARK if angle > 124 and u > 1.2 else RUMP if u < 1.4 else FUR)

    head = Shape(coarse)
    head.tube([
        at(0.44, 1.02, 0.19, 0.24, 0.28),
        at(0.62, 1.2, 0.15, 0.17, 0.22),
        at(0.74, 1.38, 0.115, 0.115, 0.14),
        at(0.85, 1.43, 0.112, 0.095, 0.115),
        at(1.01, 1.37, 0.08, 0.068, 0.082),
        at(1.13, 1.31, 0.062, 0.052, 0.058),
    ], sides=8, start='cone', end=('dome', 0.03), far=(4, [0, 2, 3, 5]),
        slot=lambda u, angle, p: DARK if u > 4.2 else FUR)
    if not coarse:
        head.add(details(((0.095, 0.77, 1.46), 0.2), (0.093, 0.91, 1.45), (0, 1.165, 1.315), (FUR, BLACK)))
        head.tube([at(1.0, 1.31, 0.03), at(0.98, 1.2, 0.034), at(0.95, 1.1, 0.008)], sides=4, start='cone', end='point', slot=DARK)

    horns = Shape(coarse)
    horns.tube([
        at(0.84, 1.5, 0.046, 0.06, x=0.05), at(0.82, 1.74, 0.044, 0.058, x=0.075), at(0.71, 1.97, 0.04, 0.054, x=0.115),
        at(0.5, 2.13, 0.034, 0.046, x=0.16), at(0.26, 2.17, 0.026, 0.036, x=0.2), at(0.06, 2.1, 0.008, x=0.225),
    ], sides=5, sub=3, start='flat', end='point', far=(3, [0, 2, 5]), slot=lambda u, angle, p: RIDGE if int(u * 3) % 2 else HORN)
    horns.mirror()

    fore, hind = legs(coarse, ELBOW, STIFLE, 1.12, (FUR, DARK, DARK, BLACK))
    if not coarse:
        body.tube([at(-0.66, 1.12, 0.04, 0.032), at(-0.76, 1.13, 0.04, 0.032), at(-0.84, 1.06, 0.008)], sides=4, start='cone', end='point', slot=DARK)
    return {'body': body, 'head': head, 'horns': horns, 'leg.fr': fore, 'leg.rr': hind}


assemble(__file__, COLOURS, build, shadow=(0.45, 0.7, 0.12), parents={'horns': 'head'}, **joints(NECK, ELBOW, STIFLE, horns=NECK))
