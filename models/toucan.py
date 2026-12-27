# A toucan on its perch: a black bird with a white bib, a blue ring round its eye, a red patch
# under its tail, and a great orange bill as long as itself with a black tip. It holds on to
# something level at 0.6 m, for its tail to hang clear of the ground. Larger than life.
#   Blender -b --factory-startup -P models/toucan.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#24262c', '#f4ecd6', '#ee8f22', '#f6bd3e', '#1d1a19', '#4f9fd2', '#b5392c', '#5d7f99', '#30343d']
BLACK, WHITE, ORANGE, GOLD, DARK, BLUE, RED, FOOT, WING = range(9)

PERCH = 0.6
NECK = (0, 0.12, PERCH + 0.86)


def build(coarse):
    z = PERCH
    body = Shape(coarse)
    body.tube([
        at(-0.36, z + 0.1, 0.05),
        at(-0.27, z + 0.22, 0.14, 0.12, 0.13),
        at(-0.1, z + 0.42, 0.215, 0.18, 0.2),
        at(0.05, z + 0.66, 0.205, 0.17, 0.19),
        at(0.12, z + 0.85, 0.16, 0.14, 0.15),
        at(0.15, z + 0.97, 0.08),
    ], sides=10, sub=2, start='point', end='cone', far=(5, [0, 2, 3, 5]),
        slot=lambda u, angle, p: WHITE if u > 2.7 and angle > 105 else RED if u < 1.3 and angle > 100 else BLACK)
    body.tube([at(-0.28, z + 0.24, 0.09, 0.03), at(-0.44, z - 0.05, 0.1, 0.022), at(-0.54, z - 0.36, 0.105, 0.018),
               at(-0.57, z - 0.48, 0.07, 0.014)], sides=6, slot=BLACK, start='cone', end='dome', far=(3, None))
    if not coarse:
        legs = Shape()
        legs.tube([at(-0.03, z + 0.34, 0.075, x=0.09), at(0.02, z + 0.16, 0.05, x=0.09), at(0.03, z + 0.08, 0.022, x=0.09)],
                  sides=6, slot=BLACK, start='cone', end='flat')
        legs.tube([at(0.03, z + 0.12, 0.024, x=0.09), at(0.03, z + 0.03, 0.022, x=0.09)], sides=4, slot=FOOT, start='cone', end='cone')
        for x in (0.06, 0.12):
            legs.tube([at(-0.06, z + 0.005, 0.014, x=x), at(0.02, z + 0.035, 0.024, x=x), at(0.12, z + 0.005, 0.018, x=x),
                       at(0.15, z - 0.045, 0.006, x=x)], sides=4, slot=FOOT, start='cone', end='point')
        body.add(legs.mirror())
    # Its wings, folded, and their tips crossed over the root of its tail.
    wing = Shape(coarse)
    wing.tube([
        at(0.1, z + 0.84, 0.02, x=0.14), at(0.0, z + 0.68, 0.045, 0.12, x=0.195), at(-0.17, z + 0.4, 0.045, 0.13, x=0.19),
        at(-0.32, z + 0.14, 0.03, 0.07, x=0.1), at(-0.4, z - 0.02, 0.01, x=0.05),
    ], sides=6, sub=2, slot=WING, start='point', end='point', far=(3, None))
    body.add(wing.mirror())

    head = Shape(coarse)
    head.tube([
        at(0.09, z + 0.82, 0.13, 0.12, 0.12),
        at(0.14, z + 0.98, 0.15, 0.13, 0.14),
        at(0.23, z + 1.1, 0.152, 0.125, 0.14),
        at(0.34, z + 1.11, 0.115, 0.1, 0.11),
    ], sides=10, sub=2, start='cone', end=('dome', 0.04), far=(5, [0, 2, 3]),
        slot=lambda u, angle, p: WHITE if angle > (125 if u < 1 else 78 + 16 * u) else BLACK)
    head.tube([
        at(0.33, z + 1.1, 0.082, 0.11, 0.105),
        at(0.37, z + 1.105, 0.084, 0.112, 0.105, hard=True),
        at(0.55, z + 1.125, 0.074, 0.115, 0.095),
        at(0.74, z + 1.09, 0.06, 0.105, 0.08),
        at(0.88, z + 1.0, 0.042, 0.07, 0.055),
        at(0.95, z + 0.92, 0.014),
    ], sides=8, sub=2, start='flat', end='point', far=(4, [0, 3, 4, 5]),
        slot=lambda u, angle, p: DARK if u < 1 or u > 3.4 else ORANGE if angle < 95 else GOLD)
    if not coarse:
        eye = Shape()
        eye.ball((0.138, 0.25, z + 1.135), (0.026, 0.062, 0.062), sides=8, rings=4, slot=BLUE)
        eye.ball((0.156, 0.258, z + 1.138), (0.02, 0.03, 0.03), sides=6, rings=4, slot=DARK)
        head.add(eye.mirror())
    return {'body': body, 'head': head}


assemble(__file__, COLOURS, build, {'head': NECK}, kind='alone',
         shade={'body': dict(reach=0.4, floor=False), 'head': dict(reach=0.3, floor=False)})
