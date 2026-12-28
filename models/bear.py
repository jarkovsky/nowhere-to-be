# A brown bear: a great round body with a hump of muscle over the shoulders and a heavy rump, thick legs on
# broad flat feet, and a wide head with a dished face, small round ears and a pale muzzle. Its cubs are the same
# bear, smaller. Larger than life, like every animal here (2.1 m at the hump).
#   Blender -b --factory-startup -P models/bear.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#a57d54', '#b99262', '#8f6a48', '#bd9c70', '#2a211b', '#5f4632']
FUR, HONEY, LEG, MUZZLE, BLACK, PAW = range(6)

NECK = (0, 0.88, 1.46)
ELBOW = (0.34, 0.66, 1.0)
STIFLE = (0.35, -0.74, 1.0)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-1.32, 1.24, 0.16),
        at(-1.2, 1.24, 0.38, 0.4, 0.42),
        at(-0.84, 1.26, 0.55, 0.6, 0.58, n=2.1),
        at(-0.25, 1.25, 0.58, 0.56, 0.64, n=2.1),
        at(0.3, 1.3, 0.53, 0.63, 0.61, n=2.1),
        at(0.62, 1.36, 0.47, 0.76, 0.54),
        at(0.92, 1.4, 0.38, 0.56, 0.46),
        at(1.1, 1.42, 0.14),
    ], sides=12, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 1, 3, 5, 7]),
        slot=lambda u, angle, p: HONEY if angle < 34 and u > 1.4 else FUR)
    if not coarse:
        body.ball((0, -1.31, 1.42), (0.075, 0.07, 0.1), sides=6, rings=4, slot=FUR)

    head = Shape(coarse)
    head.tube([
        at(0.66, 1.4, 0.4, 0.54, 0.5),
        at(1.02, 1.5, 0.35, 0.4, 0.38),
        at(1.3, 1.6, 0.325, 0.3, 0.32),
        at(1.5, 1.6, 0.27, 0.22, 0.27),
        at(1.63, 1.54, 0.19, 0.14, 0.2),
        at(1.78, 1.49, 0.148, 0.115, 0.155),
        at(1.9, 1.47, 0.13, 0.1, 0.125),
    ], sides=10, sub=2, start='cone', end=('dome', 0.05), far=(4, [0, 2, 4, 6]),
        slot=lambda u, angle, p: MUZZLE if u > 3.9 else HONEY if angle < 100 else FUR)
    ear = Shape(coarse)
    ear.ball((0.25, 1.26, 1.9), (0.105, 0.05, 0.115), sides=8, rings=4, slot=FUR)
    head.add(ear.mirror())
    if not coarse:
        head.ball((0, 1.945, 1.52), (0.062, 0.036, 0.046), sides=7, rings=3, slot=BLACK)
        head.add(Shape().ball((0.158, 1.6, 1.665), (0.024, 0.026, 0.026), sides=5, rings=3, slot=BLACK).mirror())

    front = Shape(coarse)
    x, y, top = ELBOW
    front.tube([
        at(y + 0.04, top + 0.46, 0.13, 0.26, 0.24, x=x * 0.72),
        at(y + 0.02, top + 0.04, 0.2, 0.27, 0.25, x=x),
        at(y + 0.01, 0.78, 0.19, 0.21, 0.21, x=x),
        at(y, 0.56, 0.165, 0.175, 0.175, x=x),
        at(y, 0.42, 0.155, 0.165, 0.16, x=x),
        at(y, 0.18, 0.15, 0.165, 0.15, x=x),
        at(y + 0.06, 0.08, 0.17, 0.23, 0.15, x=x),
        at(y + 0.08, 0.0, 0.175, 0.26, 0.15, x=x),
    ], sides=8, slot=lambda u, angle, p: PAW if u > 5.3 else LEG if u > 2.6 else FUR, start=('cone', 0.1), end='flat', far=(3, [1, 7]))
    hind = Shape(coarse)
    x, y, top = STIFLE
    hind.tube([
        at(y - 0.02, top + 0.36, 0.16, 0.34, 0.34, x=x * 0.78),
        at(y + 0.01, 0.8, 0.215, 0.28, 0.27, x=x),
        at(y - 0.05, 0.56, 0.17, 0.195, 0.195, x=x),
        at(y - 0.11, 0.4, 0.145, 0.15, 0.165, x=x),
        at(y - 0.09, 0.18, 0.14, 0.15, 0.15, x=x),
        at(y - 0.02, 0.08, 0.165, 0.24, 0.16, x=x),
        at(y, 0.0, 0.17, 0.28, 0.16, x=x),
    ], sides=8, slot=lambda u, angle, p: PAW if u > 4.3 else LEG if u > 1.6 else FUR, start=('cone', 0.1), end='flat', far=(3, [0, 3, 6]))
    return {'body': body, 'head': head, 'leg.fr': front, 'leg.rr': hind}


def left(spot):
    return (-spot[0], spot[1], spot[2])


assemble(__file__, COLOURS, build, kind='alone', shadow=(0.62, 1.05, 0.12),
         copies={'leg.fl': 'leg.fr', 'leg.rl': 'leg.rr'},
         origins={'head': NECK, 'leg.fr': ELBOW, 'leg.fl': left(ELBOW), 'leg.rr': STIFLE, 'leg.rl': left(STIFLE)})
