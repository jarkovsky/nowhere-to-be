# A rabbit, sitting low: a rounded back that rises to the rump, a short blunt head, long ears laid
# a little back, hind feet under its haunches and a pale puff of a tail. Larger than life, like
# every animal here.
#   Blender -b --factory-startup -P models/rabbit.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#c9b48f', '#eee4c9', '#2b2622', '#b8a17c', '#d8a898']
FUR, PALE, DARK, EAR, PINK = range(5)

NECK = (0, 0.36, 0.56)
TAIL = (0, -0.58, 0.46)
PAW = (0.13, 0.33, 0.34)
HAUNCH = (0.24, -0.34, 0.3)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.63, 0.42, 0.05),
        at(-0.56, 0.43, 0.2, 0.22, 0.2),
        at(-0.3, 0.5, 0.33, 0.4, 0.34),
        at(0.0, 0.46, 0.31, 0.34, 0.3),
        at(0.3, 0.44, 0.24, 0.26, 0.26),
        at(0.46, 0.46, 0.16, 0.18, 0.2),
        at(0.55, 0.48, 0.05),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 4, 6]),
        slot=lambda u, angle, p: PALE if angle > 140 and u > 1.5 else FUR)
    # The haunches: the mass of each folded hind leg, against the body.
    haunch = Shape(coarse).ball((0.25, -0.26, 0.37), (0.13, 0.27, 0.27), sides=6, rings=4, tilt=20)
    body.add(haunch.mirror())

    head = Shape(coarse)
    head.tube([
        at(0.34, 0.56, 0.2, 0.2, 0.2),
        at(0.48, 0.74, 0.2, 0.18, 0.2),
        at(0.62, 0.8, 0.2, 0.17, 0.19),
        at(0.74, 0.77, 0.15, 0.12, 0.15),
        at(0.81, 0.73, 0.1, 0.075, 0.1),
    ], sides=8, sub=2, start='cone', end=('dome', 0.045), far=(4, [0, 2, 4]))
    if not coarse:
        head.ball((0, 0.85, 0.735), (0.032, 0.024, 0.024), sides=4, rings=2, slot=PINK)
        head.add(Shape().ball((0.18, 0.61, 0.86), (0.016, 0.034, 0.032), sides=4, rings=2, slot=DARK).mirror())
    ear = Shape(coarse)
    ear.tube([at(0.53, 0.87, 0.055, 0.03, x=0.068), at(0.4, 1.1, 0.078, 0.028, x=0.115), at(0.3, 1.26, 0.06, 0.022, x=0.13),
              at(0.24, 1.34, 0.012, 0.01, x=0.135)], sides=6, sub=2, slot=EAR, start='flat', end='point', far=(3, [0, 2, 3]))
    head.add(ear.mirror())

    paw = Shape(coarse)
    x, y, top = PAW
    paw.tube([at(y, top, 0.07, 0.08, 0.08, x=x), at(y + 0.02, 0.1, 0.05, 0.055, 0.055, x=x),
              at(y + 0.05, 0.045, 0.052, 0.07, 0.05, x=x), at(y + 0.07, 0.0, 0.05, 0.075, 0.045, x=x)],
             sides=6, start=('cone', 0.05), end='flat', far=(3, [0, 3]))
    foot = Shape(coarse)
    x = HAUNCH[0]
    foot.tube([at(-0.42, 0.075, 0.062, 0.062, 0.07, x=x), at(-0.22, 0.068, 0.078, 0.058, 0.064, x=x),
               at(-0.06, 0.052, 0.07, 0.046, 0.048, x=x)], sides=6, start='dome', end=('dome', 0.05), far=(3, None))

    tail = Shape(coarse).ball((0, -0.64, 0.48), (0.13, 0.12, 0.13), sides=6, rings=4, slot=PALE)

    return {'body': body, 'head': head, 'leg.fr': paw, 'leg.fl': Shape(coarse).add(paw).moved((-2 * PAW[0], 0, 0)),
            'leg.rr': foot, 'leg.rl': Shape(coarse).add(foot).moved((-2 * HAUNCH[0], 0, 0)), 'tail': tail}


def left(spot):
    return (-spot[0], spot[1], spot[2])


assemble(__file__, COLOURS, build, kind='alone', shade={'body': dict(reach=0.4)},
         origins={'head': NECK, 'tail': TAIL, 'leg.fr': PAW, 'leg.fl': left(PAW), 'leg.rr': HAUNCH, 'leg.rl': left(HAUNCH)})
