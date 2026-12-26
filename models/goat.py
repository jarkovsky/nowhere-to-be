# A goat: a lean, level-backed body on thin legs, a long neck carried upright, horns swept back,
# ears held out to the sides, a beard and a short tail turned up. Larger than life, like every
# animal here. Its legs are one shape used four times: the herds are drawn that way.
#   Blender -b --factory-startup -P models/goat.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

# Coat slots are white and greys, which the game multiplies by the goat's own coat colour.
COLOURS = ['#ffffff', '#c4c4c4', '#7b6d58', '#2f2b26', '#1c1a18']
COAT, POINTS, HORN, HOOF, EYE = range(5)

NECK = (0, 0.42, 1.0)
TAIL = (0, -0.54, 1.04)
HIP = 0.62
LEGS = {'fl': (-0.14, 0.37), 'fr': (0.14, 0.37), 'rl': (-0.14, -0.37), 'rr': (0.14, -0.37)}


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.6, 0.92, 0.05),
        at(-0.55, 0.91, 0.14, 0.15, 0.16),
        at(-0.38, 0.86, 0.2, 0.22, 0.21, n=2.2),
        at(-0.08, 0.83, 0.235, 0.23, 0.27),
        at(0.2, 0.85, 0.215, 0.23, 0.25),
        at(0.4, 0.88, 0.18, 0.21, 0.23, n=2.2),
        at(0.52, 0.9, 0.11, 0.13, 0.15),
        at(0.57, 0.9, 0.05),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 3, 5, 7]))

    head = Shape(coarse)
    head.tube([
        at(0.4, 0.94, 0.13, 0.17, 0.18),
        at(0.52, 1.14, 0.095, 0.115, 0.13),
        at(0.62, 1.33, 0.095, 0.095, 0.105),
        at(0.74, 1.38, 0.105, 0.085, 0.1),
        at(0.89, 1.32, 0.078, 0.062, 0.076),
        at(1.01, 1.25, 0.056, 0.048, 0.052),
    ], sides=8, slot=lambda u, angle, p: POINTS if u > 4.4 else COAT, start='cone', end=('dome', 0.03),
        far=(4, [0, 2, 3, 5]))
    # The beard, under the chin.
    head.tube([at(0.9, 1.25, 0.03, 0.03), at(0.89, 1.13, 0.036, 0.04), at(0.87, 1.02, 0.008, 0.008)],
              sides=4, slot=POINTS, start='cone', end='point', far=(3, None))
    fixed = Shape(coarse)
    horn = Shape(coarse)
    horn.tube([at(0.72, 1.39, 0.034, x=0.046), at(0.58, 1.62, 0.028, x=0.085), at(0.42, 1.68, 0.02, x=0.115),
               at(0.32, 1.64, 0.006, x=0.13)], sides=4, sub=2, slot=HORN, start='flat', end='point', far=(3, [0, 1, 3]))
    fixed.add(horn.mirror())
    if not coarse:
        ear = Shape()
        ear.tube([at(0.66, 1.4, 0.04, 0.024, x=0.085), at(0.64, 1.39, 0.058, 0.024, x=0.2), at(0.62, 1.35, 0.012, 0.008, x=0.3)],
                 sides=4, start='flat', end='point', side=(0, 1, 0))
        head.add(ear.mirror())
        eye = Shape().ball((0.079, 0.78, 1.4), (0.014, 0.026, 0.022), sides=4, rings=2, slot=EYE)
        fixed.add(eye.mirror())

    leg = Shape(coarse)
    hoof = Shape(coarse)
    x, y = LEGS['fl']
    leg.tube([
        at(y, 0.78, 0.045, 0.06, 0.06, x=x * 0.7),
        at(y, HIP, 0.07, 0.095, 0.095, x=x),
        at(y, 0.4, 0.044, 0.05, 0.052, x=x),
        at(y, 0.33, 0.048, 0.06, 0.05, x=x),
        at(y, 0.24, 0.036, 0.038, 0.042, x=x),
        at(y, 0.13, 0.036, 0.038, 0.044, x=x),
        at(y + 0.012, 0.0 if coarse else 0.07, 0.042, 0.046, 0.044, x=x),
    ], sides=6, start=('cone', 0.06), end='flat', far=(3, [1, 6]))
    if not coarse:
        hoof.tube([
            at(y + 0.012, 0.075, 0.046, 0.052, 0.048, x=x),
            at(y + 0.024, 0.0, 0.056, 0.074, 0.052, x=x),
        ], sides=6, slot=HOOF, start='flat', end='flat')

    tail = Shape(coarse)
    tail.tube([at(-0.54, 1.04, 0.04, 0.04), at(-0.63, 1.12, 0.044, 0.04), at(-0.66, 1.24, 0.01, 0.01)],
              sides=4, start='cone', end='point', far=(3, None))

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

assemble(__file__, COLOURS, build, origins, copies, shadow=(0.42, 0.64, 0.14))
