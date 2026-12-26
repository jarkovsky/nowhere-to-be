# A sheep: a fleece as one soft mass, with a dark face, dark ears out to the sides and thin dark
# legs. Larger than life, like every animal here (1.5 m to the top of its back). Its legs are one
# shape used four times: the herds are drawn that way.
#   Blender -b --factory-startup -P models/sheep.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

# The fleece is white, which the game multiplies by the sheep's own coat colour.
COLOURS = ['#ffffff', '#342f29', '#1f1c19', '#262220']
FLEECE, FACE, HOOF, NOSE = range(4)

NECK = (0, 0.8, 1.04)
HIP = 0.68
LEGS = {'fl': (-0.27, 0.55), 'fr': (0.27, 0.55), 'rl': (-0.27, -0.55), 'rr': (0.27, -0.55)}


def build(coarse):
    fleece = Shape(coarse)
    fleece.tube([
        at(-1.02, 1.06, 0.1),
        at(-0.93, 1.05, 0.36, 0.33, 0.33, n=2.3),
        at(-0.62, 1.03, 0.55, 0.46, 0.47, n=2.5),
        at(-0.05, 1.02, 0.58, 0.48, 0.5, n=2.5),
        at(0.5, 1.03, 0.55, 0.47, 0.48, n=2.5),
        at(0.84, 1.07, 0.4, 0.38, 0.4, n=2.3),
        at(0.97, 1.1, 0.1),
    ], sides=12, sub=2, way=(0, 1, 0), start='point', end='point', far=(6, [0, 2, 4, 6]))
    if not coarse:
        # A short woolly tail.
        fleece.tube([at(-0.96, 1.28, 0.1, 0.08), at(-1.05, 1.14, 0.085, 0.07), at(-1.06, 0.96, 0.03, 0.03)],
                    sides=6, start='cone', end='point')

    # The wool of the neck, which ends in a collar round the face.
    wool = Shape(coarse)
    wool.tube([
        at(0.76, 1.06, 0.26, 0.28, 0.3),
        at(1.0, 1.2, 0.23, 0.25, 0.25),
        at(1.16, 1.31, 0.2, 0.21, 0.19),
        at(1.2, 1.34, 0.12, 0.13, 0.12),
    ], sides=8, start='cone', end='point', far=(4, [0, 1, 3]))
    face = Shape(coarse)
    face.tube([
        at(1.08, 1.27, 0.15, 0.14, 0.14),
        at(1.3, 1.31, 0.16, 0.13, 0.16),
        at(1.5, 1.2, 0.125, 0.095, 0.115),
        at(1.61, 1.11, 0.105, 0.08, 0.09),
    ], sides=8, slot=lambda u, angle, p: NOSE if u > 2.6 else FACE, start='cone', end=('dome', 0.04),
        far=(4, [0, 1, 3]))
    if not coarse:
        ear = Shape()
        ear.tube([at(1.2, 1.37, 0.05, 0.03, x=0.11), at(1.18, 1.35, 0.075, 0.03, x=0.26), at(1.16, 1.3, 0.02, 0.01, x=0.4)],
                 sides=4, slot=FACE, start='flat', end='point', side=(0, 1, 0))
        face.add(ear.mirror())

    leg = Shape(coarse)
    x, y = LEGS['fl']
    leg.tube([
        at(y, HIP, 0.08, 0.095, 0.095, x=x),
        at(y, 0.42, 0.058, 0.066, 0.066, x=x),
        at(y, 0.34, 0.062, 0.076, 0.066, x=x),
        at(y, 0.24, 0.046, 0.048, 0.052, x=x),
        at(y + 0.01, 0.1, 0.05, 0.056, 0.058, x=x),
        at(y + 0.02, 0.0, 0.064, 0.084, 0.058, x=x),
    ], sides=6, slot=lambda u, angle, p: HOOF if u > 4 else FACE, start=('cone', 0.08), end='flat', far=(3, [0, 5]))

    return {'body.coat': fleece, 'head': face, 'head.coat': wool, 'leg.fl': leg}


origins = {'head': NECK}
copies = {}
for corner, (x, y) in LEGS.items():
    origins['leg.' + corner] = (x, y, HIP)
    if corner != 'fl':
        copies['leg.' + corner] = 'leg.fl'

assemble(__file__, COLOURS, build, origins, copies, shadow=(0.35, 0.6, 0.2))
