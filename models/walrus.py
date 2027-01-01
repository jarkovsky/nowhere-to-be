# A walrus hauled out: a mountain of cinnamon brown hide, wrinkled over its neck and shoulders, a small head with a broad bristled muzzle and two long
# ivory tusks, and flippers like spades. They lie in a heap by the northern quay.
#
# Traced from photographs of two on a beach before a mountain and of one from close by (iNaturalist, under open licences): lying, it
# is three times as long as it is deep, its head a seventh of its length, and its tusks as long as its head is deep and
# half as much again. As large as life (3.3 m).
#
# Its nodes: body, head, tail, flipper.r and flipper.l.
#
#   Blender -b --factory-startup -P models/walrus.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import math

from kit.animal import assemble
from kit.forms import Shape, at
from kit.highlands import flecks
from kit.small import eyes
from kit.swamp.birds import feathers

COLOURS = ['#8d6a52', '#6c4e3d', '#a98468', '#5a4640', '#efe4c8', '#16120f', '#9a8172', '#c49a82']
HIDE, FOLD, PALE, FLIPPER, TUSK, DARK, MUZZLE, PINK = range(8)

NECK = (0, 0.98, 0.72)
TAIL = (0, -1.3, 0.3)
SHOULDER = (0.5, 0.55, 0.3)


def hide(u, angle, p):
    return PALE if angle > 122 else FOLD if angle < 26 else HIDE


def build(coarse):
    body = Shape(coarse)
    body.tube([at(-1.5, 0.28, 0.12, 0.09), at(-1.3, 0.3, 0.24, 0.17, 0.2), at(-0.85, 0.4, 0.45, 0.33, 0.38), at(-0.25, 0.5, 0.6, 0.45, 0.48), at(0.35, 0.56, 0.62, 0.5, 0.54), at(0.78, 0.66, 0.5, 0.42, 0.5), at(1.02, 0.77, 0.34, 0.27, 0.34), at(1.12, 0.8, 0.22, 0.18)],
              sides=14, sub=2, start='cone', end='cone', far=(6, [0, 2, 4, 5, 7]), slot=hide)
    if not coarse:
        # The folds over its neck and shoulders, each a low roll round the front of it, and the scars of old fights.
        for y, z, w, h in ((0.5, 0.6, 0.6, 0.5), (0.68, 0.65, 0.55, 0.465), (0.85, 0.71, 0.475, 0.395)):
            ring = []
            for j in range(15):
                a = math.radians(-112 + 224 * j / 14)
                ring.append((math.sin(a) * w * 0.965, y - 0.1 * math.cos(a), z + math.cos(a) * h * 0.955))
            tube = Shape()
            tube.tube([at(py, pz, 0.035 if 0 < j < 14 else 0.01, x=px) for j, (px, py, pz) in enumerate(ring)], sides=4, start='flat', end='flat', slot=HIDE)
            body.add(tube)
        flecks(body, [((0.9 * math.sin(k * 2.4), 0.72 - 0.11 * k, 0.5 + 0.8 * abs(math.cos(k * 1.7))), 0.02, 0.05) for k in range(14)], PINK)
    head = Shape(coarse)
    head.tube([at(0.9, 0.72, 0.3, 0.24, 0.3), at(1.12, 0.84, 0.235, 0.19, 0.22), at(1.3, 0.87, 0.2, 0.16, 0.18), at(1.42, 0.845, 0.165, 0.125, 0.14), at(1.5, 0.82, 0.11, 0.08, 0.1)],
              sides=12, sub=1, start='cone', end='dome', far=(5, [0, 2, 4]), slot=hide)
    pads = Shape(coarse)
    if coarse:
        pads.tube([at(1.4, 0.785, 0.1, 0.09, x=0.08), at(1.56, 0.78, 0.08, 0.07, x=0.08)], sides=4, start='flat', end='flat', far=(4, None), slot=MUZZLE)
    else:
        pads.ball((0.082, 1.475, 0.785), (0.112, 0.1, 0.098), sides=9, rings=5, slot=MUZZLE)
    head.add(pads.mirror())
    tusk = Shape(coarse).tube([at(1.5, 0.74, 0.03, x=0.085), at(1.53, 0.55, 0.026, x=0.1), at(1.5, 0.36, 0.016, x=0.105), at(1.475, 0.27, 0.004, x=0.104)], sides=6, start='flat', end='point', side=(1, 0, 0), far=(3, [0, 3]), slot=TUSK)
    head.add(tusk.mirror())
    if not coarse:
        eyes(head, (0.165, 1.34, 0.93), (0.026, 0.03, 0.028), DARK)
        eyes(head, (0.035, 1.545, 0.868), (0.016, 0.016, 0.02), DARK, sides=5, rings=2)
        # Its bristles.
        for k in range(7):
            x, z = 0.045 + 0.04 * (k % 4), 0.83 - 0.035 * (k // 2)
            head.add(Shape().tube([at(1.555 - 0.05 * (k % 4), z, 0.006, x=x), at(1.6 - 0.05 * (k % 4), z - 0.07, 0.002, x=x + 0.03)], sides=3, start='flat', end='point', side=(1, 0, 0), slot=TUSK).mirror())
    tail = Shape(coarse)
    tail.tube([at(-1.2, 0.3, 0.25, 0.18), at(-1.48, 0.27, 0.13, 0.09)], sides=8, start='cone', end='cone', far=(4, None), slot=FOLD)
    rows = [[(0.02, -1.42, 0.27), (0.08, -1.42, 0.28), (0.15, -1.41, 0.26)], [(0.03, -1.64, 0.2), (0.14, -1.66, 0.22), (0.27, -1.6, 0.17)], [(0.06, -1.86, 0.1), (0.2, -1.82, 0.12), (0.37, -1.78, 0.06)]]
    feathers(tail, [rows[0], rows[2]] if coarse else rows, [FLIPPER, FLIPPER], thick=0.05)
    left_rows = [[(-x, y, h) for x, y, h in reversed(row)] for row in rows]
    feathers(tail, [left_rows[0], left_rows[2]] if coarse else left_rows, [FLIPPER, FLIPPER], thick=0.05)
    flipper = Shape(coarse)
    x, y, z = SHOULDER
    flipper.tube([at(y + 0.05, z + 0.08, 0.17, 0.1, x=x - 0.08), at(y + 0.02, z - 0.13, 0.17, 0.06, x=x + 0.12), at(y - 0.04, z - 0.25, 0.18, 0.035, x=x + 0.3), at(y - 0.12, z - 0.275, 0.13, 0.022, x=x + 0.46)],
                 sides=6, sub=1, start='cone', end='dome', slot=lambda u, angle, p: FOLD if u < 0.9 else FLIPPER, side=(0.3, 0.95, 0), far=(4, [0, 1, 3]))
    return {'body': body, 'head': head, 'tail': tail, 'flipper.r': flipper, 'flipper.l': Shape(coarse).add(flipper).mirror_only()}


assemble(__file__, COLOURS, build, kind='alone', origins={'head': NECK, 'tail': TAIL, 'flipper.r': SHOULDER, 'flipper.l': (-SHOULDER[0], SHOULDER[1], SHOULDER[2])})
