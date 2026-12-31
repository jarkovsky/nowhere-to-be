# A leopard asleep along the limb of a tree, its legs hanging down on both sides and its tail below them. The limb is not part of
# it: its top runs along at LIMB metres over the model's foot, which is where the lowest paw hangs.
#   Blender -b --factory-startup -P models/leopard.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy
from mathutils.bvhtree import BVHTree
from kit.forms import Shape, at
from kit.savanna.beast import mixed, noise, smooth
from kit.savanna.fourlegs import FourLegs

LIMB = 0.62
GOLD, SAND, CREAM, SPOT, PINK = '#b78746', '#cba671', '#e8dcc2', '#2a1c14', '#8a5a4c'

cat = FourLegs((-0.36, -0.85, -0.04), (0.36, 0.95, 1.1), fine=0.0125, reach=0.12, neck=[(0.4, 0.8), (0.58, 0.8), (0.86, 0.74)], tail=[(-0.62, 0.76), (-0.76, 0.5), (-0.76, 0.2)],
               fore=dict(hip=(0.12, 0.34, 0.72), knee=(0.17, 0.4, 0.46), top=0.72, low=0.56, bend=0.06, reach=0.1),
               hind=dict(hip=(0.13, -0.42, 0.74), knee=(0.2, -0.26, 0.5), top=0.7, low=0.54, bend=0.06, reach=0.1))
cat.tube('body', [at(-0.64, 0.77, 0.07, 0.08, 0.09), at(-0.54, 0.785, 0.14, 0.135, 0.14), at(-0.36, 0.79, 0.165, 0.145, 0.16), at(-0.1, 0.775, 0.16, 0.13, 0.155), at(0.14, 0.78, 0.16, 0.14, 0.155), at(0.32, 0.79, 0.15, 0.145, 0.155), at(0.44, 0.79, 0.11, 0.115, 0.125)], 0, way=(0, 1, 0))
cat.tube('head', [at(0.36, 0.79, 0.12, 0.12, 0.13), at(0.5, 0.78, 0.1, 0.095, 0.105), at(0.6, 0.765, 0.09, 0.08, 0.09)], 0.05, way=(0, 1, 0))
# The head lies on its chin: broad, round in the skull and full in the cheeks and lips.
cat.ball('head', (0, 0.665, 0.765), (0.112, 0.13, 0.1), 0.04)
cat.ball('head', (0.05, 0.69, 0.725), (0.062, 0.085, 0.07), 0.035, mirror=True)
cat.tube('head', [at(0.7, 0.745, 0.075, 0.068, 0.07), at(0.79, 0.722, 0.056, 0.05, 0.055), at(0.85, 0.708, 0.044, 0.034, 0.045)], 0.03, way=(0, 1, 0), end=('dome', 0.018))
cat.ball('head', (0.032, 0.82, 0.688), (0.037, 0.048, 0.035), 0.018, mirror=True)
cat.tube('fore', [at(0.32, 0.8, 0.07, 0.1, x=0.085), at(0.35, 0.68, 0.062, 0.085, x=0.13), at(0.385, 0.55, 0.048, 0.056, x=0.165), at(0.405, 0.43, 0.042, 0.046, x=0.17), at(0.42, 0.3, 0.035, 0.038, x=0.165), at(0.43, 0.2, 0.034, 0.036, x=0.163), at(0.445, 0.135, 0.044, 0.046, x=0.162), at(0.465, 0.09, 0.032, 0.03, x=0.162)], 0.04)
cat.tube('hind', [at(-0.44, 0.8, 0.09, 0.13, x=0.08), at(-0.4, 0.68, 0.075, 0.12, x=0.15), at(-0.31, 0.56, 0.056, 0.075, x=0.195), at(-0.26, 0.48, 0.046, 0.052, x=0.2), at(-0.34, 0.35, 0.034, 0.038, x=0.19), at(-0.39, 0.24, 0.032, 0.034, x=0.184), at(-0.375, 0.13, 0.033, 0.035, x=0.18), at(-0.35, 0.06, 0.042, 0.04, x=0.178), at(-0.33, 0.03, 0.03, 0.026, x=0.178)],
         0.04)


