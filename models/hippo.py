# A hippopotamus, 1.5 m high: a barrel almost to the ground on short legs, a head as broad at the mouth as a doorway with its
# eyes and ears up on top, and a jaw that opens wide.
#   Blender -b --factory-startup -P models/hippo.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy
from kit.forms import Shape, at
from kit.savanna.beast import mixed, noise, smooth
from kit.savanna.fourlegs import FourLegs, ear

HIDE, GREY, PINK, DARK = '#5f5150', '#7b6d6b', '#b07a6c', '#3c3233'
JAW = (1.3, 0.8)

hippo = FourLegs((-0.8, -1.65, -0.06), (0.8, 2.25, 1.75), fine=0.026, reach=0.26, neck=[(0.9, 0.95), (1.2, 0.98), (2.0, 0.65)], tail=[(-1.5, 1.05), (-1.56, 0.8)], jaw=JAW,
                 fore=dict(hip=(0.32, 0.62, 0.6), knee=(0.32, 0.62, 0.3), top=0.62, low=0.38, bend=0.08, reach=0.22),
                 hind=dict(hip=(0.32, -1.0, 0.65), knee=(0.31, -1.06, 0.33), top=0.68, low=0.42, bend=0.08, reach=0.22))
hippo.tube('body', [
    at(-1.5, 0.98, 0.2, 0.28, 0.26), at(-1.32, 0.95, 0.42, 0.46, 0.45), at(-1.0, 0.9, 0.57, 0.6, 0.58), at(-0.6, 0.85, 0.64, 0.63, 0.6), at(-0.15, 0.82, 0.66, 0.62, 0.59),
    at(0.3, 0.84, 0.62, 0.62, 0.58), at(0.65, 0.89, 0.54, 0.6, 0.54), at(0.95, 0.94, 0.42, 0.46, 0.44), at(1.12, 0.96, 0.28, 0.28, 0.3)], 0, way=(0, 1, 0))
hippo.tube('neck', [at(0.75, 0.96, 0.46, 0.5, 0.5), at(1.05, 0.98, 0.39, 0.41, 0.42), at(1.3, 0.98, 0.33, 0.33, 0.34), at(1.42, 0.98, 0.26, 0.24, 0.25)], 0.14)
# The head above the mouth: broad behind the eyes, narrow before them, and then the great square nose.
hippo.tube('head', [at(1.12, 1.04, 0.27, 0.27, 0.27), at(1.32, 1.02, 0.31, 0.27, 0.27), at(1.5, 0.95, 0.265, 0.225, 0.23), at(1.66, 0.86, 0.235, 0.185, 0.2), at(1.8, 0.785, 0.275, 0.185, 0.21), at(1.92, 0.735, 0.3, 0.165, 0.2),
                    at(2.0, 0.7, 0.265, 0.115, 0.14)], 0.07, way=(0, 1, 0), end=('dome', 0.06))
hippo.ball('head', (0.145, 1.42, 1.18), (0.07, 0.095, 0.075), 0.07, mirror=True)
hippo.ball('head', (0.14, 1.91, 0.88), (0.075, 0.085, 0.055), 0.07, mirror=True)
hippo.ball('head', (0.0, 1.32, 1.17), (0.18, 0.18, 0.11), 0.1)
hippo.tube('fore', [at(0.6, 0.75, 0.2, 0.3, 0.3, x=0.36), at(0.62, 0.5, 0.18, 0.21, 0.21, x=0.37), at(0.62, 0.3, 0.13, 0.145, 0.145, x=0.34), at(0.62, 0.14, 0.12, 0.13, 0.13, x=0.33), at(0.64, 0.05, 0.14, 0.16, 0.14, x=0.33),
                    at(0.66, 0.0, 0.15, 0.175, 0.15, x=0.33)], 0.1, end='flat')
hippo.tube('hind', [at(-1.0, 0.85, 0.26, 0.38, 0.38, x=0.32), at(-1.0, 0.55, 0.21, 0.26, 0.26, x=0.36), at(-1.05, 0.33, 0.135, 0.16, 0.16, x=0.33), at(-1.05, 0.15, 0.118, 0.13, 0.13, x=0.32), at(-1.02, 0.05, 0.138, 0.158, 0.138, x=0.32),
                    at(-1.0, 0.0, 0.148, 0.172, 0.148, x=0.32)], 0.1, end='flat')
hippo.fold([(1.08, 0.72), (1.05, 0.88), (1.0, 1.04), (0.94, 1.2)], 0.026)
hippo.fold([(0.92, 0.66), (0.89, 0.85), (0.84, 1.04), (0.78, 1.22)], 0.026)


