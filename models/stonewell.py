# A village well: a low ring of rubble stone on a concrete footing, shut with a concrete lid cast in two pieces,
# and on the lid a black cast-iron pitcher pump, its long spout out over the rim.
#
# Traced from the well by the lane at Rojetín in the Vysočina highlands, photographed in September 2011:
# commons.wikimedia.org/wiki/File:Rojetín-studna_v_obci.jpg. One photograph, three-quarter from the pump's side;
# the ring is round, so the far side is taken to be as the near one. Taken from it, with the pump's 0.62 m from the
# lid to the top of its lever as the measure:
#   the ring     1.45 m across and 0.72 m out of the ground: a footing of concrete a hand high, then four courses
#                of rubble of a hand and a half to two hands, each stone one to two hands long, in the warm
#                browns and greys of the field stone, none like its neighbour
#   the lid      a concrete disc 1.52 m across and 0.1 m thick, in two pieces that meet off the middle
#   the pump     by the rim: a foot, a barrel 0.1 m through with a band round its middle, open at the top; a spout
#                0.06 m through that comes out level and then falls away over the rim; a lever hinged on a horn at
#                the back of the barrel's mouth, curving down behind it
#
# The footing goes a metre into the ground, for a yard that slopes.
#
# The spout is the front: X to the right as one stands before it, Y up, Z out of the front (see kit/house).
#
# Blender -b --factory-startup -P models/stonewell.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

#: The ring: its radius, its sides, the footing's top, where each course begins and the last ends.
RING, SIDES, FOOTING, COURSES = 0.725, 14, 0.1, (0.09, 0.27, 0.42, 0.58, 0.72)
#: The lid: its radius, its thickness, where its two pieces meet, and the gap between them.
LID, THICK, JOINT, GAP = 0.76, 0.1, 0.16, 0.014
SUNK = 1.0
#: Field stone, a family of warm browns and greys a step apart; concrete, old and older; cast iron.
STONES = ['#a89078', '#9a8069', '#b39c84', '#8f7a66', '#a3866c', '#98887a', '#ac9578']
CONCRETE, OLD, IRON = '#aaa69a', '#908d83', '#2c2b29'
#: Where the pump stands on the lid.
PUMP = (0.0, COURSES[-1] + THICK, 0.47)


def around(k, radius, height):
    turn = 2 * math.pi * k / SIDES
    return Vector((math.sin(turn) * radius, height, math.cos(turn) * radius))


def level(u, v, d):
    """A place to draw on that lies flat: across, towards the front, and up."""
    return Vector((u, d, v))


def piece(house, left, tone, lift):
    """The lid's piece on one side of the joint: the round cut off along a line across it."""
    edge = JOINT - GAP / 2 if left else JOINT + GAP / 2
    # Where the line leaves the round, as turns from the front.
    near = math.asin(edge / LID)
    far = math.pi - near
    first, last = (far, near + 2 * math.pi) if left else (near, far)
    count = max(2, round((last - first) / (2 * math.pi / 14)))
    turns = [first + (last - first) * k / count for k in range(count + 1)]
    ring = [(math.sin(turn) * LID, math.cos(turn) * LID) for turn in turns]
    top = COURSES[-1]
    house.plate(level, ring, top + lift, top + THICK + lift, toned(tone, 0.9), face=tone)


start()

house = House()
# The footing.
house.lathe((0, 0, 0), [(0.8, -SUNK), (0.8, FOOTING - 0.03), (0.77, FOOTING), (0.0, FOOTING)], OLD, sides=10)
# The ring: each course cut into stones one or two sides long, starting somewhere else on each.
faces = []
for row, (low, high) in enumerate(zip(COURSES, COURSES[1:])):
    k = row * 5 % 3
    stone = 0
    last = None
    done = 0
    while done < SIDES:
        long = 2 if chance(row, stone, 2.9) < 0.55 and done + 2 <= SIDES else 1
        pick = int(chance(row, stone, 6.3) * len(STONES))
        if STONES[pick] == last:
            pick = (pick + 2) % len(STONES)
        last = STONES[pick]
        tone = toned(last, 0.92 + 0.14 * chance(row, stone, 1.7))
        for _ in range(long):
            faces.append(([around(k, RING, low), around(k + 1, RING, low), around(k + 1, RING, high), around(k, RING, high)], tone))
            k += 1
        done += long
        stone += 1
faces.append(([around(k, RING, COURSES[0]) for k in range(SIDES)], OLD))
faces.append(([around(k, RING, COURSES[-1]) for k in range(SIDES)], OLD))
house.solid(faces)
# The lid.
piece(house, True, CONCRETE, 0.0)
piece(house, False, toned(CONCRETE, 0.93), 0.006)

# The pump.
px, py, pz = PUMP
house.lathe(PUMP, [(0.085, -0.004), (0.085, 0.022), (0.05, 0.045), (0.05, 0.4), (0.066, 0.42), (0.066, 0.5), (0.0, 0.5)], IRON, sides=6)
house.pipe([(px, py + 0.31, pz + 0.03), (px, py + 0.315, pz + 0.19), (px, py + 0.25, pz + 0.3), (px, py + 0.13, pz + 0.42)], 0.03, toned(IRON, 1.15), sides=5)
# The horn at the back of the mouth, and the lever hinged on it.
house.box((px - 0.014, py + 0.44, pz - 0.1), (px + 0.014, py + 0.6, pz - 0.05), IRON)
house.pipe([(px, py + 0.56, pz + 0.03), (px, py + 0.62, pz - 0.075), (px, py + 0.52, pz - 0.15), (px, py + 0.3, pz - 0.17), (px, py + 0.13, pz - 0.13)], 0.015, toned(IRON, 1.2), sides=4)
body = house.node('body')
bake_shade([body], reach=0.5, darkest=0.6)
darken_low(body, 0.0, 0.35, 0.14)

# From far off: the footing, the ring and its lid as three drums, and the pump as a post on it.
simple = House()
simple.lathe((0, 0, 0), [(0.8, -SUNK), (0.8, FOOTING), (0.0, FOOTING)], OLD, sides=8)
simple.lathe((0, 0, 0), [(RING, FOOTING - 0.01), (RING, COURSES[-1])], '#9d8a76', sides=8)
simple.lathe((0, 0, 0), [(LID, COURSES[-1] - 0.005), (LID, COURSES[-1] + THICK), (0.0, COURSES[-1] + THICK)], CONCRETE, sides=8)
simple.box((px - 0.05, py, pz - 0.05), (px + 0.05, py + 0.5, pz + 0.05), IRON)
bake_shade([simple.node('far')], reach=0.5, darkest=0.7)
export('prop', __file__)
