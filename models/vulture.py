# A white-backed vulture hunched on a perch, 0.85 m high: a cloak of brown feathers, a pale ruff, a long bare neck drawn in
# between its shoulders, and a heavy black bill. It soars as a shape of its own, not this one.
#   Blender -b --factory-startup -P models/vulture.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy
from kit.forms import Shape, at
from kit.savanna.beast import mixed, noise, smooth
from kit.savanna.twolegs import TwoLegs, plume

BROWN, TAN, FAWN, DARK, RUFF, SKIN, BLACK = '#7a6048', '#a08765', '#8a7055', '#3a2e27', '#e0d4be', '#5e5753', '#1c1918'

bird = TwoLegs((-0.3, -0.45, 0.03), (0.3, 0.4, 0.98), neck=[(0.08, 0.62), (0.17, 0.72), (0.13, 0.82), (0.3, 0.8)], fine=0.01, reach=0.1, leg=dict(hip=(0.075, 0.03, 0.26), knee=(0.075, 0.05, 0.14), foot=(0.075, 0.06, 0.03)))
bird.tube('body', [at(-0.2, 0.16, 0.05, 0.05), at(-0.15, 0.25, 0.12, 0.1), at(-0.06, 0.4, 0.165, 0.15), at(0.015, 0.54, 0.16, 0.145), at(0.055, 0.64, 0.11, 0.1), at(0.08, 0.69, 0.06, 0.06)], 0)
bird.tube('neck', [at(0.05, 0.62, 0.075), at(0.13, 0.68, 0.045), at(0.17, 0.73, 0.034), at(0.155, 0.785, 0.03), at(0.14, 0.82, 0.031)], 0.04)
bird.tube('head', [at(0.105, 0.835, 0.032), at(0.155, 0.85, 0.044, 0.038, 0.038), at(0.2, 0.838, 0.032, 0.03, 0.03)], 0.015, way=(0, 1, 0))
bird.ball('ruff', (0, 0.06, 0.665), (0.105, 0.09, 0.05), 0.03)

# The folded wings: a shell from each shoulder down past the tail, nearly meeting behind.
bird.tube('wing', [at(0.03, 0.63, 0.05, 0.05, 0.05, x=0.09), at(0.0, 0.54, 0.05, 0.13, 0.11, x=0.135), at(-0.08, 0.38, 0.045, 0.14, 0.12, x=0.13), at(-0.17, 0.23, 0.035, 0.11, 0.09, x=0.095), at(-0.25, 0.1, 0.018, 0.05, 0.04, x=0.055)], 0.02, mirror=True)


def dark(points):
    """The long feathers: the lower end of the wing."""
    return 0.3 - 0.35 * (points[:, 1] + 0.15) - points[:, 2] + 0.02 * noise(points, 0.06)


def coat(points, normals):
    x, y, z = points.T
    colour = mixed(BROWN, TAN, numpy.clip(0.4 + 0.9 * noise(points, 0.09) + 0.3 * smooth(y, 0, 0.1), 0, 1))
    ruff = smooth(z - 0.2 * y, 0.628, 0.65) * (1 - smooth(z - 0.55 * y, 0.655, 0.68))
    colour = mixed(colour, RUFF, 0.95 * ruff)
    bare = smooth(z - 0.55 * y, 0.655, 0.675) * smooth(y, 0.06, 0.09)
    return mixed(mixed(colour, SKIN, bare), '#cfc4b4', 0.5 * bare * smooth(z, 0.8, 0.84))


bird.skin(1300, coat, lambda p: 0.35 + 0.5 * smooth(p[:, 2], 0.7, 0.8), far=190,
          marks=[(lambda p: numpy.where((numpy.abs(p[:, 0]) > 0.02) & (p[:, 1] < 0.0), dark(p), -0.1), DARK)])
bird.legs(0.017, [DARK, '#4b443f', '#4b443f'], [(0, 0.1, 0.014), (32, 0.085, 0.013), (-32, 0.085, 0.013), (180, 0.05, 0.012)], joint=1.2, thigh=0.02,
          plumed=([at(0.03, 0.32, 0.055, 0.075, x=0.075), at(0.035, 0.24, 0.05, 0.062, x=0.075), at(0.045, 0.17, 0.032, 0.036, x=0.075), at(0.05, 0.125, 0.02, x=0.075)], '#6b543f'))
bird.set(Shape().tube([at(0.18, 0.838, 0.026, 0.028), at(0.225, 0.834, 0.018, 0.024, 0.022), at(0.254, 0.82, 0.011, 0.016), at(0.262, 0.792, 0.003)], sides=7, start='cone', end='cone'), BLACK, 'head', far=Shape().tube([at(0.19, 0.838, 0.026), at(0.26, 0.828, 0.018), at(0.28, 0.79, 0.004)], sides=3))
bird.set(Shape().ball((0.038, 0.17, 0.855), (0.007, 0.009, 0.009), sides=6, rings=3).mirror(), '#120d0b', 'head')
# Rows of feathers over the wings and the back, short and pale-edged above, long and dark below.
cloak = Shape()
chance = numpy.random.default_rng(3)
for row, (z, long, wide) in enumerate(((0.62, 0.1, 0.05), (0.55, 0.12, 0.056), (0.47, 0.13, 0.06), (0.39, 0.15, 0.06), (0.31, 0.17, 0.056))):
    for side in (-1, 1):
        for k in range(6):
            turn = side * numpy.radians(12 + 24 * k + 12 * (row % 2) + chance.uniform(-4, 4))
            middle = (0, -0.02 - (0.6 - z) * 0.36, z + chance.uniform(-0.012, 0.012))
            root = bird.on_skin(middle, (numpy.sin(turn), -numpy.cos(turn), 0))
            if root[1] > 0.06 - 0.5 * (0.62 - z):
                continue
            bird.lay(cloak, root, (0.0, -0.45, -1), long, wide, thick=0.13, lift=0.8, slot=2 if row == 4 else int(chance.integers(0, 2)))
for side in (-1, 1):
    for k in range(4):
        cloak.add(plume((side * (0.05 + 0.018 * k), -0.2 + 0.03 * k, 0.2), (side * (0.02 + 0.026 * k), -0.33 + 0.035 * k, 0.035 + 0.008 * k), 0.036, 0.008, slot=2))
bird.set(cloak, [BROWN, FAWN, DARK], 'body', far=Shape().tube([at(-0.03, 0.56, 0.17, 0.12), at(-0.2, 0.28, 0.13, 0.08), at(-0.34, 0.07, 0.06, 0.02)], sides=5, slot=0))
bird.finish(__file__)
