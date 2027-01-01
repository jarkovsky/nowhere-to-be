# The climbers' rack: a round pole lying in the forks of two pairs of crossed ones, lashed with cord, and on it three
# ropes in hanging coils, each wound round itself at the neck, with a sling of iron rings beside them and a chest below.
#
# The coils are as climbers hang their ropes, turns an arm's spread long: a coil hangs 0.75 m and is
# pulled narrow at its neck by three turns of its own end. The rack is as a camp's drying rack is lashed.
#
#   rack   all of it; far is the same from far off
# The pole runs along X, Y up, and the side one comes to is +Z (see kit/house).
#
# Blender -b --factory-startup -P models/roperack.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node  # noqa: E402
from kit.house import House, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

WOOD, END, CORD, IRON, CHEST = '#8a6a48', '#c9a676', '#d8ccae', '#9ba1a2', '#5d7a4f'
BAR = 1.52
COILS = ((-0.4, '#c94a33'), (-0.05, '#3f78a6'), (0.28, '#d3ad42'))

start()
house = House()


def pole(a, b, r, colour=WOOD, sides=7):
    """A round pole a little crooked, thinner towards its second end."""
    a, b = Vector(a), Vector(b)
    middle = (a + b) / 2 + Vector((0.012, 0, 0.012))
    house.pipe([a, middle, b], r, colour, sides=sides)


for x in (-0.68, 0.68):
    pole((x - 0.03, -0.25, 0.46), (x - 0.03, 1.74, -0.1), 0.036, toned(WOOD, 1.03))
    pole((x + 0.045, -0.25, -0.46), (x + 0.045, 1.74, 0.1), 0.034, toned(WOOD, 0.92))
    # The lashing: turns of cord over the crossing, one over another.
    for k in range(4):
        house.pipe([(x - 0.075, BAR - 0.085 + k * 0.022, 0.062 - 0.01 * k), (x + 0.09, BAR - 0.075 + k * 0.022, 0.06 - 0.008 * k)], 0.011, CORD, sides=5)
        house.pipe([(x - 0.075, BAR - 0.08 + k * 0.022, -0.052 + 0.006 * k), (x + 0.09, BAR - 0.09 + k * 0.022, -0.058 + 0.01 * k)], 0.011, CORD, sides=5)
pole((-0.95, BAR + 0.03, 0), (0.95, BAR + 0.018, 0), 0.034, toned(WOOD, 1.1))


def coil(x, colour, turns=5):
    """A rope's coil: its turns hang side by side from the neck and spread towards their foot."""
    for k in range(turns):
        u = (k - (turns - 1) / 2) / turns
        long, half = 0.37 - 0.03 * abs(u) + 0.018 * (k % 2), 0.115 - 0.02 * (k % 3) / 2
        points, count = [], 10
        for n in range(count):
            a = 2 * math.pi * n / count
            drop = (1 - math.cos(a)) / 2
            pinch = 0.25 + 0.75 * min(1, max(0, (drop - 0.12) / 0.5))
            points.append(Vector((x + u * (0.06 + 0.15 * drop), BAR + 0.035 - drop * long * 2, math.sin(a) * half * pinch * 1.25)))
        rings, sides = [], 5
        for n in range(count):
            way = (points[(n + 1) % count] - points[n - 1]).normalized()
            side = Vector((1, 0, 0))
            rise = way.cross(side).normalized()
            rings.append([points[n] + (side * math.cos(2 * math.pi * s / sides) + rise * math.sin(2 * math.pi * s / sides)) * 0.0135 for s in range(sides)])
        faces = []
        for one, two in zip(rings, rings[1:] + rings[:1]):
            for i in range(sides):
                j = (i + 1) % sides
                faces.append(([one[i], one[j], two[j], two[i]], toned(colour, 0.94 + 0.05 * (k % 3))))
        house.solid(faces, 80)
    # The neck: three turns round all of them, and the end that hangs down.
    for n in range(3):
        y = BAR - 0.13 - n * 0.026
        house.lathe((x, y, 0), [(0.05, -0.013), (0.062, 0), (0.05, 0.013)], toned(colour, 1.06 - 0.05 * n), sides=8, crease=80)
    house.pipe([(x + 0.05, BAR - 0.18, 0.03), (x + 0.075, BAR - 0.36, 0.05), (x + 0.06, BAR - 0.52, 0.045)], 0.013, colour, sides=5, crease=80)


for x, colour in COILS:
    coil(x, colour)
# A sling with iron rings on it, over the pole's other end.
house.pipe([(0.55, BAR - 0.02, 0.04), (0.55, BAR + 0.07, 0), (0.55, BAR - 0.02, -0.04), (0.552, BAR - 0.3, -0.02), (0.55, BAR - 0.34, 0.0), (0.548, BAR - 0.3, 0.02)], 0.008, '#a8483a', sides=4)
for k in range(4):
    y = BAR - 0.3 - 0.012 * k
    ring = [(0.55 + 0.03 * (k - 1.5) + 0.01 * math.sin(a), y - 0.055 + 0.055 * math.cos(a), 0.032 * math.sin(a)) for a in (0, 1.25, 2.5, 3.77, 5.0)]
    house.pipe(ring + [ring[0]], 0.0065, IRON, sides=4)
# The chest the rest of it is kept in, with its lid, two battens and a rope handle at each end.
house.box((-0.42, 0.0, -0.17), (0.2, 0.27, 0.17), CHEST)
house.box((-0.44, 0.272, -0.19), (0.22, 0.32, 0.19), toned(CHEST, 0.82), bevel=0.012)
for x in (-0.3, 0.08):
    house.box((x - 0.03, 0.01, -0.183), (x + 0.03, 0.262, 0.183), toned(CHEST, 0.9))
for side, x in ((-1, -0.42), (1, 0.2)):
    house.pipe([(x, 0.18, -0.07), (x + side * 0.03, 0.14, 0), (x, 0.18, 0.07)], 0.01, CORD, sides=4)
rack = house.node('rack')
bake_shade([rack], reach=0.4, darkest=0.5)

# From far off: the poles, the coils as flat slabs and the chest.
for x in (-0.68, 0.68):
    for z in (-1, 1):
        house.pipe([(x, -0.25, z * 0.46), (x, 1.74, -z * 0.1)], 0.04, WOOD, sides=3)
house.pipe([(-0.95, BAR + 0.03, 0), (0.95, BAR + 0.018, 0)], 0.038, WOOD, sides=3)
for x, colour in COILS:
    house.loft([[Vector((x + sx * w, y, sz * d)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                for y, w, d in ((BAR - 0.72, 0.07, 0.05), (BAR - 0.5, 0.09, 0.14), (BAR - 0.16, 0.05, 0.06), (BAR + 0.04, 0.03, 0.045))], colour)
house.box((-0.43, 0.0, -0.18), (0.21, 0.32, 0.18), CHEST, top=toned(CHEST, 0.82))
far = far_node(house, 'far')
bake_shade([far], reach=0.4, darkest=0.8)
export('prop', __file__)
