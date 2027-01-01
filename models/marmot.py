# An alpine marmot standing up to look about: a stout pear of a body on two flat feet, its short arms hanging before a rusty breast, a
# broad blunt head, grey on top and pale round the nose, with small ears set low, and a bushy tail with a dark tip that it leans on.
#
# Traced from a photograph of one on a pass in the Alps, turned a little from the front, and others from the side (iNaturalist,
# under open licences): it is a little over twice as high as it is wide at the hips; the head is a little under a quarter of
# its height, and its arms reach from the breast to the belly. Larger than life, like every animal here: 1.05 m high.
#
#   Blender -b --factory-startup -P models/marmot.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.small import eyes

COLOURS = ['#94744e', '#b98f58', '#6b5744', '#cdbb98', '#1d1815', '#4a3a2d', '#7f6444', '#d98a3c']
FUR, GOLD, CROWN, PALE, BLACK, DARK, BACK, TEETH = range(8)

NECK = (0, 0.0, 0.76)
SHOULDER = (0.17, 0.06, 0.65)
TAIL = (0, -0.17, 0.12)


def build(coarse):
    body = Shape(coarse)
    # It runs upward, so its "up" side is its back.
    body.tube([at(-0.02, 0.06, 0.17, 0.15, 0.12), at(-0.03, 0.17, 0.245, 0.21, 0.19), at(-0.02, 0.33, 0.245, 0.205, 0.205), at(0.0, 0.5, 0.21, 0.175, 0.185), at(0.01, 0.64, 0.18, 0.15, 0.16), at(0.015, 0.76, 0.15, 0.13, 0.13), at(0.02, 0.85, 0.09)],
              sides=12, sub=1, start='dome', end='cone', far=(5, [0, 2, 4, 6]), slot=lambda u, angle, p: GOLD if angle > 118 else BACK if angle < 56 else FUR)
    # Its thighs, and its feet flat on the rock.
    thigh = Shape(coarse).ball((0.17, 0.05, 0.18), (0.095, 0.15, 0.16), sides=8, rings=5, slot=FUR)
    thigh.tube([at(-0.02, 0.04, 0.05, 0.045, 0.04, x=0.14), at(0.13, 0.034, 0.055, 0.036, 0.034, x=0.15), at(0.23, 0.02, 0.05, 0.02, x=0.16)], sides=6, start='dome', end='dome', far=(3, None), slot=DARK)
    body.add(thigh.mirror())

    head = Shape(coarse)
    head.tube([at(-0.01, 0.74, 0.13, 0.13), at(-0.005, 0.83, 0.15, 0.14, 0.14), at(0.03, 0.92, 0.15, 0.118, 0.125), at(0.105, 0.94, 0.14, 0.095, 0.12), at(0.17, 0.91, 0.108, 0.068, 0.095), at(0.215, 0.888, 0.072, 0.05, 0.066)],
              sides=10, start='cone', end=('dome', 0.03), far=(5, [0, 2, 3, 5]), slot=lambda u, angle, p: PALE if u > 3.9 else CROWN if angle < 62 and u > 1 else GOLD if angle > 116 else FUR)
    if not coarse:
        eyes(head, (0.108, 0.135, 0.958), (0.015, 0.02, 0.02), BLACK)
        head.ball((0, 0.25, 0.905), (0.032, 0.018, 0.02), sides=6, rings=3, slot=BLACK)
        head.tube([at(0.222, 0.85, 0.016, 0.01), at(0.226, 0.805, 0.014, 0.008)], sides=4, start='flat', end='flat', slot=TEETH)
        head.add(Shape().ball((0.138, 0.01, 0.975), (0.022, 0.032, 0.036), sides=6, rings=3, slot=CROWN).mirror())

    arm = Shape(coarse)
    x, y, z = SHOULDER
    arm.tube([at(y - 0.02, z + 0.03, 0.06, 0.07, x=x * 0.85), at(y + 0.035, z - 0.08, 0.05, 0.055, x=x + 0.012), at(y + 0.095, z - 0.19, 0.036, 0.04, x=x - 0.02), at(y + 0.16, z - 0.235, 0.032, 0.034, x=x - 0.05), at(y + 0.19, z - 0.285, 0.026, 0.024, x=x - 0.055)],
             sides=7, start='cone', end='dome', far=(3, [0, 2, 4]), slot=lambda u, angle, p: DARK if u > 3 else GOLD if u > 1.2 else FUR)

    tail = Shape(coarse)
    tail.tube([at(-0.14, 0.13, 0.05), at(-0.24, 0.075, 0.06, 0.055), at(-0.36, 0.075, 0.07, 0.06), at(-0.46, 0.12, 0.062, 0.055), at(-0.52, 0.19, 0.03)], sides=7, start='cone', end='dome', far=(3, [0, 2, 4]), slot=lambda u, angle, p: DARK if u > 2 else BACK)
    return {'body': body, 'head': head, 'leg.fr': arm, 'leg.fl': Shape(coarse).add(arm).mirror_only(), 'tail': tail}


assemble(__file__, COLOURS, build, kind='alone', shade={'body': dict(reach=0.3), 'head': dict(reach=0.2)},
         origins={'head': NECK, 'tail': TAIL, 'leg.fr': SHOULDER, 'leg.fl': (-SHOULDER[0], SHOULDER[1], SHOULDER[2])})
