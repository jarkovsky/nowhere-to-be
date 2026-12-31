# A reticulated giraffe, 4.9 m to its horns: a short sloping body on stilts, a neck as long as its legs, and a coat of
# chestnut cells with cream lines between them, traced from one that stands side on.
#   Blender -b --factory-startup -P models/giraffe.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy
from kit.forms import Shape, at
from kit.savanna.beast import mixed, smooth
from kit.savanna.fourlegs import FourLegs, ear

CREAM, PALE, CHESTNUT, RUST, DARK = '#e2cfa6', '#efe3c8', '#8a4a24', '#a8622f', '#3a2519'

giraffe = FourLegs((-0.6, -1.5, -0.08), (0.6, 2.2, 5.1), fine=0.034, reach=0.34, soft_neck=0.6,
                   neck=[(0.62, 2.55), (0.84, 3.2), (0.98, 3.85), (1.16, 4.52), (1.82, 4.2)], tail=[(-1.05, 2.12), (-1.3, 1.75), (-1.32, 1.2)],
                   fore=dict(hip=(0.2, 0.5, 2.0), knee=(0.17, 0.5, 0.82), top=2.2, low=1.55, bend=0.16, reach=0.3),
                   hind=dict(hip=(0.2, -0.7, 1.95), knee=(0.17, -1.04, 0.78), top=2.1, low=1.5, bend=0.16, reach=0.3))
giraffe.tube('body', [
    at(-1.08, 1.98, 0.12, 0.22, 0.2), at(-0.95, 1.95, 0.24, 0.33, 0.36), at(-0.7, 1.97, 0.31, 0.45, 0.47), at(-0.4, 2.0, 0.34, 0.5, 0.55), at(-0.1, 2.06, 0.36, 0.55, 0.62),
    at(0.2, 2.14, 0.35, 0.56, 0.66), at(0.45, 2.22, 0.31, 0.56, 0.66), at(0.7, 2.3, 0.24, 0.45, 0.5), at(0.88, 2.36, 0.14, 0.22, 0.26)], 0, way=(0, 1, 0))
giraffe.tube('neck.1', [at(0.36, 2.44, 0.22, 0.42, 0.5), at(0.6, 2.72, 0.2, 0.36, 0.4), at(0.76, 3.05, 0.165, 0.3, 0.3), at(0.88, 3.42, 0.14, 0.235, 0.235), at(0.97, 3.8, 0.12, 0.19, 0.19),
                    at(1.04, 4.15, 0.108, 0.162, 0.162), at(1.1, 4.42, 0.104, 0.15, 0.15), at(1.13, 4.55, 0.1, 0.13, 0.13)], 0.22)
giraffe.tube('head', [at(1.08, 4.52, 0.1, 0.12, 0.13), at(1.2, 4.51, 0.125, 0.14, 0.165), at(1.34, 4.44, 0.125, 0.14, 0.16), at(1.5, 4.345, 0.09, 0.1, 0.115), at(1.66, 4.24, 0.07, 0.08, 0.085),
                      at(1.78, 4.165, 0.076, 0.075, 0.075), at(1.84, 4.125, 0.062, 0.055, 0.055)], 0.06, end=('dome', 0.04))
giraffe.ball('head', (0.0, 1.36, 4.555), (0.055, 0.12, 0.06), 0.08)
giraffe.ball('head', (0.095, 1.325, 4.49), (0.045, 0.065, 0.045), 0.04, mirror=True)
giraffe.tube('fore', [at(0.42, 2.45, 0.12, 0.3, 0.3, x=0.2), at(0.52, 2.0, 0.15, 0.27, 0.27, x=0.24), at(0.5, 1.6, 0.115, 0.185, 0.185, x=0.215), at(0.49, 1.25, 0.09, 0.125, 0.125, x=0.19), at(0.5, 0.95, 0.083, 0.1, 0.1, x=0.178),
                      at(0.51, 0.82, 0.09, 0.105, 0.105, x=0.175), at(0.5, 0.68, 0.068, 0.078, 0.078, x=0.172), at(0.49, 0.4, 0.056, 0.064, 0.064, x=0.17), at(0.495, 0.24, 0.07, 0.078, 0.08, x=0.17),
                      at(0.53, 0.12, 0.072, 0.09, 0.08, x=0.17), at(0.56, 0.0, 0.09, 0.125, 0.09, x=0.17)], 0.12, end='flat')
giraffe.tube('hind', [at(-0.66, 2.15, 0.14, 0.34, 0.34, x=0.17), at(-0.7, 1.8, 0.19, 0.38, 0.38, x=0.21), at(-0.74, 1.5, 0.16, 0.29, 0.29, x=0.22), at(-0.84, 1.2, 0.105, 0.175, 0.185, x=0.2), at(-0.97, 0.93, 0.08, 0.105, 0.115, x=0.182),
                      at(-1.03, 0.78, 0.08, 0.095, 0.105, x=0.176), at(-1.03, 0.62, 0.062, 0.074, 0.076, x=0.172), at(-1.0, 0.38, 0.055, 0.063, 0.064, x=0.17), at(-0.99, 0.23, 0.07, 0.078, 0.08, x=0.17),
                      at(-0.95, 0.12, 0.072, 0.09, 0.08, x=0.17), at(-0.92, 0.0, 0.088, 0.122, 0.088, x=0.17)], 0.12, end='flat')


