# A duck, a mallard drake: a boat of a body with a brown breast, a green head on a curved neck
# with a white ring, a flat yellow bill and orange webbed feet. Larger than life, like every
# animal here; the ducklings that follow are the same bird drawn small.
#   Blender -b --factory-startup -P models/duck.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#e6dfcc', '#8a5a3c', '#3f7a5c', '#f6f2e6', '#dfaa49', '#e08a3a', '#2f2b26', '#b9ab90']
BODY, BREAST, GREEN, WHITE, BILL, FOOT, DARK, WING = range(8)

NECK = (0, 0.42, 0.64)
SHOULDER = (0.27, 0.25, 0.64)
HIP = (0.13, -0.02, 0.26)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.76, 0.66, 0.03),
        at(-0.64, 0.6, 0.1, 0.06, 0.07),
        at(-0.42, 0.5, 0.25, 0.19, 0.2),
        at(-0.05, 0.47, 0.32, 0.27, 0.27),
        at(0.28, 0.49, 0.3, 0.26, 0.29),
        at(0.5, 0.54, 0.2, 0.2, 0.23),
        at(0.6, 0.57, 0.05),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 3, 4, 6]),
        slot=lambda u, angle, p: BREAST if u > 4 else DARK if u < 1.5 else BODY)

    head = Shape(coarse)
    head.tube([
        at(0.4, 0.62, 0.15, 0.16, 0.16),
        at(0.5, 0.84, 0.1, 0.1, 0.11),
        at(0.53, 1.0, 0.1, 0.1, 0.1),
        at(0.6, 1.1, 0.115, 0.1, 0.105),
        at(0.72, 1.1, 0.085, 0.075, 0.08),
    ], sides=8, sub=2, start='cone', end=('dome', 0.05), far=(4, [0, 2, 3, 4]),
        slot=lambda u, angle, p: BREAST if u < 0.6 else WHITE if u < 1.1 else GREEN)
    head.tube([at(0.76, 1.07, 0.06, 0.03), at(0.9, 1.045, 0.064, 0.02)],
              sides=6, slot=BILL, start='flat', end=('dome', 0.035), far=(3, None))
    if not coarse:
        head.add(Shape().ball((0.098, 0.66, 1.13), (0.012, 0.022, 0.022), sides=4, rings=2, slot=DARK).mirror())

    wing = Shape(coarse)
    wing.tube([at(0.32, 0.62, 0.01, x=0.25), at(0.15, 0.6, 0.04, 0.13, x=0.29), at(-0.2, 0.58, 0.04, 0.15, x=0.3),
               at(-0.58, 0.62, 0.01, x=0.18)], sides=6, sub=2, slot=WING, start='point', end='point', far=(3, None))

    leg = Shape(coarse)
    x = HIP[0]
    leg.tube([at(-0.02, 0.26, 0.03, x=x), at(-0.02, 0.03, 0.024, x=x)],
             sides=4, slot=FOOT, start=('cone', 0.04), end='flat', far=(3, None))
    leg.tube([at(-0.09, 0.024, 0.03, 0.02, x=x), at(0.06, 0.018, 0.085, 0.016, x=x), at(0.15, 0.014, 0.11, 0.012, x=x),
              at(0.19, 0.012, 0.04, 0.008, x=x)], sides=4, slot=FOOT, start='cone', end='point', far=(3, None))

    return {'body': body, 'head': head, 'wing.r': wing, 'wing.l': Shape(coarse).add(wing).mirror_only(),
            'leg.r': leg, 'leg.l': Shape(coarse).add(leg).moved((-2 * x, 0, 0))}


def left(spot):
    return (-spot[0], spot[1], spot[2])


assemble(__file__, COLOURS, build, kind='alone', shade={'body': dict(reach=0.4)},
         origins={'head': NECK, 'wing.r': SHOULDER, 'wing.l': left(SHOULDER), 'leg.r': HIP, 'leg.l': left(HIP)})
