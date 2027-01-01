# A capercaillie cock at his display: slate grey, his breast shining green, brown wings drooped at his sides with a white spot at the
# shoulder, his tail a great black fan flecked with white, his neck stretched up, a beard under a pale hooked bill and red over his eye.
#
# Traced from photographs of six displaying in snow and on a moor and of one on a branch (iNaturalist, under open licences): raised, the
# fan is as wide as the bird is long from breast to rump; his head is as high over his back as his back is over the ground. Larger
# than life (1.1 m to the crown). His middle is at 0.48 m.
#
# Its nodes: body, neck, wing.r and wing.l out to the wrist with hand.r and hand.l and tail, which he flies with, and fan, fold and
# feet, which he displays with.
#
#   Blender -b --factory-startup -P models/capercaillie.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import math

from kit.forms import Shape, at
from kit.highlands import flecks
from kit.small import eyes, flyer, stood_up
from kit.swamp.birds import feathers, wing_pair

COLOURS = ['#3d4046', '#1f5a48', '#6b4b33', '#22242a', '#f0ece2', '#d8cfae', '#cc3526', '#15151a', '#5a5d63', '#4c3626']
SLATE, GREEN, BROWN, BLACK, WHITE, BILL, RED, EYE, LEG, QUILL = range(10)

HIGH = 0.48
NECK = (0, 0.24, HIGH + 0.05)
TAIL = (0, -0.34, HIGH + 0.03)
SHOULDER = (0.14, 0.16, HIGH + 0.07)
WRIST = (0.45, 0.26, HIGH + 0.09)
HIP = (0, -0.03, HIGH - 0.14)


def build(coarse):
    z = HIGH
    body = Shape(coarse)
    body.tube([at(-0.42, z + 0.05, 0.07, 0.06), at(-0.26, z + 0.01, 0.16, 0.13, 0.15), at(0.0, z - 0.01, 0.21, 0.16, 0.19), at(0.2, z + 0.02, 0.185, 0.15, 0.18), at(0.33, z + 0.08, 0.1)],
              sides=10, sub=2, start='cone', end='cone', far=(5, [0, 2, 4]), slot=lambda u, angle, p: GREEN if u > 2.6 and angle > 62 else BLACK if angle > 120 else SLATE)
    neck = Shape(coarse)
    neck.tube([at(0.19, z + 0.03, 0.135), at(0.28, z + 0.19, 0.096), at(0.33, z + 0.36, 0.08), at(0.36, z + 0.47, 0.078), at(0.43, z + 0.535, 0.07, 0.062), at(0.49, z + 0.53, 0.045, 0.04)],
              sides=9, sub=1, start='cone', end='dome', far=(4, [0, 2, 5]), slot=lambda u, angle, p: GREEN if u < 0.9 and angle > 80 else SLATE)
    neck.tube([at(0.485, z + 0.535, 0.036, 0.032), at(0.55, z + 0.525, 0.022, 0.026), at(0.57, z + 0.485, 0.004)], sides=6, start='cone', end='point', far=(3, None), slot=BILL)
    if not coarse:
        # The beard, and the red over each eye.
        neck.tube([at(0.4, z + 0.5, 0.05), at(0.43, z + 0.4, 0.045), at(0.45, z + 0.33, 0.008)], sides=6, start='cone', end='point', side=(1, 0, 0), slot=BLACK)
        neck.add(Shape().ball((0.056, 0.425, z + 0.578), (0.016, 0.036, 0.018), sides=6, rings=3, slot=RED).mirror())
        eyes(neck, (0.066, 0.435, z + 0.553), (0.01, 0.013, 0.013), EYE)
    wing, hand = wing_pair(coarse, SHOULDER, WRIST, (0.98, 0.0), 0.38, [BROWN, BROWN, QUILL], [BROWN, QUILL], bow=0.06, fingers=3, below=[WHITE, SLATE, QUILL], hand_below=[SLATE, QUILL])

    def spread(a0, a1, count, length, pivot, spots):
        """Tail feathers side by side from the angle `a0` to `a1` about `pivot`, flat, then to be stood up."""
        fan = Shape(coarse)
        x, y, h = 0, pivot[0], pivot[1]
        angles = [a0 + (a1 - a0) * k / (count - 1) for k in range(count)]
        rows = []
        for reach in ((0.1, 1.0) if coarse else (0.1, 0.55, 0.9, 1.0)):
            row = []
            for k, a in enumerate(angles):
                r = length * reach * (0.93 if k % 2 and reach == 1.0 else 1.0)
                row.append((x + math.sin(a) * r, y - math.cos(a) * r, h + 0.01 * (k % 2)))
            rows.append(row)
        feathers(fan, rows, [BLACK] if coarse else [BLACK, SLATE, BLACK], thick=0.012)
        if spots and not coarse:
            marks = []
            for k, a in enumerate(angles[1:-1]):
                for r in (0.62 + 0.05 * (k % 2), 0.8 - 0.04 * (k % 3)):
                    marks.append(((math.sin(a) * length * r, y - math.cos(a) * length * r, h + 0.05), 0.018, 0.012))
            flecks(fan, marks, WHITE)
        return fan

    tail = spread(-0.35, 0.35, 5, 0.5, (TAIL[1], TAIL[2]), False)
    fan = stood_up(spread(-1.75, 1.75, 5 if coarse else 15, 0.56, (TAIL[1], TAIL[2]), True), (TAIL[1], TAIL[2]), 1.25)
    fold = Shape(coarse)
    fold.tube([at(0.2, z + 0.04, 0.04, 0.07, x=0.165), at(0.02, z - 0.02, 0.05, 0.12, x=0.205), at(-0.2, z - 0.09, 0.03, 0.08, x=0.19), at(-0.36, z - 0.16, 0.008, 0.016, x=0.14)],
              sides=6, sub=1, start='dome', end='point', far=(3, [0, 1, 3]), slot=lambda u, angle, p: QUILL if u > 1.9 else BROWN)
    if not coarse:
        fold.ball((0.2, 0.155, z + 0.07), (0.022, 0.03, 0.028), sides=6, rings=3, slot=WHITE)
    fold.mirror()
    feet = Shape(coarse)
    if not coarse:
        feet.tube([at(-0.03, z - 0.1, 0.06, x=0.085), at(-0.02, z - 0.26, 0.036, x=0.085), at(-0.01, z - 0.44, 0.022, x=0.085)], sides=6, start='cone', end='cone', side=(1, 0, 0), slot=LEG)
        for x, y in ((0.045, 0.085), (0.085, 0.105), (0.125, 0.085), (0.085, -0.09)):
            feet.tube([at(-0.01, z - 0.455, 0.018, x=0.085), at(y, z - 0.47, 0.007, x=x)], sides=4, start='cone', end='point', slot=LEG)
        feet.mirror()
    shapes = {'body': body, 'neck': neck, 'fan': fan, 'fold': fold, 'wing.r': wing, 'hand.r': hand}
    return shapes if coarse else {**shapes, 'tail': tail, 'feet': feet}


flyer(__file__, COLOURS, build, shoulder=SHOULDER, wrist=WRIST, reach=0.25, origins={'neck': NECK, 'tail': TAIL, 'fan': TAIL, 'fold': (0, 0.05, HIGH), 'feet': HIP})