def wide(points):
    """How far apart the middles of the cells lie: large on the barrel, small down the legs, none on the feet or the face."""
    x, y, z = points.T
    size = 0.35 - 0.05 * smooth(z, 2.6, 3.4) - 0.09 * smooth(z, 3.4, 4.4)
    legs = 0.35 - 0.15 * (1 - smooth(z, 1.2, 1.75)) - 0.05 * (1 - smooth(z, 0.6, 1.1))
    size = numpy.where(z < 1.8, legs, size)
    return numpy.where((z < 0.5) | ((z > 3.9) & (y - 0.35 * (z - 4.5) > 1.22)), 0, size)


def ground(points, normals):
    x, y, z = points.T
    colour = mixed(CREAM, PALE, numpy.maximum(1 - smooth(z, 0.4, 1.3), smooth(-normals[:, 2], 0.3, 0.9)))
    face = smooth(y - 0.35 * (z - 4.5), 1.2, 1.26) * (z > 3.9)
    over = smooth(normals[:, 2] + 0.5 * normals[:, 1], 0.1, 0.55)
    colour = mixed(colour, RUST, face * numpy.maximum(over, 0.35))
    colour = mixed(colour, '#6d4a34', smooth(y - 0.6 * (z - 4.2), 1.66, 1.78) * (z > 3.9))
    return mixed(colour, DARK, 1 - smooth(z, 0.1, 0.13))


def cells(points, number):
    chance = numpy.random.default_rng(3).random(4000)[number]
    return mixed(CHESTNUT, RUST, 0.25 + 0.5 * chance - 0.3 * smooth(points[:, 2], 1.8, 2.8))


def far_coat(points, normals):
    return mixed(ground(points, normals), CHESTNUT, 0.3 * (wide(points) > 0))


giraffe.beast.skin(giraffe.sculpt, 1980, ground, giraffe._sway, lambda p: 0.3 + 0.55 * smooth(p[:, 1] - 0.35 * (p[:, 2] - 4.5), 1.0, 1.2), far=190, far_colour=far_coat, patches=(wide, 0.13, cells),
                   far_patches=(lambda points: 2.3 * wide(points), 0.12, cells))
eye = giraffe.on_skin((0, 1.36, 4.49), sunk=0.02)
giraffe.set(Shape().ball(eye, (0.022, 0.042, 0.034), sides=8, rings=5).mirror(), '#17100c', 'head')
giraffe.set(Shape().ball((0.045, 1.815, 4.19), (0.022, 0.026, 0.014), sides=6, rings=3).mirror(), '#2a1b14', 'head')
giraffe.set(ear((0.1, 1.1, 4.6), (0.34, 1.0, 4.66), 0.075, 0.045, slot=0, inner=1, face=(0.2, 1, -0.2)).mirror(), [CREAM, '#cdb494'], 'head', far=True)
horn = Shape().tube([at(1.2, 4.62, 0.042, x=0.06), at(1.16, 4.75, 0.03, x=0.068), at(1.135, 4.84, 0.032, x=0.072)], sides=7, sub=2, end='flat').tube(
    [at(1.137, 4.835, 0.036, x=0.072), at(1.125, 4.89, 0.04, x=0.074), at(1.12, 4.915, 0.028, x=0.075)], sides=7, start='flat', end='dome', slot=1).mirror()
giraffe.set(horn, ['#94602f', DARK], 'head', far=Shape().tube([at(1.2, 4.62, 0.05, x=0.06), at(1.12, 4.91, 0.045, x=0.074)], sides=3, slot=1).mirror())

# The mane is a short stiff brush from between the ears to the withers.
crest = [(1.06, 4.62), (0.97, 4.42), (0.89, 4.15), (0.8, 3.83), (0.68, 3.47), (0.49, 3.16), (0.24, 2.93), (0.02, 2.77)]
giraffe.set(Shape().tube([at(y, z, 0.026, 0.085 * min(1, 0.4 + k * 0.4, 0.35 + (7 - k) * 0.22), 0.085 * min(1, 0.4 + k * 0.4, 0.35 + (7 - k) * 0.22)) for k, (y, z) in enumerate(crest)], sides=4, sub=2, start='cone', end='cone'),
            '#7d3f20', 'along', far=Shape().tube([at(y, z, 0.03, 0.08) for y, z in crest[::2]], sides=3))
giraffe.set(Shape().tube([at(-1.04, 2.2, 0.075, 0.07), at(-1.18, 2.02, 0.05), at(-1.3, 1.7, 0.033), at(-1.32, 1.35, 0.024)], sides=6, sub=2, start='cone', end='cone', slot=0)
            .tube([at(-1.32, 1.42, 0.026), at(-1.33, 1.2, 0.06, 0.05), at(-1.31, 0.9, 0.05), at(-1.3, 0.66, 0.008)], sides=6, start='cone', end='point', slot=1), [CREAM, '#1f1713'], 'trail',
            far=Shape().tube([at(-1.05, 2.15, 0.06), at(-1.32, 1.4, 0.03), at(-1.31, 0.9, 0.05), at(-1.3, 0.66, 0.01)], sides=3, slot=1))
giraffe.finish(__file__)
