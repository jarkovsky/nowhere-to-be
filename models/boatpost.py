# What holds a boat that was pulled up on a beach and forgotten: a low old post with an iron ring, the rope from it to
# her stem, and the sand that has blown up along both her sides.
#
# Made by the common plan of such a post: a length of a pile, 0.25 m through and worn round at its head, leaning the way
# it was pulled; a 0.2 m ring of round iron through an eye bolt; a rope of 40 mm lying slack over the sand.
#
#   post    the post, the ring and the rope
#   drift   the sand along the boat's sides
# Drawn round the boat it belongs to (see rowingboat.py): her middle is at 0 and her bow is to +Z, 2.2 m out, Y up, the
# sand at 0 (see kit/house).
#
# Blender -b --factory-startup -P models/boatpost.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.valley import hoop, rope  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

GREY, END, CRACK, IRON, HEMP, SAND = '#8b7d69', '#a99b83', '#6a5d4d', '#6b4130', '#cbbd97', '#dcc48e'

start()
post, drift = House(), House()
AT = Vector((-1.1, 0, 3.1))
rings, tones = [], []
for k, (y, r) in enumerate(((-0.45, 0.135), (0.1, 0.132), (0.4, 0.125), (0.56, 0.112), (0.63, 0.07))):
    rings.append([AT + Vector((-0.2 * y, y, 0.06 * y)) + Vector((math.cos(a), 0, math.sin(a))) * r * (1 + 0.1 * (chance(i, 2) - 0.5) - (0.12 if i in (2, 6) else 0)) for i, a in enumerate(-2 * math.pi * i / 9 for i in range(9))])
post.loft(rings, [CRACK if i in (2, 6) else toned(GREY, 0.92 + 0.16 * chance(i)) for i in range(9)], 45, ends=END)
# The eye bolt towards the boat, the ring hanging in it, the rope's knot on the ring and the rope to her stem.
to_boat = (Vector((0, 0, 2.15)) - AT).normalized()
eye = AT + Vector((-0.07, 0.36, 0.02)) + to_boat * 0.15
post.pipe([eye - to_boat * 0.12, eye + to_boat * 0.02], 0.022, IRON, sides=6)
side = Vector((-to_boat.z, 0, to_boat.x))
hoop(post, eye + to_boat * 0.035 - Vector((0, 0.085, 0)), side, 0.1, 0.02, [IRON], sides=12, round=5, parts=1)
low = eye + to_boat * 0.04 - Vector((0, 0.185, 0))
stem = Vector((0, 0.66, 2.12))
slack = [low, low + to_boat * 0.07 - Vector((0, 0.1, 0)), AT.lerp(Vector((0, 0, 2.2)), 0.3) + Vector((0.1, 0.02, 0.04)), AT.lerp(Vector((0, 0, 2.2)), 0.5) + Vector((-0.06, 0.02, 0.12)), AT.lerp(Vector((0, 0, 2.2)), 0.72) + Vector((-0.04, 0.03, 0.16)), stem + Vector((-0.05, -0.36, 0.13)), stem]
rope(post, slack, 0.02, HEMP, sides=5)
post.lathe(tuple(low - Vector((0, 0.03, 0))), [(0.022, -0.035), (0.045, -0.01), (0.045, 0.03), (0.022, 0.05)], toned(HEMP, 0.92), sides=6, crease=60)


def bank(side, high, wide, z0, z1):
    """Sand blown against one side of the boat: a back that follows her from `z0` to `z1`, steep to her and long outwards."""
    rows, count = [], 9
    for k in range(count):
        t = k / (count - 1)
        z = z0 + (z1 - z0) * t
        swell = math.sin(math.pi * min(max(t, 0.04), 0.96)) ** 0.7
        hull = 0.74 * math.sqrt(max(0.02, 1 - (abs(z + 0.25) / 2.5) ** 2.4))
        h = high * swell * (0.88 + 0.24 * chance(k, side))
        w = wide * (0.45 + 0.55 * swell) * (0.9 + 0.2 * chance(k, side, 2))
        rows.append([Vector((side * x, y, z)) for x, y in ((hull * 0.5, -0.14), (hull * 0.55, h * 0.35 - 0.02), (hull + 0.04, h), (hull + 0.3 * w, h * 0.72), (hull + 0.62 * w, h * 0.26 + 0.005), (hull + w, -0.14))])
    if side < 0:
        rows = [list(reversed(row)) for row in rows]
    drift.loft(rows, SAND, 80)


bank(-1, 0.34, 1.25, -2.3, 2.1)
bank(1, 0.2, 0.9, -2.1, 1.5)
bake_shade([post.node('post')], reach=0.3, darkest=0.55)
drift.node('drift')
export('prop', __file__)
