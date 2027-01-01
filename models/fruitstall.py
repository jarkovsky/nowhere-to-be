# A roadside stall where a farm sells what it grows and trusts the buyer to pay: two stout round posts, a roof of
# corrugated iron on heavy timbers over them, a broad tray of boards between the posts to set the produce out
# on, a board hung under the roof to say what there is, and a box for the money.
#
# Traced from the honesty stall by the road in the Boyne Valley, Queensland:
# commons.wikimedia.org/wiki/File:Boyne_Valley_Honesty_Stall.JPG. Taken from it, with the tray at 0.9 m off the
# ground as the measure:
#   the posts       round, 0.3 m thick, 2.9 m apart and 2.4 m out of the ground; weathered grey there, here a
#                   warm grey-brown, since a cold grey in the roof's shade reads as lavender and not as wood
#   the roof        corrugated iron, 4.2 m long and 2.6 m from front to back, falling a little to the back, on
#                   three purlins that lie on a bearer across the head of each post; all the timber dark
#   the tray        boards between the posts with a rim a hand high all round, 1.0 m from front to back, on a
#                   bearer bolted to each post and a brace under it
#   the board       1.5 m long, hung by two chains from the middle purlin: a chalk board there, here painted
#                   pale with an apple and a pear on it, since this one stands at the foot of an orchard
#   the money box   blue, at one end of the tray
#
# Its origin is on the ground midway between the posts: X to the right as one stands before it, Y up, Z out of the
# front, towards the road (see kit/house). The tray's boards are 0.9 m up: what is for sale is set on them.
#
# Blender -b --factory-startup -P models/fruitstall.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import House, Place, toned  # noqa: E402
from kit.valley import brace, pile, squared  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

#: Where the posts stand and how thick they are; how high the tray's boards are and half its depth.
POST, THICK, TRAY, DEEP = 1.45, 0.15, 0.9, 0.5
#: Half the roof's length and depth, how much it rises for each metre to the front, and how high the top of the
#: bearers is over the posts' middle.
ROOF_X, ROOF_Z, FALL, HEAD = 2.1, 1.3, 0.14, 2.55
WAVES, WAVE = 22, 0.04
POSTS, DARK, BOARDS, IRON = '#8c7459', '#4a3a30', ['#7d4f3c', '#74483a', '#865843'], '#9da3a2'
PALE, FRAME, BOX, CHAIN = '#d8bd8a', '#6f4334', '#2f5fa8', '#55524e'
APPLE, PEAR, LEAF, STALK = '#c4382a', '#d6bf4a', '#5d8a3e', '#6b4a2e'
UP = (0, 1, -FALL)

start()
house = House()
inner = POST - THICK
for side in (-1, 1):
    pile(house, side * POST, 0.0, -0.4, HEAD - 0.12, THICK, (POSTS, toned(POSTS, 1.12)), salt=side)
    # The bearer across its head, which carries the purlins.
    squared(house, (side * POST, HEAD - 0.08 - 1.15 * FALL, -1.15), (side * POST, HEAD - 0.08 + 1.15 * FALL, 1.15), 0.09, 0.16, DARK)
    # The bearer under the tray, let into the post, and its brace.
    x0, x1 = sorted((side * (inner - 0.06), side * (inner + 0.04)))
    house.box((x0, TRAY - 0.14, -DEEP + 0.02), (x1, TRAY - 0.031, DEEP - 0.02), toned(DARK, 1.1))
    brace(house, (side * (inner + 0.01), 0.42, 0.05), (side * (inner + 0.01), TRAY - 0.14, 0.4), 0.07, 0.05, toned(DARK, 1.2))
for z in (-0.95, 0.0, 0.95):
    y = HEAD + 0.056 + z * FALL
    squared(house, (-ROOF_X + 0.1, y, z), (ROOF_X - 0.1, y, z), 0.07, 0.12, toned(DARK, 0.92), UP)

# The iron: its waves run from front to back, and it is laid in sheets, no two weathered alike.
low = HEAD + 0.112
rings = []
for z in (ROOF_Z, -ROOF_Z):
    top = [(-ROOF_X + k * ROOF_X / WAVES, low + z * FALL + (WAVE if k % 2 else 0.006), z) for k in range(2 * WAVES + 1)]
    rings.append(top + [(ROOF_X, low + z * FALL - 0.006, z), (-ROOF_X, low + z * FALL - 0.006, z)])
