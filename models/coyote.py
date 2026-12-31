# A coyote: a lean wild dog, high on thin tawny legs, with a narrow muzzle, tall ears set wide, a grizzled grey
# back over a buff belly, and a thick brush of a tail with a black tip that it carries low. Larger than life, like
# every animal here.
#   Blender -b --factory-startup -P models/coyote.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#a4917a', '#d9cab0', '#b08a63', '#2c2723', '#85766a', '#b7a07f']
FUR, PALE, TAWNY, DARK, SADDLE, FLANK = range(6)

NECK = (0, 0.42, 0.86)
TAIL = (0, -0.56, 0.86)
ELBOW = (0.105, 0.38, 0.6)
STIFLE = (0.11, -0.36, 0.64)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.64, 0.84, 0.05),
        at(-0.57, 0.83, 0.12, 0.14, 0.15),
        at(-0.4, 0.81, 0.165, 0.18, 0.2, n=2.2),
        at(-0.12, 0.81, 0.15, 0.17, 0.16),
        at(0.2, 0.78, 0.175, 0.21, 0.25, n=2.2),
        at(0.42, 0.81, 0.155, 0.19, 0.23),
        at(0.55, 0.82, 0.05),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 4, 6]),
        slot=lambda u, angle, p: SADDLE if angle < 44 else PALE if angle > 140 and u > 1.6 else FLANK if angle > 98 else FUR)

    head = Shape(coarse)
    head.tube([
        at(0.34, 0.85, 0.15, 0.18, 0.22),
        at(0.54, 1.02, 0.14, 0.145, 0.19),
        at(0.69, 1.15, 0.128, 0.11, 0.13),
        at(0.81, 1.15, 0.108, 0.092, 0.105),
        at(0.92, 1.1, 0.062, 0.056, 0.062),
        at(1.05, 1.07, 0.044, 0.04, 0.042),
    ], sides=8, start='cone', end=('dome', 0.03), far=(4, [0, 2, 3, 5]),
        slot=lambda u, angle, p: PALE if angle > 122 and u > 1.4 else TAWNY if u > 3.3 else SADDLE if angle < 40 and u < 1.6 else FUR)
    ear = Shape(coarse)
    ear.tube([at(0.68, 1.22, 0.07, 0.028, x=0.084), at(0.67, 1.33, 0.056, 0.022, x=0.112), at(0.665, 1.45, 0.007, 0.007, x=0.125)],
             sides=4, start='flat', end='point', far=(3, [0, 2]), slot=lambda u, angle, p: SADDLE if u > 1 else TAWNY)
    head.add(ear.mirror())
    if not coarse:
        head.add(Shape().ball((0.082, 0.86, 1.175), (0.012, 0.022, 0.018), sides=5, rings=2, slot=DARK).mirror())
        head.ball((0, 1.08, 1.087), (0.028, 0.02, 0.022), sides=5, rings=2, slot=DARK)

    # From far off a paw is no thicker than the leg over it.
    paw = 0.034 if coarse else 0.066
    front = Shape(coarse)
    x, y, top = ELBOW
    front.tube([
        at(y + 0.01, top + 0.14, 0.05, 0.1, 0.09, x=x * 0.8),
        at(y, top, 0.054, 0.072, 0.07, x=x),
        at(y, 0.34, 0.036, 0.04, 0.042, x=x),
        at(y, 0.12, 0.031, 0.033, 0.035, x=x),
        at(y + 0.01, 0.055, 0.037, 0.042, 0.037, x=x),
        at(y + 0.025, 0.0, 0.034 if coarse else 0.044, paw, 0.04, x=x),
    ], sides=6, slot=lambda u, angle, p: PALE if u > 4.4 else TAWNY if u > 0.6 else FUR, start=('cone', 0.05), end='flat', far=(3, [0, 2, 5]))
    hind = Shape(coarse)
    x, y, top = STIFLE
    hind.tube([
        at(y - 0.01, top + 0.16, 0.052, 0.12, 0.12, x=x * 0.8),
        at(y, top, 0.062, 0.1, 0.1, x=x),
        at(y - 0.08, 0.46, 0.044, 0.056, 0.056, x=x),
        at(y - 0.165, 0.32, 0.034, 0.037, 0.045, x=x),
        at(y - 0.145, 0.12, 0.031, 0.033, 0.035, x=x),
        at(y - 0.13, 0.055, 0.037, 0.042, 0.037, x=x),
        at(y - 0.115, 0.0, 0.034 if coarse else 0.044, paw, 0.04, x=x),
    ], sides=6, slot=lambda u, angle, p: PALE if u > 5.4 else TAWNY if u > 1.2 else FUR, start=('cone', 0.05), end='flat', far=(3, [0, 3, 6]))

    tail = Shape(coarse)
    tail.tube([
        at(-0.54, 0.86, 0.055), at(-0.66, 0.78, 0.07), at(-0.78, 0.63, 0.09), at(-0.87, 0.47, 0.09), at(-0.92, 0.35, 0.056), at(-0.94, 0.27, 0.012),
    ], sides=7, sub=2, start='cone', end='point', far=(4, [0, 2, 3, 5]),
        slot=lambda u, angle, p: DARK if u > 3.5 else SADDLE if angle < 70 else FLANK)
    return {'body': body, 'head': head, 'leg.fr': front, 'leg.rr': hind, 'tail': tail}


def left(spot):
    return (-spot[0], spot[1], spot[2])


assemble(__file__, COLOURS, build, kind='alone', shadow=(0.42, 0.64, 0.14), copies={'leg.fl': 'leg.fr', 'leg.rl': 'leg.rr'},
         origins={'head': NECK, 'tail': TAIL, 'leg.fr': ELBOW, 'leg.fl': left(ELBOW), 'leg.rr': STIFLE, 'leg.rl': left(STIFLE)})
