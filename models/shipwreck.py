# What a beach leaves of a wooden ship: the stem standing up aslant out of the sand and two rows of the stumps of her
# frames, worn to points and green with weed, 20 m from end to end.
#
# Traced from the wreck of the barque Helvetia (1887) on Rhossili beach, Wales, in four photographs on Wikimedia Commons
# taken at low water, with the people walking by as the measure. Taken from them:
#   - the stem raking forward at 35 degrees from upright, of several timbers bolted together, each broken off at its own
#     height, with deep grooves along the grain, the stubs of plank ends at its foot, and iron bolts standing out of it
#   - the frames in two rows, most of them knee high and a few as tall as a man, each leaning its own way and out from
#     the middle, in close pairs, worn thinner upwards to a slanting point
#   - one side of the bow where they stand close and lean all the same way, like the teeth of a comb
#   - weed on all of it but the tips: bright on what is turned up, nearly black at the sand
# The low run of planks on one side, the keelson along the middle and the loose timbers are as wrecks of the same build
# show them; they tell which way she lies.
#
#   timbers   all of it; far is the same from far off
# The middle of her is at 0 and her bow is to +Z, Y up; the sand is at 0, and she goes 0.5 m down into it (see kit/house).
#
# Blender -b --factory-startup -P models/shipwreck.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

WET, DARK, WOOD, PALE, WEED, MOSS, RUST = '#62563f', '#7d6c53', '#9a866a', '#b5a487', '#66733f', '#87914e', '#7a4630'
HALF, BEAM, DEEP = 9.4, 2.45, 0.5

start()
ship = House()


def timber(path, wide, high, salt, sides=7, green=0.55, jag=0.16, across=(1, 0, 0), plain=False):
    """A squared timber the sea has worn, through the points `path`: `wide` along `across` and `high` the other way, each
    a list of its size at every point; grooved along its grain and broken off in splinters up to `jag` long."""
    path = [Vector(p) for p in path]
    rings = []
    for k, at in enumerate(path):
        way = (path[min(k + 1, len(path) - 1)] - path[max(k - 1, 0)]).normalized()
        u = Vector(across)
        u = (u - way * u.dot(way)).normalized()
        v = way.cross(u)
        ring = []
        for i in range(sides):
            a = 2 * math.pi * (i + 0.5) / sides
            c, s = math.cos(a), math.sin(a)
            square = (abs(c) ** 4 + abs(s) ** 4) ** -0.25
            worn = 1 if plain else (0.84 if i % 2 else 1.04) + 0.16 * (chance(i, salt) - 0.5) + 0.12 * (chance(i, k, salt) - 0.5)
            p = at + (u * (c * wide[k]) + v * (s * high[k])) * (0.5 * square * worn)
            if k == len(path) - 1 and not plain:
                p += way * (jag * (chance(i, salt, 7) - 0.45))
            ring.append(p)
        rings.append(ring)
    faces = [(list(reversed(rings[0])), WET)]
    top = path[-1].y
    for k, (low, upper) in enumerate(zip(rings, rings[1:])):
        for i in range(sides):
            j = (i + 1) % sides
            quad = [low[i], low[j], upper[j], upper[i]]
            out = (quad[1] - quad[0]).cross(quad[3] - quad[0]).normalized()
            y = sum(p.y for p in quad) / 4
            tone = (DARK, WOOD, DARK, PALE)[int(chance(i, salt, 2) * 4)]
            if y < 0.16:
                tone = WET
            elif chance(i, k, salt, 5) < green + 0.35 * out.y and y < max(0.5, top * 0.86):
                tone = MOSS if out.y > 0.05 else WEED
            faces.append((quad, tone))
    tip = sum(rings[-1], Vector()) / sides
    if plain:
        faces.append((rings[-1], WOOD))
    else:
        tip -= (path[-1] - path[-2]).normalized() * jag * 0.35
        for i in range(sides):
            faces.append(([rings[-1][i], rings[-1][(i + 1) % sides], tip], PALE if i % 2 else WOOD))
    ship.solid(faces, 32)


def half(z):
    return BEAM * math.sqrt(max(0.06, 1 - (abs(z) / (HALF + 0.3)) ** 2.6))


