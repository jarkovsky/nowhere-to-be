# A bull caribou in its autumn coat: a deep brown body as high at the shoulder as at the rump, a cream neck
# with a fringe hanging from the throat, carried low and forward with the head on a level with the back, a white
# rump and a scrap of a tail, broad hoofs, and tall antlers that sweep back and then forward over the head,
# with one flat blade down over the face. Larger than life, like every animal here (1.75 m at the shoulder).
#   Blender -b --factory-startup -P models/caribou.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#95775c', '#e9dfcb', '#7c6450', '#f3ede0', '#2e2824', '#d6bd92', '#b49a7e']
FUR, CREAM, DARK, WHITE, BLACK, ANTLER, FLANK = range(7)

NECK = (0, 0.7, 1.4)
TAIL = (0, -1.0, 1.62)
ELBOW = (0.19, 0.6, 1.06)
STIFLE = (0.2, -0.62, 1.14)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-1.05, 1.44, 0.08),
        at(-0.97, 1.42, 0.2, 0.22, 0.24),
        at(-0.72, 1.38, 0.31, 0.34, 0.34, n=2.2),
        at(-0.2, 1.33, 0.35, 0.34, 0.42, n=2.2),
        at(0.28, 1.34, 0.34, 0.38, 0.42, n=2.2),
        at(0.6, 1.38, 0.27, 0.42, 0.38, n=2.2),
        at(0.88, 1.36, 0.17, 0.26, 0.26),
        at(0.98, 1.34, 0.08),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 5, 7]),
        slot=lambda u, angle, p: WHITE if angle > 150 and u < 4.6 else FLANK if angle > 118 and 1.6 < u < 4.6 else FUR)
    body.patch(lambda p: p.y < -0.88 and 1.2 < p.z < 1.72, WHITE)
    # The cream of the neck runs back over the shoulder, further low down than along the back.
    body.patch(lambda p: p.y > 0.42 + 0.5 * (p.z - 1.0) ** 2, CREAM)

    head = Shape(coarse)
    head.tube([
        at(0.6, 1.38, 0.22, 0.3, 0.34),
        at(0.86, 1.5, 0.18, 0.24, 0.36),
        at(1.1, 1.64, 0.14, 0.17, 0.32),
        at(1.3, 1.78, 0.12, 0.13, 0.2),
        at(1.48, 1.78, 0.115, 0.105, 0.14),
        at(1.7, 1.66, 0.085, 0.08, 0.095),
        at(1.88, 1.55, 0.082, 0.07, 0.075),
    ], sides=8, start='cone', end=('dome', 0.05), far=(4, [0, 2, 4, 6]),
        slot=lambda u, angle, p: WHITE if u > 5.3 else CREAM if u < 2.7 else DARK)
    if not coarse:
        ear = Shape()
        ear.tube([at(1.3, 1.86, 0.045, 0.024, x=0.08), at(1.24, 1.91, 0.066, 0.024, x=0.2), at(1.2, 1.94, 0.012, 0.01, x=0.31)],
                 sides=4, start='flat', end='point', side=(0, 0.5, 0.8), slot=FUR)
        head.add(ear.mirror())
        head.add(Shape().ball((0.1, 1.5, 1.82), (0.016, 0.03, 0.026), sides=4, rings=2, slot=BLACK).mirror())
        head.ball((0, 1.94, 1.545), (0.05, 0.022, 0.034), sides=4, rings=2, slot=BLACK)

    antler = Shape(coarse)
    antler.tube([at(1.38, 1.86, 0.04, x=0.07), at(1.22, 2.14, 0.034, x=0.2), at(1.06, 2.5, 0.032, x=0.4), at(1.06, 2.86, 0.034, 0.03, x=0.52),
                 at(1.24, 3.16, 0.06, 0.025, x=0.54), at(1.46, 3.36, 0.012, x=0.48)],
                sides=4, slot=ANTLER, start='flat', end='point', side=(0, 1, 0), far=(3, [0, 2, 5]))
    if not coarse:
        for tine in (
            # The points along the top of the beam, up and a little back.
            [at(1.05, 2.8, 0.03, x=0.51), at(0.9, 3.0, 0.02, x=0.55), at(0.88, 3.16, 0.005, x=0.55)],
            [at(1.12, 3.0, 0.032, x=0.53), at(1.06, 3.24, 0.024, x=0.57), at(1.1, 3.44, 0.005, x=0.56)],
            [at(1.26, 3.18, 0.03, x=0.54), at(1.3, 3.38, 0.022, x=0.55), at(1.38, 3.54, 0.005, x=0.53)],
            # The one half way down, reaching forward with a hand of two at its end.
            [at(1.2, 2.18, 0.028, x=0.22), at(1.44, 2.32, 0.026, x=0.3), at(1.62, 2.52, 0.005, x=0.32)],
            [at(1.42, 2.3, 0.024, x=0.29), at(1.62, 2.34, 0.02, x=0.33), at(1.74, 2.42, 0.005, x=0.33)],
        ):
            antler.tube(tine, sides=4, slot=ANTLER, start='flat', end='point')
    antler.mirror()
    if not coarse:
        # The blade over the face, on one side only, as most of them have it.
        antler.tube([at(1.38, 1.92, 0.022, 0.03, x=0.05), at(1.58, 2.0, 0.018, 0.07, x=0.03), at(1.8, 1.97, 0.014, 0.13, x=0.02)],
                    sides=4, slot=ANTLER, start='flat', end='flat')

    front = Shape(coarse)
    x, y, top = ELBOW
    front.tube([
        at(y + 0.02, top + 0.32, 0.06, 0.13, 0.12, x=x * 0.72),
        at(y + 0.01, top + 0.02, 0.09, 0.14, 0.13, x=x),
        at(y, 0.8, 0.075, 0.09, 0.088, x=x),
        at(y, 0.64, 0.058, 0.062, 0.064, x=x),
        at(y, 0.55, 0.062, 0.07, 0.06, x=x),
        at(y, 0.46, 0.046, 0.048, 0.052, x=x),
        at(y, 0.2, 0.046, 0.046, 0.05, x=x),
        at(y + 0.01, 0.1, 0.056, 0.06, 0.062, x=x, hard=True),
        at(y + 0.035, 0.0, 0.082, 0.1, 0.07, x=x),
    ], sides=6, slot=lambda u, angle, p: BLACK if u > 7 else CREAM if u > 6 else DARK if u > 1.8 else FUR, start=('cone', 0.08), end='flat', far=(3, [1, 8]))
    hind = Shape(coarse)
    x, y, top = STIFLE
    hind.tube([
        at(y - 0.01, top + 0.28, 0.07, 0.17, 0.17, x=x * 0.8),
        at(y - 0.02, 0.98, 0.095, 0.14, 0.14, x=x),
        at(y - 0.13, 0.76, 0.066, 0.075, 0.08, x=x),
        at(y - 0.22, 0.6, 0.05, 0.054, 0.066, x=x),
        at(y - 0.21, 0.49, 0.046, 0.048, 0.054, x=x),
        at(y - 0.18, 0.2, 0.046, 0.046, 0.05, x=x),
        at(y - 0.165, 0.1, 0.056, 0.06, 0.062, x=x, hard=True),
        at(y - 0.14, 0.0, 0.082, 0.1, 0.07, x=x),
    ], sides=6, slot=lambda u, angle, p: BLACK if u > 6 else CREAM if u > 5 else DARK if u > 0.8 else FUR, start=('cone', 0.08), end='flat', far=(3, [0, 3, 7]))

    tail = Shape(coarse)
    tail.tube([at(-0.98, 1.64, 0.05, 0.035), at(-1.1, 1.6, 0.066, 0.04), at(-1.16, 1.46, 0.02, 0.02)],
              sides=4, slot=WHITE, start='cone', end='point', far=(3, None))
    return {'body': body, 'head': head, 'antlers': antler, 'leg.fr': front, 'leg.rr': hind, 'tail': tail}


def left(spot):
    return (-spot[0], spot[1], spot[2])


assemble(__file__, COLOURS, build, kind='herd', shadow=(0.75, 1.1, 0.14), parents={'antlers': 'head'},
         copies={'leg.fl': 'leg.fr', 'leg.rl': 'leg.rr'},
         origins={'head': NECK, 'antlers': NECK, 'tail': TAIL, 'leg.fr': ELBOW, 'leg.fl': left(ELBOW), 'leg.rr': STIFLE, 'leg.rl': left(STIFLE)})
