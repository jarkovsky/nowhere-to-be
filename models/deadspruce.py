# A dead spruce still standing in the forest, its top broken off, where the black woodpeckers work and the owl sits.
#
# Traced from a broken spruce on the Tirolerkogel at Annaberg in Lower Austria ("2018-08-11 (142) Snag", a photograph on
# Wikimedia Commons, the trunk that stands on the right of it): the bark grey and hardly wider above than a man's head,
# swelling to roots at the ground; the break a row of long splinters, the highest twice as long as the next, orange inside,
# with a split running down from it. That one broke low; these stand as high as the birds need them, with the stubs of
# their dead branches hanging and the square holes the woodpeckers cut.
#
#   tall          9 m high to the break
#   short         6.2 m
#   far.*         each from far off
#
# Their origin is on the ground in the middle of the trunk, which goes 0.5 m into it.
#
# Blender -b --factory-startup -P models/deadspruce.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

BARK, BARE = ['#8a8578', '#938d80', '#807b6f'], '#a59a86'
SPLIT, HOLE, MOSS, BRANCH = ['#b98d57', '#a87c4a'], '#2a221b', '#7d7c63', ['#7d7465', '#8a8071']


def at(turn, r, h):
    return Vector((math.sin(turn) * r, h, math.cos(turn) * r))


def thick(h, high):
    """How thick the trunk is at `h`, as the birds on it take it to be."""
    return 0.3 - 0.17 * h / high


def trunk(house, high, sides, near, salt):
    heights = [-0.5, 0.05, 0.4, 1.1] + [1.1 + (high - 1.1) * k / 4 for k in range(1, 5)] if near else [-0.5, 0.3, 1.2, high]
    rings = []
    for m, h in enumerate(heights):
        foot = max(0.0, 1 - max(h, 0) / 1.1)
        rings.append([at(2 * math.pi * k / sides, thick(max(h, 0), high) * (1 + foot * (0.75 if k % 2 else 0.2)) * (0.95 + 0.1 * chance(k, m, salt)), h) for k in range(sides)])
    # The break: every other corner drawn up into a splinter.
    tips = []
    for k in range(sides):
        rise = (0.05 + 0.3 * chance(k, salt, 4)) * (1 if k % 2 else 0.3)
        tips.append(at(2 * math.pi * k / sides, thick(high, high) * 0.86, high + (rise if k != 3 else 0.85)))
    rings.append(tips)
    faces = [(list(reversed(rings[0])), BARK[0])]
    for m, (one, two) in enumerate(zip(rings, rings[1:])):
        for k in range(sides):
            j = (k + 1) % sides
            tone = BARE if near and k == 2 and m > 2 else SPLIT[k % 2] if m == len(rings) - 2 and k % 2 else MOSS if near and m == 1 and k in (4, 5) else BARK[int(chance(k, m // 3, salt) * 3)]
            faces.append(([one[k], one[j], two[j], two[k]], tone))
    heart = Vector((0, high + 0.02, 0))
    faces += [([tips[k], tips[(k + 1) % sides], heart], SPLIT[k % 2]) for k in range(sides)]
    house.solid(faces, 55)


def branches(house, high, near, salt):
    count = int(high * 2.6)
    for k in range(count):
        if not near and k % 3:
            continue
        h = high * (0.3 + 0.64 * k / count)
        turn = k * 2.4 + 0.6 * chance(k, salt)
        long = (0.5 + 0.95 * chance(k, salt, 2)) * (1.15 - 0.6 * h / high)
        root, tip = at(turn, thick(h, high) * 0.7, h), at(turn + 0.15, thick(h, high) + long, h - 0.28 * long - 0.12)
        side = at(turn + math.pi / 2, 1, 0)
        up = Vector((0, 1, 0))
        rings = [[p - side * w - up * w * 0.7, p + side * w - up * w * 0.7, p + up * w] for p, w in ((root, 0.045), (root.lerp(tip, 0.55) + up * 0.05, 0.03), (tip, 0.012))]
        house.loft(rings if near else [rings[0], rings[2]], BRANCH[k % 2], 70)


def holes(house, high, salt):
    """Where the woodpeckers have been in."""
    for k, share in enumerate((0.5, 0.63, 0.72)):
        turn, h = 0.9 + 2.3 * k + salt, high * share
        out = thick(h, high)
        side, face = at(turn + math.pi / 2, 1, 0), at(turn, 1, 0)
        for r, w, t, tone in ((out * 0.9, 0.055, 0.1, SPLIT[1]), (out * 0.93, 0.036, 0.075, HOLE)):
            ring = [(-w, -t), (w, -t), (w, t), (-w, t)]
            house.loft([[face * d + side * u + Vector((0, h + v, 0)) for u, v in ring] for d in (r - 0.05, r + 0.03)], tone)


start()
pairs = []
for name, high, salt in (('tall', 9.0, 1), ('short', 6.2, 2)):
    house, simple = House(), House()
    trunk(house, high, 8, True, salt)
    branches(house, high, True, salt)
    holes(house, high, salt)
    body = house.node(name)
    trunk(simple, high, 8, False, salt)
    branches(simple, high, False, salt)
    pairs.append((body, far_node(simple, f'far.{name}')))
for body, far in pairs:
    bake_shade([body], reach=0.5, darkest=0.6)
    seen_as([far], [body])
export('prop', __file__)
