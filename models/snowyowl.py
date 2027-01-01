# A snowy owl, sitting: white, its folded wings and its breast crossed with fine dark bars, a round head with a flat
# white face, yellow eyes narrowed under its brows and a scrap of a black bill, and feet lost in feathers. Its head turns
# right round. Its body leans back by 58 degrees; in flight it lies level, with `fold` left out and the wings shown,
# which else are left out (see kit/highlands). Larger than life, like every animal here (0.84 m high).
#   Blender -b --factory-startup -P models/snowyowl.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.highlands import ALONE, Perch, flecks
from kit.swamp.birds import feathers

COLOURS = ['#f8f7f2', '#e6e4dc', '#7d776e', '#f4c22e', '#17161a', '#b7b2a7', '#ffffff']
WHITE, SOFT, BAR, YELLOW, DARK, FAINT, FACE = range(7)

PERCH = Perch(58, (0, 0, 0.36))
#: It sits low, its feet all but hidden: everything is drawn this much higher than it stands and let down at the end.
SUNK = 0.075
SHOULDER, WRIST, TIP = (0.12, 0.16, 0.43), (0.5, 0.27, 0.44), (1.18, 0.0)
NECK = (0, 0.12, 0.61)
TAIL = PERCH.spot((0, -0.27, 0.36))
HIP = (0.08, 0.05, 0.14)


def build(coarse):
    c = 0.36
    body = Shape(coarse)
    body.tube([
        at(-0.36, c + 0.03, 0.05), at(-0.27, c + 0.01, 0.14, 0.1, 0.11), at(-0.1, c, 0.2, 0.15, 0.19), at(0.08, c, 0.212, 0.17, 0.2), at(0.22, c + 0.02, 0.18, 0.15, 0.17), at(0.32, c + 0.04, 0.12, 0.11),
    ], sides=10, sub=2, start='point', end='cone', far=(5, [0, 2, 3, 5]), slot=WHITE)
    PERCH.shape(body)
    if not coarse:
        flecks(body, [(((k - 2) * 0.075 + 0.036 * (r % 2), 0.3, 0.21 + r * 0.095), 0.024, 0.007) for r in range(3) for k in range(4)], FAINT, 0.006, 4)

    tail = Shape(coarse)
    if coarse:
        tail.tube([at(-0.24, c + 0.04, 0.09, 0.03), at(-0.5, c + 0.07, 0.09, 0.015)], sides=4, start='flat', end='flat', slot=WHITE, far=(4, None))
    else:
        feathers(tail, [[(x * wide, y - 0.02 * (1 - abs(x)), c + 0.075 - 0.01 * abs(x)) for x in (-1, -0.5, 0, 0.5, 1)]
                        for y, wide in ((-0.24, 0.07), (-0.34, 0.085), (-0.37, 0.088), (-0.42, 0.092), (-0.45, 0.094), (-0.49, 0.09))], [WHITE, BAR, WHITE, BAR, WHITE], thick=0.022)
    PERCH.shape(tail)

    fold = Shape(coarse)
    fold.tube([
        at(0.26, c + 0.06, 0.03, 0.07, x=0.13), at(0.14, c + 0.04, 0.05, 0.14, x=0.175), at(-0.04, c + 0.03, 0.052, 0.16, x=0.178),
        at(-0.22, c + 0.05, 0.04, 0.12, x=0.13), at(-0.36, c + 0.075, 0.026, 0.065, x=0.08), at(-0.47, c + 0.085, 0.008, 0.012, x=0.05),
    ], sides=8, sub=2, start='point', end='point', far=(3, [0, 2, 5]), slot=WHITE)
    if not coarse:
        # Rows of short dark bars over the shoulder and down the wing.
        flecks(fold, [((0.3, y + 0.03 * (k % 2) - 0.012 * abs(k - 1.5), c + 0.03 + (k - 1.2) * 0.066 * (1 - 0.7 * max(0, -y))), 0.021, 0.0075)
                      for k in range(4) for y in (0.19, 0.1, 0.01, -0.09, -0.19, -0.3) if (k * 3 + round(y * 100)) % 7], BAR, sides=4)
    PERCH.shape(fold.mirror())

    head = Shape(coarse)
    head.tube([
        at(-0.02, 0.6, 0.1), at(0.005, 0.68, 0.145, 0.115, 0.125, sub=2), at(0.08, 0.7, 0.158, 0.13, 0.15), at(0.155, 0.695, 0.142, 0.118, 0.136), at(0.205, 0.685, 0.1, 0.085, 0.1),
    ], sides=12, sub=2, start='cone', end=('dome', 0.012), way=(0, 1, 0), far=(6, [0, 2, 4]),
        slot=lambda u, angle, p: FACE if u > 2.2 else WHITE)
    if not coarse:
        flecks(head, [(((k - 2) * 0.045, 0.06 - 0.05 * r, 0.9), 0.012, 0.008) for r in range(3) for k in range(5) if (k + r) % 2], BAR, 0.006, 4)
        side = Shape()
        side.ball((0.062, 0.198, 0.7), (0.031, 0.022, 0.029), sides=8, rings=4, slot=YELLOW)
        side.ball((0.063, 0.215, 0.7), (0.014, 0.01, 0.015), sides=6, rings=3, slot=DARK)
        # The brow comes down over the top of each eye, which gives it its narrow look.
        side.tube([at(0.21, 0.716, 0.014, 0.01, x=0.018), at(0.214, 0.734, 0.016, 0.01, x=0.062), at(0.182, 0.736, 0.012, 0.009, x=0.11)], sides=5, start='cone', end='cone', slot=WHITE, side=(0, 1, 0))
        head.add(side.mirror())
        head.tube([at(0.2, 0.69, 0.018, 0.016), at(0.228, 0.67, 0.015, 0.018), at(0.226, 0.64, 0.004, 0.004)], sides=5, slot=DARK, start='cone', end='point')

    foot = Shape(coarse)
    x, y, z = HIP
    foot.tube([at(y - 0.02, z + 0.06, 0.07, 0.08, x=x * 0.9), at(y, SUNK + 0.05, 0.055, 0.062, x=x), at(y + 0.02, SUNK, 0.052, 0.075, 0.05, x=x)], sides=7, slot=WHITE, start='cone', end='flat', far=(3, None))
    if not coarse:
        for tx in (-0.024, 0.006, 0.034):
            foot.tube([at(y + 0.08, SUNK + 0.018, 0.009, x=x + tx), at(y + 0.115, SUNK + 0.004, 0.003, x=x + tx * 1.15)], sides=4, slot=DARK, start='cone', end='point')
    shapes = {'body': body, 'tail': tail, 'fold': fold, 'head': head, 'leg.r': foot}
    if not coarse:
        shapes.update(PERCH.wings(coarse, SHOULDER, WRIST, TIP, 0.42, [WHITE, FAINT, WHITE], [FAINT, WHITE], bow=0.07, fingers=4, below=[WHITE, WHITE, WHITE], hand_below=[WHITE, WHITE]))
    for shape in shapes.values():
        shape.moved((0, 0, -SUNK))
    return shapes


found = PERCH.joints(SHOULDER, WRIST, head=NECK, tail=TAIL, fold=PERCH.spot((0, 0.1, 0.4)), **{'leg.r': HIP, 'leg.l': (-HIP[0], HIP[1], HIP[2])})
found['origins'] = {name: (x, y, z - SUNK) for name, (x, y, z) in found['origins'].items()}
assemble(__file__, COLOURS, build, kind='alone', copies={'leg.l': 'leg.r'}, shade=ALONE, **found)
