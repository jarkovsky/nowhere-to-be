# A wild boar: high and narrow in the shoulder and falling away to the rump, with a great wedge of a head that is a
# third of it, upright hairy ears, short tusks, thin dark legs and a dark crest of bristles along its spine. Its
# piglets are the same animal, small, in a sandy coat, without the `bristles` and the `tusks` and with pale `stripes`
# along their sides, which the grown ones go without. Larger than life, like every animal here (1.25 m at the shoulder).
#   Blender -b --factory-startup -P models/boar.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import math

from kit.animal import assemble
from kit.forms import Shape, at

# Coat slots are white and greys, which the game multiplies by the boar's own colour.
COLOURS = ['#ffffff', '#b4b0ac', '#8c8682', '#ded2c4', '#2f2822', '#efe6d0', '#e9d3a6']
COAT, FACE, LEG, SNOUT, DARK, TUSK, STRIPE = range(7)

NECK = (0, 0.46, 0.86)
TAIL = (0, -0.6, 0.94)
ELBOW = (0.135, 0.4, 0.48)
STIFLE = (0.14, -0.38, 0.5)

TRUNK = [
    dict(y=-0.66, z=0.84, w=0.05),
    dict(y=-0.58, z=0.82, w=0.155, up=0.18, down=0.21),
    dict(y=-0.36, z=0.8, w=0.23, up=0.28, down=0.29, n=2.1),
    dict(y=0.0, z=0.82, w=0.255, up=0.33, down=0.33, n=2.1),
    dict(y=0.3, z=0.86, w=0.25, up=0.38, down=0.36),
    dict(y=0.5, z=0.87, w=0.215, up=0.33, down=0.32),
    dict(y=0.62, z=0.85, w=0.1),
]


def along(angle):
    """Points down the trunk's right side, `angle` degrees round from the top of the back, just proud of the skin."""
    a = math.radians(angle)
    line = []
    for ring, thick in zip(TRUNK[1:6], (0.006, 0.022, 0.024, 0.022, 0.006)):
        x, z = ring['w'] * math.sin(a), ring['z'] + ring['up'] * math.cos(a)
        line.append(at(ring['y'], z, thick, 0.011, x=x))
    return line


def build(coarse):
    body = Shape(coarse)
    body.tube([at(**ring) for ring in TRUNK], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 4, 6]))
    head = Shape(coarse)
    head.tube([
        at(0.38, 0.88, 0.215, 0.32, 0.33),
        at(0.62, 0.85, 0.2, 0.27, 0.3),
        at(0.8, 0.77, 0.17, 0.2, 0.22),
        at(0.95, 0.67, 0.125, 0.135, 0.145),
        at(1.09, 0.59, 0.096, 0.09, 0.092),
        at(1.14, 0.565, 0.102, 0.094, 0.084, hard=True),
        at(1.165, 0.553, 0.09, 0.082, 0.072),
    ], sides=8, start='cone', end='flat', far=(4, [0, 1, 3, 6]), slot=lambda u, angle, p: FACE if u > 2.6 else COAT)
    shapes = {'body.coat': body, 'head.coat': head}
    ear = Shape(coarse)
    ear.tube([at(0.7, 0.98, 0.07, 0.03, x=0.11), at(0.69, 1.1, 0.074, 0.03, x=0.155), at(0.7, 1.23, 0.01, 0.008, x=0.175)],
             sides=5, start='flat', end='point', slot=LEG, far=(3, None))
    head.add(ear.mirror())

    front = Shape(coarse)
    x, y, top = ELBOW
    front.tube([
        at(y, top + 0.2, 0.07, 0.13, 0.13, x=x * 0.75), at(y, top, 0.095, 0.125, 0.12, x=x), at(y, 0.33, 0.066, 0.075, 0.074, x=x),
        at(y, 0.23, 0.052, 0.058, 0.054, x=x), at(y, 0.1, 0.045, 0.047, 0.05, x=x), at(y + 0.015, 0.05, 0.052, 0.06, 0.054, x=x, hard=True),
        at(y + 0.03, 0.0, 0.056, 0.078, 0.054, x=x),
    ], sides=6, start=('cone', 0.05), end='flat', far=(3, [1, 6]), slot=lambda u, angle, p: LEG if u > 0.9 else COAT)
    hind = Shape(coarse)
    x, y, top = STIFLE
    hind.tube([
        at(y - 0.01, top + 0.22, 0.09, 0.17, 0.17, x=x * 0.8), at(y - 0.01, top - 0.06, 0.1, 0.14, 0.13, x=x), at(y - 0.09, 0.31, 0.066, 0.076, 0.078, x=x),
        at(y - 0.14, 0.23, 0.052, 0.054, 0.062, x=x), at(y - 0.11, 0.1, 0.045, 0.047, 0.05, x=x), at(y - 0.1, 0.05, 0.052, 0.06, 0.054, x=x, hard=True),
        at(y - 0.085, 0.0, 0.056, 0.078, 0.054, x=x),
    ], sides=6, start=('cone', 0.05), end='flat', far=(3, [0, 3, 6]), slot=lambda u, angle, p: LEG if u > 1.4 else COAT)
    shapes['leg.fr.coat'], shapes['leg.rr.coat'] = front, hind

    tail = Shape(coarse)
    tail.tube([at(-0.6, 0.94, 0.026), at(-0.7, 0.86, 0.022), at(-0.735, 0.7, 0.02), at(-0.74, 0.6, 0.034), at(-0.74, 0.5, 0.008)],
              sides=4, start='cone', end='point', slot=lambda u, angle, p: LEG if u > 2 else COAT, far=(3, [0, 2, 4]))
    shapes['tail.coat'] = tail
    if coarse:
        return shapes
    face = Shape()
    face.ball((0.15, 0.85, 0.845), (0.014, 0.024, 0.022), sides=5, rings=2, slot=DARK)
    face.ball((0.036, 1.168, 0.56), (0.016, 0.008, 0.024), sides=4, rings=2, slot=DARK)
    shapes['head'] = face.mirror()
    crest = Shape()
    crest.tube([at(0.7, 1.05, 0.02, 0.03), at(0.5, 1.17, 0.06, 0.12, 0.06), at(0.26, 1.21, 0.07, 0.13, 0.06), at(-0.04, 1.13, 0.06, 0.1, 0.06), at(-0.4, 1.04, 0.02, 0.03)],
               sides=5, sub=2, way=(0, -1, 0), start='point', end='point', slot=DARK)
    shapes['bristles'] = crest
    shapes['tusks'] = Shape().tube([at(0.98, 0.6, 0.022, x=0.095), at(1.02, 0.66, 0.019, x=0.13), at(1.01, 0.74, 0.004, x=0.142)],
                                   sides=4, start='flat', end='point', slot=TUSK).mirror()
    stripes = Shape()
    for angle in (24, 52, 80):
        stripes.tube(along(angle), sides=4, start='flat', end='flat', way=(0, 1, 0), slot=STRIPE)
    shapes['stripes'] = stripes.mirror()
    return shapes


def left(spot):
    return (-spot[0], spot[1], spot[2])


copies = {'leg.fl': 'leg.fr', 'leg.rl': 'leg.rr'}
assemble(__file__, COLOURS, build, shadow=(0.3, 0.5, 0.12), parents={'tusks': 'head'},
         copies={'%s.coat' % one: '%s.coat' % of for one, of in copies.items()},
         origins={'head': NECK, 'tusks': NECK, 'tail': TAIL, 'leg.fr': ELBOW, 'leg.fl': left(ELBOW), 'leg.rr': STIFLE, 'leg.rl': left(STIFLE)})
