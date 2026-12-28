# The old hay barn on the flat by the way to the mines in the mountains: round logs notched over one another at the
# corners, silvered by the weather, on a foot of field stones; braced double doors, a hatch in each boarded gable, and
# snow lying deep on its roof and drifted to its windows; a hay sledge stands on end against its east wall.
#
# Its places are those of barn() in src/world/landmarks/wayside.js, about its middle, its doors in front (see kit/house). It is
# longer than one mesh may be, so it is two nodes, `west` and `east`, that meet in the middle.
#
# Blender -b --factory-startup -P models/haybarn.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, Place, chance, toned  # noqa: E402
from kit.wayside import SNOW, mound, plank_wall  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

LOGS = ['#988571', '#86745f', '#a4917c', '#7d6b59', '#8f7b68']
CUT, DARK, DOOR, LEDGE = '#a8906e', '#3d322a', ['#66493a', '#5b4132', '#6f5140'], '#4e3829'
STONES = ['#8e8980', '#9b958a', '#7f7a72', '#a39c8f']
SHINGLES = ['#5f5046', '#6b5b4f', '#554740']
W, D, FOOT, EAVE, RIDGE, OVER = 3.5, 2.5, 0.5, 2.9, 4.5, 0.75
COURSES = 8
R = (EAVE - FOOT) / COURSES / 2
start()


def log(house, start_at, end, tone, ends):
    """A round log a little flat where it lies on the one below, its sawn ends pale: `ends` says which show."""
    start_at, end = Vector(start_at), Vector(end)
    along = (end - start_at).normalized()
    side = along.cross(Vector((0, 1, 0)))
    ring = [side * (math.cos(t) * R * 1.0) + Vector((0, math.sin(t) * R * 1.05, 0)) for t in (math.pi * (2 * k + 1) / 6 for k in range(6))]
    faces = [([start_at + p for p in ring], CUT if ends[0] else tone), ([end + p for p in ring], CUT if ends[1] else tone)]
    for i in range(6):
        j = (i + 1) % 6
        faces.append(([start_at + ring[i], start_at + ring[j], end + ring[j], end + ring[i]], tone))
    house.solid(faces, 65)


def lying(house, roof, down, foot, top, side, n, count=4, slipped=0.16):
    """The snow on one slope of a half: its edge uneven where it has slipped from the eaves, rounded over at the gable
    and cut clean in the middle of the barn, where that of the other half goes on."""
    along, length = roof['along'], roof['length']
    out = along.cross(down)
    out = out if out.y > 0 else -out
    steep = abs(down.y) / math.hypot(down.x, down.z)
    reach = roof['reach'] - 0.02

    def edge(u, k):
        return reach - slipped * (0.5 if u in (0, length) and (u == 0) == (side > 0) else chance(k, n, side))

    def ring(up, by, short):
        a, b = (0.0, length - 0.1 - by) if side > 0 else (0.1 + by, length)
        us = [a + (b - a) * k / count for k in range(count + 1)]
        spots = [(us[0], -steep * up)] + [(u, edge(0 if k == 0 else length if k == count else u, k) - short) for k, u in enumerate(us)] + [(us[-1], -steep * up)]
        return [roof['start'] + along * u + down * s + out * up for u, s in spots]

    house.loft([ring(foot, 0, 0), ring(top - 0.12, 0, -0.03), ring(top, 0.1, 0.14)], SNOW, 60)


