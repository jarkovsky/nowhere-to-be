# A spider monkey hanging by its hands: long thin limbs nearly black at their ends, a russet back,
# a pale belly, a bare face under a dark cap, and a tail longer than itself that curls at its
# end. What it hangs from is at 2 m, and its arms turn at the shoulder.
#   Blender -b --factory-startup -P models/spidermonkey.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#8a5531', '#3d2b20', '#dcbf94', '#c99c78', '#17120f', '#6d4227']
FUR, DARK, PALE, SKIN, EYE, LIMB = range(6)

BAR = 2.0
NECK = (0, 0.03, BAR - 0.52)
TAIL = (0, -0.1, BAR - 1.1)
SHOULDER = (0.15, 0, BAR - 0.6)
HIP = (0.1, 0.0, BAR - 1.1)


def build(coarse):
    z = BAR
    body = Shape(coarse)
    body.tube([
        at(-0.02, z - 1.24, 0.06),
        at(-0.01, z - 1.17, 0.13, 0.12, 0.12),
        at(0.02, z - 0.98, 0.145, 0.12, 0.15),
        at(0.0, z - 0.76, 0.165, 0.135, 0.15),
        at(0.0, z - 0.6, 0.15, 0.115, 0.125),
        at(0.01, z - 0.48, 0.08),
    ], sides=10, sub=2, start='cone', end='cone', far=(5, [0, 2, 3, 5]),
        slot=lambda u, angle, p: PALE if angle > 125 and 0.8 < u else FUR)

    head = Shape(coarse)
    head.ball((0, 0.03, z - 0.37), (0.15, 0.155, 0.155), sides=10, rings=5, slot=FUR)
    if coarse:
        head.ball((0, 0.14, z - 0.42), (0.1, 0.09, 0.09), slot=SKIN)
    else:
        # The bare face, a mask set into the fur, with the brow and the cap over it.
        head.patch(lambda p: p.y > 0.09 and abs(p.x) < 0.115 and z - 0.49 < p.z < z - 0.3, SKIN)
        head.patch(lambda p: p.z > z - 0.265 or (p.y > 0.06 and p.z > z - 0.3), DARK)
        head.ball((0, 0.165, z - 0.435), (0.078, 0.07, 0.058), sides=8, rings=4, slot=SKIN)
        head.ball((0, 0.235, z - 0.412), (0.026, 0.01, 0.014), sides=4, rings=3, slot=EYE)
        side = Shape()
        side.ball((0.054, 0.168, z - 0.358), (0.024, 0.014, 0.024), sides=6, rings=3, slot=EYE)
        side.ball((0.152, 0.02, z - 0.37), (0.022, 0.046, 0.05), sides=6, rings=3, slot=SKIN)
        # Whiskers of pale fur along its cheeks.
        side.tube([at(0.06, z - 0.33, 0.02, x=0.13), at(0.08, z - 0.44, 0.034, x=0.122), at(0.09, z - 0.54, 0.006, x=0.09)],
                  sides=4, slot=PALE, start='cone', end='point')
        head.add(side.mirror())

    arm = Shape(coarse)
    arm.tube([
        at(0.0, z - 0.66, 0.06, x=0.13), at(-0.01, z - 0.52, 0.056, x=0.19), at(-0.04, z - 0.3, 0.043, x=0.235),
        at(-0.01, z - 0.12, 0.034, x=0.205), at(0.01, z - 0.0, 0.03, x=0.17),
    ], sides=6, sub=2, start='cone', end='dome', far=(3, [0, 2, 4]), slot=lambda u, angle, p: LIMB if u < 1.8 else DARK)
    if not coarse:
        # A hook of a hand over the bar.
        arm.tube([at(-0.03, z - 0.02, 0.03, 0.02, x=0.17), at(-0.045, z + 0.075, 0.036, 0.02, x=0.165), at(0.03, z + 0.115, 0.036, 0.018, x=0.165),
                  at(0.085, z + 0.05, 0.026, 0.014, x=0.165)], sides=5, slot=DARK, start='cone', end='dome')
    leg = Shape(coarse)
    leg.tube([
        at(-0.01, z - 1.08, 0.075, 0.09, x=0.085), at(0.11, z - 1.2, 0.064, x=0.12), at(0.21, z - 1.3, 0.044, x=0.135),
        at(0.15, z - 1.46, 0.036, x=0.13), at(0.09, z - 1.6, 0.03, x=0.12),
    ], sides=6, start='cone', end='dome', far=(3, [0, 2, 4]), slot=lambda u, angle, p: LIMB if u < 1.8 else DARK)
    if not coarse:
        leg.tube([at(0.06, z - 1.62, 0.028, 0.024, x=0.12), at(0.17, z - 1.66, 0.038, 0.02, x=0.125), at(0.27, z - 1.63, 0.022, 0.012, x=0.125)],
                 sides=5, slot=DARK, start='cone', end='dome')
    tail = Shape(coarse)
    tail.tube([
        at(-0.08, z - 1.1, 0.045), at(-0.26, z - 1.2, 0.042), at(-0.42, z - 1.42, 0.038), at(-0.4, z - 1.68, 0.034),
        at(-0.24, z - 1.8, 0.03), at(-0.12, z - 1.7, 0.026), at(-0.16, z - 1.59, 0.012),
    ], sides=6, sub=2, start='cone', end='dome', far=(3, [0, 2, 4]), slot=lambda u, angle, p: LIMB if u < 1.5 else DARK)
    return {'body': body, 'head': head, 'tail': tail, 'arm.r': arm, 'leg.r': leg,
            'arm.l': Shape(coarse).add(arm).mirror_only(), 'leg.l': Shape(coarse).add(leg).mirror_only()}


def left(spot):
    return (-spot[0], spot[1], spot[2])


assemble(__file__, COLOURS, build, kind='alone', shade={'body': dict(floor=False, reach=0.4), 'arm.r': dict(floor=False, reach=0.3), 'arm.l': dict(floor=False, reach=0.3)},
         origins={'head': NECK, 'tail': TAIL, 'arm.r': SHOULDER, 'arm.l': left(SHOULDER), 'leg.r': HIP, 'leg.l': left(HIP)})