#: The frames: how far along, how high over the sand, how far aslant along her, for the two sides. The bow's comb is last.
PORT = [(-8.1, 0.35, -0.1), (-6.9, 0.75, 0.1), (-6.55, 0.4, 0.0), (-5.2, 1.75, -0.05), (-4.85, 0.9, 0.12), (-3.3, 0.5, 0.05), (-1.9, 1.25, 0.1), (-1.55, 1.0, -0.08), (-1.2, 0.5, 0.1), (0.3, 0.6, 0.0), (0.65, 0.95, 0.06)]
STAR = [(-7.6, 0.5, 0.12), (-6.1, 0.3, 0.0), (-4.5, 0.65, -0.1), (-4.15, 1.0, 0.05), (-2.6, 1.9, 0.08), (-1.0, 0.45, 0.0), (0.4, 0.7, -0.05), (0.75, 0.4, 0.1), (2.4, 1.35, 0.06), (2.75, 0.8, -0.06), (4.3, 0.55, 0.05), (5.6, 1.05, 0.1), (5.95, 0.6, 0.0), (7.1, 0.45, 0.1)]
COMB = [(1.9 + 0.78 * k, 0.72 + 0.34 * math.sin(k * 0.9 + 0.4), 0.34) for k in range(8)]


def frames(far=False):
    for side, row in ((-1, PORT + COMB), (1, STAR)):
        for n, (z, high, slant) in enumerate(row):
            salt = n * 1.7 + side * 11
            x, out = side * half(z), side * (0.2 + 0.16 * chance(salt, 3))
            foot, tip = Vector((x - out * DEEP, -DEEP, z - slant * DEEP)), Vector((x + out * high, high, z + slant * high))
            thick = 0.26 + 0.08 * chance(salt, 4)
            if far:
                timber([foot, foot.lerp(tip, 0.5 if high > 0.6 else 0.62), tip], [thick, thick * 0.97, thick * 0.45], [thick * 1.1, thick, thick * 0.55], salt, sides=4, plain=True)
            else:
                mid = foot.lerp(tip, 0.72) + Vector((0.05 * (chance(salt, 5) - 0.5), 0, 0.07 * (chance(salt, 6) - 0.5)))
                timber([foot, foot.lerp(tip, 0.5 if high > 0.6 else 0.62), mid.lerp(tip, 0.2), tip], [thick, thick * 0.97, thick * 0.8, thick * 0.36], [thick * 1.1, thick, thick * 0.86, thick * 0.5], salt, sides=6, jag=0.1 + 0.08 * high)


def stem_at(t, fore=0.0, aside=0.0):
    """A point of the stem, `t` metres along it from the sand, `fore` of its middle line."""
    rake = math.radians(35)
    return Vector((aside, t * math.cos(rake) - fore * math.sin(rake), 8.45 + t * math.sin(rake) + fore * math.cos(rake)))


def stem(far=False):
    if far:
        for fore, reach, wide, high, salt in ((0.0, 3.7, 0.5, 0.52, 1), (0.34, 3.0, 0.42, 0.38, 2), (-0.4, 2.3, 0.54, 0.48, 3), (-0.76, 1.1, 0.44, 0.44, 4)):
            timber([stem_at(t, fore) for t in (-0.7, reach * 0.12, reach)], [wide * 1.35, wide * 1.3, wide * 0.9], [high * 1.1, high * 1.06, high * 0.85], salt, sides=4, plain=True, green=0.72)
        return
    for fore, aside, reach, wide, high, salt in ((0.0, 0.02, 3.72, 0.5, 0.5, 1), (0.34, -0.03, 3.0, 0.42, 0.36, 2), (-0.4, 0.0, 2.3, 0.54, 0.46, 3), (-0.76, 0.03, 1.1, 0.44, 0.42, 4)):
        steps = [-0.7] + [reach * t for t in (0.12, 0.34, 0.56, 0.78, 1)]
        points = [stem_at(t, fore + 0.05 * (chance(salt, k) - 0.5), aside + 0.05 * (chance(salt, k, 2) - 0.5)) for k, t in enumerate(steps)]
        timber(points, [wide * s for s in (1.1, 1.08, 1, 0.97, 0.9, 0.66)], [high * s for s in (1.1, 1.06, 1, 0.95, 0.9, 0.7)], salt, sides=9, green=0.72, jag=0.42)
    # The ends of her planks, still let into it on both sides.
    for k, (t, side, long) in enumerate(((0.35, -1, 0.75), (0.72, -1, 0.5), (0.4, 1, 0.55), (0.8, 1, 0.8), (1.18, 1, 0.4))):
        at = stem_at(t, -0.3, side * 0.18)
        timber([at, at + Vector((side * 0.13, 0.0, -long * 0.6)), at + Vector((side * 0.3, -0.04, -long))], [0.09, 0.08, 0.06], [0.26, 0.24, 0.14], 20 + k, sides=6, across=(1, 0, 0.3), jag=0.15)
    for t, fore, side in ((0.9, 0.1, 1), (1.6, -0.1, -1), (2.1, 0.2, 1), (2.75, 0.05, -1), (3.2, 0.1, 1)):
        at = stem_at(t, fore)
        ship.pipe([at, at + Vector((side * 0.34, 0.03, 0))], 0.02, RUST, sides=5)


