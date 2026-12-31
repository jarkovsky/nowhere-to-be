# A white rhinoceros, 1.75 m at the hump: a barrel on pillars, a long head hung low off a great neck, a square mouth, two horns
# in line, and skin that folds behind the shoulder and before the thigh.
#   Blender -b --factory-startup -P models/rhino.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy
from kit.forms import Shape, at
from kit.savanna.beast import mixed, noise, smooth
from kit.savanna.fourlegs import FourLegs, ear

HIDE, DUST, DEEP, HORN, TIP = '#7f776c', '#a89a84', '#5b534b', '#7a6a55', '#4a3f34'

rhino = FourLegs((-0.75, -1.75, -0.06), (0.75, 2.2, 2.0), fine=0.026, reach=0.26, neck=[(0.85, 1.15), (1.26, 1.14), (1.86, 0.3)], tail=[(-1.5, 1.35), (-1.62, 1.0), (-1.6, 0.68)],
                 fore=dict(hip=(0.3, 0.62, 0.95), knee=(0.29, 0.63, 0.42), top=1.05, low=0.62, bend=0.11, reach=0.25),
                 hind=dict(hip=(0.3, -0.98, 1.0), knee=(0.28, -1.1, 0.45), top=1.1, low=0.66, bend=0.11, reach=0.25))
rhino.tube('body', [
    at(-1.5, 1.12, 0.16, 0.3, 0.26), at(-1.34, 1.1, 0.36, 0.45, 0.44), at(-1.05, 1.08, 0.5, 0.56, 0.54), at(-0.7, 1.02, 0.56, 0.56, 0.58), at(-0.3, 0.98, 0.6, 0.57, 0.6),
    at(0.05, 0.99, 0.585, 0.58, 0.6), at(0.4, 1.06, 0.53, 0.6, 0.63), at(0.7, 1.11, 0.46, 0.58, 0.61), at(0.95, 1.1, 0.35, 0.42, 0.48), at(1.12, 1.08, 0.22, 0.26, 0.3)], 0, way=(0, 1, 0))
rhino.tube('neck', [at(0.7, 1.2, 0.36, 0.5, 0.5), at(1.0, 1.16, 0.3, 0.42, 0.44), at(1.22, 1.1, 0.25, 0.33, 0.36), at(1.36, 1.02, 0.21, 0.24, 0.27)], 0.16)
rhino.tube('head', [at(1.1, 1.2, 0.18, 0.2, 0.22), at(1.26, 1.07, 0.22, 0.24, 0.31), at(1.39, 0.88, 0.205, 0.225, 0.315), at(1.52, 0.68, 0.17, 0.185, 0.255), at(1.64, 0.5, 0.165, 0.175, 0.2), at(1.74, 0.36, 0.172, 0.15, 0.165),
                    at(1.79, 0.285, 0.155, 0.1, 0.12)], 0.08, end=('dome', 0.05))
rhino.ball('head', (0.0, 1.74, 0.57), (0.12, 0.12, 0.12), 0.08)
rhino.tube('fore', [at(0.62, 1.2, 0.2, 0.34, 0.34, x=0.3), at(0.66, 0.92, 0.21, 0.27, 0.27, x=0.34), at(0.63, 0.66, 0.165, 0.2, 0.2, x=0.32), at(0.63, 0.44, 0.135, 0.15, 0.15, x=0.3), at(0.62, 0.26, 0.118, 0.128, 0.128, x=0.295),
                    at(0.635, 0.1, 0.135, 0.15, 0.14, x=0.295), at(0.65, 0.0, 0.15, 0.172, 0.15, x=0.295)], 0.12, end='flat')
rhino.tube('hind', [at(-1.0, 1.2, 0.26, 0.4, 0.42, x=0.26), at(-0.98, 0.9, 0.25, 0.36, 0.36, x=0.31), at(-1.0, 0.66, 0.175, 0.24, 0.24, x=0.31), at(-1.1, 0.46, 0.128, 0.152, 0.16, x=0.295), at(-1.09, 0.28, 0.115, 0.128, 0.128, x=0.29),
                    at(-1.06, 0.1, 0.13, 0.145, 0.135, x=0.29), at(-1.04, 0.0, 0.145, 0.168, 0.146, x=0.29)], 0.12, end='flat')
