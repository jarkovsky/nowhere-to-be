# A currant bush against the wall of a house, and a pot of geraniums for its step.
#
# The bush is traced from "Menkovo - abandoned house with red currant - DSCF5767.JPG" on Wikimedia Commons, a row of red
# currants that hides the foot of a house up to its windows; the leaves from "Cascade Currant" there. Taken from them,
# a window's sill at 1.3 m being the measure:
#   - 1.2 m high and as far across, wider at the middle than at the foot, which is bare canes
#   - leaves as broad as a hand, standing out flat from the canes in layers, dark inside and below, bronze at the tips
#   - red berries in strings in the lower half, where the leaves part
# The pot is the common one of red clay, 28 cm across, and is on neither photograph.
#
#   bush   its middle on the ground at the origin
#   pot    the same
# They have no far shape: they stand against a house and are as cheap as they can be.
#
# Blender -b --factory-startup -P models/gardenbush.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh  # noqa: E402
from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

GREEN = ['#6f9050', '#668749', '#7c9b57', '#5f7f47']
TIPS = ['#93ab5f', '#9c945a', '#a2b069']
CANE, BERRY = '#6d5946', '#b3262a'
CLAY, EARTH, BLOOM = '#b56a45', '#4a3a2e', ['#c8382f', '#d8504a', '#b92f3c']


def lump(house, at, size, tones, salt, fine=2, rough=0.3):
    """A clump of leaves as one closed body: a ball of `size` (x, y, z) whose corners stand in and out by `rough` of it."""
    ball = bmesh.new()
    bmesh.ops.create_icosphere(ball, subdivisions=fine, radius=1.0)
    ball.verts.ensure_lookup_table()
    places = []
    for k, vert in enumerate(ball.verts):
        out = 1 - rough / 2 + rough * chance(k, salt, 1.7)
        places.append(Vector((at[0] + vert.co.x * size[0] * out, at[1] + vert.co.z * size[1] * out, at[2] + vert.co.y * size[2] * out)))
    house.solid([([places[v.index] for v in face.verts], tones[int(chance(k, salt, 5.1) * len(tones))]) for k, face in enumerate(ball.faces)])
    ball.free()


def leaf(house, at, out, size, tone, droop=0.9, turn=0.0):
    """A broad leaf, or a few that hang together, lying on the bush at `at` where its outside faces `out`: its heel in under
    the leaves above, its tip down and standing off, as shingles lie."""
    out = Vector(out).normalized()
    side = Vector((0, 1, 0)).cross(out)
    side = side.normalized() if side.length > 0.05 else Vector((1, 0, 0))
    down = (side.cross(out).normalized() * (1 if side.cross(out).y < 0 else -1) * droop + side * turn + out * 0.55).normalized()
    at = Vector(at)
    heel, tip = at - down * size * 0.45, at + down * size * 0.6
    a, b = (at + side * s * size * 0.5 + out * size * 0.1 for s in (-1, 1))
    house.solid([([heel, a, b], toned(tone, 1.08)), ([a, tip, b], tone), ([heel, tip, a], toned(tone, 0.7)), ([heel, b, tip], toned(tone, 0.7))])


start()
house = House()
# The dark inside of it, and the canes it stands on.
lump(house, (0, 0.68, 0), (0.4, 0.5, 0.38), [toned(GREEN[3], 0.62)], 3, fine=1, rough=0.1)
for x, z, lean in ((-0.16, 0.08, -0.3), (0.04, -0.1, 0.1), (0.18, 0.1, 0.35)):
    house.bar((x * 0.7, -0.45, z), (x + lean * 0.3, 0.5, z * 1.2), (0, 0, 1), 0.035, 0.03, CANE)
# The leaves in turns from the foot up, each over the one below.
COUNT = 46
for k in range(COUNT):
    share = (k + 0.5) / COUNT
    rise = -0.8 + 1.72 * share                     # -1 at the lowest point of the ball and 1 at its top
    turn = k * 2.399963
    round_by = math.sqrt(max(0.0, 1 - min(rise, 0.99) ** 2))
    bulge = 1 + 0.2 * math.sin(turn * 2 + 0.7) * round_by + 0.12 * (chance(k, 4.4) - 0.5)
    out = Vector((math.cos(turn) * round_by, rise * 0.9, math.sin(turn) * round_by))
    at = Vector((0, 0.7, 0)) + Vector((out.x * 0.47, rise * 0.48, out.z * 0.44)) * bulge * (1 - 0.13 * max(0.0, rise))
    tone = TIPS[k % 3] if share > 0.8 and k % 2 else GREEN[int(chance(k, 9.2) * 4)]
    leaf(house, at, out, 0.36 + 0.08 * chance(k, 2.0), tone, turn=0.7 * (chance(k, 7.0) - 0.5))
for k in range(9):
    turn, high = k * 2.1 + 0.4, 0.42 + 0.3 * chance(k, 3.3)
    x, z = math.cos(turn), math.sin(turn)
    at = [Vector((x * r, high + h, z * r)) + Vector((-z, 0, x)) * w for r, h, w in ((0.48, 0.04, 0.0), (0.56, -0.01, -0.03), (0.56, -0.01, 0.03), (0.53, -0.07, 0.0))]
    house.solid([([at[i] for i in face], BERRY) for face in ((0, 1, 2), (0, 1, 3), (0, 2, 3), (1, 2, 3))])
bush = house.node('bush')
bake_shade([bush], reach=0.4, darkest=0.62)
darken_low(bush, 0.15, 0.6, 0.2)

house.lathe((0, 0, 0), [(0.095, 0.0, CLAY), (0.13, 0.2), (0.15, 0.2), (0.15, 0.25, toned(CLAY, 1.08)), (0.12, 0.25, EARTH), (0.0, 0.23)], CLAY, 8, crease=50)
lump(house, (0, 0.36, 0), (0.18, 0.13, 0.18), GREEN[:3], 11, fine=1)
for k in range(7):
    turn = k * 2.4
    r = 0.15 * math.sqrt((k + 0.5) / 7)
    x, y, z = math.cos(turn) * r, 0.47 - r * 0.45, math.sin(turn) * r
    lo, hi = 0.045, 0.05
    ring = [Vector((x + math.cos(t) * lo, y, z + math.sin(t) * lo)) for t in (0.3, 2.4, 4.5)]
    top, foot = Vector((x, y + hi * 0.7, z)), Vector((x, y - 0.07, z))
    tone = BLOOM[k % 3]
    house.solid([([ring[i], ring[(i + 1) % 3], top], tone) for i in range(3)] + [([ring[i], ring[(i + 1) % 3], foot], toned(tone, 0.7)) for i in range(3)])
pot = house.node('pot')
bake_shade([pot], reach=0.3, darkest=0.55)

export('prop', __file__)
