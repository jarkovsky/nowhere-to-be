# A common seal hauled out on the ice, resting as they do with both ends held up off it: a fat spindle of a body, pale
# and freckled all over with dark spots, a round head like a dog's with great dark eyes and no ears, short fore
# flippers laid along its sides and the hind pair held together behind. Larger than life, like every animal here (2.3 m).
#   Blender -b --factory-startup -P models/spottedseal.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.highlands import flecks
from kit.swamp.birds import feathers

COLOURS = ['#b9ad99', '#6b6156', '#8f8475', '#d3c9b6', '#4b443d', '#15130f', '#cabfab']
COAT, SPOT, BACK, BELLY, FLIPPER, DARK, MUZZLE = range(7)

NECK = (0, 0.64, 0.36)
TAIL = (0, -0.72, 0.27)
SHOULDER = (0.24, 0.44, 0.2)


def coat(u, angle, p):
    return BELLY if angle > 128 else BACK if angle < 46 else COAT


def freckles(count, y0, y1, reach, middle, salt):
    """Places for dark spots all over the back and flanks, thickest along the back, no two of a size."""
    for k in range(count):
        a, b, c = ((math.sin((k + salt) * n) * 43758.5453) % 1 for n in (12.9898, 78.233, 37.719))
        turn = (a * 2 - 1) * (0.6 + 1.25 * c)
        yield (reach * math.sin(turn), y0 + (y1 - y0) * (k + b) / count, middle + reach * math.cos(turn)), 0.014 + 0.018 * c, 0.018 + 0.03 * b


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.86, 0.3, 0.06, 0.05), at(-0.74, 0.27, 0.105, 0.085), at(-0.5, 0.225, 0.185, 0.16, 0.17), at(-0.18, 0.25, 0.275, 0.235, 0.25),
        at(0.16, 0.285, 0.32, 0.275, 0.285), at(0.46, 0.32, 0.285, 0.25, 0.27), at(0.66, 0.4, 0.21, 0.185, 0.22), at(0.76, 0.45, 0.15, 0.14),
    ], sides=14, sub=2, start='cone', end='cone', far=(6, [0, 2, 4, 5, 7]), slot=coat)
    if not coarse:
        flecks(body, freckles(64, -0.7, 0.66, 0.5, 0.25, 3), SPOT)

    head = Shape(coarse)
    head.tube([
        at(0.54, 0.36, 0.23, 0.2, 0.25), at(0.72, 0.47, 0.2, 0.175, 0.21), at(0.86, 0.545, 0.182, 0.158, 0.175), at(0.97, 0.555, 0.162, 0.135, 0.15),
        at(1.05, 0.525, 0.122, 0.092, 0.105), at(1.105, 0.505, 0.082, 0.055, 0.066),
    ], sides=12, sub=2, start='cone', end=('dome', 0.03), far=(5, [0, 2, 3, 5]), slot=coat)
    if not coarse:
        flecks(head, freckles(16, 0.66, 0.98, 0.3, 0.5, 11), SPOT)
        side = Shape().ball((0.112, 1.02, 0.582), (0.03, 0.034, 0.034), sides=8, rings=4, slot=DARK)
        side.ball((0.038, 1.112, 0.487), (0.046, 0.04, 0.036), sides=7, rings=4, slot=MUZZLE)
        side.ball((0.018, 1.146, 0.522), (0.013, 0.012, 0.012), sides=5, rings=2, slot=DARK)
        head.add(side.mirror())
        head.tube([at(1.08, 0.458, 0.05, 0.012), at(1.138, 0.462, 0.022, 0.008)], sides=5, start='cone', end='cone', slot=SPOT)

    tail = Shape(coarse)
    if coarse:
        tail.tube([at(-0.72, 0.275, 0.09, 0.06), at(-1.12, 0.42, 0.16, 0.03)], sides=4, start='flat', end='flat', slot=FLIPPER, far=(4, None))
    else:
        # The hind pair: two fans of five toes, their soles together.
        feathers(tail, [
            [(0.02, -0.76, 0.28), (0.05, -0.76, 0.29), (0.085, -0.76, 0.29), (0.1, -0.76, 0.27)],
            [(0.02, -0.92, 0.32), (0.07, -0.93, 0.34), (0.125, -0.92, 0.34), (0.165, -0.9, 0.31)],
            [(0.03, -1.14, 0.42), (0.09, -1.1, 0.43), (0.16, -1.11, 0.42), (0.25, -1.1, 0.37)],
        ], [FLIPPER, FLIPPER], thick=0.032)
        tail.mirror()
        tail.tube([at(-0.66, 0.255, 0.1, 0.085), at(-0.84, 0.3, 0.07, 0.05)], sides=8, start='cone', end='cone', slot=SPOT)

    flipper = Shape(coarse)
    x, y, z = SHOULDER
    # The fore flipper lies out on the ice.
    flipper.tube([at(y + 0.05, z + 0.02, 0.075, 0.05, x=x - 0.04), at(y - 0.02, z - 0.1, 0.085, 0.036, x=x + 0.075), at(y - 0.12, z - 0.165, 0.09, 0.024, x=x + 0.17), at(y - 0.23, z - 0.18, 0.06, 0.016, x=x + 0.23)],
                 sides=6, start='cone', end='dome', slot=lambda u, angle, p: SPOT if u < 0.8 else FLIPPER, side=(0.45, 0.9, 0), far=(3, None))
    return {'body': body, 'head': head, 'tail': tail, 'flipper.r': flipper, 'flipper.l': Shape(coarse).add(flipper).mirror_only()}


assemble(__file__, COLOURS, build, kind='alone', origins={'head': NECK, 'tail': TAIL, 'flipper.r': SHOULDER, 'flipper.l': (-SHOULDER[0], SHOULDER[1], SHOULDER[2])})
