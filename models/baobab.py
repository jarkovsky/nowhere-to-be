# The hollow baobab the way goes through: 23 m high, its swollen trunk 14 m across and 10 m deep, split open along the way: 4.9 m
# wide and 5.2 m high, with a crack that runs on up it, and bare crooked limbs, traced from an old one in the dry season.
#   Blender -b --factory-startup -P models/baobab.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy
from mathutils import Vector
from kit.forms import Shape, at
from kit.savanna.beast import Beast, mixed, noise, smooth
from kit.savanna.sculpt import Sculpt

PALE, BARK, RUST, DEEP, TWIG = '#c4a684', '#a08263', '#9a6a45', '#4b392c', '#7b6148'
chance = numpy.random.default_rng(23)
tree = Beast({'body': (None, (0, 0, 0))}, [])
wood = Sculpt((-16, -16, -0.8), (16, 16, 24.5), fine=0.17, reach=1.8)

# The trunk: one swollen barrel, broadest at the height of a man's reach twice over, folded all round like cloth gathered
# at a neck, with roots that run out from it over the ground.
wood.add('trunk', Shape().tube([at(y, z, wide, deep, x=x) for x, y, z, wide, deep in (
    (0, 0, -0.8, 6.9, 5.2), (0, 0, 0.6, 6.5, 4.9), (0.1, 0, 2.6, 6.7, 5.0), (0.15, 0, 5.0, 6.6, 4.9), (0.1, 0, 7.4, 5.8, 4.5), (0, 0, 9.4, 4.7, 4.0), (0, 0, 11.2, 3.6, 3.4), (0, 0, 13.0, 2.2, 2.2))], sides=40, sub=5), 0)
for turn, thick, high in ((4, 1.7, 10.5), (31, 1.1, 8), (57, 1.45, 11.5), (118, 1.5, 11), (146, 1.2, 9), (174, 1.75, 11.5), (207, 1.25, 8.5), (236, 1.5, 11.5), (301, 1.45, 10.5), (329, 1.15, 8.5)):
    t = numpy.radians(turn)
    c, s = numpy.cos(t), numpy.sin(t)
    # How far out it lies, as a share of the barrel's own reach there.
    line = [(1.2, -0.7, 0.8), (1.0, 0.7, 0.8), (0.88, 3.0, 1.0), (0.87, 5.5, 1.0), (0.8, high * 0.78, 0.9), (0.55, high, 0.7), (0.36, high + 1.6, 0.35)]
    wood.add('trunk', Shape().tube([at(s * 5.0 * r, z, thick * w, x=c * 6.6 * r) for r, z, w in line], sides=20, sub=5), 0.3)
for turn, long in ((14, 9.6), (44, 8.4), (133, 8.2), (166, 9.8), (192, 9.0), (228, 8.0), (312, 8.2), (347, 9.2)):
    t = numpy.radians(turn)
    c, s = numpy.cos(t), numpy.sin(t)
    wood.add('trunk', Shape().tube([at(s * r * 0.85, z, wide, x=c * r) for r, z, wide in ((5.0, 1.2, 1.0), (6.6, 0.25, 0.75), (long, -0.45, 0.4))], sides=14, sub=4, side=(0.2, 0.1, 1)), 0.6)
# Folds: deep creases that run up it, none of them straight.
for turn, low, high, deep in ((17, 0.5, 8.5, 0.34), (44, 0, 6.5, 0.3), (71, 6, 11, 0.3), (109, 5.5, 11.5, 0.32), (132, 0.4, 7.5, 0.36), (160, 1.5, 9.5, 0.3), (190, 0, 7.8, 0.34), (221, 0.8, 9, 0.32), (250, 6.5, 11, 0.3), (289, 6, 11, 0.3), (315, 0.2, 8.6, 0.36), (342, 1.2, 9.8, 0.3)):
    line = []
    for k in range(5):
        z = low + (high - low) * k / 4
        t = numpy.radians(turn + chance.uniform(-3.5, 3.5))
        reach = numpy.interp(z, (0, 3, 6, 9, 11.5), (1.02, 1.03, 1.02, 0.86, 0.66))
        line.append(at(numpy.sin(t) * 5.2 * reach, z, deep * (0.5 if k in (0, 4) else 1), deep * 1.5 * (0.5 if k in (0, 4) else 1), x=numpy.cos(t) * 7.0 * reach))
    wood.cut(Shape().tube(line, sides=10, sub=5), 0.35)

