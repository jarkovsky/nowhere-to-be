# A California condor soaring: the largest bird over the canyons, black, with a long white blaze under each wing
# behind its front edge, a bare orange head sunk in a ruff, a short broad tail, and wings as deep as planks that end
# in seven feathers spread like fingers and bent up by the air. It flies at 1 m here. As large as life: the game
# makes it larger, to be seen from the ground.
#   Blender -b --factory-startup -P models/condor.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.swamp.birds import feathers, left, wing_pair

COLOURS = ['#38312d', '#4a413b', '#f1ece0', '#d8794c', '#e9d9b8', '#171514', '#4b4541']
BLACK, COAT, WHITE, SKIN, BILL, EYE, GREY = range(7)

HIGH = 1.0
SHOULDER = (0.1, 0.2, HIGH + 0.03)
WRIST = (0.72, 0.27, HIGH + 0.05)
HAND = (1.16, 0.2)
NECK = (0, 0.36, HIGH + 0.02)
TAIL = (0, -0.36, HIGH)


def build(coarse):
    z = HIGH
    body = Shape(coarse)
    body.tube([
        at(-0.44, z, 0.05, 0.04), at(-0.3, z, 0.11, 0.08, 0.09), at(-0.05, z, 0.16, 0.12, 0.15), at(0.18, z, 0.155, 0.125, 0.15),
        at(0.33, z + 0.01, 0.115, 0.1, 0.11), at(0.4, z + 0.01, 0.085, 0.08, 0.08),
    ], sides=8, sub=2, start='cone', end='dome', slot=BLACK, far=(4, [0, 2, 3, 5]))

    head = Shape(coarse)
    # The ruff its head is drawn down into, then the bare head and the hooked bill.
    head.tube([at(0.32, z + 0.015, 0.1, 0.085, 0.09), at(0.43, z + 0.02, 0.105, 0.095, 0.1), at(0.49, z + 0.02, 0.07, 0.065, 0.065)],
              sides=8, start='cone', end='cone', slot=COAT, far=(4, [0, 2]))
    head.tube([at(0.46, z + 0.02, 0.05, 0.045), at(0.56, z + 0.03, 0.055, 0.05, 0.052), at(0.65, z + 0.02, 0.042, 0.038, 0.04)],
              sides=7, start='cone', end='dome', slot=SKIN, far=(3, [0, 2]))
    head.tube([at(0.655, z + 0.018, 0.028, 0.026, 0.028), at(0.72, z + 0.012, 0.022, 0.022, 0.022), at(0.755, z - 0.02, 0.006)],
              sides=5, start='cone', end='point', slot=BILL, far=(3, None))
    if not coarse:
        head.add(Shape().ball((0.05, 0.585, z + 0.045), (0.009, 0.013, 0.013), sides=5, rings=2, slot=EYE).mirror())

    tail = Shape(coarse)
    # A short square fan, its end scalloped by the feathers.
    ends = (0.0, 0.055, 0.12, 0.165, 0.235, 0.27, 0.33) if not coarse else (0.0, 0.17, 0.33)
    deep = (-0.8, -0.785, -0.8, -0.775, -0.785, -0.75, -0.73) if not coarse else (-0.8, -0.79, -0.73)
    reach = max(ends)
    feathers(tail, [[(0.11 * e / reach, -0.28, z) for e in ends], [(0.2 * e / reach, -0.52, z) for e in ends],
                    [(e, d, z + 0.01) for e, d in zip(ends, deep)]], [COAT, BLACK], thick=0.014)
    tail.mirror()

    wing, hand = wing_pair(coarse, SHOULDER, WRIST, HAND, 0.66, [COAT, COAT, BLACK], [COAT, BLACK], bow=0.03, fingers=2,
                           below=[BLACK, WHITE, BLACK], hand_below=[BLACK, BLACK])
    # The fingers, the first the shortest: flat blades that bend up towards their tips.
    fingers = ((0.17, 0.3, 1.42), (0.13, 0.25, 1.58), (0.08, 0.17, 1.67), (0.02, 0.07, 1.7), (-0.05, -0.05, 1.66), (-0.12, -0.17, 1.57), (-0.19, -0.29, 1.44))
    for y0, y1, x1 in fingers if not coarse else ((0.02, 0.06, 1.66),):
        wide = 0.038 if not coarse else 0.2
        hand.tube([at(y0, z + 0.024, wide * 1.15, 0.007, x=0.98), at(y0 + 0.45 * (y1 - y0), z + 0.045, wide * 1.2, 0.006, x=0.98 + 0.55 * (x1 - 0.98)),
                   at(y1, z + 0.13, wide * 0.4, 0.004, x=x1)], sides=4, start='cone', end='flat', side=(0, 1, 0), slot=BLACK, far=(4, [0, 2]))
    return {
        'body': body, 'head': head, 'tail': tail,
        'wing.r': wing, 'wing.l': Shape(coarse).add(wing).mirror_only(), 'hand.r': hand, 'hand.l': Shape(coarse).add(hand).mirror_only(),
    }


assemble(__file__, COLOURS, build, kind='alone', parents={'hand.r': 'wing.r', 'hand.l': 'wing.l'},
         origins={'head': NECK, 'tail': TAIL, 'wing.r': SHOULDER, 'wing.l': left(SHOULDER), 'hand.r': WRIST, 'hand.l': left(WRIST)},
         shade={one: dict(reach=0.25, floor=False) for one in ('body', 'head', 'tail', 'wing.r', 'wing.l', 'hand.r', 'hand.l')})
