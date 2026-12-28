# A dromedary: one hump over a deep chest and a belly that tucks up behind, a long neck that dips from the chest and
# rises to a small head carried level, with a heavy lip, and long legs with knobbed knees on broad soft
# pads. Larger than life, like every animal here (2.1 m at the shoulder, 2.6 m over the hump).
#   Blender -b --factory-startup -P models/camel.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

# Coat slots are white and greys, which the game multiplies by the camel's own colour.
COLOURS = ['#ffffff', '#d6d0ca', '#bfb1a4', '#f6efe6', '#3a2d23', '#8a6f55']
COAT, LEG, WOOL, MUZZLE, DARK, PAD = range(6)

NECK = (0, 0.78, 1.74)
TAIL = (0, -0.94, 1.86)
ELBOW = (0.22, 0.6, 1.4)
STIFLE = (0.22, -0.64, 1.44)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-1.0, 1.76, 0.06),
        at(-0.92, 1.74, 0.21, 0.24, 0.28),
        at(-0.68, 1.72, 0.32, 0.36, 0.34, n=2.1),
        at(-0.42, 1.72, 0.36, 0.6, 0.36),
        at(-0.13, 1.72, 0.39, 0.92, 0.42),
        at(0.14, 1.71, 0.39, 0.82, 0.46),
        at(0.4, 1.72, 0.36, 0.46, 0.47, n=2.0),
        at(0.66, 1.74, 0.29, 0.34, 0.42),
        at(0.86, 1.76, 0.18, 0.2, 0.28),
        at(0.95, 1.75, 0.06),
    ], sides=12, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 4, 6, 7, 9]))

    head = Shape(coarse)
    head.tube([
        at(0.68, 1.74, 0.24, 0.3, 0.34),
        at(0.98, 1.68, 0.17, 0.2, 0.24),
        at(1.24, 1.82, 0.135, 0.15, 0.17),
        at(1.39, 2.12, 0.115, 0.125, 0.14),
        at(1.46, 2.46, 0.108, 0.115, 0.125),
        at(1.55, 2.72, 0.118, 0.115, 0.125),
        at(1.72, 2.8, 0.128, 0.105, 0.13),
        at(1.94, 2.74, 0.096, 0.076, 0.1),
        at(2.08, 2.68, 0.088, 0.07, 0.094),
    ], sides=8, sub=2, start='cone', end=('dome', 0.05), far=(4, [0, 1, 3, 6, 8]),
        slot=lambda u, angle, p: MUZZLE if u > 6.8 else WOOL if angle > 128 and 1.6 < u < 4.6 else COAT)
    dark = Shape(coarse)
    if not coarse:
        ear = Shape()
        ear.tube([at(1.6, 2.87, 0.03, 0.02, x=0.09), at(1.57, 2.96, 0.042, 0.022, x=0.13), at(1.55, 3.05, 0.008, x=0.145)], sides=4, start='flat', end='point', slot=LEG)
        head.add(ear.mirror())
        face = Shape()
        face.ball((0.118, 1.76, 2.85), (0.02, 0.036, 0.026), sides=5, rings=2, slot=DARK)
        face.ball((0.045, 2.12, 2.715), (0.016, 0.02, 0.012), sides=4, rings=2, slot=DARK)
        dark.add(face.mirror())

    front = Shape(coarse)
    x, y, top = ELBOW
    front.tube([
        at(y + 0.02, top + 0.36, 0.08, 0.19, 0.17, x=x * 0.72), at(y + 0.01, top, 0.125, 0.18, 0.16, x=x), at(y, 1.08, 0.095, 0.11, 0.11, x=x),
        at(y, 0.86, 0.088, 0.1, 0.09, x=x), at(y + 0.01, 0.76, 0.098, 0.115, 0.092, x=x), at(y, 0.64, 0.068, 0.074, 0.078, x=x),
        at(y, 0.26, 0.062, 0.064, 0.07, x=x), at(y + 0.01, 0.13, 0.078, 0.086, 0.084, x=x), at(y + 0.03, 0.05, 0.12, 0.15, 0.11, x=x, hard=True),
        at(y + 0.035, 0.0, 0.125, 0.16, 0.115, x=x),
    ], sides=7, start=('cone', 0.08), end='flat', far=(3, [1, 9]), slot=lambda u, angle, p: WOOL if u > 8 else LEG if u > 2.4 else COAT)
    hind = Shape(coarse)
    x, y, top = STIFLE
    hind.tube([
        at(y - 0.02, top + 0.34, 0.1, 0.24, 0.24, x=x * 0.8), at(y - 0.01, 1.26, 0.135, 0.2, 0.19, x=x), at(y - 0.08, 1.0, 0.095, 0.115, 0.12, x=x),
        at(y - 0.17, 0.78, 0.076, 0.086, 0.098, x=x), at(y - 0.17, 0.66, 0.068, 0.072, 0.082, x=x),
        at(y - 0.13, 0.26, 0.062, 0.064, 0.07, x=x), at(y - 0.12, 0.13, 0.078, 0.086, 0.084, x=x), at(y - 0.1, 0.05, 0.115, 0.145, 0.105, x=x, hard=True),
        at(y - 0.095, 0.0, 0.12, 0.155, 0.11, x=x),
    ], sides=7, start=('cone', 0.08), end='flat', far=(3, [0, 3, 8]), slot=lambda u, angle, p: WOOL if u > 7 else LEG if u > 2 else COAT)

    tail = Shape(coarse)
    tail.tube([at(-0.94, 1.86, 0.045, 0.035), at(-1.06, 1.74, 0.036), at(-1.1, 1.48, 0.028), at(-1.1, 1.3, 0.05), at(-1.08, 1.1, 0.01)],
              sides=5, start='cone', end='point', slot=lambda u, angle, p: WOOL if u > 2 else COAT, far=(3, [0, 4]))
    shapes = {'body.coat': body, 'head.coat': head, 'leg.fr.coat': front, 'leg.rr.coat': hind, 'tail.coat': tail}
    if not coarse:
        shapes['head'] = dark
    return shapes


def left(spot):
    return (-spot[0], spot[1], spot[2])


assemble(__file__, COLOURS, build, kind='alone', shadow=(1.0, 1.45, 0.12), copies={'leg.fl.coat': 'leg.fr.coat', 'leg.rl.coat': 'leg.rr.coat'},
         origins={'head': NECK, 'tail': TAIL, 'leg.fr': ELBOW, 'leg.fl': left(ELBOW), 'leg.rr': STIFLE, 'leg.rl': left(STIFLE)})