# The folds: behind the shoulder, before the thigh and round the neck.
rhino.fold([(0.3, 0.62), (0.25, 0.85), (0.2, 1.1), (0.22, 1.35)], 0.03)
rhino.fold([(-0.62, 0.62), (-0.68, 0.85), (-0.7, 1.1), (-0.78, 1.35)], 0.034)
rhino.fold([(1.0, 0.8), (0.97, 1.0), (0.93, 1.2), (0.86, 1.4)], 0.026)
rhino.fold([(1.68, 0.21), (1.6, 0.27), (1.54, 0.35)], 0.012, 0.02)


def coat(points, normals):
    x, y, z = points.T
    colour = mixed(HIDE, DUST, numpy.clip(0.55 * smooth(normals[:, 2], 0.0, 0.9) + 0.35 * noise(points, 0.5) + 0.1, 0, 1))
    colour = mixed(colour, DEEP, 0.7 * (1 - smooth(z + 0.15 * noise(points, 0.3, seed=2), 0.2, 0.75)))
    return mixed(colour, '#6f5f55', 0.6 * smooth(y - 0.7 * (z - 0.3), 1.6, 1.76) * (z < 0.7))


rhino.skin(3000, coat, far=520)
eye = rhino.on_skin((0, 1.5, 0.83), sunk=0.012)
rhino.set(Shape().ball(eye, (0.02, 0.032, 0.026), sides=8, rings=5).mirror(), '#120e0c', 'head')
nose = rhino.on_skin((0, 1.77, 0.4), sunk=0.006)
rhino.set(Shape().ball(nose, (0.016, 0.026, 0.034), sides=7, rings=3).mirror(), '#241d1a', 'head')
rhino.set(ear((0.15, 1.17, 1.33), (0.24, 1.15, 1.61), 0.075, 0.05, slot=0, inner=1, face=(0.35, 1, 0)).mirror(), [HIDE, '#54473f'], 'head', far=True)


def horn_colour(points, slots):
    return mixed(mixed(HORN, TIP, smooth(points[:, 2], 0.8, 1.15)), DUST, 0.25 * noise(points, 0.08))


rhino.set(Shape().tube([at(1.76, 0.58, 0.12, 0.14), at(1.86, 0.66, 0.094, 0.11), at(2.0, 0.78, 0.066, 0.074), at(2.11, 0.93, 0.046), at(2.165, 1.1, 0.027), at(2.17, 1.26, 0.004)], sides=10, sub=2, start='cone', end='point')
          .tube([at(1.58, 0.83, 0.095, 0.12), at(1.66, 0.9, 0.07, 0.085), at(1.74, 1.01, 0.04, 0.046), at(1.78, 1.12, 0.004)], sides=9, sub=2, start='cone', end='point'), horn_colour, 'head',
          far=Shape().tube([at(1.76, 0.58, 0.12), at(2.06, 0.86, 0.06), at(2.17, 1.26, 0.005)], sides=5, end='point').tube([at(1.6, 0.83, 0.1), at(1.78, 1.12, 0.005)], sides=4, end='point'))
rhino.set(Shape().tube([at(-1.46, 1.44, 0.07, 0.06), at(-1.57, 1.28, 0.05), at(-1.63, 1.0, 0.032), at(-1.62, 0.76, 0.024)], sides=7, sub=2, start='cone', end='cone', slot=0)
          .tube([at(-1.62, 0.8, 0.026), at(-1.625, 0.68, 0.04), at(-1.61, 0.54, 0.008)], sides=6, start='cone', end='point', slot=1), [HIDE, '#2b2420'], 'trail',
          far=Shape().tube([at(-1.47, 1.42, 0.06), at(-1.63, 1.0, 0.035), at(-1.61, 0.56, 0.03)], sides=3))
# Three nails to a foot.
nails = Shape()
for y, x in ((0.65, 0.295), (-1.04, 0.29)):
    for turn in (-0.85, 0.0, 0.85):
        nails.ball((x + 0.118 * numpy.sin(turn), y + 0.135 * numpy.cos(turn), 0.03), (0.055, 0.04, 0.055), sides=7, rings=4)
rhino.set(nails.mirror(), '#8d8171', lambda points: rhino._sway(points))
rhino.finish(__file__)
