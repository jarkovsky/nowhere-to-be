# A plains zebra, 1.32 m at the shoulder: a stout pony with a stiff mane, its stripes upright on the neck and the barrel,
# swinging round over the rump until they lie level down the legs, and a black muzzle.
#   Blender -b --factory-startup -P models/zebra.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy
from kit.forms import Shape, at
from kit.savanna.beast import mixed, smooth
from kit.savanna.fourlegs import FourLegs, ear

WHITE, CREAM, BLACK, MUZZLE = '#ece4d4', '#d8c7a6', '#28211d', '#352c28'

zebra = FourLegs((-0.42, -1.0, -0.05), (0.42, 1.55, 2.0), neck=[(0.5, 1.12), (0.92, 1.62), (1.34, 1.16)], tail=[(-0.76, 1.2), (-0.86, 0.85), (-0.86, 0.45)],
                 fore=dict(hip=(0.14, 0.48, 0.92), knee=(0.14, 0.48, 0.42), top=1.05, low=0.66, bend=0.08),
                 hind=dict(hip=(0.15, -0.5, 1.0), knee=(0.145, -0.6, 0.45), top=1.1, low=0.68, bend=0.09))
zebra.tube('body', [
    at(-0.8, 1.02, 0.09, 0.14, 0.18), at(-0.71, 1.02, 0.2, 0.23, 0.27), at(-0.5, 1.02, 0.265, 0.35, 0.36), at(-0.25, 0.98, 0.29, 0.385, 0.37), at(0.0, 0.94, 0.33, 0.36, 0.4),
    at(0.25, 0.94, 0.3, 0.34, 0.37), at(0.45, 0.97, 0.25, 0.345, 0.35), at(0.62, 1.0, 0.19, 0.29, 0.29), at(0.74, 1.03, 0.12, 0.17, 0.2),
], 0, way=(0, 1, 0))
zebra.tube('head', [at(0.48, 1.06, 0.15, 0.27, 0.27), at(0.67, 1.26, 0.12, 0.235, 0.22), at(0.81, 1.45, 0.1, 0.19, 0.165), at(0.92, 1.6, 0.085, 0.125, 0.115), at(0.96, 1.66, 0.075, 0.09, 0.09)], 0.14)
zebra.tube('head', [at(0.88, 1.66, 0.075, 0.08, 0.09), at(0.98, 1.625, 0.09, 0.085, 0.13), at(1.08, 1.52, 0.092, 0.085, 0.16), at(1.18, 1.385, 0.076, 0.078, 0.12), at(1.28, 1.25, 0.06, 0.07, 0.075),
                    at(1.355, 1.155, 0.066, 0.072, 0.068), at(1.385, 1.11, 0.056, 0.055, 0.055)], 0.05, end=('dome', 0.035))
zebra.tube('fore', [at(0.5, 1.12, 0.08, 0.13, 0.13, x=0.13), at(0.52, 0.92, 0.1, 0.16, 0.16, x=0.155), at(0.475, 0.72, 0.075, 0.1, 0.11, x=0.15), at(0.47, 0.56, 0.055, 0.066, 0.07, x=0.142),
                    at(0.48, 0.42, 0.05, 0.056, 0.056, x=0.14), at(0.475, 0.35, 0.037, 0.041, 0.043, x=0.139), at(0.47, 0.2, 0.033, 0.036, 0.037, x=0.138), at(0.475, 0.115, 0.042, 0.044, 0.047, x=0.138),
                    at(0.495, 0.055, 0.042, 0.047, 0.042, x=0.138), at(0.51, 0.0, 0.05, 0.062, 0.05, x=0.138)], 0.07, end='flat')
zebra.tube('hind', [at(-0.5, 1.2, 0.1, 0.16, 0.18, x=0.12), at(-0.5, 0.98, 0.13, 0.24, 0.24, x=0.15), at(-0.47, 0.76, 0.11, 0.17, 0.17, x=0.16), at(-0.55, 0.58, 0.066, 0.088, 0.095, x=0.152),
                    at(-0.62, 0.45, 0.05, 0.058, 0.066, x=0.148), at(-0.61, 0.36, 0.041, 0.045, 0.05, x=0.146), at(-0.595, 0.2, 0.037, 0.04, 0.041, x=0.146), at(-0.59, 0.115, 0.044, 0.047, 0.05, x=0.146),
                    at(-0.565, 0.055, 0.043, 0.048, 0.043, x=0.146), at(-0.55, 0.0, 0.05, 0.062, 0.05, x=0.146)], 0.07, end='flat')
zebra.ball('head', (0.068, 1.075, 1.58), (0.03, 0.045, 0.036), 0.03, mirror=True)

# How many stripes along the animal a place is: counted from the flank, forward along the barrel, fanning out round the
# withers into the neck and round the throat into the head, and backward round over the rump and down the hind leg.
FLANK, PITCH = (-0.26, 0.56), 0.128
WITHERS, THROAT = (0.2, 1.46), (1.0, 1.33)
UP, DOWN = 0.88, -0.84


def turned(y, z, centre, before, after, wide):
    """The way gone past `centre` where the line of march turns there from the angle `before` to `after`."""
    y, z = y - centre[0], z - centre[1]
    into, out = (y * numpy.cos(t) + z * numpy.sin(t) for t in (before, after))
    way = numpy.sign(after - before)
    # The angle is measured on the side of the centre where the animal is: outside the bend.
    angle = numpy.arctan2(into, -way * (z * numpy.cos(before) - y * numpy.sin(before)))
    return numpy.where(into < 0, into, numpy.where(angle < abs(after - before), numpy.maximum(angle, 0) * wide, abs(after - before) * wide + out))


