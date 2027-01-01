# A warthog boar, 0.7 m at the shoulder: a barrel on short thin legs, a head a third of its length, flat as a shovel with warts and
# curling tusks, a long mane down its back, and the tail straight up as it trots.
#   Blender -b --factory-startup -P models/warthog.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy
from kit.forms import Shape, at
from kit.savanna.beast import lie, mixed, noise, smooth
from kit.savanna.fourlegs import FourLegs, ear

GREY, BROWN, DARK, MANE, STRAW, IVORY = '#6f6258', '#84705c', '#3f3731', '#7a4f2f', '#a87f52', '#e4d8bd'

pig = FourLegs((-0.26, -0.6, -0.04), (0.26, 0.82, 0.85), fine=0.0095, reach=0.095, neck=[(0.26, 0.55), (0.42, 0.6), (0.72, 0.42)], tail=[(-0.43, 0.62), (-0.45, 0.78), (-0.38, 0.92)],
               fore=dict(hip=(0.085, 0.22, 0.42), knee=(0.08, 0.215, 0.215), top=0.45, low=0.3, bend=0.04, reach=0.085),
               hind=dict(hip=(0.085, -0.33, 0.44), knee=(0.08, -0.4, 0.23), top=0.48, low=0.32, bend=0.04, reach=0.085))
pig.tube('body', [at(-0.46, 0.51, 0.05, 0.1, 0.1), at(-0.4, 0.51, 0.105, 0.145, 0.15), at(-0.26, 0.49, 0.135, 0.175, 0.17), at(-0.08, 0.475, 0.15, 0.185, 0.18), at(0.1, 0.49, 0.15, 0.195, 0.185), at(0.26, 0.52, 0.13, 0.185, 0.175),
                  at(0.36, 0.55, 0.095, 0.135, 0.13)], 0, way=(0, 1, 0))
pig.tube('head', [at(0.26, 0.56, 0.12, 0.15, 0.16), at(0.36, 0.575, 0.105, 0.125, 0.135), at(0.43, 0.58, 0.095, 0.11, 0.12)], 0.05)
pig.tube('head', [at(0.4, 0.615, 0.095, 0.085, 0.12), at(0.47, 0.585, 0.11, 0.07, 0.125), at(0.55, 0.525, 0.086, 0.055, 0.1), at(0.62, 0.47, 0.066, 0.048, 0.072), at(0.675, 0.432, 0.068, 0.046, 0.054), at(0.705, 0.412, 0.071, 0.046, 0.048)], 0.03, end='flat')
pig.ball('head', (0.108, 0.5, 0.525), (0.042, 0.032, 0.026), 0.014, mirror=True)
pig.ball('head', (0.08, 0.585, 0.485), (0.026, 0.022, 0.02), 0.012, mirror=True)
pig.ball('head', (0.06, 0.475, 0.632), (0.024, 0.03, 0.022), 0.02, mirror=True)
pig.tube('fore', [at(0.22, 0.54, 0.05, 0.085, x=0.09), at(0.22, 0.42, 0.055, 0.075, x=0.095), at(0.215, 0.32, 0.036, 0.045, x=0.086), at(0.215, 0.215, 0.026, 0.029, x=0.08), at(0.21, 0.14, 0.019, 0.021, x=0.08), at(0.215, 0.06, 0.023, 0.025, x=0.08), at(0.235, 0.0, 0.026, 0.034, x=0.08)], 0.04,
         end='flat')
pig.tube('hind', [at(-0.32, 0.54, 0.06, 0.1, x=0.085), at(-0.32, 0.42, 0.07, 0.1, x=0.092), at(-0.34, 0.32, 0.044, 0.06, x=0.088), at(-0.4, 0.23, 0.026, 0.033, x=0.083), at(-0.4, 0.14, 0.02, 0.022, x=0.082), at(-0.39, 0.06, 0.023, 0.025, x=0.082), at(-0.37, 0.0, 0.026, 0.034, x=0.082)], 0.04,
         end='flat')


