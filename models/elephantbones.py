# What is left of a great elephant, bleached and sunk a little into the ground: the arch of its ribs taller than a man, the
# spine, the skull with its tusks, the hips and the long bones lying about. 7.5 m by 4.5 m.
#   Blender -b --factory-startup -P models/elephantbones.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy
from kit.forms import Shape, at
from kit.savanna.beast import Beast, mixed, noise, smooth
from kit.savanna.sculpt import Sculpt

chance = numpy.random.default_rng(9)
bones = Beast({'body': (None, (0, 0, 0))}, [])
# The skull is one skin: a high domed brow full of air, the hole of the trunk in its middle, eye sockets, and the sockets of
# the tusks running down and out. It lies on its cheek teeth in front of the ribs.
skull = Sculpt((-0.9, 1.8, -0.3), (0.9, 4.3, 1.5), fine=0.03, reach=0.3)
skull.add('skull', Shape().ball((0, 2.75, 0.78), (0.42, 0.42, 0.42), sides=24, rings=16), 0)
skull.add('skull', Shape().ball((0.2, 2.66, 0.98), (0.27, 0.32, 0.27), sides=20, rings=12).mirror(), 0.14)
skull.add('skull', Shape().tube([at(2.95, 0.7, 0.3, 0.3, 0.3), at(3.25, 0.5, 0.27, 0.22, 0.24), at(3.5, 0.32, 0.27, 0.16, 0.18)], sides=20, sub=4), 0.14)
skull.add('skull', Shape().tube([at(3.05, 0.6, 0.14, x=0.19), at(3.4, 0.4, 0.125, x=0.22), at(3.74, 0.2, 0.115, x=0.27)], sides=16, sub=4, end='flat').mirror(), 0.08)
skull.add('skull', Shape().tube([at(2.6, 0.42, 0.1, 0.12, x=0.42), at(2.9, 0.45, 0.06, 0.08, x=0.5), at(3.15, 0.5, 0.08, 0.1, x=0.38)], sides=14, sub=4).mirror(), 0.06)
skull.add('skull', Shape().tube([at(2.55, 0.2, 0.17, 0.2, x=0.2), at(3.0, 0.14, 0.14, 0.18, x=0.19), at(3.25, 0.16, 0.09, 0.12, x=0.17)], sides=14, sub=4).mirror(), 0.08)
skull.cut(Shape().ball((0, 3.18, 0.86), (0.2, 0.2, 0.115), sides=18, rings=10), 0.08)
skull.cut(Shape().ball((0.4, 3.06, 0.62), (0.12, 0.13, 0.11), sides=16, rings=10).mirror(), 0.06)
skull.cut(Shape().tube([at(3.45, 0.32, 0.05, 0.1), at(3.9, 0.05, 0.09, 0.12)], sides=12, sub=2), 0.05)

PALE, BONE, STAIN, EARTH, IVORY = '#e9dfc6', '#d6c8a6', '#a98f66', '#8a6b45', '#e6d6b0'


def weathered(points, slots=None):
    colour = mixed(PALE, BONE, numpy.clip(0.45 + 0.8 * noise(points, 0.4), 0, 1))
    colour = mixed(colour, STAIN, 0.5 * numpy.clip(noise(points, 0.17, seed=4), 0, 1))
    return mixed(colour, EARTH, 0.75 * (1 - smooth(points[:, 2] + 0.06 * noise(points, 0.2, seed=2), 0.0, 0.22)))


bones.skin(skull, 1500, lambda points, normals: weathered(points), None, lambda p: 0.5 + 0 * p[:, 0], far=170)
near, far, tusks = Shape(), Shape(), Shape()
tusks.tube([at(3.6, 0.27, 0.08, x=0.25), at(3.95, 0.1, 0.078, x=0.32), at(4.35, 0.06, 0.07, x=0.42), at(4.75, 0.22, 0.055, x=0.46), at(5.05, 0.5, 0.032, x=0.42), at(5.18, 0.74, 0.006, x=0.36)], sides=9, sub=2, start='flat', end='point').mirror()

# The spine lies along the ground's middle, sagging, its blades still standing on it.
SPINE = [(-2.0, 1.12), (-1.5, 1.42), (-0.9, 1.68), (-0.2, 1.82), (0.5, 1.8), (1.1, 1.62), (1.6, 1.3), (1.95, 0.95)]
line = numpy.array(SPINE)
steps = numpy.concatenate([[0], numpy.cumsum(numpy.linalg.norm(numpy.diff(line, axis=0), axis=1))])


def spine(share):
    s = share * steps[-1]
    return numpy.interp(s, steps, line[:, 0]), numpy.interp(s, steps, line[:, 1])


for k in range(21):
    y, z = spine(k / 20)
    y1, z1 = spine(min(1, k / 20 + 0.02))
    near.ball((0, y, z), (0.085, 0.07, 0.08), sides=7, rings=4)
    tall = 0.13 + 0.24 * numpy.exp(-((k - 14.5) / 3.2) ** 2)
    near.tube([at(y, z + 0.04, 0.026, 0.06), at(y - 0.05, z + tall * 0.6, 0.018, 0.045), at(y - 0.1, z + tall, 0.022, 0.03)], sides=4, start='flat', end='cone')
    if k % 2:
        near.tube([at(y, z, 0.03, 0.045, x=0.05), at(y - 0.03, z - 0.02, 0.018, 0.03, x=0.2)], sides=4, side=(0, 1, 0), start='flat', end='cone')
        near.tube([at(y, z, 0.03, 0.045, x=-0.05), at(y - 0.03, z - 0.02, 0.018, 0.03, x=-0.2)], sides=4, side=(0, 1, 0), start='flat', end='cone')
