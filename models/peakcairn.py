# The cairn on the mountain's summit: a heap of the mountain's own flat blocks, built up by whoever came, as high as a
# man and as wide at its foot, with a weathered post wedged upright in the top of it and the last snow on its ledges.
# Blocky grey stone, where the cairns of the heath (cairns.py) are thin dark slabs with moss on them.
#
#   peakcairn   over the origin; SUMMIT_TOP.cairn in src/world/alpine.js says where it stands and how wide it may be
#   far
#
# Blender -b --factory-startup -P models/peakcairn.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Matrix, Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.peaks.far import take_after  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

STONE = ['#a19b91', '#8d877e', '#b0aa9f', '#96918a', '#827d76']
CORE, SNOW, POST, IRON = '#5f5b56', '#eef4fb', '#7d6a57', '#6e6a66'
HIGH, FOOT, HEAD = 1.86, 0.8, 0.2


def reach(y):
    """How far the heap stands out at a height."""
    return FOOT + (HEAD - FOOT) * (y / HIGH) ** 0.85


def block(house, middle, size, turn, tip, tone, salt):
    """A stone broken square: a box whose corners have each been knocked in by a different amount."""
    frame = Matrix.Rotation(turn, 3, 'Y') @ Matrix.Rotation(tip, 3, 'X')
    half = Vector(size) * 0.5
    corners = {}
    for i, (sx, sy, sz) in enumerate((a, b, c) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)):
        knock = [1 - 0.3 * chance(i, salt, n) for n in range(3)]
        knock[1] = 1 - 0.16 * chance(i, salt, 7)
        corners[sx, sy, sz] = Vector(middle) + frame @ Vector((sx * half.x * knock[0], sy * half.y * knock[1], sz * half.z * knock[2]))
    lower = [corners[x, -1, z] for x, z in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    upper = [corners[x, 1, z] for x, z in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    # The upper edge is worn: a narrow slope round the top.
    centre = sum(upper, Vector()) / 4
    top = [p.lerp(centre, 0.16) + Vector((0, half.y * 0.12, 0)) for p in upper]
    worn = [p - Vector((0, half.y * 0.14, 0)) for p in upper]
    house.loft([lower, worn, top], tone, 64)


def drift(house, x, y, z, wide, deep, high, turn, sides=7):
    """Snow lying on a ledge."""
    rings = []
    for r, h in ((1.0, -0.03), (0.94, high * 0.55), (0.55, high)):
        rings.append([Vector((x, y + h, z)) + Matrix.Rotation(turn, 3, 'Y') @ Vector((
            wide * r * math.cos(2 * math.pi * k / sides) * (0.85 + 0.25 * chance(k, x, z)), 0, -deep * r * math.sin(2 * math.pi * k / sides) * (0.85 + 0.25 * chance(k, z, x)))) for k in range(sides)])
    house.loft(rings, SNOW, 70)


start()
house = House()
# What is behind the joints.
house.loft([[Vector((math.sin(-a) * (reach(y) - 0.17) , y, math.cos(-a) * (reach(y) - 0.17))) for a in (2 * math.pi * k / 7 for k in range(7))] for y in (0.0, 0.9, 1.5)], CORE)
y, course = -0.08, 0
while y < HIGH - 0.15:
    thick = 0.27 - 0.05 * y + 0.07 * (chance(course, 3.3) - 0.5)
    out = reach(max(0, y))
    count = max(1, round(2 * math.pi * out / 0.66)) if out > 0.33 else 1
    for k in range(count):
        a = 2 * math.pi * (k + 0.5 * (course % 2) + 0.24 * (chance(k, course) - 0.5)) / count
        deep = min(0.42, out)
        size = (2 * math.pi * out / count * 1.02, thick * (0.94 + 0.16 * chance(k, course, 5)), deep) if count > 1 else (0.52, thick, 0.44)
        middle = out - deep * 0.42 + 0.05 * (chance(k, course, 9) - 0.5) if count > 1 else 0
        block(house, (math.sin(a) * middle, y + thick / 2, math.cos(a) * middle), size, a + 0.22 * (chance(k, course, 2) - 0.5), 0.1 * (chance(k, course, 4) - 0.5),
              toned(STONE[int(chance(k, course, 6) * 5)], 0.94 + 0.1 * chance(k, course, 8)), course * 11.3 + k)
    y += thick * 0.95
    course += 1
TOP = y
# Stones that have slid off and lie against its foot, within the width the place keeps clear.
for k, (a, r, size) in enumerate(((0.5, 0.8, 0.28), (2.5, 0.78, 0.3), (4.4, 0.8, 0.26))):
    block(house, (math.sin(a) * r, 0.07, math.cos(a) * r), (size, 0.2, size * 0.8), a * 2.1, 0.12, STONE[k], 90 + k)
# The post, squared once and split by the weather, with an iron band round its head.
lean = Vector((0.05, 1, -0.03)).normalized()
foot, tip = Vector((0.03, TOP - 0.32, 0.02)), Vector((0.03, TOP - 0.32, 0.02)) + lean * 1.3
house.bar(foot, tip, (0, 0, 1), 0.1, 0.09, POST)
back = Vector((0, 0, 0.008))
house.bar(tip - lean * 0.16 - back, tip - lean * 0.1 - back, (0, 0, 1), 0.116, 0.106, IRON)
# The snow: on the top round the post, and on the ledges away from the sun.
drift(house, 0.0, TOP - 0.02, 0.0, 0.27, 0.23, 0.12, 0.3)
for a, h in ((2.7, 0.62), (3.5, 1.05), (4.0, 0.3), (2.0, 1.28)):
    r = reach(h) - 0.02
    drift(house, math.sin(a) * r, h, math.cos(a) * r, 0.2, 0.12, 0.08, a)
near = house.node('peakcairn')

# --- The far shape ------------------------------------------------------------------------------------------------------------------------
plain = House()
plain.loft([[Vector((math.sin(-a) * (r + 0.03), y, math.cos(-a) * (r + 0.03))) for a in (2 * math.pi * (k + 0.3 * i) / 7 for k in range(7))]
            for i, (y, r) in enumerate(((0.0, FOOT), (0.5, reach(0.45)), (1.0, reach(0.95)), (1.5, reach(1.45)), (TOP, 0.24)))], STONE[3])
plain.bar(foot, tip, (0, 0, 1), 0.11, 0.1, POST)
drift(plain, 0.0, TOP - 0.02, 0.0, 0.27, 0.23, 0.12, 0.3, 5)
far = plain.node('far')

bake_shade([near, far], reach=0.5, darkest=0.5)
take_after(far, [near], finest=0.5, within=3)
export('prop', __file__)
