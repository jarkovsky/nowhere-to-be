# Trees that turned to stone: logs of agate and jasper lying where the clay has washed from under them, cracked across
# into drums as if somebody had sawn them, bark-brown and furrowed
# outside, and in every break rings of ochre, rust and cream round a pale crystal heart. Traced from photographs.
#
#   long     a trunk of five drums, the last ones parted from it, 7.5 m
#   short    two drums, one stood on its end with its face to the sky
#   chips    a handful of splinters, to strew
#   far.long, far.short
#
#   Blender -b --factory-startup -P models/petrified.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Matrix, Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

BARK, FURROW, RUST = '#7a4f3d', '#583830', '#8c5439'
#: The rings of a break, from the bark in to the heart.
RINGS = [(1.0, '#7a4a35'), (0.9, '#c08a4c'), (0.74, '#a9553a'), (0.52, '#cf9360'), (0.3, '#dcc6a4'), (0.0, '#e6d8bd')]
SIDES = 14

start()
house = House()


def drum(at, way, long, r0, r1, salt, plain=False, roll=0.0):
    """A piece of trunk from `at` along `way`: furrowed bark, and a ringed face at each end that is not quite square to it."""
    at, way = Vector(at), Vector(way).normalized()
    side = way.cross(Vector((0, 1, 0)) if abs(way.y) < 0.9 else Vector((1, 0, 0))).normalized()
    up = side.cross(way)
    sides = 7 if plain else SIDES

    def ring(t, by, tilt=0.0):
        r = (r0 + (r1 - r0) * t) * by
        points = []
        for k in range(sides):
            turn = 2 * math.pi * k / sides + roll
            lump = 1 + (0.13 * (chance(k, 11.0, salt // 4) - 0.5) + (0.075 if k % 2 else -0.075)) * min(1, by * 1.2)
            flat = 0.93 if math.sin(turn) < 0 else 1.0
            points.append(at + way * (long * t + tilt * r * math.cos(turn)) + (side * math.cos(turn) + up * math.sin(turn) * flat) * r * lump)
        return points

    faces = []
    tilts = (0.12 * (chance(salt, 1) - 0.5), 0.12 * (chance(salt, 2) - 0.5))
    ends = [ring(0, 1.0, tilts[0]), ring(1, 1.0, tilts[1])]
    body = [ends[0]] + ([] if plain or long < 1.0 else [ring(0.5, 1.02)]) + [ends[1]]
    for one, two in zip(body, body[1:]):
        for k in range(sides):
            j = (k + 1) % sides
            tone = toned((BARK, FURROW, RUST)[int(chance(k, salt, 4.4) * 3)], 0.9 + 0.2 * chance(k, salt, 8))
            faces.append(([one[k], one[j], two[j], two[k]], tone))
    rings = RINGS if not plain else [RINGS[0], RINGS[3]]
    for t, first, tilt in ((0, ends[0], tilts[0]), (1, ends[1], tilts[1])):
        last = first
        for (_, tone), (by, _) in zip(rings, rings[1:]):
            if by == 0.0:
                break
            wide = by * (1 + 0.14 * (chance(by * 9, salt, t) - 0.5))
            shift = (side * (chance(salt, by, 3) - 0.5) + up * (chance(salt, by, 5) - 0.5)) * 0.16 * r0 * (1 - by)
            inner = [p + shift for p in ring(t, wide, tilt)]
            for k in range(sides):
                j = (k + 1) % sides
                # The colours run into each other in patches.
                shade = tone if chance(k // 2, by * 7, salt + t) > 0.24 else RINGS[1 + int(chance(k // 2, by * 3, salt) * 4)][1]
                faces.append(([last[k], last[j], inner[j], inner[k]], shade))
            last = inner
        faces.append((last, rings[-1][1] if not plain else RINGS[3][1]))
    house.solid(faces, 20)


LONG = [((-3.5, 0.40, 0.1), (1, 0.01, -0.03), 2.3, 0.56, 0.53), ((-1.14, 0.38, 0.03), (1, 0.0, -0.03), 1.25, 0.53, 0.51), ((0.17, 0.36, -0.02), (1, -0.02, 0.02), 1.7, 0.51, 0.48),
        ((2.1, 0.32, 0.2), (1, 0.02, 0.22), 0.8, 0.48, 0.46), ((3.35, 0.30, 0.75), (0.8, 0.03, 0.55), 0.62, 0.46, 0.44)]
SHORT = [((-0.55, -0.12, 0.1), (0.06, 1, 0.04), 0.74, 0.6, 0.57), ((0.45, 0.3, 0.55), (0.75, 0.05, -0.6), 1.5, 0.44, 0.41)]
for name, pieces in (('long', LONG), ('short', SHORT)):
    for k, piece in enumerate(pieces):
        drum(*piece, salt=k + (0 if name == 'long' else 20))
    node = house.node(name)
    for k, piece in enumerate(pieces):
        drum(*piece, salt=k, plain=True)
    far = house.node('far.' + name)
    bake_shade([node], reach=0.9, darkest=0.5)
    bake_shade([far], reach=0.9, darkest=0.6)

for k in range(9):
    x, z = (chance(k, 1) - 0.5) * 2.4, (chance(k, 2) - 0.5) * 2.0
    long, wide, turn = 0.14 + 0.22 * chance(k, 3), 0.06 + 0.07 * chance(k, 4), chance(k, 5) * math.pi
    spin = Matrix.Rotation(turn, 3, 'Y')
    tone = (RINGS[1][1], RINGS[2][1], RINGS[3][1], RINGS[4][1], BARK)[k % 5]
    a = [Vector((-long, -0.03, -wide)), Vector((long * 0.8, -0.03, -wide * 0.7)), Vector((long, -0.03, wide * 0.6)), Vector((-long * 0.7, -0.03, wide))]
    b = [Vector((-long * 0.8, wide, -wide * 0.4)), Vector((long * 0.6, wide * 1.3, -wide * 0.3)), Vector((long * 0.7, wide * 0.9, wide * 0.3)), Vector((-long * 0.5, wide * 1.2, wide * 0.5))]
    house.loft([[spin @ p + Vector((x, 0, z)) for p in ring] for ring in (a, b)], tone, None, toned(tone, 1.15))
chips = house.node('chips')
bake_shade([chips], reach=0.4, darkest=0.6)
export('prop', __file__)
