# A red squirrel flat against a trunk, as it runs up one: a slight body with its belly white, all four feet spread and holding on, tall tufts on its ears
# and a tail as long as itself and thicker than its body.
#
# Traced from photographs of squirrels on trunks and branches, from the side (iNaturalist, under open licences): from nose to rump
# it is two and a half times as long as it is deep; the tail is as long again and as wide as the body half way along; the
# ear with its tuft is as high as the head is deep. It is built lying along Y with the trunk as the ground, its tail
# lifted over its back in the curve it has when it sits still; the game stands it on the trunk, and the tail turns at its
# root to stream out behind. Larger than life, like every animal here: 0.62 m from nose to rump.
#
#   Blender -b --factory-startup -P models/squirrel.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.small import eyes

COLOURS = ['#a8522a', '#f1e6d2', '#c26a35', '#8a3f20', '#1d1613', '#d68a4e', '#6e3019']
RED, WHITE, ORANGE, DEEP, BLACK, LIGHT, TUFT = range(7)

NECK = (0, 0.15, 0.14)
TAIL = (0, -0.27, 0.11)
SHOULDER = (0.065, 0.1, 0.1)
HIP = (0.085, -0.17, 0.1)


def build(coarse):
    body = Shape(coarse)
    body.tube([at(-0.32, 0.1, 0.04), at(-0.26, 0.11, 0.09, 0.085, 0.075), at(-0.12, 0.125, 0.112, 0.105, 0.085), at(0.04, 0.12, 0.088, 0.08, 0.075), at(0.14, 0.13, 0.07, 0.068, 0.065), at(0.2, 0.15, 0.05)],
              sides=10, sub=2, start='cone', end='cone', far=(5, [0, 2, 4, 5]), slot=lambda u, angle, p: WHITE if angle > 126 else DEEP if angle < 40 else RED)

    head = Shape(coarse)
    head.tube([at(0.13, 0.135, 0.06), at(0.19, 0.16, 0.066, 0.064, 0.062), at(0.25, 0.172, 0.07, 0.064, 0.062), at(0.31, 0.16, 0.052, 0.046, 0.046), at(0.355, 0.146, 0.03, 0.027, 0.028)],
              sides=10, start='cone', end=('dome', 0.016), far=(4, [0, 2, 4]), slot=lambda u, angle, p: WHITE if angle > 130 else ORANGE if angle > 74 and u > 2 else RED)
    if not coarse:
        eyes(head, (0.06, 0.272, 0.188), (0.012, 0.02, 0.02), BLACK)
        head.ball((0, 0.376, 0.15), (0.011, 0.009, 0.009), sides=5, rings=2, slot=BLACK)
    # An ear, and its tuft.
    ear = Shape(coarse)
    ear.tube([at(0.19, 0.2, 0.028, 0.014, x=0.036), at(0.172, 0.25, 0.03, 0.013, x=0.05), at(0.15, 0.295, 0.02, 0.011, x=0.06), at(0.118, 0.37, 0.003, x=0.072)],
             sides=5, start='flat', end='point', side=(0.85, -0.5, 0), far=(3, [0, 1, 3]), slot=lambda u, angle, p: TUFT if u > 1.2 else LIGHT if angle > 90 else RED)
    head.add(ear.mirror())

    # Up from the rump, close along the back, and out and over at its tip.
    tail = Shape(coarse)
    tail.tube([at(-0.25, 0.11, 0.04), at(-0.35, 0.15, 0.06, 0.055), at(-0.4, 0.26, 0.095, 0.085), at(-0.35, 0.38, 0.115, 0.095), at(-0.24, 0.46, 0.115, 0.09), at(-0.14, 0.53, 0.1, 0.08), at(-0.1, 0.62, 0.075, 0.06), at(-0.14, 0.7, 0.02)],
              sides=9, sub=2, start='cone', end='dome', far=(4, [0, 2, 4, 5, 7]), slot=lambda u, angle, p: LIGHT if angle < 52 and u > 1 else DEEP if angle > 128 else ORANGE)

    def leg(spot, out, ahead, thick, long):
        x, y, z = spot
        shape = Shape(coarse)
        shape.tube([at(y, z + 0.02, thick * 1.5, thick * 1.7, x=x * 0.8), at(y + ahead * 0.4, z - 0.01, thick * 1.1, x=x + out * 0.55), at(y + ahead * 0.85, 0.03, thick * 0.7, x=x + out)],
                   sides=6, start='cone', end='cone', far=(3, [0, 2]), slot=lambda u, angle, p: ORANGE if u > 0.9 else RED)
        shape.tube([at(y + ahead * 0.72, 0.024, thick * 0.66, 0.018, x=x + out), at(y + ahead + long, 0.01, thick * 0.9, 0.01, x=x + out * 1.06)], sides=5, start='cone', end='dome', far=(3, None), slot=ORANGE)
        return shape

    return {'body': body, 'head': head, 'tail': tail, 'leg.fr': leg(SHOULDER, 0.07, 0.11, 0.026, 0.03), 'leg.rr': leg(HIP, 0.075, 0.03, 0.036, 0.085)}


def left(spot):
    return (-spot[0], spot[1], spot[2])


def pair(coarse):
    shapes = build(coarse)
    for one in ('leg.f', 'leg.r'):
        shapes[one + 'l'] = Shape(coarse).add(shapes[one + 'r']).mirror_only()
    return shapes


assemble(__file__, COLOURS, pair, kind='alone', shade={'body': dict(reach=0.14), 'head': dict(reach=0.1), 'tail': dict(reach=0.14)},
         origins={'head': NECK, 'tail': TAIL, 'leg.fr': SHOULDER, 'leg.fl': left(SHOULDER), 'leg.rr': HIP, 'leg.rl': left(HIP)})
