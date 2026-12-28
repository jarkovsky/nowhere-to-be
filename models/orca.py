# An orca: a full black body, white under the chin and along the belly with an arm of it running up the flank, a
# white patch behind the eye, a grey saddle behind a tall straight fin, round paddles and broad flukes. Larger than
# life in the fin, so it is known at once. The middle of its body is at 0.7 m.
#   Blender -b --factory-startup -P models/orca.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#25282e', '#f1f0ea', '#7f8790', '#14161a']
BLACK, WHITE, SADDLE, DARK = range(4)


def build(coarse):
    z = 0.7
    body = Shape(coarse)
    body.tube([
        at(-3.3, z + 0.04, 0.09, 0.12, 0.12), at(-2.8, z + 0.03, 0.13, 0.22, 0.22), at(-2.1, z + 0.01, 0.28, 0.36, 0.36), at(-1.3, z, 0.45, 0.48, 0.48),
        at(-0.4, z, 0.58, 0.58, 0.56), at(0.5, z, 0.6, 0.58, 0.56), at(1.3, z, 0.54, 0.5, 0.5), at(1.95, z - 0.01, 0.43, 0.38, 0.4),
        at(2.45, z - 0.03, 0.29, 0.25, 0.27), at(2.75, z - 0.05, 0.15, 0.13, 0.14),
    ], sides=12, start='cone', end=('dome', 0.08), far=(6, [0, 2, 4, 6, 8, 9]), slot=lambda u, angle, p: WHITE if coarse and angle > 125 else BLACK)
    fin = Shape(coarse)
    fin.tube([at(0.1, z + 0.4, 0.09, 0.5, 0.42), at(-0.08, z + 0.95, 0.065, 0.32, 0.26), at(-0.26, z + 1.4, 0.045, 0.19, 0.15), at(-0.42, z + 1.72, 0.02, 0.08, 0.06)],
             sides=6, start='flat', end='dome', far=(3, [0, 3]), slot=BLACK)
    flukes = Shape(coarse)
    flukes.tube([at(-3.2, z + 0.05, 0.36, 0.05, x=0.0), at(-3.42, z + 0.05, 0.27, 0.045, x=0.5), at(-3.72, z + 0.05, 0.1, 0.03, x=1.02)],
                sides=6, side=(0, 1, 0), start='flat', end='dome', far=(3, [0, 2]), slot=BLACK)
    paddle = Shape(coarse)
    paddle.tube([at(1.45, z - 0.28, 0.2, 0.09, x=0.4), at(1.25, z - 0.46, 0.27, 0.07, x=0.8), at(1.0, z - 0.58, 0.21, 0.05, x=1.15), at(0.85, z - 0.62, 0.09, 0.03, x=1.32)],
                sides=6, side=(0, 1, 0), start='flat', end='dome', far=(3, [0, 2]), slot=BLACK)
    if not coarse:
        # White from the chin along the belly, with an arm of it swept up the flank, and grey behind the fin.
        body.patch(lambda p: p.z < z - 0.3 + 0.12 * max(0, p.y - 1.2) and p.y > -2.4, WHITE)
        body.patch(lambda p: ((p.y + 1.15 + (p.z - z) * 0.9) / 0.62) ** 2 + ((p.z - z + 0.2) / 0.3) ** 2 < 1, WHITE)
        body.patch(lambda p: p.z > z + 0.3 and ((p.y + 0.62) / 0.42) ** 2 + (abs(p.x) / 0.5) ** 2 < 1, SADDLE)
        body.patch(lambda p: ((p.y - 1.72) / 0.33) ** 2 + ((p.z - z - 0.17 + (p.y - 1.72) * 0.2) / 0.1) ** 2 < 1, WHITE)
    body.add(fin)
    body.add(flukes.mirror())
    body.add(paddle.mirror())
    return {'body': body}


assemble(__file__, COLOURS, build, {}, kind='alone', shade={'body': dict(reach=0.5, floor=False)})
