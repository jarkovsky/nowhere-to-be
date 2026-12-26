# A horse, standing relaxed: its neck low and its head a little forward, so that it reaches the
# grass when the head turns down. Larger than life, like every animal here (2.08 m at the withers).
# Its legs are one shape used four times: the herds are drawn that way.
#   Blender -b --factory-startup -P models/horse.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

# Coat slots are white and greys, which the game multiplies by the horse's own coat colour.
COLOURS = ['#ffffff', '#8f8f8f', '#2f2b26', '#3a332c', '#1c1a18']
COAT, POINTS, HOOF, HAIR, EYE = range(5)

NECK = (0, 0.86, 1.6)
TAIL = (0, -0.98, 1.88)
HIP = 1.28
LEGS = {'fl': (-0.21, 0.78), 'fr': (0.21, 0.78), 'rl': (-0.21, -0.78), 'rr': (0.21, -0.78)}


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-1.08, 1.6, 0.1),
        at(-1.02, 1.6, 0.2, 0.24, 0.25),
        at(-0.9, 1.56, 0.34, 0.44, 0.36, n=2.2),
        at(-0.62, 1.5, 0.41, 0.56, 0.36, n=2.2),
        at(-0.3, 1.6, 0.385, 0.4, 0.34),
        at(0.1, 1.56, 0.43, 0.41, 0.46),
        at(0.5, 1.54, 0.4, 0.47, 0.46),
        at(0.8, 1.5, 0.36, 0.58, 0.38, n=2.2),
        at(1.02, 1.5, 0.3, 0.4, 0.34),
        at(1.14, 1.46, 0.18, 0.2, 0.2),
        at(1.2, 1.44, 0.1),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(6, [0, 3, 5, 7, 10]))

    head = Shape(coarse)
    head.tube([
        at(0.84, 1.62, 0.23, 0.32, 0.32),
        at(1.06, 1.86, 0.21, 0.3, 0.33),
        at(1.3, 2.1, 0.165, 0.22, 0.25),
        at(1.54, 2.28, 0.135, 0.15, 0.2),
        at(1.72, 2.28, 0.16, 0.14, 0.24),
        at(1.94, 2.14, 0.135, 0.11, 0.17),
        at(2.14, 1.96, 0.105, 0.09, 0.115),
        at(2.27, 1.83, 0.11, 0.09, 0.105),
    ], sides=8, slot=lambda u, angle, p: POINTS if u > 6.2 else COAT, start='cone', far=(4, [0, 3, 4, 7]))
    fixed = Shape(coarse)
    if not coarse:
        ear = Shape()
        ear.tube([at(1.55, 2.38, 0.045, 0.03, x=0.1), at(1.53, 2.52, 0.05, 0.03, x=0.115), at(1.51, 2.66, 0.01, 0.01, x=0.12)],
                 sides=4, start='flat', end='point')
        head.add(ear.mirror())
        eye = Shape().ball((0.138, 1.74, 2.29), (0.02, 0.035, 0.03), sides=4, rings=2, slot=EYE)
        fixed.add(eye.mirror())
    # The mane: a ridge of dark hair along the crest of the neck, and a forelock between the ears.
    fixed.tube([
        at(0.86, 2.04, 0.03, 0.085, 0.1), at(1.14, 2.24, 0.04, 0.085, 0.12), at(1.48, 2.42, 0.04, 0.07, 0.1),
        at(1.68, 2.42, 0.04, 0.04, 0.06), at(1.8, 2.31, 0.02, 0.02, 0.03),
    ], sides=4, slot=HAIR, start='point', end='point', far=(3, [0, 2, 4]))

    leg = Shape(coarse)
    hoof = Shape(coarse)
    x, y = LEGS['fl']
    leg.tube([
        at(y, HIP, 0.11, 0.145, 0.145, x=x),
        at(y, 0.78, 0.07, 0.08, 0.084, x=x),
        at(y, 0.66, 0.076, 0.094, 0.08, x=x),
        at(y, 0.54, 0.058, 0.06, 0.066, x=x),
        at(y, 0.18, 0.064, 0.066, 0.082, x=x),
        at(y + 0.025, 0.0 if coarse else 0.12, 0.06, 0.068, 0.058, x=x),
    ], sides=6, slot=lambda u, angle, p: POINTS if u > 2.6 else COAT, start=('cone', 0.1), end='flat', far=(3, [0, 5]))
    if not coarse:
        hoof.tube([
            at(y + 0.025, 0.125, 0.066, 0.076, 0.064, x=x),
            at(y + 0.045, 0.0, 0.092, 0.11, 0.08, x=x),
        ], sides=6, slot=HOOF, start='flat', end='flat')

    tail = Shape(coarse)
    tail.tube([
        at(-0.96, 1.88, 0.045, 0.05), at(-1.09, 1.8, 0.07, 0.07), at(-1.15, 1.45, 0.1, 0.09),
        at(-1.13, 1.05, 0.09, 0.08), at(-1.09, 0.72, 0.03, 0.03),
    ], sides=5, slot=HAIR, end='point', far=(3, [0, 2, 4]))

    shapes = {'body.coat': body, 'head': fixed, 'head.coat': head, 'leg.fl.coat': leg, 'tail': tail}
    if not coarse:
        shapes['leg.fl'] = hoof
    return shapes


origins = {'head': NECK, 'tail': TAIL}
copies = {}
for corner, (x, y) in LEGS.items():
    origins['leg.' + corner] = (x, y, HIP)
    if corner != 'fl':
        copies['leg.' + corner] = 'leg.fl'
        copies['leg.%s.coat' % corner] = 'leg.fl.coat'

assemble(__file__, COLOURS, build, origins, copies, shadow=(0.9, 1.3, 0.14))
