# A swallow-tailed kite soaring: white below and on its head, black above, along the back of its wings and
# in its long forked tail. It flies at 1 m here. Larger than life.
#   Blender -b --factory-startup -P models/kite.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.swamp.birds import feathers, left, wing_pair

COLOURS = ['#f6f4ec', '#2b2f38', '#3b4250', '#4a4d52', '#17181b', '#cfd0cc']
WHITE, BLACK, SLATE, BILL, DARK, PALE = range(6)

HIGH = 1.0
SHOULDER = (0.07, 0.12, HIGH + 0.03)
WRIST = (0.52, 0.24, HIGH + 0.03)
WINGTIP = (1.36, -0.12)
TAIL = (0, -0.26, HIGH)


def build(coarse):
    z = HIGH
    body = Shape(coarse)
    body.tube([
        at(-0.34, z, 0.04), at(-0.2, z, 0.07, 0.055, 0.06), at(0.02, z, 0.095, 0.075, 0.085), at(0.18, z + 0.01, 0.085, 0.07, 0.08),
        at(0.28, z + 0.025, 0.064, 0.06, 0.06), at(0.36, z + 0.03, 0.062, 0.056, 0.056), at(0.42, z + 0.02, 0.035),
    ], sides=8, sub=2, start='cone', end='dome', far=(4, [0, 2, 3, 6]),
        slot=lambda u, angle, p: SLATE if angle < 62 and u < 3.2 else WHITE)
    body.tube([at(0.42, z + 0.022, 0.026, 0.024), at(0.475, z + 0.01, 0.017, 0.018), at(0.49, z - 0.025, 0.004)], sides=5, slot=BILL, start='cone', end='point', far=(3, None))
    if not coarse:
        body.add(Shape().ball((0.052, 0.37, z + 0.045), (0.012, 0.016, 0.016), sides=5, rings=3, slot=DARK).mirror())
    tail = Shape(coarse)
    # Two long outer feathers, and short ones between them.
    feathers(tail, [
        [(0.0, -0.22, z), (0.05, -0.23, z), (0.075, -0.25, z)],
        [(0.0, -0.36, z), (0.085, -0.5, z), (0.15, -0.52, z)],
        [(0.0, -0.44, z), (0.15, -0.76, z), (0.245, -0.84, z)],
        [(0.0, -0.5, z), (0.2, -0.78, z), (0.36, -1.24, z + 0.02)],
    ], [BLACK, BLACK, BLACK], thick=0.012)
    tail.mirror()
    wing, hand = wing_pair(coarse, SHOULDER, WRIST, WINGTIP, 0.34, [SLATE, BLACK, BLACK], [BLACK, BLACK], bow=0.05,
                           below=[WHITE, WHITE, BLACK], hand_below=[WHITE, BLACK])
    return {
        'body': body, 'tail': tail,
        'wing.r': wing, 'wing.l': Shape(coarse).add(wing).mirror_only(), 'hand.r': hand, 'hand.l': Shape(coarse).add(hand).mirror_only(),
    }


assemble(__file__, COLOURS, build, kind='alone', parents={'hand.r': 'wing.r', 'hand.l': 'wing.l'},
         origins={'tail': TAIL, 'wing.r': SHOULDER, 'wing.l': left(SHOULDER), 'hand.r': WRIST, 'hand.l': left(WRIST)},
         shade={one: dict(reach=0.25, floor=False) for one in ('body', 'tail', 'wing.r', 'wing.l', 'hand.r', 'hand.l')})
