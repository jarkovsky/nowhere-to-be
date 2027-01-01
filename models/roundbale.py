# A round bale of straw as the baler leaves it in the stubble or by a barn: a drum on its side, wound in net, its
# two ends showing the straw rolled in rings round a hollow middle, settled a hand into the ground under its own
# weight.
#
# Traced from one bale left in a stubble field, three photographs of it on Wikimedia Commons, from its end, from
# its side and three-quarter: "A round Bale in a Stubble Field - geograph.org.uk - 6601345.jpg", "… 6601361.jpg"
# and "… 6601408.jpg". Taken from them, with the stubble's rows 0.12 m apart as the measure:
#   - a drum 1.5 m across and 1.2 m long, its round flattened where it lies
#   - the net holds the straw smooth round it; the ends are rougher and darker, dished a hand deep round a hollow
#     middle 0.6 m across
#
# It lies across: its ends face left and right, and it would roll towards the front. X to the right, Y up, Z out of
# the front (see kit/house). It goes 0.1 m into the ground, for a yard that slopes.
#
# Blender -b --factory-startup -P models/roundbale.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

#: Its radius and its length, how many flats its round has, and how far it has settled.
R, LONG, SIDES, SUNK = 0.75, 1.2, 12, 0.1
#: The hollow of each end: its radius, and how far in it is.
HUB, DISH = 0.3, 0.06
#: Straw under its net, bleached where the sun has had it, and the darker ends.
STRAW = ['#d6bf78', '#cbb067', '#dcc885', '#c4a95f']
ENDS = ['#c9ad62', '#bfa257', '#d0b66d']
#: From far away: the net and the ends, each in one colour.
FAR_STRAW, FAR_END = '#c4ab66', '#c0a35a'

#: The middle of the drum: one flat lies level, SUNK under the ground.
HIGH = R * math.cos(math.pi / SIDES) - SUNK


def around(x, radius, k):
    turn = 2 * math.pi * (k + 0.5) / SIDES
    return Vector((x, HIGH - math.cos(turn) * radius, math.sin(turn) * radius))


def bale(house, sides=SIDES, plain=False):
    global SIDES
    kept, SIDES = SIDES, sides
    faces = []
    half = LONG / 2
    for k in range(sides):
        tone = FAR_STRAW if plain else toned(STRAW[int(chance(k, 4.3) * len(STRAW))], 0.95 + 0.1 * chance(k, 9.1))
        faces.append(([around(-half, R, k), around(-half, R, k + 1), around(half, R, k + 1), around(half, R, k)], tone))
    for side in (-1, 1):
        x = side * half
        if plain:
            faces.append(([around(x, R, k) for k in range(sides)], FAR_END))
            continue
        for k in range(sides):
            tone = toned(ENDS[int(chance(k, side, 2.7) * len(ENDS))], 0.96 + 0.08 * chance(k, side, 6.1))
            faces.append(([around(x, R, k), around(x, R, k + 1), around(x - side * DISH, HUB, k + 1), around(x - side * DISH, HUB, k)], tone))
        faces.append(([around(x - side * DISH, HUB, k) for k in range(sides)], toned(ENDS[1], 0.78)))
    house.solid(faces, 40)
    SIDES = kept


start()

house = House()
bale(house)
body = house.node('body')
bake_shade([body], reach=0.7, darkest=0.62)
darken_low(body, 0.0, 0.3, 0.12)

simple = House()
bale(simple, sides=8, plain=True)
far = simple.node('far')
bake_shade([far], reach=0.7, darkest=0.62)
darken_low(far, 0.0, 0.3, 0.12)
export('prop', __file__)