def coat(points, normals):
    x, y, z = points.T
    colour = mixed(GREY, BROWN, numpy.clip(0.35 + 0.7 * noise(points * (1, 1, 0.5), 0.12) + 0.3 * normals[:, 2], 0, 1))
    colour = mixed(colour, DARK, 0.6 * (1 - smooth(z, 0.12, 0.36)))
    colour = mixed(colour, DARK, 0.4 * smooth(y, 0.55, 0.68))
    return mixed(colour, '#2a2320', 1 - smooth(z, 0.025, 0.032))


pig.skin(2100, coat, far=360)
pig.set(Shape().ball(pig.on_skin((0, 0.485, 0.625), sunk=0.005), (0.008, 0.012, 0.01), sides=7, rings=4).mirror(), '#15100d', 'head')
pig.set(Shape().ball((0.026, 0.709, 0.416), (0.014, 0.006, 0.014), sides=6, rings=3).mirror(), '#1b1512', 'head')
pig.set(ear((0.062, 0.395, 0.68), (0.105, 0.375, 0.8), 0.034, 0.02, slot=0, inner=1, face=(0.4, 1, 0)).mirror(), [GREY, '#4b3f37'], 'head', far=True)
# The upper tusks curl out and over the snout; the lower are short and sharp beneath them.
pig.set(Shape().tube([at(0.62, 0.455, 0.013, x=0.045), at(0.635, 0.45, 0.0125, x=0.085), at(0.65, 0.475, 0.011, x=0.112), at(0.655, 0.515, 0.008, x=0.108), at(0.65, 0.545, 0.002, x=0.088)], sides=6, sub=2, side=(0, 1, 0), start='flat', end='point')
        .tube([at(0.615, 0.44, 0.009, x=0.05), at(0.622, 0.462, 0.006, x=0.082), at(0.625, 0.485, 0.001, x=0.09)], sides=5, side=(0, 1, 0), start='flat', end='point').mirror(), IVORY, 'head',
        far=Shape().tube([at(0.62, 0.455, 0.015, x=0.045), at(0.65, 0.47, 0.012, x=0.112), at(0.65, 0.545, 0.003, x=0.09)], sides=3, side=(0, 1, 0), end='point').mirror())
# The mane: long coarse hair from the brow to the middle of the back that falls to both sides.
chance = numpy.random.default_rng(8)
mane = Shape()
for k in range(66):
    t = (k + 0.5) / 66
    y = 0.42 - 0.68 * t + chance.uniform(-0.01, 0.01)
    side = -1 if k % 2 else 1
    root = pig.on_skin((side * 0.012, y, 0.5), (0, 0, 1))
    long = (0.2 - 0.08 * t) * chance.uniform(0.8, 1.2)
    lie(pig.sculpt, mane, root, (side * chance.uniform(0.25, 0.9), -1, 0.25), long, 0.024, thick=0.45, lift=2.2, sides=3, slot=int(chance.integers(0, 3)))
# Pale whiskers along the jaw.
for k in range(5):
    for side in (-1, 1):
        root = pig.on_skin((0, 0.47 - 0.022 * k, 0.485 - 0.004 * k), (side, 0, -0.35))
        lie(pig.sculpt, mane, root, (side * 0.5, -0.8, -0.5), 0.075, 0.018, thick=0.4, lift=2.5, sides=3, slot=3)
pig.set(mane, [MANE, STRAW, '#5c4130', '#c9b79a'], lambda p: pig.necks_at(p), far=Shape().tube([at(0.4, 0.7, 0.02, 0.03), at(0.18, 0.7, 0.05, 0.03), at(-0.22, 0.66, 0.02, 0.015)], sides=4))
pig.set(Shape().tube([at(-0.42, 0.6, 0.016), at(-0.455, 0.7, 0.01), at(-0.455, 0.8, 0.008), at(-0.41, 0.9, 0.006)], sides=5, sub=2, start='cone', end='cone', slot=0)
        .tube([at(-0.415, 0.89, 0.008), at(-0.38, 0.935, 0.015, 0.012), at(-0.33, 0.985, 0.002)], sides=5, start='cone', end='point', slot=1), [GREY, DARK], 'trail',
        far=Shape().tube([at(-0.42, 0.6, 0.014), at(-0.455, 0.8, 0.012), at(-0.33, 0.985, 0.008)], sides=3))
pig.finish(__file__)
