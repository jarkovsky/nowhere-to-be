# A merchant's house of the port town, traced from the yellow one of Bryggen, the old German wharf in Bergen: narrower and
# steeper than its red neighbour (models/wharfhouse.py), and below, in place of a shop's windows, three openings with round
# heads in broad white casings, the door in the middle one. Photographs (Wikimedia Commons, kept while it was drawn in
# .probe/refs/bergen): "hanse-5" (straight before it: the measure for everything, "_front" is cut out of it), "brygg-1",
# "brygg-5" and "waterfront" (the row from the harbour: the roofs and the tiles).
#
# What was taken from them. The real one is 9.7 m wide and 15.8 m to its ridge; it is told at seven tenths of that, as its
# neighbour is, but for the storey below, which is a little higher for its door, which people must go through:
#   the gable    6.8 wide, 7.5 to the eaves, 11.2 to the ridge: the roof at 47 degrees
#   the openings 1.1 across in casings a hand and a half broad, their heads at 2.7, an upright bar and two level ones in
#                grey-green; over the door a board of dark blue in the round of its head
#   the windows  upright, grey-green sashes of two leaves in white casings, without a drip board; on each floor one on the
#                left and two close together on the right, and one in the loft right under the ridge
#   the boards   lapped, yellow like the corner boards and the broad barge boards; the tiles red
# What is not Bryggen's: the sides, which have a hand's breadth between them and the next house there and stand free here;
# the back, which no photograph shows; the lamp over the door.
#
#   walls, roof   white: the game paints each house (see kit/port)
#   house         all the rest. Its front is the gable with the door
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
from kit.port import (BOARDS, BRICK, FLUE, IRON, PLAIN, STEP, STONE, TILES, UNDER, arched, clapboards, corner_boards, framed,  # noqa: E402
                      gable_far, no_darker, round_headed, sash, shade_boards)
from kit.works.base import bake_shade, darken_low  # noqa: E402

W, D = 6.8, 8.2
FLOOR, EAVE, RIDGE = 0.3, 7.5, 11.2
WHITE, GREEN, DOOR, SIGN = '#f2efe6', '#7d8a7e', '#55665c', '#3d5590'
ZINC = '#7f8482'

start()
house, boards, cover = House(), House(), House()

# --- The walls, their corner boards -----------------------------------------------------------------------------------------
on = clapboards(boards, W, D, FLOOR - 0.02, EAVE, RIDGE, pitch=0.43)
front, back, left, right = (on[name] for name in ('front', 'back', 'left', 'right'))
corner_boards(boards, W, D, FLOOR - 0.02, EAVE, BOARDS[1])

# --- The roof ------------------------------------------------------------------------------------------------------------
OVER, ENDS = 0.26, 0.24
roof = cover.gable_roof(W, D, EAVE, RIDGE, TILES, 8, over=OVER, ends=ENDS, pieces=2, thick=0.08, step=0.05, under=UNDER)
cover.ridge_cap(roof, TILES[1], wide=0.2, thick=0.05)
boards.barge(roof, BOARDS[1], high=0.3, thick=0.06, up=0.02)

# --- The windows ----------------------------------------------------------------------------------------------------------
LOW, HIGH, LOFT = 4.1, 6.3, 8.65
TALL = (0.8, 1.2)
LIGHTS = ((front, ((-2.03, LOW, PANES[0]), (0.7, LOW, PANES[1]), (2.12, LOW, PANES[1]), (-2.03, HIGH, PANES[2]), (0.7, HIGH, DARK), (2.12, HIGH, PANES[3]),
                   (0.12, LOFT, PANES[2]))),
          (left, ((-2.1, LOW, PANES[3]), (1.5, LOW, DARK), (-0.4, HIGH, PANES[0]))), (right, ((1.9, LOW, PANES[0]), (-1.5, HIGH, PANES[1]))),
          (back, ((1.4, LOW, PANES[2]), (-1.3, HIGH, DARK))))
for place, lights in LIGHTS:
    for u, v, glass in lights:
        sash(house, place, u, v, *TALL, glass, WHITE, casing=0.11, leads=GREEN)

# --- Below: the two windows with round heads, and between them the door under its blue board --------------------------------
SPRING, HALF = 2.15, 0.54
for u, glass in ((-2.03, PANES[0]), (2.12, PANES[0])):
    round_headed(house, front, u, 0.62, SPRING, HALF, glass, WHITE, GREEN)
ENTRY = 0.05
framed(house, front, arched(ENTRY, FLOOR, SPRING, HALF), SIGN, WHITE, 0.13, 0.12, crease=40)
house.box((ENTRY - HALF, SPRING - 0.04, 0.03), (ENTRY + HALF, SPRING + 0.05, 0.1), GREEN, front, soft=True)
house.box((ENTRY - HALF, FLOOR, 0.03), (ENTRY + HALF, SPRING - 0.03, 0.07), DOOR, front)
for side in (-1, 1):
    pane(house, front, ENTRY + side * 0.27 - 0.17, FLOOR + 0.75, ENTRY + side * 0.27 + 0.17, SPRING - 0.2, PANES[0], toned(DOOR, 0.8), out=0.088, back=0.06)
