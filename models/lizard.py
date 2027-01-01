# A sand lizard lying in the sun: a stout brown body with a row of dark eyes down its back and green flanks, a blunt head
# held up, legs out to its sides with long toes, and a tail longer than the rest of it.
#
# Traced from photographs of one with its head up on sand and of several on a stone, from above (iNaturalist, under open
# licences): the head a quarter of its length to the hip, the body as wide as the head and half as much again, the tail
# one and a half times as long as the two. Several times as large as life, or it would not be seen from a car.
#
# Its nodes: body, head, leg.fr, leg.fl, leg.rr and leg.rl, and tail with tip, the last half of it.
#
#   Blender -b --factory-startup -P models/lizard.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.small import eyes

COLOURS = ['#8a7350', '#7a9646', '#3b3022', '#d8cba6', '#a58d63', '#14120f', '#7a6645']
BROWN, GREEN, SPOT, BELLY, PALE, DARK, LIMB = range(7)

NECK = (0, 0.13, 0.075)
TAIL = (0, -0.16, 0.055)
TIP = (0, -0.4, 0.03)
FORE, HIND = (0.045, 0.085, 0.06), (0.045, -0.11, 0.055)


def coat(u, angle, p):
    if angle > 125:
        return BELLY
    return GREEN if angle > 58 else BROWN


def leg(coarse, x, y, z, fore):
    """A leg out to the right, bent at the elbow, and its long toes flat on the ground."""
    way = 1 if fore else -1
    limb = Shape(coarse)
    limb.tube([at(y, z, 0.022, x=x - 0.02), at(y - way * 0.03, z + 0.012, 0.018, x=x + 0.05), at(y + way * 0.03, 0.012, 0.012, x=x + 0.085)], sides=5, start='cone', end='dome', slot=LIMB, far=(3, None))
    if not coarse:
        for dx, dy in ((0.045, 0.0), (0.05, 0.03), (0.032, 0.052)):
            limb.tube([at(y + way * 0.03, 0.01, 0.007, x=x + 0.082), at(y + way * 0.03 + dy, 0.006, 0.003, x=x + 0.082 + dx)], sides=3, start='flat', end='point', slot=LIMB)
    return limb


def build(coarse):
    body = Shape(coarse)
    body.tube([at(-0.19, 0.052, 0.034, 0.03), at(-0.11, 0.058, 0.05, 0.038, 0.042), at(0.0, 0.064, 0.066, 0.045, 0.052), at(0.09, 0.07, 0.056, 0.042, 0.046), at(0.16, 0.078, 0.042, 0.036)],
              sides=8, sub=2, start='cone', end='cone', far=(4, [0, 2, 4]), slot=coat)
    if not coarse:
        # The row of dark eyes down its back, each with a pale middle.
        for k, top in enumerate((0.095, 0.102, 0.109, 0.1125, 0.1135)):
            y = -0.12 + k * 0.055
            body.ball((0, y, top), (0.016, 0.018, 0.005), sides=5, rings=2, slot=SPOT)
            body.ball((0, y, top + 0.003), (0.006, 0.007, 0.004), sides=4, rings=2, slot=PALE)
            for side in (1, -1):
                body.ball((side * 0.044, y + 0.025, top - 0.022), (0.012, 0.014, 0.01), sides=5, rings=2, slot=SPOT)

    head = Shape(coarse)
    head.tube([at(0.11, 0.076, 0.045, 0.038, 0.036), at(0.19, 0.1, 0.05, 0.034, 0.034), at(0.25, 0.112, 0.042, 0.03, 0.026), at(0.3, 0.108, 0.022, 0.017)],
              sides=8, sub=1, start='cone', end='dome', far=(4, [0, 1, 3]), slot=lambda u, angle, p: BELLY if angle > 112 else GREEN if angle > 66 else BROWN)
    if not coarse:
        eyes(head, (0.04, 0.238, 0.124), (0.009, 0.012, 0.012), DARK)

    tail, tip = Shape(coarse), Shape(coarse)
    tail.tube([at(-0.13, 0.055, 0.04, 0.034), at(-0.27, 0.042, 0.027, 0.025), at(-0.42, 0.03, 0.018)], sides=6, sub=1, start='cone', end='cone', far=(3, None), slot=lambda u, angle, p: BELLY if angle < 55 else BROWN)
    tip.tube([at(-0.38, 0.03, 0.019), at(-0.5, 0.02, 0.012, x=0.015), at(-0.64, 0.012, 0.003, x=0.05)], sides=5, sub=1, start='cone', end='point', far=(3, [0, 2]), slot=LIMB)
    shapes = {'body': body, 'head': head, 'tail': tail, 'tip': tip}
    for name, (x, y, z), fore in (('leg.fr', FORE, True), ('leg.rr', HIND, False)):
        shapes[name] = leg(coarse, x, y, z, fore)
        shapes[name[:-1] + 'l'] = Shape(coarse).add(leg(coarse, x, y, z, fore)).mirror_only()
    return shapes


assemble(__file__, COLOURS, build, kind='alone', parents={'tip': 'tail'},
         origins={'head': NECK, 'tail': TAIL, 'tip': TIP, 'leg.fr': FORE, 'leg.fl': (-FORE[0], *FORE[1:]), 'leg.rr': HIND, 'leg.rl': (-HIND[0], *HIND[1:])},
         shade={'body': dict(reach=0.12), 'head': dict(reach=0.12), 'tail': dict(reach=0.1), 'tip': dict(reach=0.08)})
