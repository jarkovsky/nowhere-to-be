# A red deer stag: long slender legs, a deep chest, an upright neck with a heavy ruff, large ears
# and branching antlers. The antlers are a node of their own, so that the same deer without them
# is a hind. Larger than life, like every animal here (1.87 m at the shoulder).
#   Blender -b --factory-startup -P models/deer.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#a8754a', '#8c5d3a', '#ead9b8', '#2b2622', '#d9c9a6', '#c39a6c']
FUR, RUFF, PALE, DARK, ANTLER, BELLY = range(6)

NECK = (0, 0.74, 1.52)
TAIL = (0, -1.0, 1.74)
ELBOW = (0.17, 0.7, 1.2)
STIFLE = (0.18, -0.62, 1.24)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-1.04, 1.56, 0.08),
        at(-0.99, 1.56, 0.16, 0.2, 0.22),
        at(-0.88, 1.52, 0.26, 0.35, 0.3),
        at(-0.58, 1.46, 0.31, 0.43, 0.27, n=2.2),
        at(-0.18, 1.54, 0.29, 0.3, 0.28),
        at(0.28, 1.48, 0.31, 0.35, 0.39),
        at(0.64, 1.44, 0.28, 0.44, 0.36, n=2.2),
        at(0.86, 1.46, 0.21, 0.3, 0.3),
        at(0.97, 1.44, 0.1),
    ], sides=12, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 4, 6, 8]),
        slot=lambda u, angle, p: BELLY if angle > 140 and 2.5 < u < 6.5 else FUR)
    # The pale patch round the tail.
    body.patch(lambda p: p.y < -0.86 and 1.3 < p.z < 1.86 and abs(p.x) < 0.24, PALE)

    head = Shape(coarse)
    head.tube([
        at(0.72, 1.5, 0.21, 0.27, 0.27),
        at(0.9, 1.82, 0.17, 0.22, 0.25),
        at(1.06, 2.14, 0.13, 0.16, 0.18),
        at(1.2, 2.4, 0.105, 0.12, 0.14),
        at(1.34, 2.44, 0.115, 0.1, 0.14),
        at(1.54, 2.36, 0.085, 0.075, 0.09),
        at(1.7, 2.27, 0.065, 0.06, 0.065),
    ], sides=8, start='cone', end=('dome', 0.04), far=(4, [0, 3, 4, 6]),
        slot=lambda u, angle, p: DARK if u > 5.6 else RUFF if u < 2.6 else FUR)
    if not coarse:
        ear = Shape()
        ear.tube([at(1.22, 2.46, 0.05, 0.025, x=0.06), at(1.19, 2.6, 0.075, 0.025, x=0.23), at(1.16, 2.72, 0.015, 0.01, x=0.33)],
                 sides=4, start='flat', end='point', side=(0, 1, 0))
        head.add(ear.mirror())
        eye = Shape().ball((0.079, 1.4, 2.47), (0.016, 0.03, 0.026), sides=4, rings=2, slot=DARK)
        head.add(eye.mirror())

    # One antler: a beam that sweeps up, back and out, with three tines off it.
    antler = Shape(coarse)
    antler.tube([at(1.26, 2.5, 0.036, x=0.07), at(1.14, 2.86, 0.032, x=0.2), at(1.02, 3.2, 0.027, x=0.3),
                 at(1.04, 3.52, 0.008, x=0.26)], sides=4, slot=ANTLER, start='flat', end='point', far=(3, [0, 3]))
    if not coarse:
        antler.tube([at(1.26, 2.56, 0.024, x=0.09), at(1.46, 2.66, 0.02, x=0.14), at(1.56, 2.82, 0.006, x=0.16)],
                    sides=4, slot=ANTLER, start='flat', end='point')
        antler.tube([at(1.12, 2.92, 0.022, x=0.21), at(1.26, 3.06, 0.018, x=0.27), at(1.32, 3.2, 0.006, x=0.29)],
                    sides=4, slot=ANTLER, start='flat', end='point')
        antler.tube([at(1.02, 3.2, 0.02, x=0.3), at(0.9, 3.34, 0.016, x=0.35), at(0.84, 3.5, 0.006, x=0.37)],
                    sides=4, slot=ANTLER, start='flat', end='point')
    antler.mirror()

    front = Shape(coarse)
    x, y, top = ELBOW
    front.tube([
        at(y, top, 0.09, 0.12, 0.12, x=x),
        at(y, 0.8, 0.06, 0.068, 0.07, x=x),
        at(y, 0.7, 0.064, 0.08, 0.066, x=x),
        at(y, 0.58, 0.046, 0.048, 0.052, x=x),
        at(y, 0.26, 0.043, 0.044, 0.048, x=x),
        at(y, 0.17, 0.052, 0.052, 0.064, x=x),
        at(y + 0.02, 0.1, 0.048, 0.056, 0.048, x=x, hard=True),
        at(y + 0.035, 0.0, 0.062, 0.084, 0.056, x=x),
    ], sides=6, slot=lambda u, angle, p: DARK if u > 6 else FUR, start=('cone', 0.08), end='flat', far=(3, [0, 7]))
    hind = Shape(coarse)
    x, y, top = STIFLE
    hind.tube([
        at(y, top, 0.095, 0.15, 0.15, x=x),
        at(y - 0.12, 0.98, 0.07, 0.09, 0.09, x=x),
        at(y - 0.24, 0.76, 0.054, 0.06, 0.068, x=x),
        at(y - 0.235, 0.6, 0.046, 0.048, 0.052, x=x),
        at(y - 0.22, 0.27, 0.043, 0.044, 0.048, x=x),
        at(y - 0.215, 0.17, 0.052, 0.052, 0.064, x=x),
        at(y - 0.19, 0.1, 0.048, 0.056, 0.048, x=x, hard=True),
        at(y - 0.175, 0.0, 0.062, 0.084, 0.056, x=x),
    ], sides=6, slot=lambda u, angle, p: DARK if u > 6 else FUR, start=('cone', 0.08), end='flat', far=(3, [0, 2, 7]))

    tail = Shape(coarse)
    tail.tube([at(-0.98, 1.74, 0.05, 0.04), at(-1.07, 1.64, 0.055, 0.04), at(-1.1, 1.48, 0.02, 0.02)],
              sides=5, slot=FUR, start='cone', end='point', far=(3, None))

    return {'body': body, 'head': head, 'antlers': antler, 'leg.fl': front, 'leg.rl': hind, 'tail': tail}


origins = {
    'head': NECK, 'antlers': NECK, 'tail': TAIL,
    'leg.fl': (-ELBOW[0], ELBOW[1], ELBOW[2]), 'leg.fr': ELBOW,
    'leg.rl': (-STIFLE[0], STIFLE[1], STIFLE[2]), 'leg.rr': STIFLE,
}


def build_left(coarse):
    """The legs are built on the right and shown on the left too: one shape for each pair."""
    shapes = build(coarse)
    for leg, x in (('leg.fl', ELBOW[0]), ('leg.rl', STIFLE[0])):
        shapes[leg].moved((-2 * x, 0, 0))
    return shapes


assemble(__file__, COLOURS, build_left, origins, copies={'leg.fr': 'leg.fl', 'leg.rr': 'leg.rl'},
         parents={'antlers': 'head'}, kind='alone', shadow=(0.9, 1.25, 0.14))
