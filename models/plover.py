# A golden plover in summer dress, standing upright on the moss: a back spangled with gold on black, a face, a throat and
# a belly as black as coal, and between the two a white line from the brow down the side of the neck to the flank. It
# runs a few steps and stops: its legs turn at the hip and its head nods. Half as big again as in life.
#   Blender -b --factory-startup -P models/plover.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.highlands import flecks

COLOURS = ['#7a6434', '#d9b04a', '#1f1c1a', '#f3f0e6', '#5a4a2c', '#3f3d3a', '#c9b98a']
BACK, GOLD, BLACK, WHITE, WING, LEG, CROWN = range(7)

NECK = (0, 0.12, 0.35)
HIP = (0.036, 0.01, 0.17)


def build(coarse):
    # Leaning, breast up: back in gold, then the white line, then the black underneath.
    def coat(u, angle, p):
        return BACK if angle < 88 else WHITE if angle < 116 or u < 1.2 else BLACK

    body = Shape(coarse)
    body.tube([
        at(-0.27, 0.165, 0.02, 0.012), at(-0.17, 0.2, 0.062, 0.05, 0.045), at(-0.04, 0.25, 0.1, 0.082, 0.088), at(0.06, 0.295, 0.098, 0.082, 0.095), at(0.12, 0.345, 0.07, 0.062, 0.07), at(0.145, 0.385, 0.046),
    ], sides=12, sub=2, start='point', end='cone', far=(6, [0, 2, 3, 5]), slot=coat)
    wing = Shape(coarse)
    wing.tube([
        at(0.09, 0.33, 0.012, 0.03, x=0.075), at(0.03, 0.3, 0.024, 0.066, x=0.088), at(-0.09, 0.25, 0.024, 0.056, x=0.08), at(-0.2, 0.2, 0.013, 0.026, x=0.045), at(-0.33, 0.145, 0.003, x=0.016),
    ], sides=7, sub=2, start='point', end='point', far=(3, [0, 2, 4]), slot=lambda u, angle, p: WING if u > 2.5 else BACK)
    if not coarse:
        def spots(count, salt, x):
            for k in range(count):
                a, b = ((math.sin((k + salt) * n) * 43758.5453) % 1 for n in (12.9898, 78.233))
                y = 0.08 - 0.3 * (k + a) / count
                yield (x * (0.3 + 0.9 * b), y, 0.32 + 0.5 * y + 0.12 - 0.12 * b * (1 if x > 0.1 else 0.5)), 0.0085, 0.013
        flecks(wing, spots(26, 2, 0.16), GOLD, 0.004, 4)
        flecks(body, [((x, y, 0.5), 0.0085, 0.012) for y in (0.05, 0.01, -0.04, -0.08, -0.12) for x in (-0.034, 0.003, 0.034)], GOLD, 0.004, 4)
    body.add(wing.mirror())

    head = Shape(coarse)
    head.tube([
        at(0.12, 0.345, 0.056, 0.05, 0.052), at(0.142, 0.4, 0.043, 0.04, 0.042), at(0.155, 0.44, 0.043, 0.042, 0.043), at(0.195, 0.462, 0.043, 0.036, 0.042), at(0.232, 0.456, 0.026, 0.02, 0.026),
    ], sides=10, sub=2, start='cone', end='cone', far=(4, [0, 2, 4]),
        slot=lambda u, angle, p: (BACK if angle < 62 else WHITE if angle < 100 else BLACK) if u > 1.5 else BACK if angle < 80 else WHITE if angle < 122 else BLACK)
    head.tube([at(0.228, 0.455, 0.0115, 0.013), at(0.262, 0.449, 0.007, 0.008), at(0.3, 0.44, 0.002)], sides=5, slot=BLACK, start='cone', end='point', far=(3, None))
    if not coarse:
        head.add(Shape().ball((0.0385, 0.2, 0.463), (0.008, 0.0105, 0.0105), sides=6, rings=3, slot=BLACK).mirror())
        flecks(head, [((x, y, 0.56), 0.007, 0.01) for y in (0.15, 0.18, 0.205) for x in (-0.016, 0.014)], GOLD, 0.003, 4)

    leg = Shape(coarse)
    x, y, z = HIP
    leg.tube([at(y - 0.005, z + 0.03, 0.028, 0.032, x=x), at(y, z - 0.025, 0.012, x=x)], sides=5, slot=WHITE, start='cone', end='cone', far=(3, None))
    leg.tube([at(y, z - 0.015, 0.0085, x=x), at(y - 0.012, 0.09, 0.0085, x=x), at(y + 0.004, 0.008, 0.0075, x=x)], sides=4, slot=LEG, start='cone', end='flat', far=(3, None))
    if not coarse:
        for tx in (-0.02, 0.002, 0.024):
            leg.tube([at(y + 0.004, 0.008, 0.0075, x=x), at(y + 0.05, 0.003, 0.003, x=x + tx)], sides=3, slot=LEG, start='cone', end='point')
    return {'body': body, 'head': head, 'leg.r': leg}


assemble(__file__, COLOURS, build, kind='alone', origins={'head': NECK, 'leg.r': HIP, 'leg.l': (-HIP[0], HIP[1], HIP[2])}, copies={'leg.l': 'leg.r'},
         shade={name: dict(reach=0.15, floor=False) for name in ('body', 'head', 'leg.r', 'leg.l')})
