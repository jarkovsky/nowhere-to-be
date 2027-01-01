# A beehive of stacked boxes: a deep one for the brood and two shallower ones for the honey on a floor with a
# landing board, a sheet-metal lid over them with a block on it against the wind, the whole on two bearers.
#
# Traced from the hives in a meadow by the Lasszinssee in Brandenburg:
# commons.wikimedia.org/wiki/File:Langstroth_hive_on_a_meadow_next_to_the_Laßzinssee_03.jpg
# Taken from it, with a box at half a metre square as the measure:
#   the boxes       0.5 m square, the lowest 0.26 m high and the others 0.2 m, each with a hand hold cut in its
#                   sides; here they are left white, for an orchard paints each hive a colour of its own so the
#                   bees know their way home
#   the lid         of sheet metal, standing out 3 cm all round, with a block of concrete on it
#   the floor       stands out in front, where a board slopes down to the grass for the bees to land on, and
#                   the way in is a slot along the foot of the lowest box
#
#   boxes   the three boxes: tint this
#   stand   the bearers, the floor and its board, the way in, the lid and the block
#
# Its origin is the middle of its foot: X to the right as one stands before the way in, Y up, Z out of the front
# (see kit/house). It is 1.0 m high to the top of the block.
#
# Blender -b --factory-startup -P models/beehive.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import House, toned  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

HALF, FLOOR = 0.25, 0.14
BOXES = [0.26, 0.2, 0.2]
WHITE, TIMBER, SHEET, BLOCK, DARK = '#ffffff', '#7b6a55', '#5f625d', '#a9a79f', '#2b2622'
TOP = FLOOR + sum(BOXES)

start()
house = House()
low = FLOOR
for k, (high, tone) in enumerate(zip(BOXES, (0.93, 1.0, 0.96))):
    # Each stands a hair in from the one under it, so the joint between them shows.
    half = HALF - 0.004 * (k % 2)
    house.box((-half, low, -half), (half, low + high + 0.004, half), toned(WHITE, tone))
    # The hand holds, in the front and in both sides.
    hold = low + high * 0.62
    house.box((-0.06, hold, half - 0.004), (0.06, hold + 0.03, half + 0.004), toned(WHITE, 0.5))
    for side in (-1, 1):
        house.box((side * half - 0.004, hold, -0.06), (side * half + 0.004, hold + 0.03, 0.06), toned(WHITE, 0.5))
    low += high
boxes = house.node('boxes')

house = House()
for x in (-0.17, 0.17):
    house.box((x - 0.04, -0.06, -HALF - 0.02), (x + 0.04, FLOOR - 0.036, HALF + 0.02), TIMBER)
house.box((-HALF - 0.01, FLOOR - 0.04, -HALF - 0.01), (HALF + 0.01, FLOOR + 0.004, HALF + 0.09), toned(TIMBER, 1.15))
# The landing board, from the floor's edge down to the grass.
house.loft([[(x, FLOOR - 0.012, HALF + 0.086), (x, FLOOR - 0.03, HALF + 0.086), (x, -0.04, HALF + 0.4), (x, -0.022, HALF + 0.4)] for x in (-0.21, 0.21)],
           toned(TIMBER, 1.25))
house.box((-0.15, FLOOR, HALF - 0.004), (0.15, FLOOR + 0.022, HALF + 0.006), DARK)
house.box((-HALF - 0.03, TOP, -HALF - 0.03), (HALF + 0.03, TOP + 0.075, HALF + 0.03), SHEET, bevel=0.012, top=toned(SHEET, 1.2))
house.box((-0.16, TOP + 0.071, -0.11), (0.1, TOP + 0.17, 0.05), BLOCK, bevel=0.01)
stand = house.node('stand')
bake_shade([boxes, stand], reach=0.3, darkest=0.5)
darken_low(stand, 0.0, 0.12, 0.25)

# From far off: the boxes as one block, white as they are to take the same paint, on the stand as another and
# under the lid.
simple = House()
simple.box((-HALF, FLOOR - 0.004, -HALF), (HALF, TOP + 0.004, HALF), toned(WHITE, 0.96))
far_boxes = simple.node('far.boxes')
simple.box((-HALF - 0.01, -0.06, -HALF - 0.02), (HALF + 0.01, FLOOR, HALF + 0.09), toned(TIMBER, 1.08))
simple.box((-HALF - 0.03, TOP, -HALF - 0.03), (HALF + 0.03, TOP + 0.075, HALF + 0.03), SHEET, top=toned(SHEET, 1.2))
far = simple.node('far')
bake_shade([far_boxes, far], reach=0.3, darkest=0.5)
darken_low(far, 0.0, 0.12, 0.25)
export('prop', __file__)
