# A fruit crate of thin slats: three to a side with a finger's gap between, nailed to a three-cornered post in
# each corner, on a board bottom. It comes empty, or heaped with fruit.
#
# Traced from the crate of apples in commons.wikimedia.org/wiki/File:Obstkiste.jpg. Taken from it, with an apple
# at 7.5 cm as the measure:
#   the crate       0.6 m long, 0.4 m wide and 0.31 m high
#   the slats       three to each side and end, 85 mm wide and a centimetre thick, of pale sawn wood gone a
#                   little grey, the ends' between the sides'
#   the corners     a three-cornered post inside each, which the crates stand on when they are stacked
#   the fruit       heaped a little over the rim in the middle, four by three of them on top
#
#   crate   the wood
#   fruit   the fruit, left white to take the colour of what is in it; leave it out and the crate is empty
#
# Its origin is the middle of its foot: X along it, Y up, Z across (see kit/house). Another stands on it 0.31 m up.
#
# Blender -b --factory-startup -P models/crate.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

LONG, WIDE, HIGH = 0.6, 0.4, 0.31
SLAT, THIN, GAP = 0.085, 0.01, 0.0225
WOOD, WHITE = '#b9965f', '#ffffff'
#: How big a fruit is, and how many lie along and across the top.
FRUIT, ALONG, ACROSS = 0.075, 4, 3


def wood(*salt):
    return toned(WOOD, 0.88 + 0.2 * chance(*salt))


start()
house = House()
x, z = LONG / 2, WIDE / 2
for row in range(3):
    low = row * (SLAT + GAP)
    for side in (-1, 1):
        # The sides run the whole length; the ends stand between them.
        house.box((-x, low, side * z - (THIN if side > 0 else 0)), (x, low + SLAT, side * z + (0 if side > 0 else THIN)), wood(row, side, 1))
        house.box((side * x - (THIN if side > 0 else 0), low, -z + THIN + 0.004), (side * x + (0 if side > 0 else THIN), low + SLAT, z - THIN - 0.004),
                  wood(row, side, 2))
for sx in (-1, 1):
    for sz in (-1, 1):
        corner = (sx * (x - THIN + 0.004), sz * (z - THIN + 0.004))
        outline = [corner, (corner[0] - sx * 0.05, corner[1]), (corner[0], corner[1] - sz * 0.05)]
        if sx * sz < 0:
            outline.reverse()
        house.loft([[(px, y, pz) for px, pz in outline] for y in (0.0, HIGH)], wood(sx, sz, 3))
house.box((-x + THIN - 0.004, 0.012, -z + THIN - 0.004), (x - THIN + 0.004, 0.012 + THIN, z - THIN + 0.004), toned(WOOD, 0.8))
crate = house.node('crate')

# The fruit: what shows of the top layer, on the dark between them.
house = House()
bed = HIGH - 0.075
house.box((-x + THIN + 0.002, 0.03, -z + THIN + 0.002), (x - THIN - 0.002, bed, z - THIN - 0.002), toned(WHITE, 0.45))
for i in range(ALONG):
    for j in range(ACROSS):
        fx = (i - (ALONG - 1) / 2) * (LONG - 0.06) / ALONG + (chance(i, j, 1) - 0.5) * 0.03
        fz = (j - (ACROSS - 1) / 2) * (WIDE - 0.05) / ACROSS + (chance(i, j, 2) - 0.5) * 0.03
        # Heaped: those in the middle lie higher.
        lift = 0.035 * math.cos(fx / LONG * math.pi) * math.cos(fz / WIDE * math.pi) + 0.012 * chance(i, j, 3)
        r = FRUIT * (0.9 + 0.2 * chance(i, j, 4))
        tone = toned(WHITE, 0.82 + 0.18 * chance(i, j, 5))
        house.lathe((fx, bed - 0.02 + lift, fz), [(r * 0.94, 0.0), (r, r * 0.5), (r * 0.64, r * 1.0), (0.0, r * 1.16)], tone, 5, 80,
                    phase=chance(i, j, 6) * 6.3)
fruit = house.node('fruit')
bake_shade([crate, fruit], reach=0.25, darkest=0.5)

# From far off: a box of its wood, and the fruit as a slab in it that stands a little over its rim, white as
# the fruit is to take the same colour.
simple = House()
simple.box((-x, 0.0, -z), (x, HIGH - 0.006, z), toned(WOOD, 0.96))
far = simple.node('far')
simple.box((-x + THIN + 0.002, HIGH - 0.03, -z + THIN + 0.002), (x - THIN - 0.002, HIGH + 0.03, z - THIN - 0.002), toned(WHITE, 0.86))
far_fruit = simple.node('far.fruit')
bake_shade([far, far_fruit], reach=0.25, darkest=0.5)
export('prop', __file__)
