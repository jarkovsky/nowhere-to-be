# A lynx walking: a short deep body carried higher behind than in front on long legs with great round paws, a
# ruffed face, tufted ears and a stub of a tail with a black tip. Larger than life, like every animal here.
#   Blender -b --factory-startup -P models/lynx.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.north import BACK, CREAM, DARK, LYNX, SPOT, TAWNY, lynx_head

NECK = (0, 0.4, 0.72)
ELBOW = (0.105, 0.3, 0.56)
STIFLE = (0.11, -0.31, 0.62)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.53, 0.76, 0.05), at(-0.47, 0.75, 0.13, 0.14, 0.16), at(-0.29, 0.73, 0.17, 0.19, 0.2, n=2.2), at(0.0, 0.67, 0.165, 0.17, 0.21, n=2.2),
        at(0.24, 0.68, 0.165, 0.18, 0.23, n=2.2), at(0.42, 0.71, 0.12, 0.13, 0.17), at(0.5, 0.72, 0.05),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 4, 6]),
        slot=lambda u, angle, p: CREAM if angle > 140 else BACK if angle < 36 else TAWNY)
    tail = Shape(coarse)
    tail.tube([at(-0.46, 0.82, 0.06), at(-0.57, 0.83, 0.052), at(-0.65, 0.78, 0.048), at(-0.71, 0.72, 0.036)], sides=6, start='cone', end='dome',
              slot=lambda u, angle, p: DARK if u > 1.6 else TAWNY, far=(3, [0, 3]))
    body.add(tail)

    front = Shape(coarse)
    x, y, top = ELBOW
    front.tube([
        at(y + 0.01, top + 0.06, 0.07, 0.12, 0.11, x=x), at(y, 0.42, 0.06, 0.072, 0.07, x=x), at(y, 0.3, 0.05, 0.052, 0.054, x=x), at(y, 0.22, 0.047, 0.05, 0.048, x=x),
        at(y, 0.09, 0.046, 0.048, 0.048, x=x), at(y + 0.025, 0.045, 0.062, 0.078, 0.056, x=x), at(y + 0.035, 0.0, 0.062, 0.082, 0.054, x=x),
    ], sides=7, start=('cone', 0.05), end='flat', far=(3, [0, 6]), slot=lambda u, angle, p: CREAM if u > 3.6 else TAWNY)
    hind = Shape(coarse)
    x, y, top = STIFLE
    hind.tube([
        at(y - 0.01, top + 0.08, 0.075, 0.15, 0.15, x=x), at(y + 0.01, 0.5, 0.072, 0.115, 0.11, x=x), at(y - 0.05, 0.38, 0.056, 0.066, 0.07, x=x),
        at(y - 0.12, 0.28, 0.043, 0.045, 0.054, x=x), at(y - 0.115, 0.2, 0.042, 0.043, 0.047, x=x), at(y - 0.09, 0.09, 0.045, 0.046, 0.046, x=x),
        at(y - 0.06, 0.045, 0.06, 0.082, 0.056, x=x), at(y - 0.05, 0.0, 0.06, 0.086, 0.054, x=x),
    ], sides=7, start=('cone', 0.05), end='flat', far=(3, [0, 3, 7]), slot=lambda u, angle, p: CREAM if u > 4.6 else TAWNY)
    if not coarse:
        # A few dark marks on the thigh and the flank, laid on the coat: no more than can be told from the seat.
        for spot, side, size in (((0.178, -0.31, 0.7), hind, 1), ((0.174, -0.23, 0.6), hind, 0.9), ((0.172, -0.4, 0.6), hind, 0.8), ((0.158, 0.3, 0.6), front, 0.8)):
            side.ball(spot, (0.012, 0.03 * size, 0.024 * size), sides=5, rings=3, slot=SPOT)
    return {'body': body, 'head': lynx_head(coarse, 0.66, 0.86), 'leg.fr': front, 'leg.rr': hind}


def left(spot):
    return (-spot[0], spot[1], spot[2])


def mirrored(coarse):
    """The left legs are the right ones in a mirror, so that the marks are on the outside of both."""
    shapes = build(coarse)
    for one in ('leg.f', 'leg.r'):
        shapes[one + 'l'] = Shape(coarse).add(shapes[one + 'r']).mirror_only()
    return shapes


assemble(__file__, LYNX, mirrored, kind='alone', shadow=(0.34, 0.6, 0.14),
         origins={'head': NECK, 'leg.fr': ELBOW, 'leg.fl': left(ELBOW), 'leg.rr': STIFLE, 'leg.rl': left(STIFLE)})