# The limbs, as (the way it goes, [(how far out, how high, how thick)]): out, down a little, and up again at the elbow.
LIMBS = [
    (-12, [(2.5, 10.0, 1.25), (5.2, 11.0, 1.0), (7.6, 10.6, 0.78), (9.4, 8.7, 0.6), (11.4, 7.2, 0.42), (14.2, 7.9, 0.2)]),
    (24, [(2.4, 11.3, 1.1), (5.0, 12.6, 0.85), (8.2, 13.4, 0.6), (11.6, 12.8, 0.38), (14.4, 11.6, 0.18)]),
    (-48, [(2.0, 12.0, 1.1), (4.2, 14.2, 0.85), (7.4, 15.2, 0.62), (9.2, 16.8, 0.45), (8.2, 18.6, 0.22)]),
    (150, [(1.4, 12.0, 1.35), (2.4, 15.5, 1.05), (4.4, 18.0, 0.78), (6.6, 18.7, 0.5), (8.4, 20.2, 0.2)]),
    (205, [(1.2, 12.5, 1.1), (2.2, 16.5, 0.8), (2.7, 19.8, 0.55), (1.4, 22.2, 0.24)]),
    (172, [(2.6, 11.2, 1.15), (4.8, 14.0, 0.85), (8.0, 14.6, 0.55), (10.6, 13.4, 0.25)]),
    (196, [(2.8, 9.0, 1.2), (6.0, 10.6, 0.85), (9.4, 9.6, 0.6), (12.4, 11.6, 0.35), (14.4, 11.0, 0.15)]),
    (80, [(1.8, 11.8, 1.1), (3.8, 14.6, 0.8), (6.4, 15.0, 0.58), (8.4, 17.0, 0.35), (10.4, 17.0, 0.15)]),
    (108, [(2.6, 10.2, 1.05), (5.6, 11.8, 0.78), (9.0, 11.0, 0.5), (12.0, 12.4, 0.22)]),
    (55, [(0.8, 12.6, 1.0), (1.8, 16.2, 0.75), (3.6, 18.6, 0.52), (3.0, 21.0, 0.22)]),
    (262, [(2.2, 11.4, 1.15), (4.4, 13.8, 0.85), (7.6, 13.8, 0.6), (9.4, 15.8, 0.38), (11.6, 15.6, 0.15)]),
    (292, [(2.8, 9.8, 1.0), (5.8, 11.4, 0.75), (9.2, 10.4, 0.5), (12.2, 11.4, 0.2)]),
    (330, [(0.8, 12.6, 1.0), (2.6, 16.4, 0.72), (5.2, 18.2, 0.48), (5.8, 20.4, 0.2)]),
    (236, [(3.6, 5.4, 0.7), (6.2, 5.0, 0.5), (8.4, 6.8, 0.2)]),
]


def spots(turn, line, wander):
    """The places of a limb, in the round, its way wandering a little to the sides."""
    out = []
    for k, (r, z, thick) in enumerate(line):
        t = numpy.radians(turn + (wander[k] if k else 0))
        out.append((numpy.array((numpy.cos(t) * r, numpy.sin(t) * r, z)), thick))
    return out


limbs = [spots(turn, line, chance.uniform(-9, 9, len(line))) for turn, line in LIMBS]
for limb in limbs:
    wood.add('limb', Shape().tube([at(p[1], p[2], thick, x=p[0]) for p, thick in limb], sides=14, sub=5, side=(0.3, 0.1, 1)), 0.7)

# The split it stands open in, along the way the track goes: as wide as a car needs below, leaning together above, uneven as
# a thing that rotted out, and running up as a crack between two folds. A chimney lets the light in.
wood.cut(Shape().tube([at(-8.5, 2.0, 2.9, 3.4, 2.9, x=0.15, n=2.6), at(-4.6, 2.0, 2.6, 3.35, 2.9, x=-0.05, n=2.5), at(-1, 2.1, 3.1, 3.9, 2.9, x=0.2, n=2.3), at(2, 2.1, 2.85, 3.6, 2.9, x=0.05, n=2.4), at(4.6, 2.0, 2.55, 3.3, 2.9, x=-0.1, n=2.5),
                       at(8.5, 2.0, 2.9, 3.4, 2.9, x=-0.2, n=2.6)], sides=28, sub=4, way=(0, 1, 0), start='flat', end='flat'), 0.45)
wood.cut(Shape().tube([at(y, 0.8, 2.35, 1.4, 2.0, n=7) for y in (-9, 0, 9)], sides=28, way=(0, 1, 0), start='flat', end='flat'), 0.3)
for y, lean in ((-4.6, -0.55), (4.6, 0.6)):
    wood.cut(Shape().tube([at(y * 1.05, 4.2, 1.7, 2.2, x=-0.1 * lean), at(y, 5.8, 1.05, 2.0, x=0.45 * lean), at(y * 0.97, 7.2, 0.5, 1.5, x=1.1 * lean), at(y * 0.9, 9.0, 0.2, 0.9, x=1.3 * lean)], sides=14, sub=4), 0.5)
wood.cut(Shape().tube([at(0.3, 4.5, 1.5, x=0.4), at(0.5, 8.0, 1.0, x=0.5), at(0.2, 11.0, 0.95, x=0.2), at(-0.2, 15, 1.2, x=-0.3)], sides=16, sub=3), 0.5)