far.tube([at(y, z, 0.08, 0.13) for y, z in SPINE[::2] + SPINE[-1:]], sides=4)
# The ribs: broad flat bows out from the spine and down to the ground. Two on one side have broken off short.
for k in range(13):
    share = 0.24 + 0.056 * k
    y, z = spine(share)
    big = numpy.sin(numpy.pi * (0.2 + 0.68 * k / 12)) ** 0.6
    for side in (-1, 1):
        broken = (side, k) in ((1, 3), (1, 4), (-1, 9))
        lean = chance.normal(0, 0.05)
        path = []
        for t in numpy.linspace(0, 1, 7):
            turn = numpy.radians(18 + 150 * t)
            x = side * (0.06 + 0.98 * big * numpy.sin(turn * 0.98) ** 0.85) if t else side * 0.05
            path.append((x, y - 0.12 * t - 0.3 * t * t + lean * t, z - (z + 0.12) * (1 - numpy.cos(turn)) / 1.93))
        if broken:
            path = path[:4]
        shape = [at(py, pz, 0.052 - 0.012 * abs(t - 0.4), 0.022, x=px) for t, (px, py, pz) in zip(numpy.linspace(0, 1, len(path)), path)]
        near.tube(shape, sides=5, sub=2, side=(0, 1, 0), start='flat', end='point' if broken else 'cone')
        if k % 2 == 0:
            far.tube([at(py, pz, 0.07, 0.03, x=px) for px, py, pz in path[::2]], sides=3, side=(0, 1, 0), start='flat', end='flat')
# The hips: two broad wings joined to the end of the spine, and what lies about: a shoulder blade, leg bones, the lower jaw.
for side in (-1, 1):
    near.tube([at(-1.95, 1.1, 0.12, 0.09, x=side * 0.08), at(-2.02, 1.02, 0.24, 0.06, x=side * 0.34), at(-1.95, 0.86, 0.3, 0.05, x=side * 0.62), at(-1.85, 0.62, 0.2, 0.05, x=side * 0.78)], sides=8, sub=2, side=(0, 1, 0.25), end='dome')
    near.tube([at(-2.05, 0.98, 0.09, x=side * 0.26), at(-2.25, 0.66, 0.08, x=side * 0.25), at(-2.4, 0.3, 0.09, x=side * 0.12), at(-2.42, 0.02, 0.07, x=side * 0.08)], sides=7, sub=2)
far.tube([at(-1.95, 0.75, 0.2, 0.06, x=-0.75), at(-2.05, 1.05, 0.25, 0.08, x=0), at(-1.95, 0.75, 0.2, 0.06, x=0.75)], sides=4, side=(0, 1, 0.25))


def long_bone(a, b, thick):
    a, b = numpy.array(a), numpy.array(b)
    side = numpy.cross(b - a, (0, 0, 1))
    side = side / numpy.linalg.norm(side)
    marks = [(0, 1.5), (0.08, 1.75), (0.2, 1.05), (0.5, 0.82), (0.8, 1.05), (0.92, 1.7), (1.0, 1.35)]
    near.tube([at(*(a + (b - a) * t)[1:], thick * w, x=(a + (b - a) * t)[0]) for t, w in marks], sides=8, sub=1, side=tuple(side))
    far.tube([at(a[1], a[2], thick * 1.3, x=a[0]), at(b[1], b[2], thick * 1.3, x=b[0])], sides=3, side=tuple(side))


long_bone((-1.9, -0.4, 0.09), (-1.55, -1.45, 0.11), 0.082)
long_bone((1.75, 0.3, 0.1), (2.15, 1.25, 0.08), 0.085)
long_bone((1.5, -1.9, 0.08), (0.6, -2.5, 0.09), 0.07)
long_bone((-1.4, 1.75, 0.08), (-2.0, 1.2, 0.07), 0.06)
near.tube([at(1.2, 0.05, 0.1, 0.04, x=-1.35), at(0.95, 0.09, 0.22, 0.035, x=-1.7), at(0.7, 0.07, 0.3, 0.03, x=-2.0), at(0.5, 0.05, 0.16, 0.03, x=-2.15)], sides=7, sub=2, side=(0.7, 0.7, 0))
for side in (-1, 1):
    near.tube([at(2.35 - 0.1 * side, 0.3, 0.05, 0.09, x=1.35 + side * 0.3), at(2.55, 0.12, 0.06, 0.1, x=1.4 + side * 0.28), at(2.9, 0.09, 0.075, 0.09, x=1.5 + side * 0.2), at(3.2, 0.07, 0.05, 0.05, x=1.6 + side * 0.03)], sides=7, sub=2)
bones.set(near, weathered, 0, crease=60)
bones.set(tusks, lambda p, s: mixed(weathered(p), IVORY, 0.6), 0, crease=60, far=Shape().tube([at(3.6, 0.27, 0.09, x=0.25), at(4.35, 0.06, 0.08, x=0.42), at(5.18, 0.74, 0.01, x=0.36)], sides=3, end='point').mirror())
bones.far.append(bones._solid(far, weathered, 0, 60))
bones.finish(__file__, 'machine', shade=dict(reach=0.9, darkest=0.5, under=0.22))
