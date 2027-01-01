# A fruit picker's ladder: two poles that stand wide apart at the foot and come together towards the top, so that
# it stands firm in the grass and goes in between the boughs, with rungs let through them.
#
# Traced from the ladder being carried to an apple tree in commons.wikimedia.org/wiki/File:Appelsplukken_PK-F-A.03354.jpg,
# here at the length for a tree of half that height. Taken from it, with the man's height as the measure:
#   the poles       round, 5 cm thick at the foot and less at the top, cut to a point where they go in the ground;
#                   0.7 m apart at the foot and 0.3 m at the top
#   the rungs       0.29 m apart, the first that far off the ground
#   the wood        pale, barked and gone grey
#
# Its origin is on the ground between its feet. It stands upright here: X along the rungs, Y up, and Z the way it
# is leant (see kit/house); the game leans it against its tree. It is 3.3 m long.
#
# Blender -b --factory-startup -P models/ladder.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

LONG, FOOT, TOP, STEP = 3.3, 0.35, 0.15, 0.29
WOOD = '#a8997c'


def half(y):
    """How far from the middle a pole is at the height `y`."""
    return FOOT + (TOP - FOOT) * y / LONG


def pole(house, side):
    """One pole, pointed at the foot and thinner towards the top."""
    rings = []
    for y, r in ((-0.12, 0.006), (0.06, 0.026), (LONG * 0.5, 0.023), (LONG, 0.019)):
        rings.append([(side * half(y) + math.cos(2 * math.pi * k / 5) * r, y, math.sin(2 * math.pi * k / 5) * r) for k in range(5)])
    return house.loft(rings, [toned(WOOD, 0.9 + 0.05 * k) for k in range(5)], 80, ends=toned(WOOD, 1.15))


start()
house = House()
for side in (-1, 1):
    pole(house, side)
for k in range(1, int(LONG / STEP)):
    y = k * STEP
    reach = half(y) + 0.035
    house.beam((-reach, y, 0.0), (reach, y, 0.0), 0.026, 0.032, toned(WOOD, 0.92 + 0.16 * chance(k, 4.1)))
ladder = house.node('ladder')
bake_shade([ladder], floor=False, reach=0.3, darkest=0.6)

# From far off: the two poles and every third rung.
simple = House()
for side in (-1, 1):
    simple.beam((side * FOOT, 0.0, 0.0), (side * TOP, LONG, 0.0), 0.045, 0.045, WOOD)
for k in range(2, int(LONG / STEP), 3):
    simple.beam((-half(k * STEP), k * STEP, 0.0), (half(k * STEP), k * STEP, 0.0), 0.03, 0.03, WOOD)
far = simple.node('far')
bake_shade([far], floor=False, reach=0.3, darkest=0.7)
export('prop', __file__)