def bark(points, normals):
    x, y, z = points.T
    # Long streaks up the trunk: noise that changes fast round it and slowly along it.
    grain = noise(points * (1, 1, 0.16), 0.7) * 0.6 + noise(points * (1, 1, 0.3), 1.9, seed=3) * 0.6
    out = numpy.hypot(x, y)
    colour = mixed(PALE, BARK, numpy.clip(0.45 + 0.7 * grain, 0, 1))
    colour = mixed(colour, RUST, 0.55 * smooth(z + 1.5 * noise(points, 2.5, seed=6), 9.0, 15.0))
    colour = mixed(colour, TWIG, 0.6 * smooth(out, 8, 14))
    colour = mixed(colour, '#6e5a48', 0.6 * (1 - smooth(z + 0.6 * grain, 0.0, 1.2)))
    within = (numpy.abs(x) < 3.2) & (numpy.abs(y) < 5.8) & (z < 7) & ((normals[:, 0] * x < 0) | (normals[:, 2] < -0.3)) & (numpy.abs(normals[:, 1]) < 0.85)
    return mixed(colour, DEEP, 0.72 * within * (1 - smooth(numpy.abs(y) + 0.5 * grain, 3.4, 5.4)))


tree.skin(wood, 3500, bark, None, lambda p: 0.4 + 0.3 * smooth(p[:, 2], 9.5, 12) + 0.2 * (numpy.abs(p[:, 0]) < 3.2) * (p[:, 2] < 9), far=760, twin=False)

# Boughs from the limbs and twigs from the boughs, every one crooked and turning up at its end.
boughs, twigs, coarse = Shape(), Shape(), Shape()


def wand(shape, places, sides):
    """A thin branch through (place, thick) to a point."""
    base = len(shape.points)
    for (spot, thick), (after, _) in zip(places[:-1], places[1:]):
        way = (after - spot) / numpy.linalg.norm(after - spot)
        side = numpy.cross(way, (0.31, 0.22, 0.93))
        side /= numpy.linalg.norm(side)
        for k in range(sides):
            turn = 2 * numpy.pi * k / sides
            shape.points.append(Vector(spot + thick * (side * numpy.cos(turn) + numpy.cross(way, side) * numpy.sin(turn))))
    shape.points.append(Vector(places[-1][0]))
    rings = len(places) - 1
    for r in range(rings):
        for k in range(sides):
            a, b = base + r * sides + k, base + r * sides + (k + 1) % sides
            shape.faces += [(a, b, base + rings * sides)] if r == rings - 1 else [(a, b, b + sides), (a, b + sides, a + sides)]
    shape.faces += [(base, base + k + 1, base + k) for k in range(1, sides - 1)]
    shape.slots += [0] * (len(shape.faces) - len(shape.slots))


def branch(root, way, long, thick, depth, sparse):
    way = way / numpy.linalg.norm(way)
    bend = root + way * long * 0.5 + chance.normal(0, 0.12, 3) * long
    tip = root + way * long * 0.92 + chance.normal(0, 0.1, 3) * long + numpy.array((0, 0, 0.18 * long))
    if depth:
        wand(boughs, [(root, thick), (bend, thick * 0.68), (tip, 0)], 4 if depth == 2 else 3)
    else:
        wand(twigs, [(root, thick), (tip, 0)], 3)
    if sparse:
        wand(coarse, [(root, thick * 1.6), (tip, 0)], 3)
    if not depth:
        return
    for k in range(3 if depth == 2 else 4):
        share = (0.45, 0.72, 0.97, 0.85)[k]
        spot = root + (bend - root) * min(1, share * 2) if share < 0.5 else bend + (tip - bend) * (share * 2 - 1)
        turn = chance.normal(0, 0.75, 3) + numpy.array((0, 0, 0.2))
        branch(spot, way + turn, long * chance.uniform(0.5, 0.72), thick * 0.5, depth - 1, False)


for limb in limbs:
    for k in range(len(limb) - 2, len(limb)):
        for turn in range(2 if k < len(limb) - 1 else 3):
            here, thick = limb[k]
            before = limb[k - 1][0]
            way = (here - before) / numpy.linalg.norm(here - before)
            back = chance.uniform(0.1, 0.6) if k < len(limb) - 1 else 0.05 * turn
            # A bough leaves its limb from under the bark, wherever the limb has bent to.
            root = here + (before - here) * back
            for _ in range(5):
                root = root - wood.slope(root[None])[0] * (float(wood._at(wood.field, root[None])[0]) + 0.06)
            branch(root, way * 0.8 + chance.normal(0, 0.6, 3) + numpy.array((0, 0, 0.35)), chance.uniform(2.0, 3.2), max(0.09, thick * 0.4), 2, turn < 2)


# Far off, each limb goes on to its end as a rod: the skin is too coarse there to have it.
for limb in limbs:
    wand(coarse, [(limb[-3][0], limb[-3][1] * 0.8), (limb[-2][0], limb[-2][1]), (limb[-1][0] * 1.4 - limb[-2][0] * 0.4, 0)], 3)


def twig_colour(points, slots):
    return mixed(RUST, TWIG, numpy.clip(0.5 + 0.5 * noise(points, 1.5), 0, 1))


tree.set(boughs, twig_colour, 0, crease=180)
tree.set(twigs, twig_colour, 0, crease=180)
tree.far.append(tree._solid(coarse, twig_colour, 0, 180))
tree.finish(__file__, 'machine', shade=dict(reach=5.0, darkest=0.45, under=0.25))
