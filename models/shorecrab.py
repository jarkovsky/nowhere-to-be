# A shore crab: a fan of a shell, broadest in front and toothed along that edge, orange brown over a darker olive, eight jointed legs, two claws
# held in front and two eyes on short stalks. It goes sideways.
#
# Traced from photographs of one from above and of two on sand (iNaturalist, under open licences): its shell is a quarter broader
# than long; with its legs out it is three times as broad as its shell. Three times as large as life (0.7 m across its legs), since
# it is seen from a car.
#
# Its nodes: body with the claws, and its legs in two sets of four, legs.a and legs.b, every other one of each side, which
# take turns on the ground.
#
#   Blender -b --factory-startup -P models/shorecrab.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import math

from kit.animal import assemble
from kit.forms import Shape, at
from kit.small import eyes

COLOURS = ['#9c6338', '#6a6540', '#bd8a55', '#85603a', '#1d1a16', '#e0b27c']
SHELL, OLIVE, CLAW, LEG, EYE, EDGE = range(6)

MIDDLE = (0, 0, 0.1)


def build(coarse):
    body = Shape(coarse)
    if coarse:
        body.tube([at(-0.1, 0.1, 0.05, 0.02), at(0.0, 0.11, 0.12, 0.045, 0.035), at(0.08, 0.11, 0.14, 0.03), at(0.11, 0.1, 0.08, 0.015)], sides=4, start='flat', end='flat', slot=SHELL, far=(4, None))
    else:
        body.tube([at(-0.105, 0.095, 0.05, 0.016), at(-0.05, 0.1, 0.095, 0.042, 0.032), at(0.02, 0.105, 0.13, 0.05, 0.036), at(0.07, 0.105, 0.142, 0.034, 0.03), at(0.1, 0.1, 0.1, 0.02), at(0.115, 0.098, 0.06, 0.012)],
                  sides=10, start='flat', end='flat', slot=lambda u, angle, p: EDGE if angle > 100 else OLIVE if u < 1.5 else SHELL)
        # The teeth along its front edge, and its eyes on their stalks.
        for k in range(4):
            a = 0.55 + 0.2 * k
            body.add(Shape().tube([at(0.085 - 0.02 * k, 0.105, 0.016, 0.008, x=0.1 + 0.011 * k), at(0.112 - 0.022 * k, 0.108, 0.002, x=0.122 + 0.011 * k)], sides=4, start='flat', end='point', slot=SHELL).mirror())
        body.add(Shape().tube([at(0.105, 0.11, 0.008, x=0.035), at(0.125, 0.135, 0.007, x=0.038)], sides=4, start='flat', end='flat', slot=OLIVE).mirror())
        eyes(body, (0.039, 0.127, 0.14), (0.012, 0.012, 0.013), EYE, sides=5)
    arm = Shape(coarse)
    arm.tube([at(0.07, 0.085, 0.022, x=0.11), at(0.14, 0.08, 0.02, x=0.165)], sides=5, start='cone', end='cone', far=(3, None), slot=LEG)
    arm.tube([at(0.135, 0.08, 0.024, x=0.17), at(0.19, 0.08, 0.045, 0.038, x=0.14), at(0.23, 0.08, 0.03, 0.026, x=0.1)], sides=6, start='cone', end='cone', far=(4, [0, 2]), slot=CLAW)
    if not coarse:
        arm.tube([at(0.222, 0.09, 0.016, 0.012, x=0.105), at(0.262, 0.088, 0.003, x=0.05)], sides=4, start='flat', end='point', slot=CLAW)
        arm.tube([at(0.215, 0.07, 0.013, 0.01, x=0.085), at(0.243, 0.07, 0.003, x=0.042)], sides=4, start='flat', end='point', slot=OLIVE)
    body.add(arm.mirror())
    for p in body.points:
        p.x *= 1.16
        p.y *= 1.12

    sets = {'legs.a': Shape(coarse), 'legs.b': Shape(coarse)}
    for k in range(4):
        # Fanned out from a little forward to well back, each up to its knee and down to a point.
        turn = 0.42 - 0.4 * k
        c, s = math.cos(turn), math.sin(turn)
        y0 = 0.045 - 0.04 * k
        long = 1.0 if k < 3 else 0.86
        leg = Shape(coarse)
        spot = lambda r, z, w: at(y0 + s * r * long, z, w, x=0.07 + c * r * long)
        leg.tube([spot(0.0, 0.09, 0.022), spot(0.12, 0.13, 0.023), spot(0.2, 0.07, 0.017), spot(0.27, 0.0, 0.004)], sides=4, start='flat', end='point', far=(3, [0, 1, 3]), slot=LEG)
        other = Shape(coarse).add(leg).mirror_only()
        sets['legs.a' if k % 2 else 'legs.b'].add(leg)
        sets['legs.b' if k % 2 else 'legs.a'].add(other)
    return {'body': body, **sets}


assemble(__file__, COLOURS, build, kind='alone', origins={'body': MIDDLE, 'legs.a': MIDDLE, 'legs.b': MIDDLE}, shade={'body': dict(reach=0.1), 'legs.a': dict(reach=0.08), 'legs.b': dict(reach=0.08)})
