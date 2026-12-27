# A manatee: a great grey barrel that runs without a neck into a small head with a square bristled
# muzzle, two flippers with nails on them and a round paddle of a tail. The water's face is at 0.72 m,
# where its back would be awash.
#   Blender -b --factory-startup -P models/manatee.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#7d8c93', '#9ba19c', '#6b7a82', '#aeaaa0', '#23211f', '#75877f']
HIDE, PALE, DEEP, MUZZLE, DARK, ALGAE = range(6)


def build(coarse):
    z = 0.72
    body = Shape(coarse)
    body.tube([
        at(-2.75, z - 0.02, 0.3, 0.02), at(-2.6, z - 0.02, 0.5, 0.036), at(-2.3, z - 0.02, 0.53, 0.05), at(-2.0, z - 0.01, 0.36, 0.1), at(-1.75, z, 0.32, 0.2, 0.2),
        at(-1.2, z, 0.5, 0.38, 0.4), at(-0.4, z, 0.68, 0.5, 0.52), at(0.35, z, 0.66, 0.48, 0.5), at(0.95, z - 0.02, 0.47, 0.38, 0.4), at(1.3, z - 0.02, 0.35, 0.3, 0.31),
        at(1.6, z - 0.04, 0.3, 0.24, 0.25), at(1.82, z - 0.09, 0.25, 0.16, 0.18), at(1.94, z - 0.12, 0.2, 0.12, 0.14),
    ], sides=12, start='dome', end=('dome', 0.05), far=(5, [0, 2, 3, 5, 7, 10, 12]),
        slot=lambda u, angle, p: MUZZLE if u > 10.6 else PALE if angle > 118 and u > 4 else ALGAE if angle < 28 and 5 < u < 7 else DEEP if u < 3 else HIDE)
    if not coarse:
        side = Shape()
        side.tube([at(0.85, z - 0.2, 0.14, 0.09, x=0.42), at(0.72, z - 0.34, 0.16, 0.06, x=0.72), at(0.5, z - 0.42, 0.16, 0.04, x=0.95), at(0.36, z - 0.44, 0.1, 0.03, x=1.06)],
                  sides=6, sub=2, start='cone', end='dome', slot=DEEP)
        side.ball((0.235, 1.55, z + 0.09), (0.02, 0.028, 0.028), sides=6, rings=3, slot=DARK)
        side.ball((0.07, 1.985, z - 0.04), (0.024, 0.016, 0.016), sides=5, rings=3, slot=DARK)
        body.add(side.mirror())
    return {'body': body}


assemble(__file__, COLOURS, build, {}, kind='alone', shade={'body': dict(reach=0.5, floor=False)})