def stripes(points):
    x, y, z = points.T
    trunk = turned(y, z, WITHERS, 0, UP, 0.4) + WITHERS[0] - FLANK[0]
    middle = (0.4 * UP + WITHERS[0] - FLANK[0]) + (THROAT[0] - WITHERS[0]) * numpy.cos(UP) + (THROAT[1] - WITHERS[1]) * numpy.sin(UP)
    front = trunk / PITCH
    past = turned(y, z, THROAT, UP, DOWN, 0.17)
    front = numpy.where(((y - THROAT[0]) * numpy.cos(UP) + (z - THROAT[1]) * numpy.sin(UP) > 0) & (y > 0.6), middle / PITCH + past / 0.075, front)
    back, up = FLANK[0] - y, z - FLANK[1]
    around = numpy.arctan2(numpy.maximum(back, 0), numpy.where(up > 0, up, 1e-6))
    rear = -numpy.where(up > 0, around * 0.46, numpy.pi / 2 * 0.46 + numpy.maximum(-up, 0) * 1.9) / 0.135
    out = numpy.where(y > FLANK[0], front, rear)
    # Down the fore leg they lie level, from the elbow on, and meet those of the shoulder in arrow heads.
    out = numpy.where(y > 0.1, numpy.minimum(out, 5.3 + (z - 0.86) / 0.075 + 40 * numpy.maximum(0, y - 0.74) + 14 * numpy.maximum(0, 0.32 - y)), out)
    return out + 0.25


def coat(points, normals):
    base = mixed(WHITE, CREAM, 0.55 * smooth(normals[:, 2], 0.2, 1) + 0.2 * (1 - smooth(points[:, 2], 0.1, 0.6)))
    base = mixed(base, numpy.array(mixed(MUZZLE, MUZZLE, numpy.array([0.0]))[0]), smooth(points[:, 1] - 0.9 * (points[:, 2] - 1.16), 1.3, 1.36))
    return mixed(base, numpy.array(mixed(BLACK, BLACK, numpy.array([0.0]))[0]), 1 - smooth(points[:, 2], 0.045, 0.06))


zebra.skin(1500, coat, far=200, bands=(stripes, lambda points, colours: mixed(BLACK, BLACK, numpy.zeros(len(points)))),
           far_bands=(lambda points: stripes(points) / 3 + 0.1, lambda points, colours: mixed(BLACK, BLACK, numpy.zeros(len(points)))))
eye = zebra.on_skin((0, 1.075, 1.58), sunk=0.008)
zebra.set(Shape().ball(eye, (0.012, 0.024, 0.019), sides=7, rings=4).mirror(), '#17110e', 'head')
zebra.set(Shape().ball((0.04, 1.375, 1.165), (0.02, 0.016, 0.022), sides=6, rings=3).mirror(), '#120d0b', 'head')
zebra.set(ear((0.055, 0.935, 1.7), (0.105, 0.95, 1.87), 0.042, 0.022, slot=0, inner=1, face=(0.5, 0.8, 0)).mirror(), [WHITE, '#6f6258'], 'head')
zebra.set(ear((0.09, 0.95, 1.815), (0.108, 0.952, 1.885), 0.026, 0.02, face=(0.5, 0.8, 0)).mirror(), BLACK, 'head')

# The mane stands straight up from the brow to the withers, striped as the neck is.
crest = [(1.0, 1.7), (0.93, 1.76), (0.83, 1.7), (0.72, 1.575), (0.6, 1.455), (0.48, 1.35), (0.38, 1.3)]
mane = Shape()
for k, ((y0, z0), (y1, z1)) in enumerate(zip(crest, crest[1:])):
    for half in range(2):
        a, b = half / 2, half / 2 + 0.5
        spots = [(y0 + (y1 - y0) * t, z0 + (z1 - z0) * t) for t in (a, b)]
        tall = [0.17 * min(1, (k + t) / 0.8, (6 - k - t) / 1.6 + 0.15) for t in (a, b)]
        length = ((y0 - y1) ** 2 + (z0 - z1) ** 2) ** 0.5
        out = (-(z1 - z0) / length * -1, (y0 - y1) / length)
        mane.tube([at(y + out[0] * 0.045, z + out[1] * 0.045, 0.02, 0.05 + t, 0.05) for (y, z), t in zip(spots, tall)], sides=4, start='flat', end='flat', slot=(k * 2 + half) % 2)
zebra.set(mane, [BLACK, WHITE], 'along', far=Shape().tube([at(1.0, 1.7, 0.02, 0.06), at(0.88, 1.76, 0.02, 0.08), at(0.6, 1.46, 0.02, 0.08), at(0.38, 1.3, 0.015, 0.03)], sides=3))
zebra.set(Shape().tube([at(-0.74, 1.24, 0.045, 0.04), at(-0.84, 1.05, 0.034), at(-0.87, 0.82, 0.026)], sides=6, sub=2, start='cone', end='cone', slot=0)
          .tube([at(-0.865, 0.9, 0.028), at(-0.875, 0.7, 0.05, 0.055), at(-0.865, 0.5, 0.034), at(-0.86, 0.36, 0.006)], sides=6, start='cone', end='point', slot=1), [WHITE, BLACK], 'trail',
          far=Shape().tube([at(-0.76, 1.2, 0.04), at(-0.87, 0.75, 0.05), at(-0.86, 0.4, 0.01)], sides=3, slot=1))
zebra.finish(__file__)
