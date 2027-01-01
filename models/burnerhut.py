# The charcoal burner's hut: a cone of poles he sleeps in while the mound burns, grown over with turf as high as its door
# and wrapped in black cloth above, the heads of the poles standing out of its top.
#
# Traced from the burners' hut rebuilt in the woods of Hopewell Furnace in Pennsylvania (a photograph on Wikimedia
# Commons, from straight in front). What was measured from it, its doorway being 1.6 m high:
#   the turf      4.6 m across at the ground, hollow in its side, 2 m high, longer grass hanging over the door
#   the door      1.1 m wide at the ground and 0.66 m at its head, two split logs leaning together and one across them
#   the cloth     from the turf up to 3.3 m, in folds, its lower edge torn
#   the poles     a dozen, their heads 0.45 m out of the top; inside they can be seen standing side by side
# The back is laid out like the sides.
#
#   burnerhut     all of it
#   far           the same with fewer sides and no folds
#
# Its origin is on the ground in its middle, its door towards +Z.
#
# Blender -b --factory-startup -P models/burnerhut.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.forest import log as peeled  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

TURF, BLADE = ['#6f7f41', '#768646', '#6a793d', '#7c8449'], ['#8a9552', '#7a8a45']
EARTH, INSIDE, FLOOR = '#5d4d3a', ['#7a6044', '#6b5339'], '#57493a'
CLOTH = ['#3a3a3c', '#454548', '#323234']
SPLIT, END = ['#a98352', '#b58f5d', '#9c784a'], '#c9a876'
DOOR = 0.265                    # half the angle the doorway takes of the ring
OUTER = [(2.3, -0.35), (2.2, 0.06), (1.78, 0.62), (1.4, 1.2), (1.12, 1.72), (0.92, 2.02)]
INNER = [(0.8, 2.0), (1.12, 1.2), (1.6, -0.35)]


def round_at(turn, r, h):
    return Vector((math.sin(turn) * r, h, math.cos(turn) * r))


def section(turn, salt, rough):
    """A cut through the turf at `turn`, from its foot up its outside and down its inside."""
    ring = []
    for k, (r, h) in enumerate(OUTER):
        swell = rough * (chance(salt, k) - 0.5) * 2 if 0 < k else 0
        ring.append((r + swell, h + 0.6 * rough * (chance(salt, k, 2) - 0.5)))
    ring += INNER
    return [round_at(turn, r, h) for r, h in ring]


def turf(house, sides, rough):
    turns = [DOOR + (2 * math.pi - 2 * DOOR) * k / sides for k in range(sides + 1)]
    rings = [section(t, k, rough) for k, t in enumerate(turns)]
    count = len(rings[0])
    faces = [(list(reversed(rings[0])), EARTH), (rings[-1], EARTH)]
    for m, (one, two) in enumerate(zip(rings, rings[1:])):
        for k in range(count):
            j = (k + 1) % count
            tone = TURF[int(chance(m, k, 3) * 4)] if k < len(OUTER) else INSIDE[m % 2] if k < count - 1 else EARTH
            faces.append(([one[k], one[j], two[j], two[k]], tone))
    house.solid(faces, 60)


def over_door(house, rough):
    """The turf over the door."""
    rows = [(1.34, 1.64), (1.3, 1.86), (0.95, 2.06), (0.8, 2.0), (0.95, 1.66)]
    rings = [[round_at(t, r + (rough * (chance(k, m) - 0.5) if m < 3 else 0), h) for m, (r, h) in enumerate(rows)] for k, t in enumerate((-DOOR - 0.05, 0.0, DOOR + 0.05))]
    house.loft(rings, TURF[1], 50, ends=EARTH)


def cloth(house, sides, fold):
    rows = [(1.2, 1.78), (0.86, 2.3), (0.5, 2.9), (0.24, 3.34)]
    rings = []
    for m, (r, h) in enumerate(rows):
        rings.append([round_at(2 * math.pi * k / sides, r * (1 + fold * (1 if k % 2 else -1) * (1 - 0.15 * m) + fold * (chance(k, m) - 0.5)), h + (fold * 2.4 * (chance(k, 5) - 0.6) if m == 0 else fold * 0.6 * (chance(k, m, 5) - 0.5))) for k in range(sides)])
    faces = [(list(reversed(rings[0])), CLOTH[2]), (rings[-1], CLOTH[2])]
    for m, (one, two) in enumerate(zip(rings, rings[1:])):
        for k in range(sides):
            j = (k + 1) % sides
            faces.append(([one[k], one[j], two[j], two[k]], CLOTH[k % 2] if fold else CLOTH[0]))
    house.solid(faces, 30)


def doorway(house, near):
    for s in (-1, 1):
        foot, head = Vector((s * 0.6, -0.1, 2.2)), Vector((s * 0.38, 1.66, 1.36))
        house.beam(foot, head, 0.17, 0.2, SPLIT[0 if s < 0 else 1], up=(0, 0, 1), soft=False)
        if near:
            back = Vector((s * 0.5, -0.1, 1.98))
            house.beam(back, Vector((s * 0.4, 1.6, 1.2)), 0.12, 0.16, SPLIT[2], up=(0, 0, 1), soft=False)
    house.beam((-0.56, 1.66, 1.37), (0.56, 1.66, 1.37), 0.2, 0.13, SPLIT[1], soft=False)


start()
house = House()
turf(house, 16, 0.07)
over_door(house, 0.06)
cloth(house, 22, 0.05)
doorway(house, True)
house.lathe((0, 0, 0), [(0.0, -0.3), (1.75, -0.3), (1.75, 0.03), (0.0, 0.03)], FLOOR, sides=12)
# The heads of the poles, each leaning across the top.
for k in range(9):
    turn = 2 * math.pi * (k + 0.5 * chance(k, 2)) / 9
    peeled(house, round_at(turn, 0.3, 3.05), round_at(turn + math.pi, 0.1 + 0.08 * chance(k, 4), 3.58 + 0.25 * chance(k, 3)), 0.05, SPLIT, END, k, sides=5)
# Long grass hanging over the door.
for k in range(7):
    turn = 0.075 * (k - 3)
    at, tip = round_at(turn, 1.31, 1.84), round_at(turn + 0.05 * (chance(k) - 0.5), 1.49 + 0.05 * chance(k, 1), 1.5 + 0.09 * chance(k, 2))
    side = Vector((0.08, 0, 0))
    deep = side.cross(tip - at).normalized() * 0.05
    a, b, c = at - side, at + side, at + deep
    tone = BLADE[k % 2]
    faces = [[a, b, tip], [b, c, tip], [c, a, tip], [a, c, b]]
    inside = (a + b + c + tip) / 4
    if (b - a).cross(tip - a).dot(inside - a) > 0:
        faces = [list(reversed(face)) for face in faces]
    house.solid([(face, tone) for face in faces])
body = house.node('body')
bake_shade([body], reach=0.9, darkest=0.5)

simple = House()
turf(simple, 11, 0)
over_door(simple, 0)
cloth(simple, 11, 0)
doorway(simple, False)
simple.lathe((0, 0, 0), [(0.0, -0.3), (1.75, -0.3), (1.75, 0.03), (0.0, 0.03)], FLOOR, sides=8)
simple.loft([[round_at(k * math.pi / 2, r, h) for k in range(4)] for r, h in ((0.2, 3.3), (0.2, 3.62))], SPLIT[0])
far = far_node(simple, 'far')
seen_as([far], [body])
export('prop', __file__)
