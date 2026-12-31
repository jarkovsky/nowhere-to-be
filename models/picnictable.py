# The table with a bench down each side, all on two frames, that stands out in front of a mountain hut: stained dark,
# the tops worn paler. Traced from the ones in the yard of the hut on Šerlich: the top of five boards 2 m long and
# 74 cm up, each bench one broad plank 45 cm up, a pair of splayed legs at each end tied by a rail that carries the
# benches, and a strut from each rail up under the middle of the top.
#
# Two nodes, the table along X about its middle: `table`, whose legs go 3 cm into the ground, and `far`.
#
# Blender -b --factory-startup -P models/picnictable.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

STAIN, WORN = '#4b3526', '#6d5039'
LONG, TOP, SEAT = 2.0, 0.74, 0.45
#: Where the frames stand along the table, how far out the benches are, and how thick a board is.
FRAME, OUT, BOARD = 0.72, 0.63, 0.04

start()
house = House()
# The top: five boards with a finger's breadth between them.
for k in range(5):
    z = (k - 2) * 0.148
    house.box((-LONG / 2 - 0.01 * chance(k), TOP - BOARD, z - 0.07), (LONG / 2 + 0.01 * chance(k, 2), TOP, z + 0.07), toned(STAIN, 0.95 + 0.1 * chance(k, 3)), bevel=0.006,
              top=toned(WORN, 0.94 + 0.12 * chance(k, 4)))
for side in (-1, 1):
    house.box((-LONG / 2, SEAT - BOARD, side * OUT - 0.13), (LONG / 2, SEAT, side * OUT + 0.13), STAIN, bevel=0.006, top=toned(WORN, 0.96 + 0.08 * chance(side, 5)))
for end in (-1, 1):
    x = end * FRAME
    for side in (-1, 1):
        house.beam((x, -0.03, side * 0.69), (x, TOP - BOARD - 0.028, side * 0.24), 0.1, 0.045, STAIN, up=(1, 0, 0), soft=False)
    inside = x - end * 0.0455
    # The rail under the benches, the cleat under the top, and the strut between them.
    house.box((inside - 0.0225, SEAT - BOARD - 0.09, -OUT - 0.11), (inside + 0.0225, SEAT - BOARD - 0.001, OUT + 0.11), toned(STAIN, 0.92))
    house.box((inside - 0.0225, TOP - BOARD - 0.08, -0.34), (inside + 0.0225, TOP - BOARD - 0.001, 0.34), toned(STAIN, 0.92))
    house.beam((inside - end * 0.03, SEAT - BOARD - 0.05, 0), (end * 0.2, TOP - BOARD - 0.03, 0), 0.07, 0.045, toned(STAIN, 0.88), up=(0, 0, 1), soft=False)
body = house.node('table')
house.box((-LONG / 2, TOP - BOARD, -0.366), (LONG / 2, TOP, 0.366), WORN)
for side in (-1, 1):
    house.box((-LONG / 2, SEAT - BOARD, side * OUT - 0.13), (LONG / 2, SEAT, side * OUT + 0.13), WORN)
for end in (-1, 1):
    house.box((end * FRAME - 0.03, -0.03, -0.66), (end * FRAME + 0.03, SEAT - BOARD - 0.003, 0.66), STAIN)
    house.box((end * FRAME - 0.03, SEAT, -0.3), (end * FRAME + 0.03, TOP - BOARD - 0.003, 0.3), STAIN)
far = house.node('far')
bake_shade([body], reach=0.5, darkest=0.5)
bake_shade([far], reach=0.5, darkest=0.5)
export('prop', __file__)
