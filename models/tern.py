# An arctic tern: pale grey and white, a cap of black down to the eye, a bill and short legs as red as blood, narrow
# pointed wings and a tail forked into two long streamers. It hovers over the outlet and sits on stones. In flight
# `fold` is left out and the wings are shown, which else are left out (see kit/highlands). Twice life size.
#   Blender -b --factory-startup -P models/tern.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.highlands import ALONE, Perch

COLOURS = ['#f4f5f4', '#c3cbd1', '#a9b3bb', '#1d1e21', '#c62b2b', '#dfe4e7']
WHITE, GREY, QUILL, CAP, RED, PALE = range(6)

PERCH = Perch(14, (0, 0, 0.2))
SHOULDER, WRIST, TIP = (0.05, 0.12, 0.225), (0.3, 0.2, 0.235), (0.86, -0.1)
NECK = (0, 0.15, 0.27)
TAIL = PERCH.spot((0, -0.17, 0.2))
HIP = (0.035, 0.0, 0.13)


def build(coarse):
    c = 0.2
    body = Shape(coarse)
    body.tube([
        at(-0.24, c + 0.01, 0.02), at(-0.14, c, 0.062, 0.045, 0.052), at(0.0, c - 0.005, 0.09, 0.07, 0.085), at(0.1, c, 0.085, 0.072, 0.085), at(0.17, c + 0.015, 0.06, 0.055, 0.06), at(0.2, c + 0.02, 0.03),
    ], sides=9, sub=2, start='point', end='cone', far=(5, [0, 2, 3, 5]), slot=lambda u, angle, p: GREY if angle < 62 else PALE if angle < 120 else WHITE)
    PERCH.shape(body)

    # Two streamers, each longer than its body.
    tail = Shape(coarse)
    tail.tube([at(-0.15, c + 0.012, 0.04, 0.018), at(-0.27, c + 0.012, 0.036, 0.007)], sides=5, start='flat', end='point', slot=WHITE, far=(3, None))
    side = Shape(coarse)
    side.tube([at(-0.2, c + 0.014, 0.02, 0.008, x=0.02), at(-0.36, c + 0.016, 0.014, 0.005, x=0.045), at(-0.6, c + 0.03, 0.002, x=0.075)], sides=4, start='flat', end='point', slot=WHITE, far=(3, [0, 2]))
    tail.add(side.mirror())
    PERCH.shape(tail)

    fold = Shape(coarse)
    fold.tube([
        at(0.15, c + 0.02, 0.014, 0.03, x=0.06), at(0.08, c + 0.018, 0.026, 0.062, x=0.076), at(-0.06, c + 0.022, 0.026, 0.06, x=0.074),
        at(-0.2, c + 0.032, 0.017, 0.032, x=0.045), at(-0.45, c + 0.05, 0.003, 0.005, x=0.02),
    ], sides=7, sub=2, start='point', end='point', far=(3, [0, 2, 4]), slot=lambda u, angle, p: QUILL if u > 2.4 else GREY)
    PERCH.shape(fold.mirror())

    head = Shape(coarse)
    head.tube([
        at(0.1, 0.245, 0.07, 0.06, 0.07), at(0.15, 0.31, 0.056, 0.05, 0.056), at(0.18, 0.362, 0.056, 0.05, 0.056), at(0.235, 0.374, 0.047, 0.036, 0.042), at(0.27, 0.368, 0.028, 0.022, 0.026),
    ], sides=12, sub=2, start='cone', end='cone', far=(4, [0, 2, 4]), slot=lambda u, angle, p: CAP if u > 1.5 and angle < 92 else CAP if u > 0.8 and angle < 50 else WHITE)
    head.tube([at(0.262, 0.367, 0.016, 0.018), at(0.32, 0.361, 0.01, 0.012), at(0.395, 0.345, 0.0025)], sides=5, slot=RED, start='cone', end='point', far=(3, None))
    if not coarse:
        head.add(Shape().ball((0.048, 0.222, 0.378), (0.006, 0.009, 0.009), sides=5, rings=2, slot=CAP).mirror())

    leg = Shape(coarse)
    x, y, z = HIP
    leg.tube([at(y, z + 0.03, 0.022, 0.026, x=x), at(y, z - 0.03, 0.01, x=x)], sides=5, slot=WHITE, start='cone', end='cone', far=(3, None))
    leg.tube([at(y, z - 0.02, 0.007, x=x), at(y + 0.005, 0.012, 0.0065, x=x)], sides=5, slot=RED, start='cone', end='flat', far=(3, None))
    if not coarse:
        leg.tube([at(y - 0.02, 0.012, 0.01, 0.006, x=x), at(y + 0.06, 0.006, 0.034, 0.005, x=x)], sides=4, slot=RED, start='point', end='flat')
    shapes = {'body': body, 'tail': tail, 'fold': fold, 'head': head, 'leg.r': leg}
    if not coarse:
        shapes.update(PERCH.wings(coarse, SHOULDER, WRIST, TIP, 0.17, [GREY, GREY, PALE], [GREY, PALE], bow=0.05, fingers=3, below=[WHITE, WHITE, WHITE], hand_below=[WHITE, PALE]))
    return shapes


assemble(__file__, COLOURS, build, kind='alone', copies={'leg.l': 'leg.r'}, shade=ALONE,
         **PERCH.joints(SHOULDER, WRIST, head=NECK, tail=TAIL, fold=PERCH.spot((0, 0.08, 0.22)), **{'leg.r': HIP, 'leg.l': (-HIP[0], HIP[1], HIP[2])}))