def keelson(far=False):
    """What shows of the timber along her middle, and the stump of the post at her stern."""
    if far:
        timber([(0, 0.0, -2.4), (0, 0.12, 7.9)], [0.36, 0.36], [0.3, 0.36], 31, sides=4, plain=True, green=0.2)
        timber([(0, -0.5, -9.1), (0, 0.95, -9.5)], [0.34, 0.24], [0.4, 0.24], 32, sides=4, plain=True)
        return
    timber([(0.03, -0.12, -2.6), (-0.02, 0.02, 0.4), (0.03, 0.06, 3.2), (0.0, 0.1, 5.8), (0, 0.08, 8.2)], [0.3, 0.36, 0.38, 0.36, 0.36], [0.24, 0.3, 0.34, 0.34, 0.34], 31, sides=8, green=0.35)
    timber([(0, -0.5, -9.1), (0.02, 0.2, -9.28), (0, 0.62, -9.4), (0.03, 1.02, -9.5)], [0.36, 0.34, 0.3, 0.2], [0.42, 0.4, 0.34, 0.22], 32, sides=8, jag=0.3)
    for k in range(7):
        z = 0.5 + 1.05 * k
        ship.pipe([(0.06, 0.1, z), (0.08 + 0.04 * chance(k), 0.34 + 0.12 * chance(k, 2), z + 0.03)], 0.02, RUST, sides=5)
    # Floors across her, just out of the sand.
    for k, (z, x0, x1) in enumerate(((1.6, -1.5, 1.3), (3.4, -1.7, 0.9), (5.2, -1.3, 1.5))):
        timber([(x0, -0.1, z), (0.1, 0.0, z + 0.04), (x1, -0.08, z - 0.03)], [0.26, 0.28, 0.24], [0.2, 0.22, 0.2], 40 + k, sides=6, across=(0, 0, 1), green=0.3)


def planks(far=False):
    """Two strakes that have held outside the comb of the bow, and timbers lying loose."""
    for n, (y, z0, z1) in enumerate(((0.1, 2.0, 7.6), (0.4, 2.9, 6.4))):
        count = 2 if far else 5
        points = []
        for k in range(count):
            z = z0 + (z1 - z0) * k / (count - 1)
            points.append((-half(z) - 0.2 - 0.27 * y, y, z))
        timber(points, [0.09] * count, [0.3] * (count - 1) + [0.22], 50 + n, sides=4 if far else 6, plain=far, green=0.5, jag=0.4, across=(1, 0.27, 0))
    for n, (a, b) in enumerate((((0.7, 0.05, -5.6), (1.5, 0.08, -2.9)), ((-1.35, 0.04, -4.1), (-0.6, 0.06, -6.6)))):
        a, b = Vector(a), Vector(b)
        timber([a, b] if far else [a, a.lerp(b, 0.5) + Vector((0.05, 0.03, 0)), b], [0.27] * (2 if far else 3), [0.2] * (2 if far else 3), 60 + n, sides=4 if far else 6, plain=far, green=0.15, jag=0.3)


def whole(far=False):
    stem(far)
    frames(far)
    keelson(far)
    planks(far)


whole()
near = [ship.node('timbers')]
bake_shade(near, reach=0.8, darkest=0.5)
whole(True)
far = [far_node(ship, 'far')]
bake_shade(far, reach=0.8, darkest=0.6)
export('landmark', __file__)
