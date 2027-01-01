# A green turtle hauling itself down the sand: a low shell like a drop, brown with a lighter heart to each of its plates and a pale rim, long
# fore flippers like oars, short ones behind, and a blunt beaked head, all scaled dark with pale seams.
#
# Traced from photographs of one from straight above and of one on grass (iNaturalist, under open licences): its shell is a fifth
# longer than it is broad; the fore flippers are two thirds of the shell, the head a quarter. Larger than life (1.55 m from beak to
# tail).
#
# Its nodes: body, head and flipper.fr, .fl, .rr and .rl.
#
#   Blender -b --factory-startup -P models/seaturtle.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import math

from kit.animal import assemble
from kit.forms import Shape, at
from kit.highlands import flecks
from kit.small import eyes
from kit.swamp.birds import left

COLOURS = ['#4f4026', '#9a6a30', '#b7a777', '#55564a', '#d8cfae', '#15130f', '#6d6c58']
SHELL, HEART, RIM, SKIN, BELLY, DARK, SCALE = range(7)

NECK = (0, 0.5, 0.17)
FORE = (0.33, 0.34, 0.13)
HIND = (0.27, -0.44, 0.1)


def build(coarse):
    body = Shape(coarse)
    body.tube([at(-0.68, 0.11, 0.09, 0.03, 0.05), at(-0.5, 0.13, 0.27, 0.12, 0.1), at(-0.2, 0.14, 0.46, 0.235, 0.12), at(0.12, 0.15, 0.53, 0.27, 0.13), at(0.38, 0.15, 0.44, 0.2, 0.12), at(0.54, 0.15, 0.24, 0.09, 0.09)],
              sides=14, sub=1, start='cone', end='cone', far=(6, [0, 1, 3, 4, 5]), slot=lambda u, angle, p: BELLY if angle > 112 else RIM if angle > 82 else SHELL)
    if not coarse:
        # The plates: five down its back and four down each flank, lighter at heart.
        plates = [((0, 0.42 - 0.235 * k, 0.5), 0.085 - 0.012 * abs(k - 1.5), 0.085) for k in range(5)]
        for side in (1, -1):
            plates += [((side * (0.27 - 0.03 * abs(k - 1)), 0.34 - 0.24 * k, 0.5), 0.1 - 0.012 * k, 0.085) for k in range(4)]
        flecks(body, plates, HEART, high=0.007, sides=6)
        body.tube([at(-0.66, 0.1, 0.035, 0.025), at(-0.8, 0.07, 0.008)], sides=5, start='cone', end='point', slot=SKIN)
    head = Shape(coarse)
    head.tube([at(0.4, 0.16, 0.12, 0.09), at(0.58, 0.19, 0.085, 0.075), at(0.7, 0.215, 0.102, 0.09), at(0.82, 0.21, 0.085, 0.075), at(0.9, 0.19, 0.045, 0.045)],
              sides=9, sub=1, start='cone', end='dome', far=(4, [0, 2, 4]), slot=lambda u, angle, p: BELLY if angle > 125 else SKIN)
    if not coarse:
        flecks(head, [((x, y, 0.35), 0.022, 0.026) for x, y in ((0, 0.66), (0.045, 0.72), (-0.045, 0.72), (0, 0.77), (0.05, 0.63), (-0.05, 0.63))], SCALE, sides=6)
        eyes(head, (0.082, 0.79, 0.235), (0.016, 0.024, 0.022), DARK)
    fore, hind = Shape(coarse), Shape(coarse)
    x, y, z = FORE
    # An oar: out from the shoulder, forward to its elbow and swept back to the tip.
    fore.tube([at(y, z + 0.02, 0.09, 0.055, x=x - 0.06), at(y + 0.09, z - 0.01, 0.105, 0.035, x=x + 0.16), at(y + 0.07, z - 0.05, 0.095, 0.022, x=x + 0.36), at(y - 0.05, z - 0.09, 0.06, 0.014, x=x + 0.54), at(y - 0.13, z - 0.105, 0.02, 0.008, x=x + 0.62)],
              sides=6, sub=1, start='cone', end='dome', side=(0.2, 1, 0), far=(4, [0, 2, 4]), slot=SKIN)
    hx, hy, hz = HIND
    hind.tube([at(hy, hz + 0.01, 0.07, 0.04, x=hx - 0.05), at(hy - 0.09, hz - 0.03, 0.085, 0.022, x=hx + 0.1), at(hy - 0.21, hz - 0.07, 0.065, 0.012, x=hx + 0.19)],
              sides=6, sub=1, start='cone', end='dome', side=(0.8, 0.6, 0), far=(4, None), slot=SKIN)
    if not coarse:
        flecks(fore, [((x + 0.08 + 0.1 * k, y + 0.07 + d - 0.05 * max(0, k - 2), 0.4), 0.036 - 0.004 * k, 0.022) for k in range(5) for d in (-0.035, 0.035)], SCALE)
    return {'body': body, 'head': head, 'flipper.fr': fore, 'flipper.fl': Shape(coarse).add(fore).mirror_only(), 'flipper.rr': hind, 'flipper.rl': Shape(coarse).add(hind).mirror_only()}


assemble(__file__, COLOURS, build, kind='alone', origins={'head': NECK, 'flipper.fr': FORE, 'flipper.fl': left(FORE), 'flipper.rr': HIND, 'flipper.rl': left(HIND)}, shade={'body': dict(reach=0.3), 'head': dict(reach=0.15)})
