# A whooper swan afloat: the wild swan of the north. White, low in the water with its wings folded flat, its neck held
# straight up like a post, a long flat brow running on into a bill that is yellow from its root and black at its end. It
# floats with the water 0.12 m up the model. Larger than life, like every animal here.
#   Blender -b --factory-startup -P models/whooper.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#fbf8f0', '#e4dfd4', '#f0b428', '#26231f', '#f3eddd']
WHITE, SHADED, YELLOW, BLACK, CREAM = range(5)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-1.02, 0.42, 0.05, 0.02), at(-0.82, 0.39, 0.17, 0.09, 0.13), at(-0.5, 0.33, 0.32, 0.2, 0.25, n=2.2), at(-0.05, 0.31, 0.39, 0.25, 0.31, n=2.3),
        at(0.38, 0.34, 0.33, 0.24, 0.31, n=2.1), at(0.63, 0.4, 0.2, 0.18, 0.24), at(0.76, 0.44, 0.08),
    ], sides=12, sub=2, way=(0, 1, 0), start='point', end='point', far=(6, [0, 2, 3, 4, 6]), slot=lambda u, angle, p: SHADED if angle > 120 else WHITE)
    # The folded wings lie along the back, their tips crossed over the tail.
    wing = Shape(coarse)
    wing.tube([
        at(0.4, 0.42, 0.03, 0.08, x=0.22), at(0.2, 0.46, 0.09, 0.17, 0.18, x=0.265), at(-0.2, 0.49, 0.12, 0.17, 0.19, x=0.25),
        at(-0.6, 0.5, 0.09, 0.1, 0.12, x=0.16), at(-1.0, 0.47, 0.012, 0.016, x=0.03),
    ], sides=8, sub=2, start='cone', end='point', way=(0, 1, 0), far=(4, [0, 2, 4]), slot=WHITE)
    body.add(wing.mirror())

    neck = Shape(coarse)
    neck.tube([
        at(0.47, 0.42, 0.17, 0.2), at(0.68, 0.66, 0.115, 0.115, 0.12), at(0.715, 1.0, 0.079), at(0.69, 1.36, 0.069), at(0.69, 1.62, 0.076, 0.07, 0.08),
        at(0.76, 1.735, 0.086, 0.066, 0.08), at(0.87, 1.735, 0.07, 0.05, 0.058), at(0.94, 1.71, 0.054, 0.04, 0.044),
    ], sides=9, sub=2, start='cone', end='cone', slot=lambda u, angle, p: CREAM if u > 4 else WHITE, far=(4, [0, 1, 3, 5, 7]))
    # The bill: a wedge, its yellow running forward in a point along each side of the black.
    neck.tube([at(0.92, 1.712, 0.053, 0.042, 0.042), at(1.02, 1.677, 0.044, 0.03, 0.034), at(1.1, 1.648, 0.036, 0.02, 0.026), at(1.2, 1.615, 0.034, 0.012, 0.014), at(1.25, 1.6, 0.02, 0.008)],
              sides=6, start='flat', end=('dome', 0.012), far=(3, [0, 2, 4]), slot=lambda u, angle, p: BLACK if u > 2 or (u > 1 and angle < 70) else YELLOW)
    if not coarse:
        neck.add(Shape().ball((0.066, 0.852, 1.752), (0.012, 0.015, 0.015), sides=5, rings=3, slot=BLACK).mirror())
    return {'body': body, 'head': neck}


assemble(__file__, COLOURS, build, kind='alone', origins={'head': (0, 0.56, 0.5)}, shade={'body': dict(floor=False)})
