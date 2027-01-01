# A ptarmigan cock in the snow: white and plump, a small head on a thick neck, a black stripe from its bill through its eye, a red comb over
# that, black feathers at the side of its tail, and legs feathered white to the toes.
#
# Traced from photographs of two walking on snow, from the side, and of one on moss (iNaturalist, under open licences): it is half as
# high again at the head as at the back, its body two thirds of its length. Larger than life (0.62 m long).
#
# Its nodes: body, head, leg.r and leg.l.
#
#   Blender -b --factory-startup -P models/ptarmigan.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.small import eyes
from kit.swamp.birds import feathers

COLOURS = ['#f6f6f5', '#e4e7ea', '#202024', '#d13a2c', '#2c2b2c']
WHITE, SHADE, BLACK, RED, BILL = range(5)

NECK = (0, 0.13, 0.27)
HIP = (0.05, -0.01, 0.15)


def build(coarse):
    body = Shape(coarse)
    body.tube([at(-0.28, 0.215, 0.035, 0.028), at(-0.18, 0.21, 0.095, 0.075, 0.08), at(-0.01, 0.215, 0.135, 0.1, 0.115), at(0.11, 0.245, 0.115, 0.09, 0.11), at(0.17, 0.29, 0.07)],
              sides=10, sub=2, start='cone', end='cone', far=(5, [0, 2, 4]), slot=lambda u, angle, p: SHADE if angle > 130 else WHITE)
    fold = Shape(coarse).tube([at(0.09, 0.25, 0.02, 0.045, x=0.1), at(-0.04, 0.24, 0.024, 0.065, x=0.118), at(-0.18, 0.225, 0.012, 0.03, x=0.075), at(-0.27, 0.22, 0.004, 0.006, x=0.03)], sides=5, start='dome', end='point', far=(3, [0, 3]), slot=SHADE)
    body.add(fold.mirror())
    feathers(body, [[(-0.03, -0.24, 0.222), (0.03, -0.24, 0.222)], [(-0.055, -0.36, 0.205), (0.055, -0.36, 0.205)]], [WHITE], thick=0.008)
    if not coarse:
        side = feathers(Shape(), [[(0.022, -0.25, 0.213), (0.04, -0.25, 0.212)], [(0.045, -0.375, 0.197), (0.075, -0.365, 0.196)]], [BLACK], thick=0.005)
        body.add(side.mirror())
    head = Shape(coarse)
    head.tube([at(0.09, 0.26, 0.088), at(0.155, 0.345, 0.062), at(0.18, 0.41, 0.053), at(0.225, 0.44, 0.05, 0.045), at(0.265, 0.435, 0.03, 0.027)], sides=8, sub=1, start='cone', end='dome', far=(4, [0, 2, 4]), slot=WHITE)
    head.tube([at(0.262, 0.435, 0.02, 0.018), at(0.3, 0.42, 0.005)], sides=5, start='cone', end='point', far=(3, None), slot=BILL)
    if not coarse:
        stripe = Shape().tube([at(0.27, 0.437, 0.008, 0.01, x=0.022), at(0.225, 0.446, 0.008, 0.012, x=0.046), at(0.19, 0.443, 0.004, x=0.05)], sides=4, start='cone', end='point', slot=BLACK)
        head.add(stripe.mirror())
        eyes(head, (0.045, 0.228, 0.449), (0.01, 0.012, 0.012), BLACK, sides=5)
        head.add(Shape().ball((0.032, 0.222, 0.47), (0.014, 0.026, 0.016), sides=5, rings=3, slot=RED).mirror())
    leg = Shape(coarse)
    x, y, z = HIP
    leg.tube([at(y, z + 0.03, 0.045, x=x), at(y + 0.005, z - 0.06, 0.03, x=x), at(y + 0.01, 0.03, 0.022, x=x), at(y + 0.035, 0.0, 0.032, 0.05, x=x)], sides=6, start='cone', end='flat', far=(3, [0, 3]), side=(1, 0, 0), slot=WHITE)
    return {'body': body, 'head': head, 'leg.r': leg}


assemble(__file__, COLOURS, build, kind='alone', copies={'leg.l': 'leg.r'}, origins={'head': NECK, 'leg.r': HIP, 'leg.l': (-HIP[0], HIP[1], HIP[2])},
         shade={'body': dict(reach=0.2), 'head': dict(reach=0.12)})
