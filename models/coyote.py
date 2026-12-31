# A coyote: a lean wild dog as high as it is long, narrow and deep in the chest and drawn up at the loins, on long
# rusty legs, the hind ones bent back at the hock. A ruff at the neck, a long thin muzzle, broad ears that stand up
# straight with pale insides, a grizzled saddle over a grey-buff coat, and a thick brush of a tail that it carries
# low, dark at the tip. Larger than life, like every animal here.
#   Blender -b --factory-startup -P models/coyote.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#a8947a', '#e2d6be', '#ae7a52', '#2a2521', '#75695d', '#bda27c', '#c9a27d']
FUR, PALE, RUSTY, DARK, SADDLE, FLANK, INNER = range(7)

NECK = (0, 0.36, 0.87)
TAIL = (0, -0.5, 0.88)
ELBOW = (0.092, 0.31, 0.64)
STIFLE = (0.096, -0.36, 0.74)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.56, 0.87, 0.04),
        at(-0.51, 0.855, 0.1, 0.11, 0.15),
        at(-0.37, 0.84, 0.135, 0.145, 0.19, n=2.2),
        at(-0.15, 0.845, 0.115, 0.125, 0.13),
        at(0.05, 0.83, 0.138, 0.15, 0.22, n=2.1),
        at(0.25, 0.81, 0.152, 0.195, 0.285, n=2.1),
        at(0.4, 0.825, 0.138, 0.18, 0.25),
        at(0.52, 0.85, 0.088, 0.1, 0.15),
        at(0.57, 0.86, 0.03),
    ], sides=12, sub=2, way=(0, 1, 0), start='point', end='point', far=(4, [0, 2, 3, 5, 8]), slot=FUR)
    # The grizzled saddle, broadest behind the shoulders, buff flanks, and the pale of its belly and chest.
    body.patch(lambda p: p.z < 0.86 - 0.5 * max(0, abs(p.y + 0.02) - 0.1), FLANK)
    body.patch(lambda p: p.z > 0.9 + 0.16 * abs(p.y - 0.1) ** 1.3 and p.y > -0.5, SADDLE)
    body.patch(lambda p: p.z < 0.7 - 0.24 * max(0, p.y - 0.02) + 1.6 * max(0, p.y - 0.36) and p.y > -0.3, PALE)

    head = Shape(coarse)
    # The neck, thick in its ruff, and then the skull and the long narrow muzzle.
    head.tube([
        at(0.24, 0.83, 0.125, 0.16, 0.19),
        at(0.4, 0.95, 0.15, 0.155, 0.215),
        at(0.52, 1.07, 0.145, 0.13, 0.19),
        at(0.62, 1.16, 0.138, 0.1, 0.145),
        at(0.72, 1.172, 0.112, 0.083, 0.105),
        at(0.8, 1.135, 0.072, 0.058, 0.068),
        at(0.9, 1.103, 0.05, 0.042, 0.049),
        at(0.99, 1.083, 0.039, 0.034, 0.037),
    ], sides=10, start='cone', end=('dome', 0.024), far=(4, [0, 2, 4, 7]),
        slot=lambda u, angle, p: PALE if angle > (124 if u < 3 else 98) else RUSTY if u > 4 or (u > 2.6 and angle > 40) else SADDLE if angle < 50 else FUR)
    # An ear is a broad leaf that stands up over the side of the head, hollow and pale in front, rusty behind.
    ear = Shape(coarse)
    ear.tube([at(0.622, 1.2, 0.064, 0.05, x=0.08), at(0.614, 1.29, 0.072, 0.054, x=0.104), at(0.606, 1.38, 0.05, 0.038, x=0.126),
              at(0.6, 1.475, 0.006, 0.006, x=0.142)],
             sides=6, start='flat', end='point', side=(0.85, -0.53, 0), far=(3, [0, 3]), slot=lambda u, angle, p: INNER if angle > 118 and u < 2.6 else DARK if u > 2.6 else RUSTY)
    if not coarse:
        # Its hollow: the front of the leaf is pressed in between its edges.
        for point in ear.points:
            if point.y > 0.625 and point.z < 1.4 and abs(point.x - 0.1) < 0.05:
                point.y -= 0.03
    head.add(ear.mirror())
    if not coarse:
        head.add(Shape().ball((0.08, 0.758, 1.187), (0.013, 0.022, 0.016), sides=6, rings=3, slot=DARK, tilt=-20).mirror())
        head.ball((0, 1.008, 1.097), (0.027, 0.022, 0.022), sides=6, rings=3, slot=DARK)

    # From far off a paw is no thicker than the leg over it.
    paw = 0.03 if coarse else 0.064
    front = Shape(coarse)
    x, y, top = ELBOW
    front.tube([
        at(y + 0.02, top + 0.16, 0.056, 0.11, 0.13, x=x * 0.86),
        at(y + 0.0, top, 0.056, 0.074, 0.09, x=x),
        at(y - 0.012, 0.5, 0.041, 0.047, 0.052, x=x),
        at(y - 0.005, 0.29, 0.033, 0.035, 0.035, x=x),
        at(y, 0.13, 0.028, 0.029, 0.031, x=x),
        at(y + 0.012, 0.05, 0.036, 0.04, 0.037, x=x),
        at(y + 0.03, 0.0, 0.03 if coarse else 0.042, paw, 0.037, x=x),
    ], sides=7, slot=lambda u, angle, p: PALE if p.x < x - 0.016 and 1 < u < 4 else RUSTY if u > 1 or coarse else FUR, start=('cone', 0.05), end='flat',
        far=(3, [1, 6]))
    hind = Shape(coarse)
    x, y, top = STIFLE
    hind.tube([
        at(y - 0.0, top + 0.14, 0.056, 0.13, 0.13, x=x * 0.84),
        at(y + 0.015, top, 0.072, 0.145, 0.14, x=x),
        at(y + 0.04, 0.6, 0.058, 0.095, 0.115, x=x),
        at(y - 0.03, 0.46, 0.041, 0.05, 0.064, x=x),
        at(y - 0.13, 0.32, 0.031, 0.033, 0.045, x=x),
        at(y - 0.112, 0.16, 0.027, 0.028, 0.031, x=x),
        at(y - 0.1, 0.05, 0.035, 0.04, 0.037, x=x),
        at(y - 0.082, 0.0, 0.03 if coarse else 0.042, paw, 0.037, x=x),
    ], sides=7, slot=lambda u, angle, p: PALE if p.x < x - 0.016 and 1 < u < 5 and not coarse else RUSTY if u > (1 if coarse else 2) else FUR, start=('cone', 0.05), end='flat',
        far=(3, [1, 4, 7]))

    tail = Shape(coarse)
    tail.tube([
        at(-0.48, 0.89, 0.05), at(-0.59, 0.82, 0.065), at(-0.68, 0.68, 0.098), at(-0.735, 0.52, 0.108), at(-0.765, 0.385, 0.08), at(-0.775, 0.26, 0.012),
    ], sides=8, sub=2, start='cone', end='point', far=(3, [0, 2, 3, 5]),
        slot=lambda u, angle, p: DARK if u > 3.6 or (angle > 140 and 1 < u < 1.6) else SADDLE if angle > 118 else FUR if angle > 60 else FLANK)
    return {'body': body, 'head': head, 'leg.fr': front, 'leg.rr': hind, 'tail': tail}


def left(spot):
    return (-spot[0], spot[1], spot[2])


assemble(__file__, COLOURS, build, kind='alone', shadow=(0.42, 0.64, 0.14), copies={'leg.fl': 'leg.fr', 'leg.rl': 'leg.rr'},
         origins={'head': NECK, 'tail': TAIL, 'leg.fr': ELBOW, 'leg.fl': left(ELBOW), 'leg.rr': STIFLE, 'leg.rl': left(STIFLE)})