sheets = [toned(IRON, tone) for tone in (1.0, 0.93, 1.05, 0.96, 1.02)]
around = [sheets[min(k * len(sheets) // (2 * WAVES), len(sheets) - 1)] for k in range(2 * WAVES)] + [toned(IRON, 0.7)] * 3
house.loft(rings, around, 70, ends=toned(IRON, 0.8))

# The tray: boards from post to post, and a rim round them.
house.deck((-inner, TRAY, -DEEP), (inner, TRAY, DEEP), BOARDS, 6, thick=0.035)
for z in (-1, 1):
    z0, z1 = sorted((z * (DEEP - 0.004), z * (DEEP + 0.024)))
    house.box((-inner, TRAY - 0.04, z0), (inner, TRAY + 0.09, z1), toned(BOARDS[1], 0.9))
for side in (-1, 1):
    x0, x1 = sorted((side * (inner - 0.026), side * (inner - 0.001)))
    house.box((x0, TRAY - 0.004, -DEEP + 0.002), (x1, TRAY + 0.09, DEEP - 0.002), toned(BOARDS[1], 0.86))

# The board under the roof, on its two chains, and what is painted on it, the same on both faces: it is read
# from the road and from the lane.
house.box((-0.78, 1.66, -0.02), (0.78, 2.2, 0.02), FRAME)
for z0, z1 in ((0.016, 0.026), (-0.026, -0.016)):
    house.box((-0.72, 1.72, z0), (0.72, 2.14, z1), PALE)
for x in (-0.62, 0.62):
    house.pipe([(x, 2.196, 0.0), (x, HEAD + 0.004, 0.0)], 0.009, CHAIN, 3, 80)
apple = [(-0.33 + math.sin(a) * 0.15 * (1 - 0.1 * math.cos(a) ** 8), 1.91 + math.cos(a) * 0.14 * (1 - 0.14 * math.cos(a / 2) ** 16)) for a in
         (2 * math.pi * k / 12 for k in range(12))]
pear = [(0.0, -0.17), (0.075, -0.16), (0.12, -0.1), (0.118, -0.02), (0.075, 0.06), (0.05, 0.13), (0.022, 0.17)]
pear = [(0.33 + x, 1.92 + y) for x, y in pear] + [(0.33 - x, 1.92 + y) for x, y in reversed(pear[1:])]
for face in (Place((0, 0, 0), (1, 0, 0)), Place((0, 0, 0), (-1, 0, 0))):
    house.plate(face, apple[::-1], 0.022, 0.031, APPLE)
    house.plate(face, pear, 0.022, 0.031, PEAR)
    for x, y, lean in ((-0.33, 2.03, -1), (0.33, 2.085, 1)):
        house.plate(face, [(x - 0.01, y), (x + 0.01, y), (x + 0.01 + lean * 0.012, y + 0.05), (x - 0.01 + lean * 0.012, y + 0.05)], 0.022, 0.03, STALK)
        leaf = [(x, y + 0.02), (x - lean * 0.055, y), (x - lean * 0.11, y + 0.03), (x - lean * 0.05, y + 0.055)]
        house.plate(face, leaf if lean < 0 else leaf[::-1], 0.022, 0.03, LEAF)

# The money box, with the slot in its lid.
house.box((inner - 0.36, TRAY - 0.004, -0.33), (inner - 0.12, TRAY + 0.15, -0.13), BOX, bevel=0.012, top=toned(BOX, 1.15))
house.box((inner - 0.29, TRAY + 0.146, -0.24), (inner - 0.19, TRAY + 0.153, -0.225), '#1d1f24')
stall = house.node('stall')
bake_shade([stall], reach=1.0, darkest=0.5)
darken_low(stall, 0.0, 0.3, 0.2)

# From far off: the posts, the roof and the tray as blocks, and the board.
simple = House()
for side in (-1, 1):
    simple.box((side * POST - 0.13, -0.4, -0.13), (side * POST + 0.13, HEAD, 0.13), POSTS)
simple.loft([[(x, low + z * FALL + dy, z) for x, dy in ((-ROOF_X, -0.13), (ROOF_X, -0.13), (ROOF_X, WAVE), (-ROOF_X, WAVE))] for z in (ROOF_Z, -ROOF_Z)],
            [DARK, IRON, IRON, IRON], ends=DARK)
simple.box((-inner, TRAY - 0.1, -DEEP), (inner, TRAY + 0.09, DEEP), BOARDS[0])
simple.box((-0.78, 1.66, -0.02), (0.78, 2.2, 0.02), PALE)
for x in (-0.62, 0.62):
    simple.box((x - 0.012, 2.196, -0.012), (x + 0.012, low - 0.126, 0.012), CHAIN)
far = simple.node('far')
bake_shade([far], reach=1.0, darkest=0.6)
export('prop', __file__)
