# A small shaggy horse of the north, in its autumn coat: short in the leg and deep in the body, with a thick neck
# carried low, a heavy flaxen mane that falls in locks down both sides of it and over the eyes, a tail that nearly
# reaches the ground and long hair behind its fetlocks. Larger than life, like every animal here (1.75 m at the withers).
# Its coat is white and greys, which the game multiplies by the horse's own colour.
#   Blender -b --factory-startup -P models/shaggyhorse.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.highlands import joints, lock

COLOURS = ['#ffffff', '#c4c0ba', '#8d857c', '#d9bf8e', '#b8986a', '#3b342d', '#1d1a18']
COAT, UNDER, POINTS, FLAX, FLAXDARK, HOOF, EYE = range(7)

NECK = (0, 0.62, 1.36)
TAIL = (0, -0.84, 1.62)
ELBOW = (0.19, 0.57, 1.02)
STIFLE = (0.2, -0.6, 1.16)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.93, 1.36, 0.08),
        at(-0.88, 1.38, 0.2, 0.26, 0.26),
        at(-0.72, 1.36, 0.335, 0.4, 0.34, n=2.2),
        at(-0.46, 1.34, 0.385, 0.47, 0.37, n=2.25),
        at(-0.12, 1.28, 0.405, 0.41, 0.43, n=2.2),
        at(0.2, 1.24, 0.41, 0.42, 0.44, n=2.2),
        at(0.48, 1.26, 0.365, 0.48, 0.4, n=2.2),
        at(0.7, 1.28, 0.31, 0.42, 0.37, n=2.2),
        at(0.86, 1.22, 0.215, 0.3, 0.26),
        at(0.95, 1.2, 0.09),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(6, [0, 2, 4, 6, 9]),
        slot=lambda u, angle, p: UNDER if angle > 140 else COAT)

    head = Shape(coarse)
    head.tube([
        at(0.58, 1.34, 0.25, 0.4, 0.42),
        at(0.82, 1.47, 0.205, 0.34, 0.42),
        at(1.06, 1.68, 0.16, 0.25, 0.3),
        at(1.24, 1.83, 0.14, 0.19, 0.24),
        at(1.39, 1.85, 0.142, 0.15, 0.23),
        at(1.51, 1.72, 0.13, 0.125, 0.2),
        at(1.62, 1.53, 0.1, 0.1, 0.13),
        at(1.7, 1.38, 0.092, 0.09, 0.098),
        at(1.735, 1.3, 0.082, 0.074, 0.08),
    ], sides=8, sub=1, slot=lambda u, angle, p: POINTS if u > 6.6 else COAT,
        start='cone', end=('dome', 0.045), far=(4, [0, 2, 4, 6, 8]))

    hair = Shape(coarse)
    # The crest of the mane stands along the top of the neck, and the locks hang from it.
    not coarse and hair.tube([
        at(0.5, 1.73, 0.03, 0.03, 0.06), at(0.72, 1.82, 0.06, 0.06, 0.12), at(0.98, 1.98, 0.07, 0.07, 0.14),
        at(1.2, 2.06, 0.075, 0.055, 0.13), at(1.38, 2.05, 0.08, 0.05, 0.1), at(1.5, 1.93, 0.06, 0.04, 0.05),
    ], sides=5, slot=FLAX, start='point', end='cone', far=(4, [0, 2, 4, 5]))
    if coarse:
        # Far off the mane is one mass over the neck.
        hair.tube([at(0.68, 1.62, 0.2, 0.16, 0.1), at(1.02, 1.82, 0.2, 0.2, 0.16), at(1.34, 1.9, 0.16, 0.18, 0.05)], sides=4, slot=FLAX, start='flat', end='flat', far=(4, [0, 1, 2]))
    else:
        # Down each side, longest at the middle of the neck, no two alike.
        for side, falls in ((1, [(0.6, 0.3, 0.03), (0.74, 0.46, 0.0), (0.88, 0.58, -0.05), (1.02, 0.62, 0.02), (1.15, 0.56, -0.03), (1.27, 0.42, 0.02)]),
                            (-1, [(0.64, 0.34, 0.0), (0.79, 0.44, 0.04), (0.93, 0.5, -0.03), (1.07, 0.52, 0.03), (1.2, 0.44, -0.02)])):
            for n, (y, long, swing) in enumerate(falls):
                top = 1.76 + 0.52 * (y - 0.6)
                out = 0.225 - 0.09 * (y - 0.6)
                lock(hair, (side * 0.05, y, top + 0.03), (side * (out + 0.03), y + 0.02 + swing * 0.4, top - long * 0.42), (side * (out + 0.035), y - 0.03 + swing, top - long),
                     0.085 if n % 2 else 0.1, FLAX if n % 3 else FLAXDARK, 0.034, sides=3)
        # And the forelock, over the brow and to both sides of the face.
        for x, tip in ((0.0, (0.02, 1.655, 1.66)), (0.085, (0.15, 1.56, 1.6)), (-0.085, (-0.155, 1.57, 1.66))):
            lock(hair, (x * 0.4, 1.36, 2.07), (x * 1.3, 1.535, 1.9), tip, 0.065, FLAX if x else FLAXDARK, 0.03)
        ear = Shape()
        ear.tube([at(1.33, 1.98, 0.045, 0.03, x=0.105), at(1.335, 2.08, 0.048, 0.03, x=0.125), at(1.35, 2.19, 0.008, 0.008, x=0.12)],
                 sides=5, start='flat', end='point', slot=COAT)
        head.add(ear.mirror())
        hair.add(Shape().ball((0.128, 1.5, 1.79), (0.018, 0.034, 0.03), sides=5, rings=3, slot=EYE).mirror())
        hair.add(Shape().ball((0.062, 1.745, 1.345), (0.016, 0.022, 0.022), sides=4, rings=2, slot=EYE).mirror())

    x, y, top = ELBOW
    front = Shape(coarse)
    front.tube([
        at(y + 0.06, 1.36, 0.08, 0.17, 0.17, x=x * 0.7),
        at(y + 0.03, 1.02, 0.115, 0.17, 0.16, x=x * 0.95),
        at(y + 0.02, 0.78, 0.088, 0.105, 0.105, x=x),
        at(y + 0.02, 0.6, 0.074, 0.082, 0.08, x=x),
        at(y + 0.02, 0.5, 0.078, 0.088, 0.078, x=x),
        at(y + 0.01, 0.4, 0.06, 0.06, 0.066, x=x),
        at(y + 0.01, 0.24, 0.062, 0.06, 0.09, x=x),
        at(y + 0.03, 0.12, 0.082, 0.08, 0.115, x=x),
        at(y + 0.045, 0.07, 0.076, 0.085, 0.07, x=x),
    ], sides=6, slot=lambda u, angle, p: POINTS if u > 3 else COAT, start=('cone', 0.08), end='flat', far=(3, [1, 8]))
    hind = Shape(coarse)
    x, y, top = STIFLE
    hind.tube([
        at(y - 0.01, 1.44, 0.09, 0.2, 0.18, x=x * 0.7),
        at(y + 0.02, 1.16, 0.135, 0.2, 0.2, x=x * 0.95),
        at(y - 0.06, 0.92, 0.1, 0.125, 0.13, x=x),
        at(y - 0.16, 0.74, 0.068, 0.08, 0.094, x=x),
        at(y - 0.205, 0.6, 0.066, 0.072, 0.086, x=x),
        at(y - 0.2, 0.46, 0.06, 0.06, 0.068, x=x),
        at(y - 0.19, 0.26, 0.06, 0.06, 0.09, x=x),
        at(y - 0.165, 0.12, 0.082, 0.08, 0.115, x=x),
        at(y - 0.15, 0.07, 0.076, 0.085, 0.07, x=x),
    ], sides=6, slot=lambda u, angle, p: POINTS if u > 3 else COAT, start=('cone', 0.08), end='flat', far=(3, [0, 3, 8]))
    shapes = {'body.coat': body, 'head': hair, 'head.coat': head, 'leg.fr.coat': front, 'leg.rr.coat': hind}
    for name, (x, y) in (('leg.fr', (ELBOW[0], ELBOW[1] + 0.05)), ('leg.rr', (STIFLE[0], STIFLE[1] - 0.145))):
        hoof = Shape(coarse)
        hoof.tube([at(y, 0.09, 0.074, 0.085, 0.07, x=x), at(y + 0.02, 0.0, 0.094, 0.115, 0.08, x=x)], sides=6, slot=HOOF, start='flat', end='flat', far=(3, None))
        if not coarse:
            shapes[name] = hoof

    tail = Shape(coarse)
    tail.tube([
        at(-0.8, 1.64, 0.05, 0.05), at(-0.94, 1.58, 0.085, 0.07), at(-1.0, 1.3, 0.13, 0.085),
        at(-1.03, 0.9, 0.15, 0.09), at(-1.03, 0.5, 0.12, 0.075), at(-1.05, 0.2, 0.02, 0.02),
    ], sides=6, slot=lambda u, angle, p: FLAXDARK if u < 1 or u > 3.4 else FLAX, start='cone', end='point', far=(3, [0, 3, 5]))
    if not coarse:
        lock(tail, (0.05, -0.99, 1.3), (0.13, -1.0, 0.85), (0.1, -0.98, 0.36), 0.07, FLAX, 0.05)
        lock(tail, (-0.05, -1.02, 1.25), (-0.12, -1.07, 0.75), (-0.06, -1.1, 0.3), 0.07, FLAXDARK, 0.05)
    shapes['tail'] = tail
    return shapes


assemble(__file__, COLOURS, build, kind='alone', shadow=(0.7, 1.05, 0.14), **joints(ELBOW, STIFLE, coats=True, head=NECK, tail=TAIL))
