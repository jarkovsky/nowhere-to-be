# The salt lick for the deer: a stump as high as their heads with its roots standing out of the trampled ground, and a
# block of salt on it, licked hollow.
#
# Traced from a salt lick in a beech wood in Poland ("Lizawka (2025-12-24)", a photograph on Wikimedia Commons), the
# block from another ("Lizawka 3465"). What was measured from the first, the block being 0.25 m long:
#   the stump     1.25 m high, 0.2 m thick at its head and 0.34 m over its roots, stripped of its bark and red where wet
#   the roots     eight, reaching 0.5 m out
#
#   saltlick      all of it
#   far           the same in squared pieces
#
# Its origin is on the ground in its middle.
#
# Blender -b --factory-startup -P models/saltlick.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, chance  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

WOOD, WET, ROOT, MUD = ['#8f6f52', '#9b7a5b', '#84664c'], '#7a4a33', '#7f6c58', '#5a4b3c'
SALT = ['#e6e2d6', '#d6d1c4', '#f0ede4']
SIDES = 8


def at(turn, r, h):
    return Vector((math.sin(turn) * r, h, math.cos(turn) * r))


def salt(house):
    low = [(-0.14, -0.09), (0.13, -0.1), (0.14, 0.09), (-0.13, 0.1)]
    high = [(-0.12, -0.08), (0.1, -0.07), (0.12, 0.05), (-0.11, 0.08)]
    base = [Vector((x, 1.245, z)) for x, z in low]
    top = [Vector((x, 1.42 + 0.06 * chance(k, 2), z)) for k, (x, z) in enumerate(high)]
    dip = Vector((0.01, 1.4, 0.0))
    house.solid([(base, SALT[1])] + [([base[(i + 1) % 4], base[i], top[i], top[(i + 1) % 4]], SALT[i % 2]) for i in range(4)] + [([top[(i + 1) % 4], top[i], dip], SALT[2]) for i in range(4)])


start()
house = House()
rows = [(0.2, -0.1), (0.17, 0.14), (0.125, 0.4), (0.105, 0.85), (0.1, 1.25)]
rings = [[at(2 * math.pi * k / SIDES, r * (0.9 + 0.2 * chance(k, m)), h) for k in range(SIDES)] for m, (r, h) in enumerate(rows)]
faces = [(list(reversed(rings[0])), MUD), (rings[-1], WOOD[1])]
for m, (one, two) in enumerate(zip(rings, rings[1:])):
    for k in range(SIDES):
        j = (k + 1) % SIDES
        faces.append(([one[k], one[j], two[j], two[k]], WET if chance(k, 9) < 0.35 and m else WOOD[int(chance(k, m) * 3)]))
house.solid(faces, 50)
for k in range(8):
    turn = 2 * math.pi * (k + 0.5 * chance(k, 1)) / 8
    far_out = 0.42 + 0.16 * chance(k, 3)
    across = at(turn + math.pi / 2, 1, 0)
    spine = [(0.06, 0.3, 0.05), (0.2, 0.13, 0.05), (0.33, 0.05, 0.035), (far_out, -0.06, 0.02)]
    house.loft([[at(turn, r, h) - across * w - Vector((0, w, 0)), at(turn, r, h) + across * w - Vector((0, w, 0)), at(turn, r, h) + Vector((0, w, 0))] for r, h, w in spine], ROOT, 60)
salt(house)
body = house.node('body')
bake_shade([body], reach=0.5, darkest=0.55)
simple = House()
simple.loft([[at(math.pi * (k + 0.5) / 2, r, h) for k in range(4)] for r, h in ((0.24, -0.1), (0.19, 0.14), (0.12, 0.5), (0.11, 1.25))], WOOD[0])
for k in range(4):
    turn = math.pi * (k + 0.3) / 2
    simple.beam(at(turn, 0.1, 0.12), at(turn, 0.48, -0.04), 0.09, 0.08, ROOT, soft=False)
salt(simple)
far = far_node(simple, 'far')
seen_as([far], [body])
export('prop', __file__)
