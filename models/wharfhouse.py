# A merchant's house of the port town, traced from the red one of Bryggen, the old German wharf in Bergen: its gable to the
# quay, three storeys of lapped boards under a steep roof of tiles, a shop below with awnings let down over its windows,
# two windows and one on each floor above, and a wide one of three leaves in the loft. Photographs (Wikimedia Commons, kept
# while it was drawn in .probe/refs/bergen): "hanse-5" (straight before it: the measure for everything, "_front" is cut out
# of it), "brygg-1", "brygg-5" and "waterfront" (the row from the harbour: the roofs, the tiles), "svens" (its white
# neighbour: the mouldings).
#
# What was taken from them, the people before the door and the door itself giving the measure. The real one is 12 m wide and
# 16.6 m to its ridge; it is told at seven tenths of that, with every proportion as it is, but for its door, which people
# must go through:
#   the gable    8.4 wide, 7.8 to the eaves, 11.85 to the ridge: the roof at 44 degrees
#   the shop     three windows in white frames, low over the ground, four panes by two, an awning over each; the door
#                between the first two; over it all a moulded board from corner to corner
#   the windows  upright, two leaves of three panes, white, in the wall's own red under a drip board; on each floor two
#                close together on the left and one far to the right
#   the loft     one window of three leaves, a little left of the middle
#   the boards   lapped, red like the corner boards and the broad barge boards; the tiles red
# What is not Bryggen's: the sides, which have a hand's breadth between them and the next house there and stand free here;
# the back, which no photograph shows; the lamp by the door.
#
#   walls, roof   white: the game paints each house (see kit/port)
#   house         all the rest. Its front is the gable with the shop
#
# X to the right as you stand in front of it, Y up, Z out of the front (see kit/house).
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.coast import lantern, pane  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import DARK, PANES, House, toned  # noqa: E402
from kit.port import (BOARDS, BRICK, FLUE, IRON, PLAIN, STEP, STONE, TILES, UNDER, awning, clapboards, corner_boards, gable_far, no_darker,  # noqa: E402
                      sash, shade_boards, window)
from kit.works.base import bake_shade, darken_low  # noqa: E402

W, D = 8.4, 8.6
FLOOR, EAVE, RIDGE = 0.3, 7.8, 11.85
WHITE, CANVAS, DOOR = '#f2efe6', '#efece2', '#4a5a52'
ZINC = '#7f8482'

start()
house, boards, cover = House(), House(), House()

# --- The walls, their corner boards, and the moulded board over the shop -------------------------------------------------
on = clapboards(boards, W, D, FLOOR - 0.02, EAVE, RIDGE, pitch=0.46)
front, back, left, right = (on[name] for name in ('front', 'back', 'left', 'right'))
corner_boards(boards, W, D, FLOOR - 0.02, EAVE, BOARDS[1])
boards.sill(front, -W / 2 + 0.17, W / 2 - 0.17, 3.3, 0.16, BOARDS[0], thick=0.16, back=0.0)

# --- The roof ------------------------------------------------------------------------------------------------------------
OVER, ENDS = 0.28, 0.24
roof = cover.gable_roof(W, D, EAVE, RIDGE, TILES, 8, over=OVER, ends=ENDS, pieces=2, thick=0.08, step=0.05, under=UNDER)
cover.ridge_cap(roof, TILES[1], wide=0.2, thick=0.05)
boards.barge(roof, BOARDS[1], high=0.3, thick=0.06, up=0.02)

# --- The windows ----------------------------------------------------------------------------------------------------------
LOW, HIGH, LOFT = 4.35, 6.7, 9.0
TALL = (0.84, 1.24)
for u, v, glass in ((-2.83, LOW, PANES[0]), (-1.22, LOW, PANES[2]), (2.5, LOW, PANES[1]), (-2.76, HIGH, DARK), (-1.2, HIGH, PANES[3]), (2.42, HIGH, PANES[0])):
    window(house, boards, front, u, v, *TALL, glass, WHITE, BOARDS[1])
window(house, boards, front, -0.2, LOFT, 1.2, 1.2, PANES[1], WHITE, BOARDS[1], bars=(2, 2))
for place, lights in ((left, ((-2.2, LOW, PANES[1]), (1.8, HIGH, PANES[2]))), (right, ((-1.9, LOW, PANES[3]), (2.1, HIGH, PANES[0]))),
                      (back, ((-1.6, LOW, PANES[2]),))):
    for u, v, glass in lights:
        window(house, boards, place, u, v, *TALL, glass, WHITE, BOARDS[1])

# --- The shop: its three windows under their awnings, the door between the first two, a step before it ----------------------
SHOP = ((-2.78, PANES[0]), (0.53, PANES[0]), (2.9, PANES[1]))
WIDE, SILL, HEAD = 1.5, 0.62, 2.36
for u, glass in SHOP:
    sash(house, front, u, (SILL + HEAD) / 2, WIDE, HEAD - SILL, glass, WHITE, bars=(3, 1), casing=0.07)
    awning(house, front, u, HEAD + 0.52, WIDE + 0.36, CANVAS)
