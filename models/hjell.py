# A rack for drying stockfish (hjell) as they stand along the shores of Lofoten, in pieces that the game lays end to end:
# a bay, and the last frame that ends the row. Traced from a rack at Svolvær: round poles leant against one another
# in pairs like the letter A, a pole along the top where they cross, thin birch rails along both slopes, and the cod hung
# over those by their tails, two and two. Photographs (Wikimedia Commons, kept while it was drawn in .probe/refs/hjell):
# "svolvaer" (a row of ten bays from its end), "a-frame", "end-net" (the frame), "stockfisch" (the fish close to).
#
# What was taken from them, in metres, a cod being 0.55 long as it hangs:
#   the frames of poles 0.14 thick, crossing a hand below their tops, and standing apart at the foot by 0.6 of their height
#   the rails 0.07 thick, a fish's length and a little more apart along the slope, every one of another length, so that
#   they jut out unevenly past the last frame and lap over one another at each of the others
#   the lowest rail bare, the fish on the three in the middle of each slope, the two at the top still empty
# What is not Svolvær's: the height, 4.3 where theirs is 6 or more, and the bays, 2.75 long.
#
#   bay   its origin is the ground in the middle of the frame at its near end; it runs out to the right of that, 2.75
#         long, and has no frame at its far end
#   end   the last frame, its origin the same, with what juts out past it
#
# X to the right along the rack, Y up, Z out of the one slope (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

BAY = 2.75
TOP, FOOT = 4.0, 1.25                                  # where the poles cross, and how far from the middle they stand
POLE, RAIL = ['#75654c', '#7f6f55'], ['#b39a72', '#a68d67', '#bda67f']
FISH = ['#c9bea6', '#b5a88f', '#d6ccb6', '#a3967f', '#c0b295']
RAILS = [1.15, 1.85, 2.5, 3.1, 3.6]                    # how high each rail of a slope lies
HUNG = (1, 2, 3)                                       # and which of them have fish on them


def slope(y):
    """How far from the middle a slope is at the height `y`."""
    return FOOT * (1 - y / TOP)


def frame(house, x, salt=0):
    """Two poles leant together at `x`, down into the ground, the one passing just beside the other."""
    for side in (-1, 1):
        at = x + side * 0.067
        low, high = -0.7, TOP + 0.3
        a, b = Vector((at, low, side * slope(low))), Vector((at, high, side * slope(high)))
        house.beam(a, b, 0.125, 0.125, POLE[(salt + (side > 0)) % 2], up=(1, 0, 0))
    # The tie between them that the lowest poles are kept apart by.
    y = 2.15
    house.beam((x - 0.13, y, -slope(y) - 0.12), (x - 0.13, y, slope(y) + 0.12), 0.07, 0.11, POLE[1])


def rails(house, x0, x1, salt):
    """The rails of both slopes and the pole along the top, from about `x0` to about `x1`."""
    for side in (-1, 1):
        out = Vector((0, FOOT, side * TOP)).normalized()
        for k, y in enumerate(RAILS):
            a = x0 - 0.1 - 0.3 * chance(k, side, salt)
            b = x1 + 0.1 + 0.16 * chance(k, side, salt + 1)
            # Alternate bays' ends lie over and under one another.
            lift = 0.0
            foot = Vector((0, y, side * slope(y))) + out * (0.075 + lift)
            house.bar(foot + Vector((a, -0.01, 0)), foot + Vector((b, 0.035, 0)), out, 0.075, 0.06, RAIL[int(chance(k, side, salt + 2) * 3)])
    house.beam((x0 - 0.25, TOP + 0.13, 0), (x1 + 0.12, TOP + 0.16, 0), 0.09, 0.09, RAIL[0])


def cod(house, at, long, tone, turn):
    """A cod hung by its tail from `at`: split and dried, broad from its middle down, and cut off blunt where its head was."""
    side = Vector((math.cos(turn), 0, math.sin(turn)))
    face = Vector((-side.z, 0, side.x))
    top = Vector(at)
    waist = top - Vector((0, long * 0.5, 0))
    a, b, c = waist - side * 0.11, waist + side * 0.11, waist + face * 0.075
    low = top - Vector((0, long, 0)) + face * 0.01
    d, e = low - side * 0.065, low + side * 0.075
    dark = toned(tone, 0.82)
    house.solid([([b, a, top], dark), ([a, c, top], tone), ([c, b, top], tone), ([a, b, e, d], dark), ([c, a, d], tone), ([b, c, e], tone), ([c, d, e], tone)],
                180)


start()
house = House()
frame(house, 0)
rails(house, 0, BAY, 1)
COUNT = 10
for side in (-1, 1):
    for k in HUNG:
        y = RAILS[k]
        for n in range(COUNT):
            # Two and two, over the rail.
            x = 0.24 + side * 0.055 + (BAY - 0.34) * (n + 0.5 + (0.06 if n % 2 == 0 else -0.06)) / COUNT
            salt = n + k * 17 + side * 5
            cod(house, (x, y + 0.03, side * (slope(y) + 0.085 + 0.02 * (n % 2))), 0.52 + 0.1 * chance(salt, 1), FISH[int(chance(salt, 2) * 5)],
                (chance(salt, 3) - 0.5) * 1.1)
bay = house.node('bay')
bake_shade([bay], reach=0.5, darkest=0.55)
darken_low(bay, 0.0, 0.8, 0.08)

frame(house, 0)
for side in (-1, 1):
    out = Vector((0, FOOT, side * TOP)).normalized()
    for k in (0, 2, 4):
        y = RAILS[k]
        foot = Vector((0, y - 0.07, side * slope(y - 0.07))) + out * 0.075
        house.bar(foot + Vector((-0.5, 0, 0)), foot + Vector((0.3 + 0.35 * chance(k, side), 0.02, 0)), out, 0.07, 0.055, RAIL[(k + 1) % 3])
end = house.node('end')
bake_shade([end], reach=0.5, darkest=0.55)
darken_low(end, 0.0, 0.8, 0.08)

# --- From far away: the poles of the frame, the one along the top, and each rail's fish as one strip, which is what
# they come together to -------------------------------------------------------------------------------------------------
WHOLE = '#aca089'
for side in (-1, 1):
    at = side * 0.067
    house.beam((at, -0.7, side * slope(-0.7)), (at, TOP + 0.3, side * slope(TOP + 0.3)), 0.125, 0.125, POLE[side > 0], up=(1, 0, 0))
    for k in HUNG:
        # The uppermost reaches down to the one below it, which has no rail of its own to hang from.
        high, low = RAILS[k] + 0.02, RAILS[k] - (0.6 if k == HUNG[-1] else 0.45)
        z = side * (slope(RAILS[k]) + 0.1)
        house.loft([[Vector((x, high, z)), Vector((x, low, z + side * 0.03)), Vector((x, low, z - side * 0.03)), Vector((x, high, z - side * 0.06))]
                    for x in (0.27, BAY - 0.14)], WHOLE)
    for y in RAILS[:2] + RAILS[3:]:
        house.bar((-0.2, y, side * (slope(y) + 0.07)), (BAY + 0.15, y, side * (slope(y) + 0.07)), (0, 0.3, side), 0.075, 0.06, RAIL[1])
house.beam((-0.25, TOP + 0.14, 0), (BAY + 0.12, TOP + 0.14, 0), 0.09, 0.09, RAIL[0])
far_bay = house.node('far.bay')
bake_shade([far_bay], reach=0.5, darkest=0.55)

export('prop', __file__)
