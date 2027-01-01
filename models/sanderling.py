# A sanderling: a small round wader, white below, its back spangled grey and dark, with a straight black bill and quick black legs. Two flocks of
# them run down after each wave and up again before the next.
#
# Traced from photographs of four running on wet sand, from the side (iNaturalist, under open licences): it is egg-shaped, its bill
# as long as its head, its legs as long as its body is deep. Larger than life (0.3 m high), and the game draws it larger again.
# There are two dozen of them, so each is light.
#
# Its nodes: body, leg.r and leg.l, and wing.r and wing.l, which it only spreads to fly.
#
#   Blender -b --factory-startup -P models/sanderling.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.small import eyes
from kit.swamp.birds import feathers, left

COLOURS = ['#a9a49a', '#f7f5ee', '#55504a', '#1f1d1c', '#cfcbc2']
GREY, WHITE, DARK, BLACK, PALE = range(5)

HIP = (0.028, 0.0, 0.125)
SHOULDER = (0.05, 0.05, 0.2)


def build(coarse):
    body = Shape(coarse)
    body.tube([at(-0.19, 0.185, 0.012, 0.01), at(-0.09, 0.18, 0.055, 0.045, 0.045), at(0.02, 0.18, 0.068, 0.055, 0.062), at(0.09, 0.205, 0.05, 0.046, 0.05), at(0.125, 0.25, 0.038), at(0.165, 0.262, 0.03, 0.026)],
              sides=8, sub=1, start='cone', end='dome', far=(4, [0, 2, 4, 5]), slot=lambda u, angle, p: WHITE if angle > 88 else GREY if u > 1 else DARK)
    body.tube([at(0.17, 0.26, 0.011, 0.01), at(0.265, 0.245, 0.003)], sides=4, start='flat', end='point', far=(3, None), slot=BLACK)
    if not coarse:
        eyes(body, (0.027, 0.16, 0.269), (0.006, 0.007, 0.007), BLACK, sides=5, rings=2)
        fold = Shape().tube([at(0.06, 0.205, 0.01, 0.022, x=0.046), at(-0.03, 0.195, 0.014, 0.034, x=0.058), at(-0.2, 0.19, 0.003, 0.004, x=0.014)], sides=5, start='dome', end='point', slot=lambda u, angle, p: PALE if u < 0.6 else DARK)
        body.add(fold.mirror())
    leg = Shape(coarse)
    x, y, z = HIP
    leg.tube([at(y, z + 0.015, 0.011, x=x), at(y - 0.012, z - 0.055, 0.0055, x=x), at(y + 0.002, 0.012, 0.0055, x=x), at(y + 0.03, 0.0, 0.011, 0.004, x=x)], sides=4, start='cone', end='flat', side=(1, 0, 0), far=(3, [0, 3]), slot=BLACK)
    wing = Shape(coarse)
    sx, sy, sz = SHOULDER
    rows = [[(sx - 0.02, sy, sz), (sx + 0.1, sy + 0.03, sz + 0.02), (sx + 0.27, sy - 0.05, sz)],
            [(sx - 0.02, sy - 0.07, sz), (sx + 0.1, sy - 0.05, sz + 0.016), (sx + 0.25, sy - 0.08, sz - 0.002)],
            [(sx - 0.02, sy - 0.12, sz - 0.004), (sx + 0.1, sy - 0.095, sz + 0.01), (sx + 0.235, sy - 0.1, sz - 0.004)]]
    feathers(wing, [rows[0], rows[2]] if coarse else rows, [DARK] if coarse else [DARK, WHITE], thick=0.006, below=None if coarse else [WHITE, PALE])
    return {'body': body, 'leg.r': leg, 'wing.r': wing, 'wing.l': Shape(coarse).add(wing).mirror_only()}


assemble(__file__, COLOURS, build, kind='alone', copies={'leg.l': 'leg.r'}, origins={'leg.r': HIP, 'leg.l': left(HIP), 'wing.r': SHOULDER, 'wing.l': left(SHOULDER)},
         shade={'body': dict(reach=0.1)})
