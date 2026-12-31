# A roadrunner standing: a long low bird on strong pale legs, brown streaked with buff, its neck stretched up, a
# ragged dark crest, a heavy bill, a patch of blue behind the eye, and a tail as long as the rest of it that it
# throws up when it stops and lays level when it runs. Larger than life, like every animal here.
#   Blender -b --factory-startup -P models/roadrunner.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#6d5743', '#e9dcc0', '#2c2824', '#a98c66', '#5b5a52', '#6fa6c4', '#cfc3a8', '#3d463f']
BROWN, BUFF, DARK, STREAK, BILL, BLUE, LEG, SHEEN = range(8)

NECK = (0, 0.15, 0.4)
TAIL = (0, -0.2, 0.36)
HIP = (0.052, -0.02, 0.27)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.27, 0.355, 0.03), at(-0.18, 0.35, 0.075, 0.06, 0.07), at(-0.04, 0.345, 0.105, 0.085, 0.1), at(0.1, 0.375, 0.095, 0.085, 0.1), at(0.2, 0.425, 0.05, 0.055, 0.06),
    ], sides=9, sub=2, start='point', end='cone', far=(4, [0, 2, 3, 4]),
        slot=lambda u, angle, p: BUFF if angle > 118 else STREAK if int(u * 2) % 2 and angle > 30 else BROWN)
    if not coarse:
        # The folded wing: a smooth shield down either side, its feathers in rows edged with buff, dark at the end.
        body.add(Shape().tube([at(0.15, 0.4, 0.008, x=0.066, sub=1), at(0.07, 0.385, 0.018, 0.062, x=0.086), at(-0.07, 0.36, 0.02, 0.07, x=0.092),
                               at(-0.2, 0.345, 0.016, 0.044, x=0.066), at(-0.33, 0.335, 0.004, 0.008, x=0.026)], sides=7, sub=3, start='point', end='point',
                              slot=lambda u, angle, p: DARK if u > 3.1 or angle > 116 else STREAK if int(u * 3) % 2 else BROWN).mirror())

    head = Shape(coarse)
    head.tube([
        at(0.11, 0.385, 0.075, 0.08, 0.085), at(0.19, 0.49, 0.052, 0.056, 0.06), at(0.225, 0.58, 0.042, 0.044, 0.046), at(0.27, 0.63, 0.044, 0.04, 0.042), at(0.33, 0.625, 0.03, 0.026, 0.028),
    ], sides=8, start='cone', end='dome', far=(4, [0, 2, 3, 4]),
        slot=lambda u, angle, p: DARK if angle < 58 and u > 2.2 else BUFF if angle > 128 and u < 2 else STREAK if u < 2.2 else BROWN)
    head.tube([at(0.33, 0.628, 0.018, 0.017, 0.017), at(0.41, 0.617, 0.012, 0.013, 0.012), at(0.465, 0.592, 0.003)], sides=5, start='cone', end='point', slot=BILL, far=(3, None))
    if not coarse:
        # The crest, four ragged feathers that lean back.
        for y, z, h, lean in ((0.3, 0.655, 0.055, 0.03), (0.268, 0.662, 0.08, 0.05), (0.236, 0.655, 0.075, 0.066), (0.21, 0.635, 0.05, 0.07)):
            head.tube([at(y, z - 0.015, 0.012, 0.022), at(y - 0.4 * lean, z + 0.5 * h, 0.01, 0.018), at(y - lean, z + h, 0.003)], sides=4, start='flat', end='point', slot=DARK)
        head.add(Shape().ball((0.038, 0.292, 0.638), (0.008, 0.012, 0.012), sides=6, rings=3, slot=DARK).mirror())
        head.add(Shape().tube([at(0.275, 0.637, 0.006, 0.01, x=0.041), at(0.235, 0.628, 0.004, 0.007, x=0.043)], sides=4, start='cone', end='cone', slot=BLUE).mirror())

    tail = Shape(coarse)
    # Long feathers laid over one another, the outer ones shorter and tipped with buff.
    tail.tube([at(-0.18, 0.365, 0.034, 0.024), at(-0.4, 0.4, 0.05, 0.016), at(-0.62, 0.45, 0.056, 0.011), at(-0.76, 0.485, 0.04, 0.007)],
              sides=6, start='cone', end='dome', slot=SHEEN, far=(3, [0, 3]))
    if not coarse:
        for k, (long_, wide) in enumerate(((0.68, 0.07), (0.55, 0.086))):
            tail.add(Shape().tube([at(-0.2, 0.352 - 0.006 * k, 0.014, 0.008, x=0.014), at(-long_ * 0.72, 0.352 + 0.074 - 0.006 * k, 0.02, 0.006, x=wide * 0.8),
                                   at(-long_, 0.352 + 0.115 - 0.012 * k, 0.012, 0.005, x=wide)], sides=4, start='flat', end='dome',
                                  slot=lambda u, angle, p: BUFF if u > 2 else DARK).mirror())

    leg = Shape(coarse)
    x, y, z = HIP
    leg.tube([at(y, z + 0.04, 0.028, 0.046, x=x), at(y + 0.012, z - 0.04, 0.026, 0.034, x=x), at(y + 0.004, z - 0.09, 0.013, x=x)], sides=6, start='cone', end='cone', slot=BUFF, far=(3, [0, 2]))
    leg.tube([at(y + 0.008, z - 0.075, 0.011, x=x), at(y - 0.026, 0.135, 0.011, x=x), at(y - 0.004, 0.015, 0.0095, x=x)], sides=5, start='cone', end='flat', slot=LEG, far=(3, [0, 2]))
    if not coarse:
        for tx, ty in ((-0.022, 0.07), (0.024, 0.068), (-0.012, -0.05), (0.022, -0.045)):
            leg.tube([at(y - 0.004, 0.012, 0.009, x=x), at(y + ty, 0.006, 0.004, x=x + tx)], sides=4, start='cone', end='point', slot=LEG)
    return {'body': body, 'head': head, 'tail': tail, 'leg.r': leg}


assemble(__file__, COLOURS, build, kind='alone', copies={'leg.l': 'leg.r'},
         origins={'head': NECK, 'tail': TAIL, 'leg.r': HIP, 'leg.l': (-HIP[0], HIP[1], HIP[2])},
         shade={'body': dict(reach=0.3), 'head': dict(reach=0.15), 'tail': dict(reach=0.15), 'leg.r': dict(reach=0.2), 'leg.l': dict(reach=0.2)})
