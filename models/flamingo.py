# A greater flamingo, 1.4 m high as it stands: a small pale pink body on legs like reeds, a neck as long as they are in an S, and
# a bent bill with a black tip.
#   Blender -b --factory-startup -P models/flamingo.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy
from kit.forms import Shape, at
from kit.savanna.beast import mixed, noise, smooth
from kit.savanna.twolegs import TwoLegs, plume

PALE, ROSE, BLUSH, CORAL, LEG, BLACK = '#f1ddd2', '#eebdae', '#eecdc0', '#dd6a55', '#d9707a', '#231e1f'

bird = TwoLegs((-0.2, -0.45, 0.6), (0.2, 0.7, 1.55), neck=[(0.2, 0.92), (0.36, 0.94), (0.4, 1.12), (0.3, 1.27), (0.36, 1.42), (0.5, 1.36)], fine=0.008, reach=0.08,
               leg=dict(hip=(0.045, 0.0, 0.8), knee=(0.045, -0.03, 0.4), foot=(0.045, 0.0, 0.03)))
bird.tube('body', [at(-0.33, 0.8, 0.02, 0.02, 0.02), at(-0.24, 0.835, 0.06, 0.06, 0.055), at(-0.08, 0.875, 0.095, 0.105, 0.105), at(0.08, 0.89, 0.095, 0.1, 0.11), at(0.18, 0.9, 0.065, 0.065, 0.08)], 0, way=(0, 1, 0))
bird.tube('neck', [at(0.1, 0.9, 0.055), at(0.22, 0.9, 0.04), at(0.33, 0.925, 0.028), at(0.395, 1.0, 0.024), at(0.4, 1.1, 0.022), at(0.35, 1.2, 0.0205), at(0.305, 1.28, 0.02), at(0.3, 1.36, 0.02), at(0.335, 1.41, 0.022)], 0.05)
bird.tube('head', [at(0.315, 1.415, 0.022), at(0.36, 1.435, 0.032, 0.03, 0.03), at(0.405, 1.425, 0.026, 0.024, 0.026), at(0.43, 1.415, 0.019, 0.018, 0.02)], 0.015, way=(0, 1, 0))

# The folded wing, a long shell on each side of the body.
bird.tube('wing', [at(0.14, 0.9, 0.022, 0.05, 0.05, x=0.07), at(0.04, 0.9, 0.034, 0.08, 0.08, x=0.085), at(-0.12, 0.87, 0.034, 0.075, 0.075, x=0.08), at(-0.28, 0.82, 0.024, 0.045, 0.045, x=0.05), at(-0.39, 0.785, 0.012, 0.018, 0.018, x=0.025)], 0.018, mirror=True, way=(0, 1, 0))


def low(points):
    """How far under the middle of the wing a place is, its line running down to the tail."""
    return 0.885 + 0.24 * numpy.minimum(points[:, 1], 0.02) - points[:, 2]


def coat(points, normals):
    x, y, z = points.T
    colour = mixed(PALE, ROSE, numpy.clip(0.35 + 0.6 * noise(points, 0.2) + 0.35 * smooth(-normals[:, 2], 0, 1), 0, 1))
    colour = mixed(colour, ROSE, 0.5 * smooth(z, 0.95, 1.3))
    # The long feathers' black tips under the tail.
    return mixed(colour, BLACK, smooth(-y, 0.27, 0.3) * smooth(low(points), -0.005, 0.01))


bird.skin(1250, coat, lambda p: 0.55 + 0 * p[:, 0], far=170,
          marks=[(lambda p: numpy.minimum(numpy.minimum(low(p) - 0.018, 0.055 - low(p)) * 3, numpy.minimum(0.11 - p[:, 1], p[:, 1] + 0.26)) + 0.012 * noise(p, 0.05) - 0.6 * (numpy.abs(p[:, 0]) < 0.055) * (p[:, 1] > -0.1), CORAL)])
bird.legs(0.0095, [LEG, LEG, LEG], [(0, 0.07, 0.013), (38, 0.066, 0.012), (-38, 0.066, 0.012)], joint=1.9, thigh=0.012,
          plumed=([at(0.0, 0.85, 0.035, 0.05, x=0.045), at(-0.001, 0.79, 0.03, 0.042, x=0.045), at(-0.003, 0.73, 0.017, 0.02, x=0.045), at(-0.006, 0.69, 0.01, x=0.045)], PALE))
# The bill goes out and then turns sharply down.
bird.set(Shape().tube([at(0.415, 1.418, 0.021, 0.023), at(0.465, 1.405, 0.019, 0.026), at(0.5, 1.375, 0.018, 0.027)], sides=7, start='cone', end='flat', slot=0)
         .tube([at(0.5, 1.375, 0.018, 0.027), at(0.516, 1.34, 0.014, 0.021), at(0.512, 1.308, 0.004)], sides=7, start='flat', end='cone', slot=1), ['#ecc3b6', BLACK], 'head',
         far=Shape().tube([at(0.42, 1.42, 0.02), at(0.5, 1.38, 0.022), at(0.512, 1.312, 0.006)], sides=3, slot=1))
bird.set(Shape().ball((0.0275, 0.377, 1.44), (0.006, 0.008, 0.008), sides=6, rings=3).mirror(), '#c9b23a', 'head')
# Feathers along the shoulder and the wing, laid on one another, and the longest loose over the tail.
wings = Shape()
chance = numpy.random.default_rng(2)
for side in (-1, 1):
    for row, (z, slot) in enumerate(((0.955, 0), (0.925, 0), (0.895, 1))):
        for k in range(5):
            y = 0.07 - 0.078 * k + chance.uniform(-0.01, 0.01)
            root = bird.on_skin((0, y, z + 0.22 * min(y, 0)), (side, 0, 0.4))
            bird.lay(wings, root, (0, -1, -0.26 - 0.06 * row), 0.13, 0.05, thick=0.13, slot=slot if k % 2 else 1 - slot)
    for k in range(3):
        wings.add(plume((side * 0.03, -0.24, 0.835 - 0.015 * k), (side * (0.012 + 0.02 * k), -0.42 + 0.02 * k, 0.755 + 0.012 * k), 0.03, 0.007, slot=(0, 1, 2)[k]))
bird.set(wings, [PALE, BLUSH, BLACK], 'body', far=Shape().tube([at(0.1, 0.9, 0.1, 0.05), at(-0.36, 0.8, 0.03, 0.02)], sides=4, way=(0, 1, 0), slot=1))
bird.finish(__file__)
