# A bald eagle soaring: broad dark wings held nearly flat, each ending in fingers, a white head with a heavy yellow
# bill, and a white tail spread like a fan. As large as life: the game makes it larger, to be seen from the ground.
#   Blender -b --factory-startup -P models/eagle.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#5a4534', '#453529', '#f3efe4', '#e6b13e', '#1f1a16']
BROWN, DARK, WHITE, YELLOW, BLACK = range(5)
#: The height it is drawn at, so that no part of it is below the ground.
UP = 0.6


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.58, UP, 0.05, 0.04), at(-0.4, UP, 0.12, 0.09), at(-0.08, UP, 0.175, 0.15, 0.17), at(0.22, UP + 0.02, 0.165, 0.14, 0.16), at(0.42, UP + 0.05, 0.115, 0.1, 0.11), at(0.5, UP + 0.055, 0.1),
    ], sides=9, sub=2, start='cone', end='dome', slot=BROWN, far=(4, [0, 2, 3, 5]))
    # The tail: a flat fan of a few feathers.
    for k in (-2, -1, 0, 1, 2) if not coarse else (0,):
        wide = 0.26 if coarse else 0.075
        x = k * 0.03
        body.tube([at(-0.42, UP + 0.002 * abs(k), 0.05, 0.014, x=x), at(-0.66, UP + 0.004 * abs(k), wide * 0.8, 0.012, x=k * 0.075), at(-0.86 + 0.018 * abs(k), UP + 0.005 * abs(k), wide, 0.008, x=k * 0.115)],
                  sides=4, start='flat', end=('dome', 0.03), slot=WHITE)
    wing = Shape(coarse)
    # Across from the shoulder to the wrist and on to the hand, its width along the bird and its thickness up.
    wing.tube([
        at(0.14, UP + 0.05, 0.27, 0.05, x=0.06), at(0.1, UP + 0.085, 0.27, 0.042, x=0.42), at(0.13, UP + 0.12, 0.25, 0.034, x=0.86), at(0.15, UP + 0.15, 0.21, 0.026, x=1.2), at(0.12, UP + 0.175, 0.17, 0.016, x=1.42),
    ], sides=6, sub=2, start='cone', end='flat', side=(0, 1, 0), slot=lambda u, angle, p: DARK if u > 3 else BROWN, far=(3, [0, 2, 4]))
    fingers = ((0.25, 0.3, 1.78), (0.17, 0.2, 1.94), (0.09, 0.07, 1.98), (0.02, -0.07, 1.9), (-0.03, -0.19, 1.74))
    for y0, y1, reach in fingers if not coarse else fingers[2:3]:
        wing.tube([at(y0, UP + 0.17, 0.05, 0.012, x=1.36), at((y0 + y1) / 2, UP + 0.2, 0.045, 0.01, x=1.6), at(y1, UP + 0.27, 0.014, 0.006, x=reach)],
                  sides=4, start='flat', end='dome', side=(0, 1, 0), slot=DARK)
    body.add(wing.mirror())

    head = Shape(coarse)
    head.tube([at(0.38, UP + 0.045, 0.125, 0.11, 0.12), at(0.52, UP + 0.07, 0.105, 0.095, 0.1), at(0.64, UP + 0.085, 0.09, 0.08, 0.085), at(0.73, UP + 0.075, 0.06, 0.05, 0.055)],
              sides=8, start='cone', end='dome', slot=WHITE, far=(3, [0, 3]))
    head.tube([at(0.72, UP + 0.08, 0.042, 0.04, 0.045), at(0.81, UP + 0.075, 0.034, 0.032, 0.036), at(0.88, UP + 0.03, 0.014, 0.018), at(0.885, UP - 0.01, 0.005)],
              sides=6, start='flat', end='point', slot=YELLOW, far=(3, [0, 3]))
    if not coarse:
        head.add(Shape().ball((0.082, 0.66, UP + 0.1), (0.012, 0.016, 0.014), sides=5, rings=3, slot=BLACK).mirror())
    return {'body': body, 'head': head}


assemble(__file__, COLOURS, build, kind='alone', origins={'head': (0, 0.45, UP + 0.05)}, shade={'body': dict(floor=False), 'head': dict(floor=False)})
