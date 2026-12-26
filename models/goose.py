# A farmyard goose: a heavy white body carried level, a long upright neck, an orange bill and
# broad orange feet. Larger than life, like every animal here.
#   Blender -b --factory-startup -P models/goose.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#f3efe4', '#d9d4c5', '#e08a3a', '#2f2b26']
BODY, WING, BILL, DARK = range(4)

NECK = (0, 0.5, 0.9)
SHOULDER = (0.32, 0.3, 0.86)
HIP = (0.15, -0.02, 0.36)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.9, 0.88, 0.03),
        at(-0.76, 0.82, 0.12, 0.08, 0.09),
        at(-0.5, 0.71, 0.3, 0.22, 0.24),
        at(-0.08, 0.66, 0.37, 0.31, 0.33),
        at(0.3, 0.7, 0.34, 0.3, 0.33),
        at(0.56, 0.78, 0.22, 0.22, 0.25),
        at(0.68, 0.82, 0.05),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 3, 4, 6]))

    head = Shape(coarse)
    head.tube([
        at(0.46, 0.88, 0.16, 0.17, 0.17),
        at(0.6, 1.16, 0.095, 0.095, 0.1),
        at(0.6, 1.46, 0.085, 0.085, 0.085),
        at(0.68, 1.64, 0.105, 0.095, 0.1),
        at(0.82, 1.64, 0.08, 0.07, 0.075),
    ], sides=8, sub=2, start='cone', end=('dome', 0.05), far=(4, [0, 1, 2, 3, 4]))
    head.tube([at(0.86, 1.61, 0.055, 0.045), at(1.03, 1.555, 0.045, 0.022)],
              sides=6, slot=BILL, start='flat', end=('dome', 0.03), far=(3, None))
    if not coarse:
        head.add(Shape().ball((0.077, 0.74, 1.675), (0.012, 0.022, 0.022), sides=4, rings=2, slot=DARK).mirror())

    wing = Shape(coarse)
    wing.tube([at(0.36, 0.84, 0.01, x=0.3), at(0.16, 0.82, 0.045, 0.16, x=0.35), at(-0.26, 0.8, 0.045, 0.18, x=0.36),
               at(-0.74, 0.87, 0.01, x=0.2)], sides=6, sub=2, slot=WING, start='point', end='point', far=(3, None))

    leg = Shape(coarse)
    x = HIP[0]
    leg.tube([at(-0.02, 0.36, 0.036, x=x), at(-0.02, 0.03, 0.028, x=x)],
             sides=4, slot=BILL, start=('cone', 0.04), end='flat', far=(3, None))
    leg.tube([at(-0.11, 0.026, 0.035, 0.02, x=x), at(0.07, 0.02, 0.1, 0.016, x=x), at(0.18, 0.014, 0.13, 0.012, x=x),
              at(0.23, 0.012, 0.045, 0.008, x=x)], sides=4, slot=BILL, start='cone', end='point', far=(3, None))

    return {'body': body, 'head': head, 'wing.r': wing, 'wing.l': Shape(coarse).add(wing).mirror_only(),
            'leg.r': leg, 'leg.l': Shape(coarse).add(leg).moved((-2 * x, 0, 0))}


def left(spot):
    return (-spot[0], spot[1], spot[2])


assemble(__file__, COLOURS, build, kind='alone', shade={'body': dict(reach=0.4)},
         origins={'head': NECK, 'wing.r': SHOULDER, 'wing.l': left(SHOULDER), 'leg.r': HIP, 'leg.l': left(HIP)})