house.bar(front(ENTRY, FLOOR, 0.07), front(ENTRY, SPRING - 0.04, 0.07), front.out, 0.05, 0.03, toned(DOOR, 0.8))
house.box((ENTRY + 0.05, FLOOR + 0.94, 0.06), (ENTRY + 0.09, FLOOR + 1.1, 0.13), IRON, front, soft=True)
lantern(house, front, ENTRY, SPRING + HALF + 0.42, IRON)
# The back door, plain, and its step; the gutters, each with its downpipe at one corner.
sash(house, back, 1.5, FLOOR + 1.03, 0.9, 2.0, DOOR, WHITE, bars=(0, 0), casing=0.11)
house.box((0.8, -0.6, 0.0), (2.2, FLOOR - 0.06, 0.55), STEP, back, bevel=0.03)
low = EAVE - OVER * (RIDGE - EAVE) / (W / 2)
for side in (-1, 1):
    x = side * (W / 2 + OVER + 0.03)
    house.gutter((x, low + 0.1, -D / 2 - ENDS), (x, low + 0.1, D / 2 + ENDS), (side, 0, 0), ZINC)
    house.pipe([(x + side * 0.05, low + 0.04, side * (D / 2 - 0.35)), (side * (W / 2 + 0.11), low - 0.3, side * (D / 2 - 0.35)),
                (side * (W / 2 + 0.11), 0.15, side * (D / 2 - 0.35))], 0.045, ZINC, 4, 180)

# --- The chimney, the foot of cut stone, the step to the door -------------------------------------------------------------------
STACK = (-1.0, -1.3, RIDGE + 0.6)
house.chimney(STACK[0], STACK[1], RIDGE - 1.8, STACK[2], 0.58, 0.58, BRICK, FLUE)
house.box((-W / 2 - 0.07, -1.1, -D / 2 - 0.07), (W / 2 + 0.07, FLOOR, D / 2 + 0.07), STONE, bevel=0.03, top=toned(STONE, 1.1))
house.box((ENTRY - 0.85, -0.6, 0.0), (ENTRY + 0.85, FLOOR - 0.12, 0.62), STEP, front, bevel=0.03)

painted, sheets, body = boards.node('walls'), cover.node('roof'), house.node('house')
bake_shade([painted, sheets, body], reach=1.0, darkest=0.5)
shade_boards(painted, EAVE)
for node in (painted, body):
    darken_low(node, 0.3, 1.8, 0.09)

# --- From far away: the gabled walls, the roof, the foot, the chimney, the door in its white casing and the two windows' -------
simple = House()
gable_far(simple, W, D, FLOOR - 0.02, EAVE, RIDGE, PLAIN, levels=(1.6, EAVE - 0.6))
simple.barge(roof, BOARDS[1], high=0.3, thick=0.06, up=0.02)
plain = far_node(simple, 'far.walls')
simple.gable_roof(W, D, EAVE, RIDGE, [TILES[2]], 1, over=OVER, ends=ENDS, pieces=1, thick=0.1, step=0, under=UNDER)
simple.ridge_cap(roof, TILES[1], wide=0.2, thick=0.05)
over = far_node(simple, 'far.roof')
simple.box((-W / 2 - 0.07, -1.1, -D / 2 - 0.07), (W / 2 + 0.07, FLOOR, D / 2 + 0.07), STONE)
simple.box((STACK[0] - 0.31, RIDGE - 1.8, STACK[1] - 0.31), (STACK[0] + 0.31, STACK[2], STACK[1] + 0.31), BRICK)
for u in (-2.03, ENTRY, 2.12):
    simple.plate(front, arched(u, FLOOR if u == ENTRY else 0.49, SPRING, HALF + 0.13, 4), 0.0, 0.05, WHITE, 180)
simple.box((ENTRY - HALF, FLOOR, 0.0), (ENTRY + HALF, SPRING, 0.07), DOOR, front)
simple.box((ENTRY - 0.85, -0.6, 0.0), (ENTRY + 0.85, FLOOR - 0.12, 0.62), STEP, front)
simple.box((0.8, -0.6, 0.0), (2.2, FLOOR - 0.06, 0.55), STEP, back)
simple.box((1.0, FLOOR, 0.0), (2.0, FLOOR + 2.05, 0.1), DOOR, back)
seen_as([plain, over, far_node(simple, 'far')], [painted, sheets, body], painted=[plain, over])
no_darker([over])

export('prop', __file__)
