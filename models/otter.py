# A river otter as it swims: a long sleek brown body lying in the water, a broad flat head with a pale
# muzzle and throat, small round ears, and a thick tail that runs out to a point. It bends at the neck, the
# waist and the root of its tail. The water's face is at 0.5 m. Larger than life.
#   Blender -b --factory-startup -P models/otter.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#6d4b34', '#523725', '#c9ab84', '#221a16', '#7a563b', '#e3d3b6']
FUR, WET, THROAT, DARK, SHEEN, WHISKER = range(6)

WATER = 0.5
NECK = (0, 0.3, WATER + 0.03)
WAIST = (0, -0.1, WATER + 0.02)
TAIL = (0, -0.58, WATER)


def build(coarse):
    z = WATER
    body = Shape(coarse)
    body.tube([
        at(-0.2, z + 0.0, 0.13, 0.11, 0.12), at(-0.02, z + 0.01, 0.15, 0.125, 0.13), at(0.18, z + 0.02, 0.14, 0.115, 0.125), at(0.36, z + 0.05, 0.1, 0.09, 0.1),
    ], sides=8, sub=2, start='cone', end='cone', far=(4, [0, 1, 3]), slot=lambda u, angle, p: WET if angle > 112 else SHEEN if angle < 40 else FUR)
    if not coarse:
        paws = Shape()
        paws.tube([at(0.2, z - 0.05, 0.05, x=0.1), at(0.24, z - 0.13, 0.036, x=0.15), at(0.33, z - 0.16, 0.044, 0.018, x=0.16)], sides=5, slot=WET, start='cone', end='dome')
        body.add(paws.mirror())

    head = Shape(coarse)
    head.tube([
        at(0.24, z + 0.03, 0.095), at(0.38, z + 0.09, 0.098, 0.085, 0.09), at(0.5, z + 0.125, 0.112, 0.08, 0.085), at(0.6, z + 0.12, 0.095, 0.064, 0.07),
        at(0.68, z + 0.105, 0.07, 0.046, 0.055), at(0.73, z + 0.1, 0.045, 0.034, 0.04),
    ], sides=8, sub=2, start='cone', end='dome', far=(4, [0, 2, 5]),
        slot=lambda u, angle, p: THROAT if angle > (112 if u < 3 else 92) else FUR)
    if not coarse:
        head.ball((0, 0.755, z + 0.122), (0.03, 0.02, 0.02), sides=6, rings=3, slot=DARK)
        side = Shape()
        side.ball((0.095, 0.44, z + 0.175), (0.024, 0.018, 0.026), sides=6, rings=3, slot=WET)
        side.ball((0.074, 0.6, z + 0.162), (0.013, 0.016, 0.016), sides=5, rings=3, slot=DARK)
        for lift, back in ((0.012, 0.02), (-0.008, 0.0)):
            side.tube([at(0.69, z + 0.09, 0.005, x=0.045), at(0.665 - back, z + 0.075 + lift, 0.0015, x=0.17)], sides=3, slot=WHISKER, start='flat', end='point')
        head.add(side.mirror())

    hips = Shape(coarse)
    hips.tube([
        at(-0.04, z + 0.01, 0.12, 0.105, 0.115), at(-0.24, z + 0.02, 0.145, 0.12, 0.125), at(-0.45, z + 0.01, 0.13, 0.105, 0.115), at(-0.62, z, 0.08, 0.07, 0.07),
    ], sides=8, sub=2, way=(0, 1, 0), start='cone', end='cone', far=(4, [0, 1, 3]), slot=lambda u, angle, p: WET if angle > 112 else SHEEN if angle < 40 else FUR)
    if not coarse:
        feet = Shape()
        feet.tube([at(-0.46, z - 0.04, 0.055, x=0.09), at(-0.54, z - 0.09, 0.036, x=0.15), at(-0.68, z - 0.08, 0.06, 0.014, x=0.19)], sides=5, slot=WET, start='cone', end='dome')
        hips.add(feet.mirror())

    tail = Shape(coarse)
    tail.tube([
        at(-0.54, z, 0.082, 0.07, 0.07), at(-0.72, z - 0.01, 0.062, 0.052, 0.052), at(-0.96, z - 0.02, 0.038, 0.032, 0.032), at(-1.2, z - 0.02, 0.006),
    ], sides=6, sub=2, start='cone', end='point', far=(3, None), slot=WET)
    return {'body': body, 'head': head, 'hips': hips, 'tail': tail}


assemble(__file__, COLOURS, build, {'head': NECK, 'hips': WAIST, 'tail': TAIL}, parents={'tail': 'hips'}, kind='alone',
         shade={one: dict(floor=False, reach=0.25) for one in ('body', 'head', 'hips', 'tail')})
