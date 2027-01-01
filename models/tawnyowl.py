# A tawny owl sitting: a round head as wide as its body with two dark eyes in pale discs and a dark line down between them, a mottled brown
# coat streaked down the breast, pale bars at its shoulders, feathered feet and a short tail.
#
# Traced from photographs of one on a branch in the snow and of two in a beech (iNaturalist, under open licences): the head is a third
# of its height and as wide as the body at the shoulders. Larger than life (0.72 m high). It stands on y = 0, its tail hanging
# below that behind it.
#
# Its nodes: body and head, which turns right round.
#
#   Blender -b --factory-startup -P models/tawnyowl.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import math

from mathutils import Vector
from mathutils.bvhtree import BVHTree

from kit.animal import assemble
from kit.forms import Shape, at
from kit.highlands import flecks
from kit.small import eyes
from kit.swamp.birds import feathers

COLOURS = ['#7d6146', '#c9b393', '#4b3827', '#e5d8be', '#17130f', '#cbb87e', '#a08360']
BROWN, BREAST, STREAK, DISC, EYE, BILL, PALE = range(7)

NECK = (0, 0.02, 0.46)


def streaks(shape, points, slot, wide=0.01, long=0.022):
    """Upright marks flat on the plumage nearest each of `points`."""
    tree = BVHTree.FromPolygons(shape.points, shape.faces)
    for point in points:
        spot, normal, _, _ = tree.find_nearest(Vector(point))
        up = (Vector((0, 0, 1)) - normal * normal.z).normalized()
        across = up.cross(normal)
        base = len(shape.points)
        shape.points += [spot - normal * 0.003 + step for step in (up * long, across * -wide, up * -long, across * wide)] + [spot + normal * 0.004]
        shape.faces += [tuple(base + k for k in reversed(range(4)))] + [(base + k, base + (k + 1) % 4, base + 4) for k in range(4)]
        shape.slots += [slot] * 5


def build(coarse):
    body = Shape(coarse)
    # From the feet up to the neck: it sits bolt upright.
    body.tube([at(0.03, 0.03, 0.09, 0.08), at(0.02, 0.12, 0.155, 0.13, 0.13), at(0.0, 0.28, 0.18, 0.155, 0.15), at(0.005, 0.42, 0.165, 0.14, 0.14), at(0.02, 0.5, 0.1)],
              sides=12, sub=1, start='cone', end='cone', side=(1, 0, 0), far=(5, [0, 2, 4]), slot=lambda u, angle, p: BREAST if p.y > 0.055 else BROWN)
    wing = Shape(coarse).tube([at(0.03, 0.45, 0.03, 0.05, x=0.15), at(-0.01, 0.3, 0.035, 0.11, x=0.17), at(-0.07, 0.12, 0.022, 0.07, x=0.12), at(-0.11, -0.03, 0.006, 0.012, x=0.045)],
                              sides=6, start='dome', end='point', side=(1, 0, 0), far=(3, [0, 1, 3]), slot=lambda u, angle, p: STREAK if u > 2 else BROWN)
    body.add(wing.mirror())
    feathers(body, [[(-0.05, -0.08, 0.1), (0.05, -0.08, 0.1)], [(-0.065, -0.15, -0.12), (0.065, -0.15, -0.12)]], [STREAK], thick=0.012)
    if not coarse:
        # Streaks down its breast, each from the front of it.
        for k in range(17):
            a = -0.95 + 1.9 * ((k * 0.618) % 1)
            h = 0.1 + 0.33 * (k + 0.5) / 17
            r = 0.17 - 0.9 * (h - 0.28) ** 2
            x, y = math.sin(a) * r, math.cos(a) * (r - 0.02)
            body.ball((x, y, h), (0.011, 0.008, 0.032), sides=4, rings=2, slot=STREAK)
        for k in range(4):
            body.add(Shape().ball((0.176 + 0.006 * min(k, 2), 0.03 - 0.014 * k, 0.43 - 0.055 * k), (0.012, 0.026, 0.014), sides=5, rings=2, slot=DISC).mirror())
        # Bars and streaks over its back and wings, dark and pale.
        for slot, shift in ((STREAK, 0), (PALE, 0.5)):
            marks = []
            for k in range(14):
                turn = -1.5 + 3.0 * (((k + shift) * 0.618) % 1)
                marks.append((math.sin(turn) * 0.3, -math.cos(turn) * 0.3, 0.12 + 0.34 * (k + shift) / 14))
            streaks(body, marks, slot)
        for x in (0.05, 0.08):
            for side in (1, -1):
                body.tube([at(0.07, 0.03, 0.026, x=side * x), at(0.13, 0.008, 0.008, x=side * x * 1.1)], sides=5, start='cone', end='cone', slot=PALE)
    head = Shape(coarse)
    head.tube([at(-0.14, 0.57, 0.06), at(-0.09, 0.575, 0.135, 0.12), at(0.01, 0.575, 0.172, 0.148, 0.14), at(0.09, 0.572, 0.15, 0.13, 0.125), at(0.125, 0.57, 0.09, 0.08)],
              sides=12, sub=1, start='cone', end='cone', far=(5, [0, 2, 4]), slot=BROWN)
    if not coarse:
        # A disc round each eye, a dark line between them and white brows.
        head.add(Shape().ball((0.066, 0.105, 0.575), (0.072, 0.036, 0.086), sides=10, rings=4, slot=DISC).mirror())
        eyes(head, (0.06, 0.134, 0.585), (0.029, 0.014, 0.031), EYE, sides=8, rings=4)
        head.ball((0, 0.128, 0.64), (0.014, 0.018, 0.056), sides=5, rings=3, slot=STREAK)
        head.tube([at(0.125, 0.575, 0.018, 0.016), at(0.155, 0.555, 0.013), at(0.158, 0.52, 0.003)], sides=5, start='cone', end='point', slot=BILL)
        flecks(head, [((math.sin(k * 2.4) * 0.11, -0.08 + 0.14 * ((k * 0.618) % 1), 0.75), 0.014, 0.024) for k in range(12)], STREAK)
    return {'body': body, 'head': head}


assemble(__file__, COLOURS, build, kind='alone', origins={'head': NECK}, shade={'body': dict(reach=0.25, floor=False), 'head': dict(reach=0.15, floor=False)})
