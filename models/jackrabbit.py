# A black-tailed jackrabbit: a big lean hare standing up on its fore feet, a round haunch behind, ears nearly as long
# as its back, with black tips and rosy insides, and a black tail. Larger than life, like every animal here.
#   Blender -b --factory-startup -P models/jackrabbit.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#a3907a', '#efe5d2', '#c7a883', '#2a2521', '#d19a80', '#877663']
FUR, WHITE, TAWNY, BLACK, ROSE, GRIZZLE = range(6)

NECK = (0, 0.17, 0.42)
ELBOW = (0.06, 0.14, 0.28)
HIP = (0.085, -0.2, 0.26)
EAR = (0.038, 0.24, 0.6)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.36, 0.25, 0.03),
        at(-0.31, 0.26, 0.095, 0.11, 0.1),
        at(-0.18, 0.29, 0.13, 0.135, 0.12),
        at(-0.02, 0.33, 0.115, 0.115, 0.115),
        at(0.12, 0.38, 0.095, 0.1, 0.12),
        at(0.21, 0.42, 0.065, 0.08, 0.08),
        at(0.25, 0.44, 0.03),
    ], sides=9, sub=2, start='point', end='point', far=(5, [0, 2, 4, 6]),
        slot=lambda u, angle, p: WHITE if angle > 144 and 1 < u < 4.6 else GRIZZLE if angle < 50 else FUR)
    body.tube([at(-0.32, 0.29, 0.036), at(-0.4, 0.27, 0.04), at(-0.45, 0.22, 0.01)], sides=5, start='cone', end='point', slot=BLACK, far=(3, None))

    head = Shape(coarse)
    head.tube([
        at(0.14, 0.4, 0.062, 0.07, 0.08), at(0.21, 0.5, 0.055, 0.06, 0.07), at(0.27, 0.575, 0.06, 0.055, 0.062), at(0.335, 0.572, 0.054, 0.05, 0.056), at(0.4, 0.545, 0.038, 0.036, 0.04),
    ], sides=8, start='cone', end=('dome', 0.018), far=(4, [0, 2, 4]),
        slot=lambda u, angle, p: WHITE if angle > 126 and u > 1.6 else TAWNY if u < 1.4 and angle > 60 else GRIZZLE if angle < 45 else FUR)
    if not coarse:
        head.add(Shape().ball((0.053, 0.33, 0.585), (0.009, 0.016, 0.015), sides=6, rings=3, slot=BLACK).mirror())
        head.ball((0, 0.419, 0.556), (0.014, 0.01, 0.01), sides=4, rings=2, slot=ROSE)

    # A long ear, a leaf hollowed to the front and a little outward: grey behind, rosy inside, black at the tip.
    ear = Shape(coarse)
    x, y, z = EAR
    ear.tube([at(y, z - 0.01, 0.018, 0.014, x=x), at(y - 0.018, z + 0.1, 0.04, 0.012, x=x + 0.02), at(y - 0.036, z + 0.22, 0.044, 0.011, x=x + 0.042),
              at(y - 0.05, z + 0.32, 0.03, 0.009, x=x + 0.056), at(y - 0.058, z + 0.38, 0.005, 0.004, x=x + 0.062)],
             sides=6, start='flat', end='point', side=(0.77, -0.64, 0), far=(3, [0, 2, 4]), slot=lambda u, angle, p: BLACK if u > 2.9 else ROSE if angle > 90 else FUR)

    fore = Shape(coarse)
    x, y, top = ELBOW
    fore.tube([at(y - 0.01, top + 0.06, 0.036, 0.06, 0.05, x=x * 0.8), at(y, top - 0.06, 0.026, 0.032, 0.03, x=x), at(y + 0.005, 0.06, 0.018, 0.02, 0.02, x=x), at(y + 0.03, 0.0, 0.018 if coarse else 0.022, 0.022 if coarse else 0.044, 0.022, x=x)],
              sides=5, start='cone', end='flat', far=(3, [0, 1, 3]), slot=lambda u, angle, p: TAWNY)
    # The haunch and the long foot that lies along the ground.
    hind = Shape(coarse)
    x, y, top = HIP
    hind.tube([at(y + 0.0, top + 0.05, 0.05, 0.12, 0.11, x=x * 0.8), at(y + 0.03, top - 0.04, 0.055, 0.105, 0.1, x=x), at(y + 0.01, 0.14, 0.036, 0.055, 0.06, x=x), at(y - 0.05, 0.07, 0.022, 0.026, 0.03, x=x), at(y - 0.03, 0.02, 0.02, 0.02, 0.024, x=x)],
              sides=6, start='cone', end='cone', far=(3, [0, 2, 4]), slot=lambda u, angle, p: FUR if u < 2 else TAWNY)
    hind.tube([at(y - 0.08, 0.024, 0.024, 0.024, x=x), at(y + 0.04, 0.02, 0.028, 0.02, x=x), at(y + 0.13, 0.014, 0.024, 0.014, x=x)],
              sides=5, start='dome', end='dome', far=(3, [0, 2]), slot=TAWNY)
    return {'body': body, 'head': head, 'ear.r': ear, 'ear.l': Shape(coarse).add(ear).mirror_only(), 'leg.fr': fore, 'leg.rr': hind}


def left(spot):
    return (-spot[0], spot[1], spot[2])


assemble(__file__, COLOURS, build, kind='herd', shadow=(0.16, 0.28, 0.12), copies={'leg.fl': 'leg.fr', 'leg.rl': 'leg.rr'}, parents={'ear.r': 'head', 'ear.l': 'head'},
         origins={'head': NECK, 'ear.r': EAR, 'ear.l': left(EAR), 'leg.fr': ELBOW, 'leg.fl': left(ELBOW), 'leg.rr': HIP, 'leg.rl': left(HIP)},
         shade={'body': dict(reach=0.35), 'head': dict(reach=0.2), 'ear.r': dict(reach=0.1), 'ear.l': dict(reach=0.1)})
