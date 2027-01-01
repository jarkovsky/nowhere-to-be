# A grey seal hauled out on a rock: a long heavy body, slate on the back and pale below with dark blotches all over, short
# fore flippers, the hind pair held off the rock, and the long straight head with nostrils well apart and great dark eyes
# that tells it from a common seal (see spottedseal.py).
#
# Traced from photographs of one lying along a beach and of another on weed with both ends up (iNaturalist, under open
# licences): four and a half times as long as it is deep; the head a sixth of its length, its top running to the nose in
# one line. Larger than life (2.9 m).
#
# Its nodes: body, head, which turns on the neck and is all that shows of one in the water, tail, flipper.r and flipper.l.
#
#   Blender -b --factory-startup -P models/greyseal.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.highlands import flecks
from kit.small import eyes
from kit.swamp.birds import feathers

COLOURS = ['#8f9190', '#55575a', '#73767a', '#cdc8bb', '#3d3e42', '#121216', '#b5b1a8', '#e9e5da']
COAT, SPOT, BACK, BELLY, FLIPPER, DARK, MUZZLE, WHISKER = range(8)

NECK = (0, 0.78, 0.4)
TAIL = (0, -0.98, 0.26)
SHOULDER = (0.29, 0.46, 0.2)


def coat(u, angle, p):
    return BELLY if angle > 118 else BACK if angle < 52 else COAT


def blotches(count, y0, y1, reach, middle, salt):
    """Places for the dark blotches on its back and flanks, no two of a size."""
    for k in range(count):
        a, b, c = ((math.sin((k + salt) * n) * 43758.5453) % 1 for n in (12.9898, 78.233, 37.719))
        turn = (a * 2 - 1) * (0.7 + 1.3 * c)
        yield (reach * math.sin(turn), y0 + (y1 - y0) * (k + b) / count, middle + reach * math.cos(turn)), 0.02 + 0.035 * c, 0.03 + 0.055 * b


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-1.14, 0.3, 0.075, 0.055), at(-0.98, 0.265, 0.13, 0.1), at(-0.66, 0.24, 0.235, 0.195, 0.2), at(-0.26, 0.275, 0.33, 0.275, 0.27),
        at(0.16, 0.31, 0.37, 0.31, 0.31), at(0.52, 0.34, 0.33, 0.28, 0.3), at(0.78, 0.4, 0.245, 0.215, 0.25), at(0.92, 0.45, 0.17, 0.15),
    ], sides=14, sub=2, start='cone', end='cone', far=(6, [0, 2, 4, 5, 7]), slot=coat)
    if not coarse:
        flecks(body, blotches(46, -0.94, 0.8, 0.6, 0.28, 5), SPOT)

    head = Shape(coarse)
    head.tube([
        at(0.64, 0.36, 0.26, 0.22, 0.26), at(0.84, 0.46, 0.21, 0.19, 0.215), at(1.0, 0.545, 0.18, 0.155, 0.17), at(1.14, 0.56, 0.155, 0.125, 0.14),
        at(1.28, 0.535, 0.12, 0.095, 0.1), at(1.38, 0.515, 0.092, 0.07, 0.072),
    ], sides=12, sub=2, start='cone', end=('dome', 0.035), far=(5, [0, 2, 3, 5]), slot=coat)
    if not coarse:
        flecks(head, blotches(12, 0.72, 1.08, 0.3, 0.5, 23), SPOT)
        eyes(head, (0.118, 1.15, 0.6), (0.032, 0.036, 0.036), DARK, sides=8, rings=4)
        # The pads its whiskers grow from, and its nostrils, two slits well apart.
        eyes(head, (0.05, 1.385, 0.492), (0.05, 0.045, 0.04), MUZZLE, sides=7, rings=4)
        eyes(head, (0.03, 1.415, 0.545), (0.01, 0.014, 0.018), DARK, sides=5, rings=2)
        for k, (up, out) in enumerate(((0.01, 0.1), (-0.012, 0.115), (-0.034, 0.1))):
            side = Shape().tube([at(1.38, 0.492 + up * 0.6, 0.007, x=0.088), at(1.35, 0.485 + up * 2, 0.003, x=0.088 + out)], sides=3, start='flat', end='point', slot=WHISKER)
            head.add(side.mirror())
        head.tube([at(1.32, 0.458, 0.062, 0.012), at(1.41, 0.468, 0.03, 0.008)], sides=5, start='cone', end='cone', slot=SPOT)

    tail = Shape(coarse)
    if coarse:
        tail.tube([at(-0.98, 0.27, 0.11, 0.07), at(-1.44, 0.42, 0.19, 0.035)], sides=4, start='flat', end='flat', slot=FLIPPER, far=(4, None))
    else:
        feathers(tail, [
            [(0.02, -1.02, 0.28), (0.06, -1.02, 0.29), (0.1, -1.02, 0.29), (0.125, -1.02, 0.27)],
            [(0.02, -1.22, 0.33), (0.08, -1.23, 0.35), (0.15, -1.22, 0.35), (0.2, -1.2, 0.32)],
            [(0.03, -1.48, 0.43), (0.11, -1.43, 0.44), (0.19, -1.45, 0.43), (0.3, -1.42, 0.38)],
        ], [FLIPPER, FLIPPER], thick=0.04)
        tail.mirror()
        tail.tube([at(-0.9, 0.255, 0.125, 0.1), at(-1.12, 0.3, 0.085, 0.06)], sides=8, start='cone', end='cone', slot=SPOT)

    flipper = Shape(coarse)
    x, y, z = SHOULDER
    flipper.tube([at(y + 0.05, z + 0.02, 0.09, 0.06, x=x - 0.05), at(y - 0.03, z - 0.1, 0.1, 0.042, x=x + 0.085), at(y - 0.15, z - 0.165, 0.105, 0.028, x=x + 0.2), at(y - 0.28, z - 0.18, 0.07, 0.018, x=x + 0.27)],
                 sides=6, start='cone', end='dome', slot=lambda u, angle, p: SPOT if u < 0.8 else FLIPPER, side=(0.45, 0.9, 0), far=(3, None))
    return {'body': body, 'head': head, 'tail': tail, 'flipper.r': flipper, 'flipper.l': Shape(coarse).add(flipper).mirror_only()}


assemble(__file__, COLOURS, build, kind='alone', origins={'head': NECK, 'tail': TAIL, 'flipper.r': SHOULDER, 'flipper.l': (-SHOULDER[0], SHOULDER[1], SHOULDER[2])})
