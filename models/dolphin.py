# A bottlenose dolphin in the middle of a leap: slate grey, a shade lighter on its flanks and pale below, a round brow over a short beak, a back fin
# that leans back to a point, two flippers and flukes lying flat.
#
# Traced from photographs of one leaping from the side and of another (iNaturalist, under open licences): six times as long as it is deep,
# its back fin halfway along, its beak a twelfth of its length. As large as life (3.3 m). Its middle is at 0.8 m.
#
# Its nodes: body and tail, which beats up and down from behind the back fin.
#
#   Blender -b --factory-startup -P models/dolphin.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.small import eyes
from kit.swamp.birds import feathers

COLOURS = ['#5a666f', '#3f4850', '#cfd3d2', '#7c8890', '#15171a', '#e3e2dc']
GREY, BACK, BELLY, FLANK, DARK, LIP = range(6)

UP = 0.8
BEND = (0, -0.45, UP - 0.02)


def coat(u, angle, p):
    return BACK if angle < 58 else BELLY if angle > 126 else FLANK if angle > 92 else GREY


def back(u, angle, p):
    """The same on a tube that runs backwards, whose angle is counted from below."""
    return coat(u, 180 - angle, p)


def build(coarse):
    z = UP
    body = Shape(coarse)
    body.tube([at(-0.62, z - 0.05, 0.17, 0.2), at(-0.2, z, 0.25, 0.27, 0.27), at(0.25, z + 0.01, 0.29, 0.29, 0.3), at(0.7, z - 0.03, 0.26, 0.26, 0.26), at(1.0, z - 0.1, 0.2, 0.2, 0.19), at(1.17, z - 0.165, 0.13, 0.13, 0.12), at(1.26, z - 0.21, 0.07, 0.065)],
              sides=12, sub=2, start='cone', end='dome', far=(6, [0, 2, 4, 6]), slot=coat)
    body.tube([at(1.14, z - 0.215, 0.085, 0.05), at(1.32, z - 0.27, 0.05, 0.034), at(1.44, z - 0.31, 0.028, 0.02)], sides=8, start='cone', end='dome', far=(4, None), slot=lambda u, angle, p: LIP if angle > 100 else GREY)
    # The back fin, leaning back.
    fin = [at(0.2, z + 0.24, 0.03, 0.03), at(-0.02, z + 0.36, 0.024, 0.1), at(-0.16, z + 0.48, 0.012, 0.05), at(-0.24, z + 0.54, 0.004, 0.008)]
    body.tube(fin, sides=4, start='flat', end='flat', far=(4, [0, 1, 3]), slot=BACK)
    body.tube([at(0.12, z + 0.25, 0.03, 0.03), at(-0.22, z + 0.3, 0.012, 0.06)], sides=4, start='flat', end='flat', far=(4, None), slot=BACK)
    flipper = Shape(coarse).tube([at(0.66, z - 0.17, 0.11, 0.035, x=0.16), at(0.54, z - 0.29, 0.1, 0.022, x=0.36), at(0.36, z - 0.36, 0.04, 0.008, x=0.48)], sides=6, sub=1, start='cone', end='dome', side=(0.3, 1, 0), far=(4, None), slot=BACK)
    body.add(flipper.mirror())
    if not coarse:
        eyes(body, (0.168, 1.06, z - 0.14), (0.016, 0.026, 0.022), DARK)
    tail = Shape(coarse)
    tail.tube([at(-0.3, z - 0.01, 0.235, 0.26), at(-0.75, z - 0.07, 0.15, 0.185), at(-1.2, z - 0.19, 0.06, 0.105), at(-1.5, z - 0.3, 0.035, 0.05), at(-1.62, z - 0.34, 0.03, 0.02)], sides=10, sub=1, start='cone', end='cone', far=(5, [0, 2, 4]), slot=back)
    rows = [[(0.0, -1.48, z - 0.285), (0.12, -1.54, z - 0.305), (0.4, -1.78, z - 0.385)], [(0.0, -1.66, z - 0.345), (0.14, -1.74, z - 0.37), (0.42, -1.84, z - 0.405)]]
    feathers(tail, rows, [BACK], thick=0.03)
    other = [[(-x, y, h) for x, y, h in reversed(row)] for row in rows]
    feathers(tail, other, [BACK], thick=0.03)
    return {'body': body, 'tail': tail}


assemble(__file__, COLOURS, build, kind='alone', origins={'tail': BEND}, shade={one: dict(reach=0.5, floor=False) for one in ('body', 'tail')})
