# A brown pelican sitting on a post: a grey-brown body, a chestnut neck with a white stripe down it, a
# pale yellow head and a long bill laid down on its breast with the pouch under it. Its wings are spread
# out beside those that lie folded: the game draws the one pair or the other, and lays its head back on its
# shoulders and its feet out behind it when it flies. Larger than life.
#   Blender -b --factory-startup -P models/pelican.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.swamp.birds import left, wing_pair

COLOURS = ['#8d8478', '#a59c8c', '#6a6058', '#4c4641', '#7a4a33', '#f5efdf', '#f1dd9e', '#b9a586', '#6d5a48', '#3a3632', '#1d1a18', '#d08a52']
BROWN, SILVER, UMBER, QUILL, CHESTNUT, WHITE, STRAW, BILL, POUCH, FOOT, DARK, TIP = range(12)

NECK = (0, 0.24, 0.56)
HEAD = (0, 0.31, 1.0)
SHOULDER = (0.16, 0.14, 0.6)
WRIST = (0.8, 0.26, 0.62)
WINGTIP = (1.72, -0.12)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.5, 0.2, 0.03),
        at(-0.4, 0.25, 0.11, 0.08, 0.09, sub=1),
        at(-0.17, 0.35, 0.22, 0.17, 0.2),
        at(0.08, 0.44, 0.235, 0.18, 0.22),
        at(0.25, 0.52, 0.17, 0.14, 0.18, sub=1),
        at(0.34, 0.58, 0.07),
    ], sides=8, sub=2, start='point', end='cone', far=(4, [0, 2, 3, 5]),
        slot=lambda u, angle, p: UMBER if angle > 100 else BROWN)
    if not coarse:
        body.tube([at(-0.32, 0.29, 0.1, 0.03), at(-0.5, 0.18, 0.11, 0.02), at(-0.62, 0.11, 0.08, 0.012)], sides=4, slot=QUILL, start='cone', end='dome')
    feet = Shape()
    if not coarse:
        leg = Shape()
        leg.tube([at(0.02, 0.28, 0.05, x=0.09), at(0.04, 0.12, 0.035, x=0.09), at(0.06, 0.02, 0.028, x=0.09)], sides=4, slot=FOOT, start='cone', end='flat')
        leg.tube([at(0.0, 0.016, 0.02, 0.014, x=0.09), at(0.16, 0.012, 0.075, 0.01, x=0.1), at(0.19, 0.01, 0.06, 0.006, x=0.1)], sides=4, slot=FOOT, start='cone', end='dome')
        feet.add(leg.mirror())

    neck = Shape(coarse)
    neck.tube([
        at(0.18, 0.48, 0.13, 0.13, 0.13), at(0.285, 0.64, 0.088, 0.09, 0.09), at(0.31, 0.8, 0.07, 0.075, 0.07), at(0.29, 0.93, 0.068, 0.07, 0.066), at(0.3, 1.0, 0.07),
    ], sides=8, sub=2, start='cone', end='dome', far=(3, [0, 2, 4]),
        slot=lambda u, angle, p: WHITE if angle > 112 and u > 0.4 else CHESTNUT)

    head = Shape(coarse)
    head.tube([
        at(0.22, 1.01, 0.05), at(0.28, 1.05, 0.085, 0.075, 0.07), at(0.37, 1.04, 0.082, 0.066, 0.07), at(0.44, 0.985, 0.055, 0.045, 0.05),
    ], sides=8, start='dome', end='cone', far=(4, [0, 2, 3]),
        slot=lambda u, angle, p: STRAW if angle < 100 else WHITE)
    # The long flat bill, hooked at its end, and the pouch hanging under it.
    head.tube([at(0.42, 1.01, 0.05, 0.03, 0.03), at(0.62, 0.79, 0.042, 0.018, 0.02), at(0.82, 0.57, 0.046, 0.016, 0.018), at(0.87, 0.505, 0.024, 0.016, 0.03)],
              sides=6, start='cone', end='dome', far=(3, [0, 3]), slot=lambda u, angle, p: TIP if u > 2.1 else BILL)
    head.tube([at(0.36, 0.965, 0.045, 0.03, 0.05), at(0.49, 0.83, 0.05, 0.03, 0.085), at(0.65, 0.68, 0.04, 0.02, 0.05), at(0.8, 0.555, 0.02, 0.012, 0.014)],
              sides=6, start='cone', end='point', far=(3, None), slot=POUCH)
    if not coarse:
        head.add(Shape().ball((0.074, 0.375, 1.055), (0.016, 0.024, 0.024), sides=6, rings=3, slot=DARK).mirror())

    folded = Shape(coarse)
    folded.tube([
        at(0.3, 0.55, 0.02, x=0.14, sub=1), at(0.2, 0.54, 0.04, 0.12, x=0.2), at(-0.02, 0.44, 0.045, 0.17, x=0.225),
        at(-0.26, 0.33, 0.038, 0.13, x=0.17, sub=1), at(-0.48, 0.21, 0.024, 0.06, x=0.09, sub=1), at(-0.66, 0.1, 0.006, x=0.05),
    ], sides=8, sub=2, start='point', end='point', far=(3, [0, 2, 5]),
        slot=lambda u, angle, p: QUILL if u > 3.2 or (angle > 120 and u > 1.4) else SILVER if u < 2.4 and angle < 90 else BROWN)
    folded.mirror()
    wing, hand = wing_pair(coarse, SHOULDER, WRIST, WINGTIP, 0.5, [SILVER, BROWN, UMBER], [UMBER, QUILL], bow=0.09)
    return {
        'body': body, 'feet': feet, 'neck': neck, 'head': head, 'fold': folded,
        'wing.r': wing, 'wing.l': Shape(coarse).add(wing).mirror_only(), 'hand.r': hand, 'hand.l': Shape(coarse).add(hand).mirror_only(),
    }


assemble(__file__, COLOURS, build, kind='alone', parents={'head': 'neck', 'hand.r': 'wing.r', 'hand.l': 'wing.l'},
         origins={'feet': (0, 0.0, 0.27), 'neck': NECK, 'head': HEAD, 'fold': (0, 0.1, 0.5), 'wing.r': SHOULDER, 'wing.l': left(SHOULDER), 'hand.r': WRIST, 'hand.l': left(WRIST)},
         shade={one: dict(reach=0.3, floor=False) for one in ('body', 'feet', 'neck', 'head', 'fold', 'wing.r', 'wing.l', 'hand.r', 'hand.l')})
