# The stakes that mark the way through a ford: a round pole painted yellow, its head dark, held up by a heap of stones from the river.
# It leans, as the ice and the floods have left it, and the game turns each a different way round.
#
# Traced from the Icelandic Tourist Board's guide to marking paths in the wild (ferdamalastofa.is, "Merkingar á gönguleiðum"): the photograph of
# a yellow pole in a heap of stones on page 14, and the drawing of a stake for a mountain route on page 16. What it says and shows: 2.0 m
# long, 0.08 to 0.1 thick, yellow under a dark head a tenth of its length high with a thin pale band under it; the heap comes to a fifth of what is seen of the
# pole and is five times as wide as the pole. These stand a little taller, to be seen over a car's bonnet, and the river has
# scoured the paint from their lower third.
#
# Blender -b --factory-startup -P models/fordstake.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, chance  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

YELLOW, WORN, HEAD, BAND, WOOD, WET = '#e8b41f', '#c79f3a', '#2f2d2f', '#e6dcc4', '#8b8172', '#5e574d'
COBBLE = ['#5f5b5d', '#726d6c', '#524e50', '#827a72', '#676163']
TALL = 1.82


def pole(house, lean, thick=0.056, sides=9, simple=False):
    """The pole from under the ground to its head, `lean` = (across, along) that its head is out of true. A split runs up the side of it."""
    def ring(y, r, split=0.0):
        out = []
        for i in range(sides):
            a = 2 * math.pi * i / sides
            reach = r * (1 - (split if i == 0 else 0) + (0.05 * (chance(i, y) - 0.5) if not simple else 0))
            out.append(Vector((lean[0] * y / TALL + math.sin(a) * reach, y, lean[1] * y / TALL + math.cos(a) * reach)))
        return out

    if simple:
        bands = [(-0.3, 0.62, WOOD), (0.62, 1.6, YELLOW), (1.6, TALL, HEAD)]
        for a, b, tone in bands:
            house.loft([ring(a, thick), ring(b, thick)], tone)
        return
    faces = []
    steps = [(-0.45, 1.02, 0.0, WET), (0.3, 1.02, 0.35, WOOD), (0.58, 0.98, 0.4, WORN), (0.72, 0.98, 0.3, YELLOW), (1.2, 0.97, 0.12, YELLOW),
             (1.56, 0.96, 0.0, BAND), (1.6, 0.96, 0.0, HEAD), (TALL - 0.03, 0.96, 0.0, HEAD), (TALL, 0.72, 0.0, HEAD)]
    rings = [ring(y, thick * r, split) for y, r, split, _ in steps]
    # The edge of what is left of the paint is no straight line.
    for n in (2, 3):
        for i, point in enumerate(rings[n]):
            point.y += 0.13 * (chance(i, n, thick) - 0.5)
    for (_, _, _, tone), one, two in zip(steps, rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            faces.append(([one[i], one[j], two[j], two[i]], tone))
    faces += [(rings[0], WET), (rings[-1], HEAD)]
    house.solid(faces, 50)


def cobble(house, at, size, tone, salt):
    """A stone the river has rounded."""
    x, y, z = at
    a, b, c = size
    turn = 6.3 * chance(salt, 2.4)
    rings = []
    for r, h in ((0.55, -0.85), (1.0, -0.2), (0.9, 0.42), (0.4, 0.9)):
        ring = []
        for i in range(6):
            t = turn + 2 * math.pi * i / 6
            reach = r * (0.88 + 0.24 * chance(i, salt))
            ring.append(Vector((x + a * reach * math.cos(t), y + b * h, z + c * reach * math.sin(t))))
        rings.append(ring)
    house.loft(rings, tone, 70)


LEAN, SALT = (0.15, 0.06), 1.0
start()
house = House()
pole(house, LEAN)
for k in range(7):
    t = 2 * math.pi * (k + 0.5 * chance(k, SALT)) / 7
    size = 0.12 + 0.05 * chance(k, SALT, 3)
    out = 0.17 + 0.05 * chance(k, SALT, 5)
    cobble(house, (math.cos(t) * out, 0.05, math.sin(t) * out), (size, size * 0.72, size * 0.85), COBBLE[k % 5], SALT + k)
for k in range(4):
    t = 2 * math.pi * (k + 0.4 + 0.4 * chance(k, SALT, 7)) / 4
    size = 0.09 + 0.03 * chance(k, SALT, 9)
    cobble(house, (math.cos(t) * 0.12, 0.19 + 0.04 * chance(k, SALT, 6), math.sin(t) * 0.12), (size, size * 0.75, size * 0.9), COBBLE[(k * 2 + 1) % 5], SALT + 20 + k)
for k in range(3):
    t = 2.1 * k + SALT
    cobble(house, (math.cos(t) * 0.38, 0.0, math.sin(t) * 0.38), (0.085, 0.06, 0.075), COBBLE[(k + 2) % 5], SALT + 40 + k)
near = house.node('stake')
bake_shade([near], reach=0.35, darkest=0.5)
simple = House()
pole(simple, LEAN, 0.06, 4, True)
simple.lathe((0, 0, 0), [(0.32, -0.1), (0.29, 0.1), (0.1, 0.27)], COBBLE[0], 6)
far = simple.node('far')
bake_shade([far], reach=0.35, darkest=0.6)
export('prop', __file__)