ENTRY, TOP = -1.13, FLOOR + 2.06
sash(house, front, ENTRY, (FLOOR + TOP) / 2 + 0.02, 0.92, TOP - FLOOR - 0.02, DOOR, WHITE, bars=(0, 0), casing=0.09)
pane(house, front, ENTRY - 0.3, FLOOR + 0.95, ENTRY + 0.3, TOP - 0.16, PANES[0], toned(DOOR, 0.8), out=0.085, back=0.06)
house.box((ENTRY + 0.34, FLOOR + 0.94, 0.06), (ENTRY + 0.39, FLOOR + 1.08, 0.12), IRON, front, soft=True)
lantern(house, front, ENTRY, TOP + 0.42, IRON)
# The back door, plain, its step, and at the right corner of the gable the downpipe from the gutter.
sash(house, back, 2.2, FLOOR + 1.03, 0.9, 2.0, DOOR, WHITE, bars=(0, 0), casing=0.09)
house.box((1.5, -0.6, 0.0), (2.9, FLOOR - 0.06, 0.55), STEP, back, bevel=0.03)
low = EAVE - OVER * (RIDGE - EAVE) / (W / 2)
for side in (-1, 1):
    x = side * (W / 2 + OVER + 0.03)
    house.gutter((x, low + 0.1, -D / 2 - ENDS), (x, low + 0.1, D / 2 + ENDS), (side, 0, 0), ZINC)
    house.pipe([(x + side * 0.05, low + 0.04, -side * (D / 2 - 0.35)), (side * (W / 2 + 0.11), low - 0.3, -side * (D / 2 - 0.35)),
                (side * (W / 2 + 0.11), 0.15, -side * (D / 2 - 0.35))], 0.045, ZINC, 4, 180)

# --- The chimney, the foot of cut stone, the step to the shop's door ----------------------------------------------------------
STACK = (1.3, -1.9, RIDGE + 0.55)
house.chimney(STACK[0], STACK[1], RIDGE - 2.0, STACK[2], 0.62, 0.62, BRICK, FLUE)
house.box((-W / 2 - 0.07, -1.1, -D / 2 - 0.07), (W / 2 + 0.07, FLOOR, D / 2 + 0.07), STONE, bevel=0.03, top=toned(STONE, 1.1))
house.box((ENTRY - 0.8, -0.6, 0.0), (ENTRY + 0.8, FLOOR - 0.12, 0.62), STEP, front, bevel=0.03)

painted, sheets, body = boards.node('walls'), cover.node('roof'), house.node('house')
bake_shade([painted, sheets, body], reach=1.0, darkest=0.5)
shade_boards(painted, EAVE)
for node in (painted, body):
    darken_low(node, 0.3, 1.8, 0.09)

# --- From far away: the gabled walls, the roof, the foot, the chimney, the white shop front under its awnings, the door -----
simple = House()
gable_far(simple, W, D, FLOOR - 0.02, EAVE, RIDGE, PLAIN, levels=(1.6, EAVE - 0.6))
simple.barge(roof, BOARDS[1], high=0.3, thick=0.06, up=0.02)
plain = far_node(simple, 'far.walls')
simple.gable_roof(W, D, EAVE, RIDGE, [TILES[2]], 1, over=OVER, ends=ENDS, pieces=1, thick=0.1, step=0, under=UNDER)
simple.ridge_cap(roof, TILES[1], wide=0.2, thick=0.05)
over = far_node(simple, 'far.roof')
simple.box((-W / 2 - 0.07, -1.1, -D / 2 - 0.07), (W / 2 + 0.07, FLOOR, D / 2 + 0.07), STONE)
simple.box((STACK[0] - 0.33, RIDGE - 2.0, STACK[1] - 0.33), (STACK[0] + 0.33, STACK[2], STACK[1] + 0.33), BRICK)
for u, _ in SHOP:
    awning(simple, front, u, HEAD + 0.52, WIDE + 0.36, CANVAS)
simple.box((ENTRY - 0.5, FLOOR, 0.0), (ENTRY + 0.5, TOP, 0.1), DOOR, front)
simple.box((ENTRY - 0.8, -0.6, 0.0), (ENTRY + 0.8, FLOOR - 0.12, 0.62), STEP, front)
simple.box((1.5, -0.6, 0.0), (2.9, FLOOR - 0.06, 0.55), STEP, back)
simple.box((1.7, FLOOR, 0.0), (2.7, FLOOR + 2.05, 0.1), DOOR, back)
seen_as([plain, over, far_node(simple, 'far')], [painted, sheets, body], painted=[plain, over])
no_darker([over])

export('prop', __file__)
