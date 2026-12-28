# A polar bear: longer than the brown bear and higher at the rump than at the shoulder, with no hump, a long neck
# that narrows to a long flat head, small round ears, thick legs with hair down to the paws and a warm white coat that
# shows against the snow. Its cubs are the same bear, smaller. Larger than life, like every animal here.
#   Blender -b --factory-startup -P models/polarbear.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#f8efd9', '#fdf8ea', '#efe3c8', '#f3e8d0', '#26282c', '#cdbd9c']
FUR, BACK, LEG, MUZZLE, BLACK, PAW = range(6)

NECK = (0, 0.94, 1.42)
ELBOW = (0.36, 0.7, 0.94)
STIFLE = (0.38, -0.8, 0.96)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-1.44, 1.26, 0.16),
        at(-1.3, 1.3, 0.42, 0.44, 0.46),
        at(-0.9, 1.34, 0.6, 0.66, 0.62, n=2.1),
        at(-0.25, 1.31, 0.62, 0.62, 0.68, n=2.1),
        at(0.36, 1.31, 0.56, 0.58, 0.64, n=2.1),
        at(0.74, 1.36, 0.48, 0.54, 0.57),
        at(1.06, 1.42, 0.36, 0.42, 0.44),
        at(1.22, 1.44, 0.14),
    ], sides=12, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 1, 3, 5, 7]),
        slot=lambda u, angle, p: BACK if angle < 52 else LEG if angle > 140 else FUR)
    if not coarse:
        body.ball((0, -1.43, 1.42), (0.08, 0.08, 0.1), sides=6, rings=4, slot=FUR)

    head = Shape(coarse)
    head.tube([
        at(0.78, 1.42, 0.42, 0.46, 0.5),
        at(1.18, 1.55, 0.32, 0.32, 0.36),
        at(1.52, 1.68, 0.265, 0.24, 0.29),
        at(1.76, 1.74, 0.265, 0.21, 0.255),
        at(1.96, 1.7, 0.2, 0.15, 0.2),
        at(2.14, 1.65, 0.155, 0.118, 0.155),
        at(2.29, 1.62, 0.13, 0.102, 0.122),
    ], sides=10, sub=2, start='cone', end=('dome', 0.05), far=(4, [0, 2, 3, 6]),
        slot=lambda u, angle, p: MUZZLE if u > 4 else BACK if angle < 60 else FUR)
    ear = Shape(coarse)
    ear.ball((0.205, 1.67, 1.955), (0.085, 0.042, 0.095), sides=7, rings=4, slot=MUZZLE)
    if not coarse:
        head.add(ear.mirror())
        head.ball((0, 2.34, 1.665), (0.072, 0.04, 0.054), sides=7, rings=3, slot=BLACK)
        head.add(Shape().ball((0.158, 1.945, 1.785), (0.026, 0.03, 0.03), sides=5, rings=3, slot=BLACK).mirror())

    front = Shape(coarse)
    x, y, top = ELBOW
    front.tube([
        at(y + 0.02, top + 0.34, 0.14, 0.22, 0.2, x=x * 0.7), at(y + 0.01, top, 0.2, 0.235, 0.225, x=x * 0.94),
        at(y + 0.01, 0.72, 0.19, 0.212, 0.208, x=x * 0.98), at(y, 0.5, 0.18, 0.195, 0.19, x=x), at(y, 0.2, 0.175, 0.19, 0.18, x=x),
        at(y + 0.06, 0.09, 0.2, 0.27, 0.18, x=x), at(y + 0.08, 0.0, 0.2, 0.3, 0.18, x=x),
    ], sides=8, slot=lambda u, angle, p: PAW if u > 5 else LEG if u > 2.6 else FUR, start=('cone', 0.16), end='flat', far=(3, [1, 6]))
    hind = Shape(coarse)
    x, y, top = STIFLE
    hind.tube([
        at(y, top + 0.28, 0.2, 0.36, 0.33, x=x * 0.76), at(y - 0.01, 0.78, 0.225, 0.265, 0.27, x=x), at(y - 0.06, 0.56, 0.19, 0.2, 0.215, x=x),
        at(y - 0.11, 0.38, 0.165, 0.17, 0.185, x=x), at(y - 0.09, 0.19, 0.165, 0.175, 0.175, x=x), at(y - 0.02, 0.09, 0.19, 0.27, 0.18, x=x),
        at(y, 0.0, 0.19, 0.31, 0.18, x=x),
    ], sides=8, slot=lambda u, angle, p: PAW if u > 5 else LEG if u > 1.6 else FUR, start=('cone', 0.18), end='flat', far=(3, [0, 3, 6]))
    return {'body': body, 'head': head, 'leg.fr': front, 'leg.rr': hind}


def left(spot):
    return (-spot[0], spot[1], spot[2])


assemble(__file__, COLOURS, build, kind='alone', shadow=(0.6, 1.0, 0.08), copies={'leg.fl': 'leg.fr', 'leg.rl': 'leg.rr'},
         origins={'head': NECK, 'leg.fr': ELBOW, 'leg.fl': left(ELBOW), 'leg.rr': STIFLE, 'leg.rl': left(STIFLE)})
