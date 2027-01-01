# A raven, sitting: black all over with a blue sheen on its back and wings, a heavy bent bill, a shaggy throat, and a
# long wedge of a tail. Its body leans back by 36 degrees; in flight it lies level, with `fold` left out and the
# wings shown, which else are left out (see kit/highlands). Larger than life, like every animal here (0.72 m high).
#   Blender -b --factory-startup -P models/raven.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.highlands import ALONE, Perch, lock
from kit.swamp.birds import feathers

COLOURS = ['#1d2028', '#2a3344', '#343f56', '#15171c', '#2c2c30', '#0c0c0e', '#23262f', '#5b5348']
BLACK, SHEEN, BLUE, DEEP, BILL, EYE, QUILL, GLINT = range(8)

PERCH = Perch(36, (0, 0, 0.38))
SHOULDER, WRIST, TIP = (0.07, 0.13, 0.43), (0.42, 0.24, 0.44), (1.02, -0.06)
NECK = (0, 0.13, 0.5)
TAIL = PERCH.spot((0, -0.2, 0.38))
HIP = (0.05, 0.02, 0.26)


def build(coarse):
    c = 0.38
    body = Shape(coarse)
    body.tube([
        at(-0.27, c, 0.03), at(-0.17, c - 0.005, 0.082, 0.065, 0.075), at(-0.03, c - 0.01, 0.122, 0.105, 0.125), at(0.1, c - 0.005, 0.12, 0.11, 0.122),
        at(0.2, c + 0.01, 0.088, 0.085, 0.09), at(0.25, c + 0.015, 0.04),
    ], sides=10, sub=2, start='point', end='cone', far=(5, [0, 2, 3, 5]), slot=lambda u, angle, p: SHEEN if angle < 64 else BLACK)
    PERCH.shape(body)

    tail = Shape(coarse)
    if coarse:
        tail.tube([at(-0.16, c, 0.04, 0.02), at(-0.5, c, 0.07, 0.012)], sides=4, start='flat', end='flat', slot=QUILL, far=(4, None))
    else:
        feathers(tail, [
            [(x * 0.035, -0.17, c + 0.02) for x in (-1, -0.5, 0, 0.5, 1)],
            [(x * 0.055, -0.33, c + 0.012 - 0.008 * abs(x)) for x in (-1, -0.5, 0, 0.5, 1)],
            [(-0.082, -0.43, c), (-0.043, -0.485, c + 0.006), (0, -0.515, c + 0.008), (0.043, -0.485, c + 0.006), (0.082, -0.43, c)],
        ], [SHEEN, QUILL], thick=0.02)
    PERCH.shape(tail)

    fold = Shape(coarse)
    fold.tube([
        at(0.2, c + 0.02, 0.02, 0.04, x=0.085), at(0.12, c + 0.022, 0.032, 0.09, x=0.108), at(-0.03, c + 0.02, 0.034, 0.105, x=0.112),
        at(-0.18, c + 0.025, 0.026, 0.07, x=0.08), at(-0.32, c + 0.03, 0.018, 0.036, x=0.048), at(-0.44, c + 0.022, 0.006, 0.01, x=0.028),
    ], sides=8, sub=2, start='point', end='point', far=(3, [0, 2, 5]), slot=lambda u, angle, p: BLUE if u < 1.6 and angle < 100 else SHEEN if u < 3 and angle < 124 else QUILL)
    PERCH.shape(fold.mirror())

    head = Shape(coarse)
    head.tube([
        at(0.07, 0.47, 0.105, 0.09, 0.09), at(0.125, 0.555, 0.082, 0.075, 0.08), at(0.145, 0.63, 0.069, 0.062, 0.064), at(0.18, 0.672, 0.066, 0.05, 0.066), at(0.235, 0.668, 0.046, 0.032, 0.044),
    ], sides=9, sub=2, start='cone', end=('dome', 0.015), far=(4, [0, 2, 4]), slot=lambda u, angle, p: SHEEN if angle < 50 and u < 2 else BLACK)
    head.tube([at(0.225, 0.668, 0.031, 0.033, 0.034), at(0.285, 0.665, 0.024, 0.032, 0.026), at(0.335, 0.655, 0.014, 0.024, 0.016), at(0.37, 0.634, 0.003, 0.004)],
              sides=6, slot=BILL, start='cone', end='point', far=(3, [0, 1, 3]))
    if not coarse:
        for x, y, z, long in ((0.0, 0.2, 0.59, 0.1), (0.035, 0.185, 0.575, 0.09), (-0.035, 0.185, 0.575, 0.095), (0.015, 0.175, 0.53, 0.1), (-0.02, 0.17, 0.535, 0.09)):
            lock(head, (x * 0.6, y - 0.02, z + 0.03), (x, y + 0.012, z - long * 0.4), (x * 1.1, y - 0.005, z - long), 0.03, DEEP, 0.018, sides=3, along=(1, 0, 0))
        side = Shape().ball((0.052, 0.208, 0.688), (0.011, 0.014, 0.014), sides=6, rings=3, slot=EYE)
        side.ball((0.0605, 0.212, 0.694), (0.004, 0.005, 0.005), sides=4, rings=2, slot=GLINT)
        head.add(side.mirror())

    leg = Shape(coarse)
    x, y, z = HIP
    leg.tube([at(y - 0.01, z + 0.04, 0.05, 0.06, x=x), at(y, z - 0.05, 0.036, 0.042, x=x), at(y + 0.002, z - 0.13, 0.014, x=x)], sides=6, slot=DEEP, start='cone', end='cone', far=(3, None))
    leg.tube([at(y + 0.002, z - 0.11, 0.013, x=x), at(y + 0.01, 0.02, 0.012, x=x)], sides=5, slot=BILL, start='cone', end='flat', far=(3, None))
    if not coarse:
        for tx, ty in ((-0.03, 0.085), (0.006, 0.1), (0.045, 0.08), (0.004, -0.065)):
            leg.tube([at(y + 0.01, 0.02, 0.012, 0.012, x=x), at(y + 0.01 + ty * 0.6, 0.014, 0.01, 0.01, x=x + tx * 0.6), at(y + 0.01 + ty, 0.004, 0.003, x=x + tx)], sides=4, slot=BILL, start='cone', end='point')
    shapes = {'body': body, 'tail': tail, 'fold': fold, 'head': head, 'leg.r': leg}
    if not coarse:
        shapes.update(PERCH.wings(coarse, SHOULDER, WRIST, TIP, 0.34, [SHEEN, BLUE, QUILL], [SHEEN, QUILL], bow=0.06, fingers=4, below=[BLACK, BLACK, QUILL], hand_below=[BLACK, QUILL]))
    return shapes


assemble(__file__, COLOURS, build, kind='alone', copies={'leg.l': 'leg.r'}, shade=ALONE,
         **PERCH.joints(SHOULDER, WRIST, head=NECK, tail=TAIL, fold=PERCH.spot((0, 0.1, 0.4)), **{'leg.r': HIP, 'leg.l': (-HIP[0], HIP[1], HIP[2])}))
