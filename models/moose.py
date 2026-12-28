# A bull moose: very tall, high in the shoulder and falling away to the rump, on long pale legs; a short thick
# neck, a long face with a heavy overhanging nose, a bell of skin at the throat, and broad flat antlers held out
# like open hands. Larger than life, like every animal here (2.7 m at the shoulder).
#   Blender -b --factory-startup -P models/moose.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#826550', '#95785b', '#c4b49c', '#705645', '#a0856f', '#d0bb90', '#2b2420', '#5a4a3c']
FUR, HUMP, PALE, FACE, NOSE, ANTLER, BLACK, HOOF = range(8)

NECK = (0, 0.92, 2.16)
ELBOW = (0.27, 0.68, 1.5)
STIFLE = (0.28, -0.82, 1.52)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-1.22, 1.9, 0.1),
        at(-1.12, 1.86, 0.28, 0.3, 0.34),
        at(-0.82, 1.84, 0.42, 0.44, 0.44, n=2.2),
        at(-0.25, 1.84, 0.45, 0.5, 0.48, n=2.2),
        at(0.32, 1.88, 0.44, 0.66, 0.52, n=2.1),
        at(0.72, 1.94, 0.38, 0.72, 0.56, n=2.1),
        at(1.0, 2.02, 0.29, 0.52, 0.5),
        at(1.18, 2.04, 0.12),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(4, [0, 2, 5, 7]),
        slot=lambda u, angle, p: HUMP if angle < 48 and u > 1 else FUR)

    head = Shape(coarse)
    head.tube([
        at(0.72, 2.1, 0.3, 0.44, 0.44),
        at(1.06, 2.22, 0.25, 0.34, 0.38),
        at(1.34, 2.28, 0.21, 0.22, 0.31),
        at(1.56, 2.2, 0.185, 0.18, 0.24),
        at(1.86, 1.95, 0.155, 0.15, 0.185),
        at(2.1, 1.74, 0.175, 0.18, 0.175),
        at(2.26, 1.56, 0.15, 0.15, 0.13),
    ], sides=8, sub=2, start='cone', end=('dome', 0.08), far=(4, [0, 2, 4, 6]),
        slot=lambda u, angle, p: NOSE if u > 4.6 else FACE if u > 2 else FUR)
    if not coarse:
        head.tube([at(1.42, 2.08, 0.07, 0.13), at(1.46, 1.84, 0.09, 0.15), at(1.47, 1.6, 0.07, 0.1), at(1.48, 1.42, 0.02)],
                  sides=6, start='cone', end='point', slot=FACE)
        ear = Shape()
        ear.tube([at(1.2, 2.44, 0.06, 0.035, x=0.12), at(1.12, 2.54, 0.1, 0.035, x=0.27), at(1.06, 2.62, 0.014, 0.01, x=0.44)],
                 sides=5, start='flat', end='point', side=(0, 0.8, 0.6), slot=FUR)
        head.add(ear.mirror())
        side = Shape()
        side.ball((0.162, 1.6, 2.25), (0.022, 0.04, 0.034), sides=5, rings=3, slot=BLACK)
        side.ball((0.12, 2.28, 1.62), (0.03, 0.034, 0.034), sides=5, rings=3, slot=BLACK)
        head.add(side.mirror())

    antler = Shape(coarse)
    # The beam out from the brow, and the palm: broad, tipped up and back, its edge set with points.
    antler.tube([at(1.38, 2.46, 0.06, 0.05, x=0.1), at(1.42, 2.52, 0.055, 0.05, x=0.34), at(1.36, 2.62, 0.12, 0.045, x=0.56),
                 at(1.22, 2.8, 0.31, 0.036, x=0.82), at(1.1, 3.02, 0.35, 0.03, x=1.02), at(1.0, 3.24, 0.25, 0.026, x=1.14)],
                sides=6, slot=ANTLER, start='cone', end=('dome', 0.05), side=(0, 1, 0), far=(3, [0, 3, 5]))
    if not coarse:
        for tine in (
            [at(1.5, 2.66, 0.045, x=0.6), at(1.74, 2.72, 0.036, x=0.72), at(1.94, 2.92, 0.006, x=0.76)],
            [at(1.44, 2.58, 0.04, x=0.5), at(1.72, 2.58, 0.032, x=0.52), at(1.96, 2.7, 0.006, x=0.5)],
            [at(1.44, 2.88, 0.045, x=0.9), at(1.58, 3.0, 0.034, x=1.02), at(1.62, 3.2, 0.006, x=1.1)],
            [at(1.34, 3.1, 0.045, x=1.06), at(1.42, 3.28, 0.034, x=1.17), at(1.42, 3.46, 0.006, x=1.23)],
            [at(1.12, 3.22, 0.045, x=1.13), at(1.12, 3.42, 0.034, x=1.22), at(1.1, 3.58, 0.006, x=1.26)],
            [at(0.88, 3.18, 0.045, x=1.12), at(0.82, 3.36, 0.034, x=1.19), at(0.76, 3.5, 0.006, x=1.22)],
        ):
            antler.tube(tine, sides=4, slot=ANTLER, start='flat', end='point')
    antler.mirror()

    front = Shape(coarse)
    x, y, top = ELBOW
    front.tube([
        at(y + 0.04, top + 0.5, 0.08, 0.2, 0.18, x=x * 0.7),
        at(y + 0.01, top - 0.05, 0.13, 0.19, 0.17, x=x),
        at(y, 1.2, 0.115, 0.14, 0.13, x=x),
        at(y, 0.95, 0.085, 0.092, 0.095, x=x),
        at(y, 0.8, 0.092, 0.105, 0.09, x=x),
        at(y, 0.66, 0.066, 0.07, 0.076, x=x),
        at(y, 0.28, 0.066, 0.066, 0.072, x=x),
        at(y + 0.01, 0.14, 0.078, 0.082, 0.084, x=x, hard=True),
        at(y + 0.04, 0.0, 0.1, 0.13, 0.09, x=x),
    ], sides=6, slot=lambda u, angle, p: HOOF if u > 7 else PALE if u > 2.6 else FUR, start=('cone', 0.08), end='flat', far=(3, [1, 8]))
    hind = Shape(coarse)
    x, y, top = STIFLE
    hind.tube([
        at(y - 0.02, top + 0.4, 0.1, 0.25, 0.25, x=x * 0.8),
        at(y - 0.02, 1.32, 0.135, 0.2, 0.2, x=x),
        at(y - 0.13, 1.06, 0.096, 0.115, 0.12, x=x),
        at(y - 0.25, 0.84, 0.074, 0.08, 0.095, x=x),
        at(y - 0.24, 0.68, 0.066, 0.07, 0.078, x=x),
        at(y - 0.2, 0.28, 0.066, 0.066, 0.072, x=x),
        at(y - 0.185, 0.14, 0.078, 0.082, 0.084, x=x, hard=True),
        at(y - 0.15, 0.0, 0.1, 0.13, 0.09, x=x),
    ], sides=6, slot=lambda u, angle, p: HOOF if u > 6 else PALE if u > 2.2 else FUR, start=('cone', 0.08), end='flat', far=(3, [0, 3, 7]))
    tail = Shape(coarse)
    tail.tube([at(-1.14, 2.02, 0.06, 0.04), at(-1.26, 1.92, 0.055, 0.04), at(-1.28, 1.76, 0.02, 0.02)],
              sides=5, slot=FUR, start='cone', end='point', far=(3, None))
    body.add(tail)
    return {'body': body, 'head': head, 'antlers': antler, 'leg.fr': front, 'leg.rr': hind}


def left(spot):
    return (-spot[0], spot[1], spot[2])


assemble(__file__, COLOURS, build, kind='alone', shadow=(1.1, 1.55, 0.14), parents={'antlers': 'head'},
         copies={'leg.fl': 'leg.fr', 'leg.rl': 'leg.rr'},
         origins={'head': NECK, 'antlers': NECK, 'leg.fr': ELBOW, 'leg.fl': left(ELBOW), 'leg.rr': STIFLE, 'leg.rl': left(STIFLE)})