def coat(points, normals):
    x, y, z = points.T
    colour = mixed(GOLD, SAND, numpy.clip(0.4 + 0.5 * noise(points, 0.25), 0, 1))
    colour = mixed(colour, CREAM, 0.9 * numpy.maximum(smooth(-normals[:, 2], 0.25, 0.85) * (z > 0.5), 0.8 * (1 - smooth(z, 0.1, 0.42))))
    chin = smooth(y, 0.74, 0.78) * (1 - smooth(z, 0.715, 0.74)) * (z > 0.6)
    colour = mixed(colour, CREAM, 0.9 * chin)
    return colour


cat.skin(1420, coat, lambda p: 0.3 + 0.6 * smooth(p[:, 1], 0.55, 0.66) + 0.2 * (1 - smooth(p[:, 2], 0.5, 0.6)), far=420,
         far_colour=lambda p, n: mixed(coat(p, n), SPOT, 0.46 * (1 - (p[:, 1] > 0.76))))
# Its spots, set on the finished skin: rosettes of three or four dark blots on the back and the flanks, single ones elsewhere.
points, faces, *_ = cat.beast.pieces[0]
skin = BVHTree.FromPolygons(points.tolist(), faces.tolist())
chance = numpy.random.default_rng(7)
corners = points[faces]
area = numpy.linalg.norm(numpy.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0]), axis=1)
places = (corners[chance.choice(len(faces), 7000, p=area / area.sum())] * chance.dirichlet((1, 1, 1), 7000)[:, :, None]).sum(axis=1)


def blot(shape, middle, long, wide, way):
    """One dark spot with four sides that follows the skin, `long` along `way` and `wide` across."""
    out = numpy.array(skin.find_nearest(middle)[1])
    way = way - out * (way @ out)
    way /= numpy.linalg.norm(way)
    side = numpy.cross(out, way)
    ring = []
    for turn in numpy.radians((45, 135, 225, 315)) + chance.normal(0, 0.22, 4):
        spot, normal, *_ = skin.find_nearest(middle + way * numpy.cos(turn) * long + side * numpy.sin(turn) * wide)
        ring.append(spot + normal * 0.0015)
    spot, normal, *_ = skin.find_nearest(middle)
    base = len(shape.points)
    # Its middle stands clear of the ring's own plane, also where the skin is hollow.
    level = max(((p - spot).dot(normal) for p in ring))
    shape.points += [*ring, spot + normal * (max(level, 0) + 0.002)]
    shape.faces += [(base + k, base + (k + 1) % 4, base + 4) for k in range(4)] + [(base, base + 2, base + 1), (base, base + 3, base + 2)]
    shape.slots += [int(chance.integers(0, 2))] * 6


def crescent(shape, middle, ahead, side, first, wide, inner, outer):
    """A piece of a ring about `middle`, `wide` radians of it from `first` on, thickest halfway: part of a rosette."""
    base = len(shape.points)
    steps = 3
    for k in range(steps):
        turn = first + wide * k / (steps - 1)
        way = ahead * numpy.cos(turn) + side * numpy.sin(turn)
        full = 1 if k == 1 else 0.72
        for r in (inner + (outer - inner) * (1 - full) / 2, outer - (outer - inner) * (1 - full) / 2):
            spot, normal, *_ = skin.find_nearest(middle + way * r)
            shape.points.append(spot + normal * 0.003)
    # Under it is one point below the skin, which closes it.
    spot, normal, *_ = skin.find_nearest(middle + (ahead * numpy.cos(first + wide / 2) + side * numpy.sin(first + wide / 2)) * (inner + outer) / 2)
    shape.points.append(spot - normal * 0.006)
    top = [(base + 2 * k, base + 2 * k + 1, base + 2 * k + 3) for k in range(steps - 1)] + [(base + 2 * k, base + 2 * k + 3, base + 2 * k + 2) for k in range(steps - 1)]
    rim = [base, base + 1, base + 3, base + 5, base + 4, base + 2]
    faces = top + [(rim[(k + 1) % 6], rim[k], base + 6) for k in range(6)]
    a, b, c = (shape.points[i] for i in top[0])
    faces = faces if (b - a).cross(c - a).dot(normal) > 0 else [f[::-1] for f in faces]
    shape.faces += faces
    shape.slots += [int(chance.integers(0, 2))] * len(faces)


