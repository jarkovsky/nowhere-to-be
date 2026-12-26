# A farm dog: a sturdy body, a deep chest, a blunt friendly head with ears that fall forward and a
# tail carried up in a curve, white on its muzzle, its breast, its paws and the tip of its tail. Larger
# than life, like every animal here.
#   Blender -b --factory-startup -P models/dog.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

# Coat slots are white and greys, which the game multiplies by the dog's own coat colour.
COLOURS = ['#ffffff', '#9a9a9a', '#1c1a18', '#f1ece0']
COAT, POINTS, DARK, WHITE = range(4)

NECK = (0, 0.46, 0.92)
TAIL = (0, -0.56, 0.9)
ELBOW = (0.14, 0.38, 0.62)
STIFLE = (0.14, -0.38, 0.66)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.64, 0.86, 0.05),
        at(-0.59, 0.86, 0.14, 0.16, 0.17),
        at(-0.42, 0.82, 0.21, 0.24, 0.22, n=2.2),
        at(-0.05, 0.81, 0.215, 0.22, 0.23),
        at(0.26, 0.78, 0.235, 0.29, 0.28, n=2.2),
        at(0.46, 0.82, 0.19, 0.23, 0.26),
        at(0.58, 0.84, 0.06),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 4, 6]))

    breast = Shape(coarse)
    if not coarse:
        breast.ball((0, 0.47, 0.76), (0.155, 0.16, 0.2), sides=8, rings=5, slot=WHITE, tilt=-20)

    head = Shape(coarse)
    head.tube([
        at(0.42, 0.9, 0.19, 0.22, 0.23),
        at(0.6, 1.08, 0.17, 0.18, 0.19),
        at(0.76, 1.2, 0.19, 0.15, 0.17),
        at(0.9, 1.17, 0.14, 0.11, 0.12),
        at(1.13, 1.075, 0.08, 0.064, 0.07) if coarse else at(0.96, 1.135, 0.106, 0.084, 0.096),
    ], sides=8, start='cone', end='flat', far=(4, [0, 2, 3, 4]))
    ear = Shape(coarse)
    ear.tube([at(0.72, 1.31, 0.07, 0.03, x=0.15), at(0.78, 1.22, 0.08, 0.028, x=0.205), at(0.83, 1.07, 0.015, 0.01, x=0.2)],
             sides=4, sub=2, slot=POINTS, start='flat', end='point', far=(3, None))
    head.add(ear.mirror())
    fixed = Shape(coarse)
    if not coarse:
        fixed.tube([
            at(0.94, 1.148, 0.112, 0.09, 0.102),
            at(1.03, 1.1, 0.09, 0.074, 0.084),
            at(1.14, 1.07, 0.078, 0.062, 0.068),
        ], sides=8, slot=WHITE, start='flat', end=('dome', 0.04))
        fixed.ball((0, 1.19, 1.085), (0.04, 0.032, 0.03), sides=5, rings=3, slot=DARK)
        fixed.add(Shape().ball((0.135, 0.88, 1.24), (0.016, 0.03, 0.026), sides=4, rings=2, slot=DARK).mirror())

    front = Shape(coarse)
    x, y, top = ELBOW
    front.tube([
        at(y, top, 0.075, 0.095, 0.095, x=x),
        at(y, 0.34, 0.052, 0.056, 0.06, x=x),
        at(y, 0.0 if coarse else 0.15, 0.047, 0.051, 0.053, x=x),
    ], sides=6, start=('cone', 0.06), end='flat', far=(3, [0, 2]))
    front_paw = Shape(coarse)
    front_paw.tube([
        at(y, 0.17, 0.05, 0.054, 0.056, x=x),
        at(y + 0.012, 0.055, 0.056, 0.066, 0.054, x=x),
        at(y + 0.03, 0.0, 0.06, 0.09, 0.054, x=x),
    ], sides=6, slot=WHITE, start='flat', end='flat')
    hind = Shape(coarse)
    x, y, top = STIFLE
    hind.tube([
        at(y, top, 0.085, 0.13, 0.13, x=x),
        at(y - 0.09, 0.47, 0.062, 0.078, 0.078, x=x),
        at(y - 0.19, 0.32, 0.05, 0.054, 0.06, x=x),
        at(y - 0.168, 0.0 if coarse else 0.15, 0.047, 0.051, 0.053, x=x),
    ], sides=6, start=('cone', 0.06), end='flat', far=(3, [0, 2, 3]))
    hind_paw = Shape(coarse)
    hind_paw.tube([
        at(y - 0.17, 0.17, 0.05, 0.054, 0.056, x=x),
        at(y - 0.15, 0.055, 0.056, 0.066, 0.054, x=x),
        at(y - 0.13, 0.0, 0.06, 0.09, 0.054, x=x),
    ], sides=6, slot=WHITE, start='flat', end='flat')

    tail = Shape(coarse)
    tail.tube([
        at(-0.56, 0.9, 0.06), at(-0.72, 0.94, 0.075), at(-0.88, 1.06, 0.07), at(-0.945, 1.18, 0.052),
    ], sides=6, sub=2, start='cone', end='flat', far=(3, [0, 2, 3]))
    tip = Shape(coarse)
    tip.tube([at(-0.93, 1.15, 0.062), at(-0.962, 1.23, 0.046), at(-0.97, 1.33, 0.012)],
             sides=6, sub=2, slot=WHITE, start='flat', end='point', far=(3, [0, 2]))

    shapes = {'body.coat': body, 'head': fixed, 'head.coat': head, 'leg.fl.coat': front, 'leg.rl.coat': hind,
              'tail': tip, 'tail.coat': tail}
    if not coarse:
        shapes.update({'body': breast, 'leg.fl': front_paw, 'leg.rl': hind_paw})
    return shapes


origins = {
    'head': NECK, 'tail': TAIL,
    'leg.fl': (-ELBOW[0], ELBOW[1], ELBOW[2]), 'leg.fr': ELBOW,
    'leg.rl': (-STIFLE[0], STIFLE[1], STIFLE[2]), 'leg.rr': STIFLE,
}


def build_left(coarse):
    """The legs are built on the right and shown on the left too: one shape for each pair."""
    shapes = build(coarse)
    for leg, x in (('leg.fl', ELBOW[0]), ('leg.rl', STIFLE[0])):
        for name in (leg, leg + '.coat'):
            if name in shapes:
                shapes[name].moved((-2 * x, 0, 0))
    return shapes


assemble(__file__, COLOURS, build_left, origins, kind='alone', shadow=(0.45, 0.64, 0.14),
         copies={'leg.fr': 'leg.fl', 'leg.rr': 'leg.rl', 'leg.fr.coat': 'leg.fl.coat', 'leg.rr.coat': 'leg.rl.coat'})
