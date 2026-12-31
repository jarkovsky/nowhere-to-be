# A blue wildebeest, 1.37 m at the shoulder: high in front and falling away behind, a long black face hung low, horns that go
# out, dip and turn up, dark brindles down the shoulder, and a pale beard.
#   Blender -b --factory-startup -P models/wildebeest.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy
from kit.forms import Shape, at
from kit.savanna.beast import mixed, noise, smooth
from kit.savanna.fourlegs import FourLegs, ear

GREY, SLATE, DARK, BLACK, TAN, BEARD = '#7d6d5d', '#4c423b', '#352c27', '#1e1a19', '#8d7156', '#c9bb9c'

gnu = FourLegs((-0.45, -0.95, -0.05), (0.45, 1.3, 1.7), neck=[(0.5, 1.12), (0.82, 1.3), (1.08, 0.86)], tail=[(-0.68, 1.12), (-0.77, 0.85), (-0.76, 0.5)],
               fore=dict(hip=(0.13, 0.42, 0.88), knee=(0.12, 0.43, 0.42), top=0.98, low=0.62, bend=0.08),
               hind=dict(hip=(0.13, -0.42, 0.92), knee=(0.12, -0.55, 0.46), top=1.02, low=0.68, bend=0.08))
gnu.tube('body', [
    at(-0.68, 0.98, 0.09, 0.14, 0.15), at(-0.58, 0.97, 0.17, 0.2, 0.22), at(-0.4, 0.97, 0.215, 0.27, 0.27), at(-0.15, 0.935, 0.235, 0.29, 0.29), at(0.08, 0.915, 0.255, 0.31, 0.325),
    at(0.28, 0.965, 0.255, 0.36, 0.38), at(0.45, 0.99, 0.225, 0.35, 0.37), at(0.6, 1.02, 0.16, 0.26, 0.27), at(0.7, 1.05, 0.1, 0.15, 0.16)], 0, way=(0, 1, 0))
gnu.tube('head', [at(0.42, 1.12, 0.14, 0.25, 0.25), at(0.6, 1.18, 0.11, 0.21, 0.205), at(0.74, 1.24, 0.092, 0.165, 0.155), at(0.84, 1.28, 0.08, 0.11, 0.11)], 0.12)
gnu.tube('head', [at(0.77, 1.34, 0.075, 0.08, 0.09), at(0.84, 1.29, 0.095, 0.1, 0.125), at(0.91, 1.19, 0.09, 0.09, 0.125), at(0.97, 1.07, 0.07, 0.07, 0.1), at(1.02, 0.96, 0.062, 0.07, 0.078),
                  at(1.055, 0.875, 0.076, 0.078, 0.072), at(1.07, 0.83, 0.066, 0.06, 0.055)], 0.05, end=('dome', 0.035))
gnu.tube('fore', [at(0.42, 1.1, 0.09, 0.15, 0.15, x=0.13), at(0.44, 0.88, 0.09, 0.14, 0.14, x=0.14), at(0.42, 0.7, 0.066, 0.088, 0.088, x=0.13), at(0.42, 0.55, 0.05, 0.058, 0.058, x=0.125),
                  at(0.43, 0.42, 0.045, 0.05, 0.05, x=0.12), at(0.425, 0.34, 0.032, 0.036, 0.036, x=0.12), at(0.42, 0.19, 0.028, 0.032, 0.032, x=0.12), at(0.425, 0.11, 0.036, 0.04, 0.04, x=0.12),
                  at(0.445, 0.05, 0.036, 0.042, 0.036, x=0.12), at(0.46, 0.0, 0.045, 0.058, 0.043, x=0.12)], 0.07, end='flat')
gnu.tube('hind', [at(-0.4, 1.08, 0.09, 0.15, 0.16, x=0.11), at(-0.42, 0.9, 0.11, 0.2, 0.2, x=0.13), at(-0.41, 0.73, 0.085, 0.135, 0.135, x=0.135), at(-0.49, 0.58, 0.052, 0.075, 0.08, x=0.128),
                  at(-0.56, 0.46, 0.042, 0.05, 0.058, x=0.124), at(-0.555, 0.37, 0.034, 0.039, 0.042, x=0.122), at(-0.54, 0.2, 0.03, 0.034, 0.034, x=0.122), at(-0.535, 0.11, 0.037, 0.041, 0.041, x=0.122),
                  at(-0.51, 0.05, 0.036, 0.042, 0.036, x=0.122), at(-0.495, 0.0, 0.045, 0.057, 0.043, x=0.122)], 0.07, end='flat')
gnu.ball('head', (0.074, 0.915, 1.235), (0.028, 0.04, 0.034), 0.03, mirror=True)


