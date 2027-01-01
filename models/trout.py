# A brown trout: olive gold, paler below, dark spots over its back and flanks, a square tail and a fat little fin before it. It leaps
# out of the lake now and then.
#
# Traced from photographs of one leaping up a weir, one held on a river bank and two lying on weed (iNaturalist, under open licences):
# four and a half times as long as it is deep, its deepest before the back fin, which stands at half its length. Twice as large
# as life (1.25 m), or nobody would see it. Its middle is at 0.3 m.
#
# Its nodes: body and tail, which bends from just behind its middle.
#
#   Blender -b --factory-startup -P models/trout.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import math

from kit.animal import assemble
from kit.forms import Shape, at
from kit.highlands import flecks
from kit.small import eyes

COLOURS = ['#8a7b46', '#5f5a38', '#d9c489', '#a38a4e', '#2c2618', '#1a1712']
GOLD, BACK, BELLY, FIN, SPOT, DARK = range(6)

UP = 0.3
BEND = (0, -0.16, UP)


def coat(u, angle, p):
    return BACK if angle < 50 else BELLY if angle > 122 else GOLD


def back(u, angle, p):
    """The same on a tube that runs backwards, whose angle is counted from below."""
    return coat(u, 180 - angle, p)


def fin(shape, rows):
    """A thin upright fin, each row `(y, z, half its height)` from its root out."""
    shape.tube([at(y, z, 0.01, high) for y, z, high in rows], sides=4, start='flat', end='flat', slot=FIN, far=(4, None))


def spots(y0, y1, count, high):
    for k in range(count):
        t, s = (k * 0.618) % 1, (k * 0.381 + 0.2) % 1
        y = y0 + (y1 - y0) * t
        turn = (1 if k % 2 else -1) * (0.35 + 1.15 * s)
        yield (math.sin(turn) * 0.1, y, UP + math.cos(turn) * high), 0.013, 0.016


def build(coarse):
    body = Shape(coarse)
    body.tube([at(-0.24, UP, 0.06, 0.1), at(0.0, UP, 0.08, 0.135, 0.13), at(0.2, UP, 0.082, 0.13, 0.13), at(0.4, UP, 0.07, 0.095, 0.1), at(0.53, UP - 0.005, 0.044, 0.052, 0.058), at(0.61, UP - 0.015, 0.018, 0.02)],
              sides=10, sub=1, start='cone', end='dome', far=(4, [0, 2, 4, 5]), slot=coat)
    tail = Shape(coarse)
    tail.tube([at(-0.1, UP, 0.07, 0.115), at(-0.3, UP, 0.045, 0.078), at(-0.46, UP, 0.024, 0.048), at(-0.5, UP, 0.014, 0.05)], sides=8, sub=1, start='cone', end='flat', far=(4, [0, 2, 3]), slot=back)
    fin(tail, [(-0.47, UP, 0.045), (-0.56, UP, 0.1), (-0.65, UP, 0.135)])
    if not coarse:
        body.tube([at(0.16, UP + 0.11, 0.01, 0.03), at(0.06, UP + 0.165, 0.009, 0.05), at(-0.03, UP + 0.15, 0.005, 0.03)], sides=4, start='flat', end='flat', slot=FIN)
        tail.tube([at(-0.32, UP + 0.07, 0.01, 0.015), at(-0.4, UP + 0.095, 0.006, 0.018)], sides=4, start='flat', end='flat', slot=FIN)
        tail.tube([at(-0.28, UP - 0.08, 0.01, 0.02), at(-0.37, UP - 0.13, 0.006, 0.035)], sides=4, start='flat', end='flat', slot=FIN)
        for y, z, out in ((0.36, UP - 0.07, 0.07), (0.02, UP - 0.1, 0.05)):
            side = Shape().tube([at(y, z, 0.025, 0.01, x=0.045), at(y - 0.08, z - 0.05, 0.035, 0.005, x=0.045 + out)], sides=4, start='flat', end='flat', slot=FIN)
            body.add(side.mirror())
        flecks(body, spots(-0.14, 0.44, 26, 0.12), SPOT, sides=4)
        flecks(tail, spots(-0.42, -0.24, 8, 0.06), SPOT, sides=4)
        eyes(body, (0.046, 0.5, UP + 0.022), (0.01, 0.016, 0.016), DARK)
    return {'body': body, 'tail': tail}


assemble(__file__, COLOURS, build, kind='alone', origins={'tail': BEND}, shade={one: dict(reach=0.15, floor=False) for one in ('body', 'tail')})
