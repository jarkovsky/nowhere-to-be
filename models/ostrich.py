# A cock ostrich, 2.4 m high: a round black body like a haystack on bare pink legs, white plumes at the wing and the tail, and
# a long bare neck with a small flat head.
#   Blender -b --factory-startup -P models/ostrich.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy
from kit.forms import Shape, at
from kit.savanna.beast import mixed, noise, smooth
from kit.savanna.twolegs import TwoLegs, plume

BLACK, SOOT, WHITE, CREAM, FLESH, PINK, HORN = '#1f1c1b', '#35302e', '#ece6d8', '#cfc3ad', '#a98a78', '#b98674', '#8d7b66'

bird = TwoLegs((-0.45, -0.85, 0.7), (0.45, 0.95, 2.55), neck=[(0.4, 1.36), (0.56, 1.62), (0.55, 1.98), (0.57, 2.3), (0.85, 2.26)],
               leg=dict(hip=(0.15, 0.02, 1.0), knee=(0.13, -0.12, 0.5), foot=(0.13, 0.02, 0.06)))
bird.tube('body', [at(-0.62, 1.3, 0.1, 0.13, 0.12), at(-0.48, 1.27, 0.24, 0.23, 0.24), at(-0.2, 1.21, 0.33, 0.32, 0.31), at(0.08, 1.19, 0.32, 0.32, 0.3), at(0.3, 1.22, 0.23, 0.24, 0.26), at(0.44, 1.28, 0.12, 0.14, 0.15)], 0, way=(0, 1, 0))
bird.tube('neck', [at(0.3, 1.26, 0.1, 0.12), at(0.46, 1.42, 0.066, 0.072), at(0.555, 1.62, 0.048, 0.052), at(0.565, 1.85, 0.041, 0.044), at(0.545, 2.08, 0.036, 0.039), at(0.555, 2.26, 0.036, 0.038)], 0.08)
bird.tube('head', [at(0.53, 2.3, 0.045, 0.042, 0.045), at(0.6, 2.325, 0.06, 0.048, 0.05), at(0.68, 2.31, 0.05, 0.036, 0.04), at(0.74, 2.29, 0.034, 0.02, 0.026)], 0.03, way=(0, 1, 0))


def coat(points, normals):
    x, y, z = points.T
    colour = mixed(BLACK, SOOT, numpy.clip(0.4 + 0.9 * noise(points * (1, 0.5, 1), 0.14), 0, 1))
    bare = smooth(z - 0.25 * (0.4 - y), 1.43, 1.49)
    neck = mixed(FLESH, PINK, numpy.clip(0.4 + 0.5 * noise(points, 0.3), 0, 1))
    colour = mixed(colour, neck, bare)
    # A white collar where the feathers begin.
    colour = mixed(colour, WHITE, 0.85 * smooth(z - 0.25 * (0.4 - y), 1.39, 1.42) * (1 - smooth(z - 0.25 * (0.4 - y), 1.46, 1.5)) * smooth(y, 0.2, 0.3))
    return mixed(colour, SOOT, 0.7 * smooth(z, 2.335, 2.35) * smooth(y, 0.5, 0.56))


bird.skin(1700, coat, far=230)
bird.legs(0.03, [PINK, '#b59283', HORN], [(8, 0.2, 0.034), (42, 0.12, 0.022)], thigh=0.04,
          plumed=([at(0.03, 1.08, 0.1, 0.17, x=0.15), at(0.01, 0.94, 0.1, 0.165, x=0.148), at(-0.03, 0.79, 0.075, 0.11, x=0.142), at(-0.08, 0.65, 0.045, 0.058, x=0.135), at(-0.105, 0.57, 0.033, x=0.132)], PINK))
bird.set(Shape().tube([at(0.73, 2.297, 0.034, 0.014, 0.012), at(0.8, 2.285, 0.026, 0.012, 0.01), at(0.855, 2.275, 0.014, 0.008, 0.007)], sides=7, way=(0, 1, 0), start='cone', end='dome')
         .tube([at(0.71, 2.276, 0.03, 0.01, 0.012), at(0.845, 2.27, 0.014, 0.006, 0.006)], sides=6, way=(0, 1, 0), start='cone', end='dome'), '#b5836b', 'head', far=Shape().tube([at(0.72, 2.29, 0.034, 0.02), at(0.86, 2.27, 0.01)], sides=3, end='point'))
bird.set(Shape().ball((0.05, 0.625, 2.328), (0.014, 0.021, 0.018), sides=7, rings=4).mirror(), '#17110e', 'head')
# Loose plumes: rows over the back and the sides, white ones along the edge of the wing and in the tail.
chance = numpy.random.default_rng(4)
black, white = Shape(), Shape()
for row in range(7):
    for k in range(11):
        turn = numpy.radians((k - 5) * 25 + 12 * (row % 2) + chance.uniform(-5, 5))
        y = 0.3 - row * 0.13 + chance.uniform(-0.03, 0.03)
        if row > 5 and abs(turn) > 1.5:
            continue
        root = bird.on_skin((0, y, 1.21), (numpy.sin(turn), 0, numpy.cos(turn)))
        bird.lay(black, root, (0.3 * numpy.sin(turn), -1, -0.15 - 0.6 * abs(numpy.sin(turn))), chance.uniform(0.2, 0.27), 0.1, thick=0.2, lift=1.7)
for side in (-1, 1):
    for k in range(10):
        root = bird.on_skin((0, 0.06 - k * 0.05, 1.09 + 0.012 * k + 0.05 * (k % 2)), (side, 0, 0))
        bird.lay(white, root, (side * 0.35, -0.8, -0.75), chance.uniform(0.17, 0.24), 0.07, thick=0.22, lift=2.2, slot=int(chance.integers(0, 2)))
for k in range(13):
    x = (k - 6) * 0.028
    white.add(plume((x, -0.56, 1.34), (x * 2.6, -0.8 - chance.uniform(0, 0.08), 1.45 - 0.35 * (k % 3) / 2 + chance.uniform(-0.03, 0.03)), 0.05, 0.02, sag=-0.04, slot=int(chance.integers(0, 2))))
bird.set(black, lambda p, s: mixed(BLACK, SOOT, numpy.clip(0.45 + 0.9 * noise(p, 0.12), 0, 1)), 'body')
bird.set(white, [WHITE, CREAM], 'body', far=Shape().tube([at(-0.52, 1.32, 0.12, 0.1), at(-0.82, 1.32, 0.1, 0.14)], sides=4, way=(0, 1, 0)).tube([at(0.1, 1.08, 0.03, 0.06, x=0.3), at(-0.45, 1.05, 0.03, 0.08, x=0.28)], sides=3).tube([at(0.1, 1.08, 0.03, 0.06, x=-0.3), at(-0.45, 1.05, 0.03, 0.08, x=-0.28)], sides=3))
bird.finish(__file__)