def coat(points, normals):
    x, y, z = points.T
    colour = mixed(HIDE, GREY, numpy.clip(0.6 * smooth(normals[:, 2], 0.1, 0.9) + 0.3 * noise(points, 0.4), 0, 1))
    low = (1 - smooth(z - 0.3 * smooth(y, 0.8, 1.2) + 0.12 * noise(points, 0.25, seed=3), 0.3, 0.75))
    colour = mixed(colour, PINK, 0.62 * low * smooth(z, 0.22, 0.34))
    about = numpy.linalg.norm((points * (numpy.where(x < 0, -1, 1)[:, None] * (1, 0, 0) + (0, 1, 1)) - (0.2, 1.45, 1.19)) * (1, 1, 1.2), axis=1)
    colour = mixed(colour, PINK, 0.8 * (1 - smooth(about, 0.05, 0.12)))
    return mixed(colour, DARK, 0.6 * (1 - smooth(z, 0.05, 0.3)))


hippo.skin(2700, coat, far=520)

# The lower jaw is a piece of its own, hinged at the corner of the mouth, with the red of the mouth on it and above it.
jaw = Shape().tube([at(1.2, 0.8, 0.25, 0.16, 0.2), at(1.42, 0.735, 0.26, 0.15, 0.185), at(1.62, 0.66, 0.225, 0.13, 0.15), at(1.8, 0.595, 0.245, 0.11, 0.125), at(1.91, 0.565, 0.235, 0.09, 0.1), at(1.965, 0.565, 0.18, 0.06, 0.055)],
                   sides=16, sub=2, way=(0, 1, 0), start='cone', end=('dome', 0.03))


def jaw_colour(points, slots):
    x, y, z = points.T
    inside = smooth(z - (0.8 - 0.33 * (y - 1.2)), 0.04, 0.07) * (numpy.abs(x) < 0.215)
    return mixed(mixed(HIDE, PINK, 0.42 + 0.3 * noise(points, 0.2)), '#a4564f', inside)


hippo.set(jaw, jaw_colour, 'jaw', far=Shape().tube([at(1.25, 0.78, 0.24, 0.12, 0.18), at(1.62, 0.66, 0.22, 0.11, 0.15), at(1.96, 0.565, 0.2, 0.06, 0.07)], sides=6, way=(0, 1, 0)))
hippo.set(Shape().tube([at(1.38, 0.765, 0.2, 0.04), at(1.64, 0.672, 0.16, 0.04), at(1.9, 0.55, 0.2, 0.035)], sides=8, sub=2, way=(0, 1, 0)), '#a4564f', 'head')
teeth = Shape()
for x, y, long, thick, lean in ((0.165, 1.84, 0.17, 0.024, 0.0), (0.05, 1.88, 0.1, 0.017, 0.05), (0.105, 1.87, 0.07, 0.013, 0.02)):
    teeth.tube([at(y, 0.6, thick, x=x), at(y + lean * 0.4, 0.64 + long * 0.55, thick * 0.9, x=x), at(y + lean - (0.03 if long > 0.15 else 0), 0.64 + long, thick * 0.3, x=x - 0.01)], sides=6, sub=2, start='flat', end='cone')
hippo.set(teeth.mirror(), '#d8c48f', 'jaw')

eye = hippo.on_skin((0, 1.45, 1.2), sunk=0.012)
hippo.set(Shape().ball(eye, (0.022, 0.032, 0.026), sides=8, rings=5).mirror(), '#1a1110', 'head', far=True)
hippo.set(Shape().ball((0.135, 1.955, 0.915), (0.036, 0.022, 0.015), sides=7, rings=3).mirror(), '#1c1414', 'head')
hippo.set(ear((0.23, 1.2, 1.21), (0.31, 1.18, 1.37), 0.055, 0.035, slot=0, inner=1, face=(0.5, 1, 0)).mirror(), [PINK, '#7a4b43'], 'head', far=True)
hippo.set(Shape().tube([at(-1.46, 1.12, 0.09, 0.05), at(-1.55, 0.95, 0.07, 0.04), at(-1.57, 0.72, 0.045, 0.02)], sides=6, sub=2, start='cone', end='cone'), HIDE, 'tail', far=True)
toes = Shape()
for y, x in ((0.66, 0.33), (-1.0, 0.32)):
    for turn in (-1.05, -0.36, 0.36, 1.05):
        toes.ball((x + 0.122 * numpy.sin(turn), y + 0.142 * numpy.cos(turn), 0.025), (0.042, 0.04, 0.045), sides=7, rings=4)
hippo.set(toes.mirror(), '#8a7570', lambda points: hippo._sway(points))
hippo.finish(__file__)