def far_apart(x, y, z):
    """How far apart the spots stand at a place, and whether they are rosettes there."""
    if y > 0.76 and z > 0.6 or z < 0.7 and abs(x) < 0.07 and z > 0.55:
        return 0, False
    if y > 0.42:
        return (0.04 if y > 0.6 else 0.056), False
    return (0.105, True) if z > 0.64 else (0.064, False)


spots, taken = Shape(), []
for place in places:
    apart, rose = far_apart(*place)
    if not apart or any(numpy.linalg.norm(place - other) < (apart + size) / 2 for other, size in taken):
        continue
    taken.append((place, apart))
    ahead = numpy.array((0.0, 1.0, 0.1)) if place[2] > 0.6 else numpy.array((0.0, 0.2, 1.0))
    if not rose:
        blot(spots, place, apart * 0.52, apart * 0.4, ahead)
        continue
    out = numpy.array(skin.find_nearest(place)[1])
    one = numpy.cross(out, ahead)
    one /= numpy.linalg.norm(one)
    two = numpy.cross(one, out)
    # A ring about as wide as a hand, broken in three places.
    first, size = chance.uniform(0, 6.3), chance.uniform(0.9, 1.08)
    for k in range(3):
        crescent(spots, place, two, one, first + 2 * numpy.pi * k / 3 + chance.normal(0, 0.12), chance.uniform(1.35, 1.75), 0.022 * size, 0.043 * size)
cat.set(spots, [SPOT, '#38251a'], cat._sway, crease=80)
# The eyes are shut: a dark line each.
lids = Shape()
line = [numpy.array(cat.on_skin((0, y, z), (0.75, 0.45, 0.5))) for y, z in ((0.725, 0.79), (0.745, 0.777), (0.768, 0.768))]
lids.tube([at(p[1], p[2], 0.0055, x=p[0]) for p in line], sides=4, start='cone', end='cone')
cat.set(lids.mirror(), SPOT, 'head')
cat.set(Shape().tube([at(0.858, 0.735, 0.022, 0.009), at(0.876, 0.725, 0.02, 0.01), at(0.88, 0.71, 0.007)], sides=6), PINK, 'head')
ears = Shape().ball((0.078, 0.605, 0.853), (0.034, 0.016, 0.036), sides=8, rings=4, slot=0).ball((0.079, 0.618, 0.852), (0.023, 0.009, 0.024), sides=7, rings=3, slot=1).mirror()
cat.set(ears, [SPOT, CREAM], 'head', far=True)
tail = Shape().tube([at(-0.58, 0.78, 0.045), at(-0.69, 0.71, 0.034), at(-0.75, 0.56, 0.029), at(-0.77, 0.38, 0.026), at(-0.75, 0.22, 0.026), at(-0.69, 0.13, 0.026), at(-0.63, 0.13, 0.018)], sides=7, sub=3, start='cone', end='dome',
                     slot=lambda u, angle, p: 1 if (u * 3) % 1 > 0.62 or u > 5.4 else 0)
cat.set(tail, [GOLD, SPOT], 'trail', far=Shape().tube([at(-0.58, 0.78, 0.04), at(-0.75, 0.56, 0.03), at(-0.75, 0.22, 0.03), at(-0.63, 0.13, 0.02)], sides=3))
cat.finish(__file__)
