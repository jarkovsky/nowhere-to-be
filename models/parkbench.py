# A wooden bench to sit on by the water, at a viewpoint, outside a house: two planks for a seat and two boards
# for a back on a pair of sawn frames, grey with years out of doors.
#
# Traced from a bench in the old town of Oberursel in the Taunus (50.2029 N, 8.5749 E), photographed in January
# 2024: commons.wikimedia.org/wiki/File:Bench,_Oberursel_(Taunus)_(LRM_20240128_131421).jpg (Matti Blume,
# CC BY-SA 4.0). Taken from it, with the seat's height of 0.45 m as the measure:
#   the seat      two planks 2.0 m long, 0.2 m wide and 0.045 m thick with a gap between, standing out 0.16 m
#                 past the frames at either end
#   the back      two boards 0.15 m wide on the front of the back posts, their top 0.87 m off the ground
#   each frame    a front leg and a back post, each of two timbers 0.045 by 0.07 m with a third of that between
#                 them, and clasped between those a bearer under the seat and a rail near the ground
#   the wood      bare, weathered silver grey, darker and a little green where it stands on the ground
#
# The sitter looks out of the front: X to the right as one stands before it, Y up, Z out of the front (see kit/house).
#
# Blender -b --factory-startup -P models/parkbench.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

LONG, SEAT, TOP = 2.0, 0.45, 0.87
#: The middle of each frame from the middle of the bench, and where its front legs and back posts stand.
FRAME, FRONT, BACK = 0.84, 0.14, -0.2
#: A timber of a leg, across and through, and the gap between the two of a pair.
ACROSS, THROUGH, GAP = 0.045, 0.07, 0.036
WOOD = '#a59e90'


def grey(*salt):
    return toned(WOOD, 0.9 + 0.2 * chance(*salt))


def plank(house, x0, x1, low, high, z0, z1, salt, lift=0.0):
    """A plank along the bench, its sawn ends darker and one end a hair higher than the other, as a board that
    has dried out of true lies."""
    tone = grey(salt, 1.3)
    ends = toned(tone, 0.78)
    rings = [[(x, low + rise, z0), (x, low + rise, z1), (x, high + rise, z1), (x, high + rise, z0)] for x, rise in ((x0, 0.0), (x1, lift))]
    house.loft(rings, [toned(tone, 0.85), toned(tone, 0.92), tone, toned(tone, 0.92)], ends=ends)


def frame(house, x, salt):
    for k, side in enumerate((-1, 1)):
        at = x + side * (GAP + ACROSS) / 2
        # The front leg stops under the seat; the back post goes on up to carry the back.
        house.box((at - ACROSS / 2, 0.0, FRONT - THROUGH / 2), (at + ACROSS / 2, SEAT - 0.045, FRONT + THROUGH / 2), grey(salt, k, 2.0))
        house.box((at - ACROSS / 2, 0.0, BACK - THROUGH / 2), (at + ACROSS / 2, TOP - 0.035, BACK + THROUGH / 2), grey(salt, k, 5.0),
                  top=toned(WOOD, 0.74))
    # Clasped between each pair: the bearer the seat lies on, and the rail near the ground.
    house.box((x - GAP / 2, SEAT - 0.045 - 0.085, BACK - THROUGH / 2 - 0.03), (x + GAP / 2, SEAT - 0.045, FRONT + THROUGH / 2 + 0.035), grey(salt, 7.0))
    house.box((x - GAP / 2, 0.085, BACK - THROUGH / 2 - 0.02), (x + GAP / 2, 0.155, FRONT + THROUGH / 2 + 0.02), grey(salt, 9.0))
    # The heads of the bolts through them.
    for z, y in ((FRONT, SEAT - 0.09), (BACK, SEAT - 0.09), (FRONT, 0.12), (BACK, 0.12)):
        for side in (-1, 1):
            out = x + side * (GAP / 2 + ACROSS)
            house.box((min(out, out + side * 0.006), y - 0.011, z - 0.011), (max(out, out + side * 0.006), y + 0.011, z + 0.011), '#4a4844')


start()

house = House()
for k, x in enumerate((-FRAME, FRAME)):
    frame(house, x, k)
# The seat: two planks, the front one standing out a little past the legs.
plank(house, -LONG / 2, LONG / 2 + 0.008, SEAT - 0.045, SEAT, BACK - 0.02, -0.004, 1, lift=0.004)
plank(house, -LONG / 2 + 0.012, LONG / 2, SEAT - 0.045, SEAT, 0.008, FRONT + THROUGH / 2 + 0.045, 2, lift=-0.003)
# The back: two boards on the front of the posts.
front = BACK + THROUGH / 2
plank(house, -LONG / 2 + 0.03, LONG / 2 - 0.02, 0.565, 0.715, front, front + 0.03, 3)
plank(house, -LONG / 2 + 0.02, LONG / 2 - 0.035, 0.722, TOP, front, front + 0.03, 4, lift=0.003)
body = house.node('body')
bake_shade([body], reach=0.5, darkest=0.55)
darken_low(body, 0.0, 0.2, 0.16)

# From far off: the seat, the back and the two frames, with their posts, as blocks.
simple = House()
simple.box((-LONG / 2, SEAT - 0.045, BACK - 0.02), (LONG / 2, SEAT, FRONT + 0.08), WOOD)
simple.box((-LONG / 2, 0.565, front), (LONG / 2, TOP, front + 0.03), WOOD)
for x in (-FRAME, FRAME):
    simple.box((x - 0.06, 0.0, BACK - 0.035), (x + 0.06, SEAT - 0.045, FRONT + 0.035), toned(WOOD, 0.9))
    simple.box((x - 0.06, SEAT - 0.045, BACK - 0.035), (x + 0.06, TOP - 0.035, front), toned(WOOD, 0.9))
far = simple.node('far')
bake_shade([far], reach=0.5, darkest=0.6)
export('prop', __file__)
