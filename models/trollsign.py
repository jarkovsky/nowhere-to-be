# The sign that warns of trolls, traced from the one on Trollstigen: a warning triangle, red-bordered and white, with a
# troll walking across it in black, hunched under its pack, its nose before it and its tail behind; on a round steel
# pole set by a boulder in the gravel of the roadside. Photograph (Wikimedia Commons, kept while it was drawn in
# .probe/refs/trollsign): "Troll skiltet Trollstigen".
#
# What was taken from it:
#   the triangle    its side 15 times the pole across, which is 60 mm: 0.9 m; here it is 1.15, to be read from a car.
#                   The red border is an eleventh of the side; the corners are rounded
#   the troll       drawn round from the photograph, in its own pixels (TROLL below): 47 corners
#   the pole        up the back of the plate to two thirds of its height, held by two clamps; its foot by a pale
#                   boulder as long as the plate is wide
# The back of the plate is bare metal, as every sign's is.
#
# X to the right as you read it, Y up, Z out of its face (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.coast import far_node, seen_as  # noqa: E402
from kit.house import House, Place, chance, toned  # noqa: E402
from kit.wayside import rock  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

#: The triangle's side, how high its lower edge is, and how broad its border.
SIDE, FOOT = 1.15, 1.75
BORDER = SIDE / 11
RED, WHITE, BLACK, METAL, STEEL, CLAMP = '#c3302a', '#f3f0e6', '#232321', '#a9aeac', '#99a09c', '#7d8481'
STONE = '#b3b0a6'

#: The troll's outline on the photograph, in pixels across and down, where the triangle's side is 1165 long, the
#: middle of its lower edge at (662, 1220): from the top of its hair round by its pack, tail, legs, fist and nose.
TROLL = [
    (585, 625), (615, 610), (650, 615), (675, 650),
    (700, 678), (745, 682), (785, 720), (805, 790), (795, 860),
    (792, 905), (812, 958), (850, 975), (822, 992), (800, 960), (784, 930),
    (782, 1000), (776, 1042), (796, 1078), (740, 1090), (672, 1078), (718, 1050), (712, 1005), (688, 972),
    (668, 958),
    (652, 1005), (642, 1045), (642, 1088), (585, 1092), (522, 1078), (570, 1050), (586, 1005), (582, 920),
    (560, 882), (522, 908), (490, 895), (490, 862), (530, 845), (590, 826),
    (596, 790), (576, 768),
    (572, 738), (535, 730), (522, 718), (540, 682), (552, 700),
    (550, 662), (565, 640),
]


def triangle(side, low, radius, steps=2):
    """The outline of a triangle standing on its `side`, its lower edge at `low`, with its corners rounded."""
    high = side * math.sqrt(3) / 2
    corners = [(-side / 2, low), (side / 2, low), (0, low + high)]
    if not steps:
        return corners
    out = []
    for i, (x, y) in enumerate(corners):
        before, after = corners[i - 1], corners[(i + 1) % 3]
        ends = []
        for other in (before, after):
            far = math.hypot(other[0] - x, other[1] - y)
            ends.append((x + (other[0] - x) * radius / far, y + (other[1] - y) * radius / far))
        for k in range(steps + 1):
            t = k / steps
            # From one edge round to the next, by way of a point pulled in from the corner.
            a = (ends[0][0] * (1 - t) + x * t, ends[0][1] * (1 - t) + y * t)
            b = (x * (1 - t) + ends[1][0] * t, y * (1 - t) + ends[1][1] * t)
            out.append((a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t))
    return out


def boulder(to, at, size, deep, tone, salt, sides=7):
    """A boulder of the house `to` set in a bank: `size` is how far it reaches across, up and deep, and `deep` how far
    down it goes."""
    x, y, z = at
    a, b, c = size
    rings = []
    for k, (r, h) in enumerate(((1.08, -deep), (1.02, -0.3 * b), (0.95, 0.35 * b), (0.55, b))):
        ring = []
        for i in range(sides):
            turn = 2 * math.pi * (i + 0.5 * chance(salt, 1.3)) / sides
            reach = r * (0.82 + 0.36 * chance(i, salt, 2.7))
            ring.append(Vector((x + a * reach * math.cos(turn), y + h - 0.16 * b * chance(i, k, salt), z + c * reach * math.sin(turn))))
        rings.append(ring)
    to.loft(rings, tone)


start()
house = House()
face = Place((0, 0, 0), (1, 0, 0))
# The plate: red, with the white field a little proud of it and the troll a little proud of that; bare at the back.
house.plate(face, triangle(SIDE, FOOT, 0.045), -0.012, 0.012, RED, crease=50)
# The field's corners are as far in from the plate's as the border is broad, measured square to the edges.
inner = SIDE - 2 * BORDER * math.sqrt(3)
house.plate(face, triangle(inner, FOOT + BORDER, 0.02, steps=1), 0.0, 0.018, WHITE, crease=50)
house.plate(face, triangle(SIDE - 0.05, FOOT + 0.014, 0.04, steps=1), -0.019, 0.0, METAL, crease=50)
scale = SIDE / 1165
house.plate(face, [((x - 662) * scale, FOOT + (1220 - y) * scale) for x, y in TROLL], 0.004, 0.024, BLACK, crease=50)
# The pole behind it, and the two clamps that hold the plate to it.
house.lathe((0, 0, -0.058), [(0.038, -0.5), (0.038, FOOT + SIDE * 0.58), (0.03, FOOT + SIDE * 0.58 + 0.015)], STEEL, 8)
for v in (FOOT + 0.14, FOOT + 0.5):
    house.box((-0.14 if v < FOOT + 0.3 else -0.1, v - 0.025, -0.105), (0.14 if v < FOOT + 0.3 else 0.1, v + 0.025, -0.015), CLAMP, soft=True)
# A band round the pole where a sticker was, and the boulder at its foot with a smaller stone before it. The road's
# edge is a bank that falls away behind the sign, so the boulder goes a metre down into it.
house.lathe((0, 0, -0.058), [(0.042, 1.05), (0.042, 1.22)], toned(STEEL, 0.8), 8)
boulder(house, (0.3, 0.0, -0.16), (0.46, 0.4, 0.3), 1.1, STONE, 3)
rock(house, (-0.22, 0.0, 0.1), (0.13, 0.1, 0.11), toned(STONE, 0.9), 5, 5)
body = house.node('body')
bake_shade([body], reach=0.6, darkest=0.6)
darken_low(body, 0.0, 0.5, 0.12)

# --- From far away: the triangle with its field and a blot for the troll, on a stick by its boulder, each surface in the
# colour the sign shows there ------------------------------------------------------------------------------------------
simple = House()
simple.plate(face, triangle(SIDE, FOOT, 0.0, steps=0), -0.019, 0.012, RED)
simple.plate(face, triangle(inner, FOOT + BORDER, 0.0, steps=0), 0.0, 0.018, WHITE)
blot = [(-0.15, 0.13), (0.13, 0.13), (0.14, 0.45), (0.0, 0.6), (-0.1, 0.52), (-0.17, 0.33)]
simple.plate(face, [(u, FOOT + v) for u, v in blot], 0.004, 0.024, BLACK)
simple.lathe((0, 0, -0.058), [(0.04, -0.5), (0.04, FOOT + 0.3)], STEEL, 4, 100)
boulder(simple, (0.3, 0.0, -0.16), (0.46, 0.4, 0.3), 1.1, STONE, 3)
seen_as([far_node(simple, 'far')], [body], reach=0.6, proud=0.15)

export('prop', __file__)