def half(side):
    """The half of the barn on one side: -1 the west one, 1 the east one."""
    house = House()
    xs = sorted((0.0, side * (W + 0.04)))
    ring = [(-D + 0.05, FOOT), (D - 0.05, FOOT), (D - 0.05, EAVE + 0.05), (0, RIDGE), (-D + 0.05, EAVE + 0.05)]
    house.loft([[Vector((x, y, z)) for z, y in ring] for x in xs], DARK)
    # The foot, of field stones.
    house.box((min(0, side * (W - 0.02)), -1.5, -D + 0.02), (max(0, side * (W - 0.02)), FOOT, D - 0.02), '#6f6a62')
    for k in range(4):
        x = side * (0.45 + k * 0.9)
        house.box((x - 0.43, -0.5, D - 0.1), (x + 0.43, 0.38 + 0.12 * chance(k, side), D + 0.1), toned(STONES[int(chance(k, side + 4) * 4)], 0.96))
    for k in range(COURSES):
        y = FOOT + R * (2 * k + 1)
        tone = LOGS[int(chance(k, side) * 5)]
        up = R if k % 2 else 0
        for z in (-D, D):
            shade = toned(LOGS[int(chance(k, side, z) * 5)], 0.95 + 0.1 * chance(k, z))
            log(house, (0, y, z), (side * (W + 0.3 + 0.08 * chance(k, z, side)), y, z), shade, (False, True))
        if k + 1 < COURSES:
            log(house, (side * W, y + R, -D - 0.32), (side * W, y + R, D + 0.32), tone, (True, True))
    # The gable, boarded upright, with a hatch in it.
    gable = Place((side * (W + 0.02), 0, 0), (0, 0, -side))
    count = 5
    for k in range(count):
        a, b = -D + 2 * D * k / count + 0.008, -D + 2 * D * (k + 1) / count - 0.008
        low = EAVE - 0.22 - 0.07 * chance(k, side, 3)
        tops = [EAVE + (RIDGE - EAVE) * (1 - abs(u) / D) + 0.02 for u in (a, b)]
        house.plate(gable, [(a, low), (b, low), (b, tops[1]), (a, tops[0])], 0.0, 0.075 + 0.012 * (k % 2), toned(LOGS[int(chance(k, side, 9) * 5)], 0.94))
    plank_wall(house, gable, -0.4, 0.4, EAVE + 0.15, EAVE + 0.95, 3, 0.08, 0.12, DOOR, level=False, salt=side + 2)
    for v in (EAVE + 0.3, EAVE + 0.74):
        house.box((-0.42, v, 0.11), (0.42, v + 0.09, 0.155), LEDGE, gable)
    house.box((-0.5, EAVE + 0.97, 0.05), (0.5, EAVE + 1.06, 0.2), LEDGE, gable)
    # Its leaf of the doors, ledged and braced.
    front = Place((0, 0, D), (1, 0, 0))
    u0, u1 = sorted((side * 0.012, side * 1.12))
    plank_wall(house, front, u0, u1, FOOT, FOOT + 2.0, 3, 0.0, 0.17, DOOR, level=False, salt=side + 6)
    for v in (FOOT + 0.32, FOOT + 1.5):
        house.box((u0 + 0.04, v, 0.16), (u1 - 0.04, v + 0.15, 0.215), LEDGE, front)
    house.bar(front(side * 1.05, FOOT + 0.47, 0.17), front(side * 0.1, FOOT + 1.5, 0.17), front.out, 0.14, 0.045, LEDGE)
    xs = sorted((side * 1.13, side * 1.29))
    house.box((xs[0], FOOT - 0.02, 0.0), (xs[1], FOOT + 2.02, 0.2), LEDGE, front)
    a, b = sorted((0.0, side * 1.45))
    house.box((a, FOOT + 2.02, 0.0), (b, FOOT + 2.2, 0.21), LEDGE, front)
    # A batten over the joint of the logs at the back, and the purlins' ends under the roof.
    a, b = sorted((0.0, side * 0.1))
    house.box((a, FOOT, 0.0), (b, EAVE - 0.05, 0.17), LEDGE, Place((0, 0, -D), (1, 0, 0)))
    ends = dict(ends=OVER, front=0.0) if side < 0 else dict(ends=0.0, front=OVER)
    roof = house.gable_roof(2 * D, W, EAVE + 0.06, RIDGE + 0.06, SHINGLES, 2, x=side * W / 2, over=OVER, axis='x', pieces=1, thick=0.06, step=0.03, under='#5e4c3e', edge=LEDGE, **ends)
    for n, down in enumerate(roof['down']):
        lying(house, roof, down, 0.09, 0.56, side, n)
    for run in (-1.5, 1.5):
        y = RIDGE - abs(run) * (RIDGE - EAVE) / D - 0.13
        a, b = sorted((side * W, side * (W + OVER - 0.08)))
        house.box((a, y - 0.09, run - 0.08), (b, y + 0.08, run + 0.08), LOGS[1])
    tip = [Vector((side * (W + OVER + 0.02), RIDGE + 0.1, 0))]
    for d in (-1, 1):
        house.beam(tip[0], tip[0] + Vector((0, -(RIDGE - EAVE) * (D + OVER) / D, d * (D + OVER))), 0.05, 0.2, LEDGE, soft=False)
    return house


west = half(-1)
mound(west, (-W - 0.75, 0.0, 0.1), (1.15, 1.75, 2.9), SNOW, 2, 12)
mound(west, (-1.9, 0.0, D + 0.55), (2.0, 0.5, 0.85), SNOW, 4, 11)
mound(west, (-1.7, 0.0, -D - 0.6), (2.3, 0.85, 0.95), SNOW, 6, 11)
one = west.node('west')
east = half(1)
mound(east, (1.9, 0.0, D + 0.5), (2.0, 0.38, 0.8), SNOW, 5, 11)
mound(east, (1.8, 0.0, -D - 0.6), (2.3, 0.95, 0.95), SNOW, 9, 11)
mound(east, (W + 0.75, 0.0, -0.2), (0.85, 0.45, 1.5), SNOW, 7, 10)
# The sledge: two runners curled over at the top, and slats across them.
for z in (-0.45, 0.45):
    east.pipe([(W + 0.62, 0.05, z), (W + 0.4, 2.05, z), (W + 0.3, 2.35, z), (W + 0.12, 2.5, z)], 0.05, '#7f6040', 6)
for k in range(5):
    y = 0.45 + k * 0.4
    x = W + 0.62 - 0.11 * y
    east.box((x + 0.02, y, -0.55), (x + 0.075, y + 0.09, 0.55), toned('#7a5a42', 0.95 + 0.1 * chance(k)))
two = east.node('east')
bake_shade([one, two], reach=1.0, darkest=0.6)
far = []
for side, name in ((-1, 'far.west'), (1, 'far.east')):
    simple = House()
    a, b = sorted((0.0, side * (W + 0.05)))
    simple.box((a, -1.5, -D - 0.08), (b, EAVE + 0.2, D + 0.08), LOGS[1])
    ends = dict(ends=OVER, front=0.0) if side < 0 else dict(ends=0.0, front=OVER)
    simple.gable_roof(2 * D, W, EAVE + 0.06, RIDGE + 0.06, [SNOW], 1, x=side * W / 2, over=OVER, axis='x', pieces=1, thick=0.5, step=0.0, under='#5e4c3e', **ends)
    simple.plate(Place((side * W, 0, 0), (0, 0, -side)), [(-D, EAVE), (D, EAVE), (0, RIDGE)], -0.2, 0.07, LOGS[2])
    a, b = sorted((0.0, side * 1.25))
    simple.box((a, FOOT, D), (b, FOOT + 2.1, D + 0.2), DOOR[0])
    far.append(simple.node(name))
bake_shade(far, reach=1.0, darkest=0.6)
export('prop', __file__)
