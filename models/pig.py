# A pig: a long round barrel of a body on short legs, a heavy head with a flat snout, ears that
# fall forward and a small curled tail. Larger than life, like every animal here. Its legs are one
# shape used four times: the herds are drawn that way.
#   Blender -b --factory-startup -P models/pig.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

# Coat slots are white and greys, which the game multiplies by the pig's own colour.
COLOURS = ['#ffffff', '#e8e8e8', '#6b5148', '#1c1a18']
SKIN, POINTS, HOOF, EYE = range(4)

NECK = (0, 0.5, 0.66)
TAIL = (0, -0.62, 0.82)
HIP = 0.38
LEGS = {'fl': (-0.2, 0.38), 'fr': (0.2, 0.38), 'rl': (-0.2, -0.38), 'rr': (0.2, -0.38)}


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.68, 0.7, 0.06),
        at(-0.62, 0.7, 0.2, 0.2, 0.21),
        at(-0.42, 0.67, 0.3, 0.3, 0.29),
        at(-0.05, 0.66, 0.325, 0.34, 0.31),
        at(0.3, 0.65, 0.31, 0.31, 0.3),
        at(0.5, 0.64, 0.26, 0.27, 0.27),
        at(0.6, 0.63, 0.1),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 3, 4, 6]))

    head = Shape(coarse)
    head.tube([
        at(0.44, 0.65, 0.22, 0.23, 0.23),
        at(0.68, 0.67, 0.25, 0.25, 0.25),
        at(0.86, 0.62, 0.19, 0.17, 0.17),
        at(1.0, 0.55, 0.12, 0.1, 0.1),
        at(1.08, 0.52, 0.115, 0.1, 0.1, hard=True),
        at(1.11, 0.508, 0.105, 0.09, 0.09),
    ], sides=8, slot=lambda u, angle, p: POINTS if u > 4 else SKIN, start='cone', end='flat', far=(4, [0, 1, 3, 5]))
    ear = Shape(coarse)
    ear.tube([at(0.64, 0.79, 0.08, 0.045, x=0.125), at(0.79, 0.94, 0.09, 0.04, x=0.195), at(0.92, 0.85, 0.02, 0.012, x=0.21)],
             sides=4, sub=2, slot=POINTS, start='flat', end='point', turn=40, far=(3, None))
    head.add(ear.mirror())
    fixed = Shape(coarse)
    if not coarse:
        fixed.add(Shape().ball((0.14, 0.86, 0.75), (0.014, 0.024, 0.022), sides=4, rings=2, slot=EYE).mirror())
        fixed.add(Shape().ball((0.04, 1.115, 0.515), (0.014, 0.008, 0.022), sides=4, rings=2, slot=HOOF).mirror())

    leg = Shape(coarse)
    hoof = Shape(coarse)
    x, y = LEGS['fl']
    leg.tube([
        at(y, 0.56, 0.065, 0.08, 0.08, x=x * 0.85),
        at(y, HIP, 0.1, 0.12, 0.12, x=x),
        at(y, 0.2, 0.066, 0.072, 0.072, x=x),
        at(y, 0.11, 0.054, 0.058, 0.06, x=x),
        at(y + 0.012, 0.0 if coarse else 0.055, 0.058, 0.064, 0.06, x=x),
    ], sides=6, start=('cone', 0.06), end='flat', far=(3, [1, 4]))
    if not coarse:
        hoof.tube([
            at(y + 0.012, 0.06, 0.062, 0.07, 0.064, x=x),
            at(y + 0.024, 0.0, 0.07, 0.088, 0.066, x=x),
        ], sides=6, slot=HOOF, start='flat', end='flat')

    tail = Shape(coarse)
    tail.tube([at(-0.62, 0.82, 0.03), at(-0.72, 0.9, 0.026, x=0.03), at(-0.77, 0.83, 0.022, x=0.065),
               at(-0.72, 0.76, 0.007, x=0.035)], sides=4, sub=2, start='cone', end='point', far=(3, [0, 1, 3]))

    shapes = {'body.coat': body, 'head': fixed, 'head.coat': head, 'leg.fl.coat': leg, 'tail.coat': tail}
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

# The ears hang over the head, so their undersides are kept from going dark.
assemble(__file__, COLOURS, build, origins, copies, shadow=(0.22, 0.4, 0.14),
         shade={'head': dict(darkest=0.8, under=0.06)})
