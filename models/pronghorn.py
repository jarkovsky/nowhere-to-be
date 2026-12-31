# A pronghorn buck: a small quick grazer of the open flats, deep in the barrel on thin pale legs, sandy above and
# white below with the line between them drawn sharp, two white bands across its throat, a dark face, and black
# horns that stand straight up over its eyes, each with one prong forward and a tip hooked back. A doe or a fawn is
# the same without its `horns`. Larger than life, like every animal here (1.3 m at the shoulder).
#   Blender -b --factory-startup -P models/pronghorn.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.wild import details, joints, legs

COLOURS = ['#c18b58', '#f6efe0', '#e0c39c', '#2d2723', '#a87549', '#3a322d']
FUR, WHITE, SHANK, BLACK, SPINE, HORN = range(6)

NECK = (0, 0.5, 1.12)
ELBOW = (0.12, 0.4, 0.76)
STIFLE = (0.125, -0.42, 0.8)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.7, 1.12, 0.05),
        at(-0.63, 1.11, 0.16, 0.18, 0.18),
        at(-0.44, 1.07, 0.225, 0.24, 0.25, n=2.2),
        at(-0.1, 1.01, 0.25, 0.26, 0.29, n=2.1),
        at(0.24, 1.02, 0.24, 0.28, 0.32, n=2.1),
        at(0.47, 1.08, 0.19, 0.24, 0.3),
        at(0.6, 1.12, 0.1, 0.13, 0.15),
        at(0.65, 1.12, 0.05),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 5, 7]),
        slot=lambda u, angle, p: SPINE if angle < 26 and u > 1.4 else FUR)
    # White under a line that steps up behind the shoulder and down again before the haunch.
    body.patch(lambda p: p.z < (1.04 if -0.36 < p.y < 0.2 else 0.84), WHITE)
    body.patch(lambda p: p.y < -0.52 - 0.8 * (p.z - 1.12) ** 2 - 0.3 * abs(p.x), WHITE)

    head = Shape(coarse)
    head.tube([
        at(0.44, 1.1, 0.15, 0.2, 0.24),
        at(0.58, 1.28, 0.115, 0.14, 0.17),
        at(0.67, 1.47, 0.092, 0.1, 0.115),
        at(0.73, 1.6, 0.09, 0.095, 0.11),
        at(0.83, 1.65, 0.1, 0.088, 0.12),
        at(1.0, 1.585, 0.07, 0.062, 0.084),
        at(1.13, 1.52, 0.055, 0.046, 0.052),
    ], sides=8, start='cone', end=('dome', 0.03), far=(4, [0, 2, 4, 6]),
        slot=lambda u, angle, p: BLACK if u > 4.6 and angle < 50 or u > 5.6 and angle < 100 else WHITE if u > 3.4 and angle > 78 else FUR)
    # The two bands across its throat, and the white of its chest below them.
    head.recolour(lambda p, slot: WHITE if slot == FUR and p.y > 0.4 + 0.62 * (p.z - 1.0) and p.z < 1.56 and (1.38 < p.z < 1.46 or p.z < 1.24) else None)
    if not coarse:
        head.add(details(((0.075, 0.75, 1.69), 0.17), (0.092, 0.87, 1.66), (0, 1.165, 1.535), (FUR, BLACK)))
        # A buck's dark cheek.
        head.add(Shape().ball((0.082, 0.78, 1.555), (0.02, 0.034, 0.05), sides=5, rings=2, slot=BLACK).mirror())

    horns = Shape(coarse)
    horns.tube([
        at(0.85, 1.72, 0.03, 0.045, x=0.055), at(0.87, 1.86, 0.026, 0.044, x=0.085), at(0.885, 1.95, 0.021, 0.034, x=0.115),
        at(0.87, 2.04, 0.017, 0.022, x=0.13), at(0.815, 2.1, 0.013, 0.014, x=0.122), at(0.76, 2.085, 0.005, x=0.11),
    ], sides=5, sub=1, start='flat', end='point', far=(3, [0, 2, 5]), slot=HORN)
    if not coarse:
        horns.tube([at(0.875, 1.9, 0.018, 0.03, x=0.095), at(0.945, 1.99, 0.013, 0.02, x=0.11), at(0.965, 2.05, 0.004, x=0.115)],
                   sides=4, start='cone', end='point', slot=HORN)
    horns.mirror()

    fore, hind = legs(coarse, ELBOW, STIFLE, 0.8, (FUR, SHANK, SHANK, BLACK))
    if not coarse:
        body.tube([at(-0.64, 1.24, 0.035, 0.03), at(-0.72, 1.21, 0.035, 0.03), at(-0.75, 1.13, 0.008)], sides=4, start='cone', end='point', slot=WHITE)
    return {'body': body, 'head': head, 'horns': horns, 'leg.fr': fore, 'leg.rr': hind}


assemble(__file__, COLOURS, build, shadow=(0.55, 0.8, 0.12), parents={'horns': 'head'}, **joints(NECK, ELBOW, STIFLE, horns=NECK))