def coat(points, normals):
    x, y, z = points.T
    front = smooth(y + 0.25 * noise(points, 0.3), 0.0, 0.62)
    colour = mixed(GREY, SLATE, 0.45 * (1 - smooth(z, 0.62, 1.05)) + 0.62 * front)
    colour = mixed(colour, '#a18f7a', 0.5 * smooth(normals[:, 2], 0.4, 1) * (1 - front))
    colour = mixed(colour, TAN, 0.85 * (1 - smooth(z, 0.5, 0.75)))
    colour = mixed(colour, DARK, smooth(y - 0.4 * (1.3 - z), 0.68, 0.8) * (z > 0.75))
    face = smooth(y + 0.55 * (z - 1.3), 0.83, 0.87) * (z > 0.75)
    colour = mixed(colour, BLACK, 0.92 * face)
    return mixed(colour, BLACK, 1 - smooth(z, 0.045, 0.06))


def brindles(points):
    x, y, z = points.T
    way = y - 0.35 * (z - 1.0) * smooth(y, 0.3, 0.7) + 0.025 * noise(points, 0.22)
    return numpy.where(z > 0.7, numpy.clip(way, -0.1, 0.72), -0.1) / 0.093


def brindle(points, colours):
    x, y, z = points.T
    return mixed(colours, BLACK, 0.8 * smooth(z + 0.12 * noise(points, 0.15, seed=4), 0.7, 0.88) * smooth(y, -0.15, 0.2))


gnu.skin(1900, coat, far=420, bands=(brindles, brindle))
eye = gnu.on_skin((0, 0.915, 1.235), sunk=0.008)
gnu.set(Shape().ball(eye, (0.012, 0.022, 0.018), sides=7, rings=4).mirror(), '#120d0b', 'head')
gnu.set(Shape().ball((0.045, 1.095, 0.86), (0.018, 0.013, 0.018), sides=6, rings=3).mirror(), '#0d0b0b', 'head')
gnu.set(ear((0.085, 0.775, 1.33), (0.27, 0.74, 1.27), 0.05, 0.026, slot=0, inner=1, face=(0.1, 1, 0.1)).mirror(), [SLATE, '#3e342e'], 'head', far=True)
gnu.set(Shape().tube([at(0.83, 1.385, 0.06, 0.05, x=0.02), at(0.83, 1.375, 0.05, 0.043, x=0.12), at(0.825, 1.352, 0.038, x=0.2), at(0.825, 1.358, 0.034, x=0.265), at(0.827, 1.4, 0.029, x=0.318), at(0.832, 1.465, 0.023, x=0.33), at(0.84, 1.535, 0.016, x=0.3),
                      at(0.845, 1.585, 0.005, x=0.25)], sides=8, sub=2, side=(0, 1, 0), start='cone', end='point').mirror(), lambda points, slots: mixed('#40362e', '#17130f', smooth(points[:, 2], 1.38, 1.5)), 'head',
        far=Shape().tube([at(0.83, 1.38, 0.055, x=0.0), at(0.825, 1.345, 0.04, x=0.22), at(0.83, 1.45, 0.028, x=0.335), at(0.845, 1.585, 0.005, x=0.25)], sides=3, side=(0, 1, 0), end='point').mirror())

# The mane lies along the neck and hangs over a little, and the beard hangs from the jaw to the chest.
crest = [(0.8, 1.4), (0.7, 1.425), (0.56, 1.415), (0.4, 1.385), (0.24, 1.345), (0.1, 1.27)]
gnu.set(Shape().tube([at(y, z, 0.026, 0.06 * share, 0.06 * share) for (y, z), share in zip(crest, (0.6, 0.8, 0.8, 0.8, 0.6, 0.25))], sides=5, sub=2, start='cone', end='cone'), BLACK, 'along',
        far=Shape().tube([at(y, z, 0.03, 0.05) for y, z in crest[::2]], sides=3))
beard = Shape()
for k in range(9):
    t = k / 8
    y, z = 0.93 - 0.36 * t, 1.02 - 0.14 * t + 0.07 * t * (1 - t)
    long = 0.15 + 0.07 * numpy.sin(numpy.pi * t) + 0.025 * (k % 2)
    beard.tube([at(y, z + 0.05, 0.045, 0.03), at(y - 0.015, z - long * 0.4, 0.032 + 0.012 * (k % 2), 0.026), at(y - 0.03, z - long, 0.004, 0.006)], sides=4, start='cone', end='point', slot=k % 2)
gnu.set(beard, [BEARD, '#b3a384'], 'along', far=Shape().tube([at(0.92, 1.0, 0.02, 0.08), at(0.74, 0.92, 0.02, 0.13), at(0.58, 0.9, 0.015, 0.06)], sides=4))
gnu.set(Shape().tube([at(-0.65, 1.16, 0.045, 0.04), at(-0.74, 1.02, 0.032), at(-0.775, 0.84, 0.028)], sides=6, sub=2, start='cone', end='cone', slot=1)
        .tube([at(-0.765, 0.92, 0.03), at(-0.785, 0.72, 0.058, 0.05), at(-0.77, 0.48, 0.045), at(-0.765, 0.27, 0.006)], sides=6, start='cone', end='point', slot=0), [BLACK, SLATE], 'trail',
        far=Shape().tube([at(-0.66, 1.14, 0.04), at(-0.78, 0.72, 0.055), at(-0.765, 0.27, 0.01)], sides=3))
gnu.finish(__file__)
