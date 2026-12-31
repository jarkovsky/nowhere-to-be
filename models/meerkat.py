# A meerkat on guard, bolt upright on its hind feet with its hands on its belly, 0.36 m high: dark rings round its eyes, faint
# bars across its back, and its tail for a prop. Its head turns.
#   Blender -b --factory-startup -P models/meerkat.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy
from kit.forms import Shape, at
from kit.savanna.beast import mixed, noise, smooth
from kit.savanna.fourlegs import FourLegs

FAWN, SAND, CREAM, BAR, DARK = '#a98a66', '#c4a981', '#e4d6bb', '#7d6248', '#2c221d'

guard = FourLegs((-0.09, -0.1, -0.01), (0.09, 0.12, 0.4), fine=0.0034, reach=0.035, neck=[(0.0, 0.24), (0.004, 0.3), (0.06, 0.325)])
guard.tube('body', [at(-0.012, 0.035, 0.03, 0.032), at(-0.012, 0.07, 0.043, 0.042), at(-0.006, 0.11, 0.044, 0.041), at(-0.002, 0.16, 0.037, 0.034), at(0.0, 0.205, 0.034, 0.031), at(0.001, 0.245, 0.025, 0.026), at(0.003, 0.285, 0.02, 0.022), at(0.004, 0.31, 0.02, 0.02)], 0)
guard.ball('head', (0, 0.008, 0.327), (0.03, 0.034, 0.027), 0.014)
guard.tube('head', [at(0.02, 0.325, 0.02, 0.018), at(0.045, 0.319, 0.0115, 0.011), at(0.064, 0.315, 0.0065, 0.0065)], 0.012, way=(0, 1, 0))
guard.tube('fore', [at(0.004, 0.225, 0.013, x=0.026), at(0.012, 0.18, 0.011, x=0.039), at(0.034, 0.145, 0.0085, x=0.033), at(0.043, 0.125, 0.008, x=0.022)], 0.012)
guard.tube('hind', [at(-0.005, 0.085, 0.024, 0.03, x=0.026), at(0.018, 0.05, 0.019, 0.022, x=0.034), at(0.002, 0.018, 0.012, 0.014, x=0.034)], 0.014)
guard.tube('hind', [at(-0.008, 0.009, 0.011, 0.009, x=0.034), at(0.025, 0.008, 0.012, 0.008, x=0.036), at(0.05, 0.006, 0.009, 0.006, x=0.037)], 0.008)


def coat(points, normals):
    x, y, z = points.T
    front = smooth(normals[:, 1], -0.1, 0.6)
    colour = mixed(FAWN, SAND, numpy.clip(0.4 + 0.7 * noise(points, 0.05), 0, 1))
    colour = mixed(colour, CREAM, 0.75 * front * (z < 0.31) + 0.6 * smooth(z, 0.29, 0.31) * smooth(y, 0.0, 0.03))
    bars = smooth(numpy.sin(z * 330), 0.2, 0.8) * (1 - front) * (z > 0.06) * (z < 0.2)
    colour = mixed(colour, BAR, 0.5 * bars)
    eye = numpy.linalg.norm((numpy.stack([numpy.abs(x), y, z], axis=1) - (0.021, 0.028, 0.332)) * (1, 1, 1.15), axis=1)
    colour = mixed(colour, DARK, 0.92 * (1 - smooth(eye, 0.0095, 0.013)))
    return mixed(colour, DARK, smooth(y, 0.056, 0.061) * (z > 0.3))


guard.skin(1300, coat, lambda p: 0.35 + 0.5 * smooth(p[:, 2], 0.29, 0.31), far=170)
guard.set(Shape().ball((0.0235, 0.0295, 0.3335), (0.0045, 0.005, 0.005), sides=6, rings=4).mirror(), '#0c0808', 'head')
guard.set(Shape().ball((0.029, -0.002, 0.327), (0.006, 0.008, 0.01), sides=7, rings=3).mirror(), DARK, 'head')
guard.set(Shape().tube([at(-0.03, 0.055, 0.013), at(-0.055, 0.022, 0.009), at(-0.09, 0.008, 0.006), at(-0.14, 0.006, 0.0045), at(-0.17, 0.006, 0.002)], sides=5, start='cone', end='cone', slot=lambda u, angle, p: 1 if u > 3 else 0), [FAWN, DARK], 'body',
          far=Shape().tube([at(-0.03, 0.05, 0.012), at(-0.17, 0.006, 0.005)], sides=3))
guard.finish(__file__)
