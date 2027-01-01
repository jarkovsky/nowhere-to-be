# A hedgehog trundling along: a round back of spines down to the ground, each pale with a dark band, a sandy face and skirt of hair, a long snout
# that turns up at a wet black nose, small round ears and short dark feet.
#
# Traced from photographs taken from the side, in short grass and on paving (iNaturalist, under open licences): it is 0.42 as
# high as it is long; the spines end at the brow, a quarter of the way back from the nose; the snout is as long as the head
# is deep, and the eye sits half way along the face. Larger than life, like every animal here: 0.85 m from nose to rump.
#
#   Blender -b --factory-startup -P models/hedgehog.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.small import eyes, scattered, spines

COLOURS = ['#6b563f', '#c9ad84', '#8a6c4c', '#ded0ae', '#4b3b2c', '#17130f', '#a68a63', '#54402f']
BACK, SAND, FACE, CREAM, BROWN, BLACK, HAIR, FOOT = range(8)

NECK = (0, 0.15, 0.17)
FORE = (0.085, 0.11, 0.1)
HIND = (0.095, -0.2, 0.1)
#: The middle of the dome of its back, and its half-sizes across, along and up.
DOME = (0, -0.1, 0.17)
WIDE, LONG, HIGH = 0.19, 0.31, 0.19


def build(coarse):
    body = Shape(coarse)
    # The skirt of hair low along its sides, and the dome on it.
    body.tube([at(-0.4, 0.11, 0.06), at(-0.32, 0.1, 0.15, 0.055, 0.045), at(-0.08, 0.095, 0.198, 0.055, 0.045), at(0.12, 0.1, 0.155, 0.06, 0.05), at(0.2, 0.12, 0.09, 0.055)],
              sides=10, start='cone', end='cone', slot=SAND, far=(5, [0, 2, 4]))
    body.ball(DOME, (WIDE, LONG, HIGH), sides=12, rings=7, slot=BACK)
    if not coarse:
        places = []
        for x, y, z, own in scattered(200):
            foot = (DOME[0] + x * WIDE, DOME[1] + y * LONG, DOME[2] + z * HIGH)
            # None under it, nor over the face.
            if foot[2] < 0.115 or y > 0.86:
                continue
            # They lie back along it, and stand up most on its rump and its crown.
            places.append((foot, (x * 1.0, y * 0.75 - 0.75, z * 1.0 + 0.1), own))
        spines(body, places, 0.085, 0.034, [CREAM, BROWN, HAIR, CREAM, FACE])

    head = Shape(coarse)
    head.tube([at(0.1, 0.17, 0.11, 0.1), at(0.17, 0.17, 0.108, 0.098, 0.1), at(0.25, 0.16, 0.082, 0.074, 0.074), at(0.32, 0.145, 0.048, 0.042, 0.046), at(0.39, 0.142, 0.027, 0.024, 0.026), at(0.425, 0.15, 0.02)],
              sides=10, sub=1, start='cone', end='dome', far=(5, [0, 2, 5]), slot=lambda u, angle, p: SAND if u < 1.6 or angle > 120 else FACE if u > 2.4 or angle < 60 else HAIR)
    if not coarse:
        head.ball((0, 0.437, 0.156), (0.021, 0.019, 0.018), sides=7, rings=4, slot=BLACK)
        eyes(head, (0.056, 0.285, 0.178), (0.012, 0.016, 0.016), BLACK)
        head.add(Shape().ball((0.088, 0.172, 0.235), (0.032, 0.014, 0.036), sides=7, rings=3, slot=FACE, tilt=14).mirror())
        # The fringe where the spines begin, standing up over its brow.
        fringe = [((0.1 * math.sin(a), 0.155 - 0.02 * abs(math.sin(a)), 0.175 + 0.098 * math.cos(a)), (math.sin(a), 0.1 - 0.5 * (k % 2), math.cos(a) + 0.3), (k * 0.37) % 1)
                  for k, a in enumerate(-1.35 + 2.7 * i / 12 for i in range(13))]
        spines(head, fringe, 0.085, 0.036, [CREAM, BROWN, CREAM, HAIR])

    def leg(spot, turn):
        x, y, top = spot
        shape = Shape(coarse)
        shape.tube([at(y, top, 0.036, x=x), at(y + 0.004, 0.035, 0.026, x=x), at(y + 0.014, 0.0, 0.027, 0.036, 0.024, x=x)], sides=6, start='cone', end='flat', far=(3, [0, 2]), slot=FOOT)
        if not coarse:
            for k in (-1, 0, 1):
                shape.tube([at(y + 0.03, 0.01, 0.009, 0.008, x=x + k * 0.014), at(y + 0.066, 0.005, 0.004, x=x + k * 0.02 + turn)], sides=3, start='cone', end='point', slot=FOOT)
        return shape

    return {'body': body, 'head': head, 'leg.fr': leg(FORE, 0.006), 'leg.rr': leg(HIND, 0.01)}


def left(spot):
    return (-spot[0], spot[1], spot[2])


assemble(__file__, COLOURS, build, kind='alone', copies={'leg.fl': 'leg.fr', 'leg.rl': 'leg.rr'}, shade={'body': dict(reach=0.16, darkest=0.5), 'head': dict(reach=0.14)},
         origins={'head': NECK, 'leg.fr': FORE, 'leg.fl': left(FORE), 'leg.rr': HIND, 'leg.rl': left(HIND)})
