# The boathouse on the lake: a plank boathouse standing in the shallows, its boards down into the water, a
# shingled roof low over it, a plank door in the gable towards the shore and the other gable open to the lake.
#
# Traced from the boathouse at the near end of the Obersee, above the Königssee in the Berchtesgaden Alps
# (47.5196 N, 12.9886 E), the low one that the path from Salet comes to, photographed between 2016 and 2021:
# commons.wikimedia.org/wiki/File:Bootshaus_am_Obersee.jpg (the gable, square on), File:Obersee_mit_Bootshaus.jpg
# (the door), File:Lago_Ober,_Alemania,_2019-05-17,_DD_98.jpg (three quarters, from above) and
# File:WLE_2017_Obersee_5.jpg (the eaves, close).
# Taken from them, with the door at 1.85 m as the measure:
#   the gable       6.2 m wide; the boards 1.75 m out of the water at the eaves and the ridge 3.6 m: 31 degrees
#   the boards      upright, 0.22 to 0.34 m wide, weathered grey-brown, each its own tone, dark and wet for the
#                   first hand's breadth over the water; those of the gable run up to the roof
#   the roof        wooden shingles in thirteen courses, hanging over 0.5 m at the eaves and 0.6 m at the gables,
#                   plain barge boards with a short board over their meeting, the wall plates standing out
#                   under it with a board on the end of each
#   the door        1.3 by 1.85 m, of boards like the wall's, with two pale ledges that run on to the wall as
#                   its hinges, and a small white plate beside its head
#   its length      about one and a third of its width: 8.4 m
# The life ring and the lamp by the door are the game's.
#
# Its origin is the middle of the foot of the shore gable, at the level of the water: X to the right as you stand
# on the shore, Y up, Z towards the shore (see kit/house). The water is at 0, the sill of the door 0.35 over it,
# which is where the plank walk from the shore comes in.
#
# Blender -b --factory-startup -P models/lakeboathouse.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import House, Place, toned  # noqa: E402
from kit.valley import edges, hoop, planked, squared  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

WIDE, LONG, EAVE, RIDGE = 6.2, 8.4, 1.75, 3.6
W = WIDE / 2
STEEP = (RIDGE - EAVE) / W
#: The boards' feet, under the water, the sill of the door and its head.
FOOT, SILL, HEAD = -0.35, 0.35, 2.2
#: Half the door, and half the way in for the boats.
DOOR, MOUTH = 0.65, 1.9

BOARDS = ['#9d8c75', '#8d7c66', '#a8977f', '#82725e', '#97856d']
SHINGLES = ['#6b6357', '#72695c', '#645c51', '#786f61']
FRAME, INSIDE, PALE = '#5d5246', '#3c352e', '#a39a88'
IRON, PLATE, RING, RED = '#3b3a38', '#d9d5c8', '#ebe6d8', '#c14a32'


def under(u):
    """How high the underside of the roof is, `u` from the middle of a gable."""
    return RIDGE - 0.02 - abs(u) * STEEP


start()
house = House()

front = Place((0, 0, 0), (1, 0, 0))
back = Place((0, 0, -LONG), (-1, 0, 0))
right = Place((W, 0, -LONG / 2), (0, 0, -1))
left = Place((-W, 0, -LONG / 2), (0, 0, 1))

# --- The walls -----------------------------------------------------------------------------------------
# The long sides: their ends go a hair into the gables' boards, which cover them at the corners.
for k, place in enumerate((right, left)):
    planked(house, place, edges(-LONG / 2 - 0.004, LONG / 2 + 0.004, 0.31, k), FOOT, lambda u: EAVE - 0.05, BOARDS, salt=k, back=INSIDE)
# The shore gable: to either side of the door, over it and under its sill.
CORNER = W + 0.046
planked(house, front, edges(-CORNER, -DOOR, 0.31, 2), FOOT, under, BOARDS, salt=2, back=INSIDE)
planked(house, front, edges(DOOR, CORNER, 0.31, 3), FOOT, under, BOARDS, salt=3, back=INSIDE)
planked(house, front, edges(-DOOR - 0.004, DOOR + 0.004, 0.3, 4, at=(0,)), HEAD, under, BOARDS, salt=4, back=INSIDE)
planked(house, front, edges(-DOOR - 0.004, DOOR + 0.004, 0.3, 5), FOOT, lambda u: SILL - 0.04, BOARDS, salt=5, back=INSIDE)
# The lake gable: boards to either side of the way in, and over it from the height of the eaves.
planked(house, back, edges(-CORNER, -MOUTH, 0.31, 6), FOOT, under, BOARDS, salt=6, back=INSIDE)
planked(house, back, edges(MOUTH, CORNER, 0.31, 7), FOOT, under, BOARDS, salt=7, back=INSIDE)
planked(house, back, edges(-MOUTH - 0.004, MOUTH + 0.004, 0.31, 8, at=(0,)), EAVE, under, BOARDS, salt=8, back=INSIDE)

# The door: a leaf of boards that shuts against the back of the wall's, and its two ledges.
leaf = Place((0, 0, -0.025), (1, 0, 0))
planked(house, leaf, edges(-DOOR - 0.03, DOOR + 0.03, 0.25, 9), SILL - 0.07, lambda u: HEAD + 0.03, [toned(tone, 1.07) for tone in BOARDS], salt=9,
        back=INSIDE)
for v in (SILL + 0.3, HEAD - 0.32):
    house.box((-DOOR - 0.16, v - 0.055, 0.002), (DOOR - 0.06, v + 0.055, 0.064), PALE, front)
house.box((DOOR - 0.2, 1.22, 0.0), (DOOR - 0.1, 1.36, 0.04), IRON, front)
house.box((DOOR + 0.1, HEAD - 0.16, 0.03), (DOOR + 0.24, HEAD - 0.06, 0.058), PLATE, front)

# --- The frame -----------------------------------------------------------------------------------------
# Posts down into the bed of the lake, the plates on them, which stand out under the roof at both gables with
# a board on the end of each, the ridge beam and the beams across.
for x in (-W + 0.09, W - 0.09):
    for z in (-0.1, -LONG / 3, -2 * LONG / 3, -LONG + 0.1):
        house.box((x - 0.08, -3.6, z - 0.08), (x + 0.08, EAVE - 0.16, z + 0.08), FRAME, soft=True)
    squared(house, (x, EAVE - 0.1, 0.5), (x, EAVE - 0.1, -LONG - 0.5), 0.14, 0.13, FRAME)
    for z, way in ((0.5, 1), (-LONG - 0.5, -1)):
        house.box((x - 0.11, EAVE - 0.3, min(z, z + way * 0.03)), (x + 0.11, EAVE + 0.02, max(z, z + way * 0.03)), toned(BOARDS[1], 0.92))
squared(house, (0, RIDGE - 0.14, 0.5), (0, RIDGE - 0.14, -LONG - 0.5), 0.14, 0.16, FRAME)
for z in (-LONG / 2, -LONG + 0.12):
    squared(house, (-W + 0.01, EAVE - 0.24, z), (W - 0.01, EAVE - 0.24, z), 0.13, 0.15, FRAME)
# A board across the shore gable at the height of the eaves, to throw the rain off the boards under it.
for u0, u1 in ((-W - 0.03, -DOOR - 0.01), (DOOR + 0.01, W + 0.03)):
    house.box((u0, EAVE - 0.04, 0.02), (u1, EAVE + 0.05, 0.075), toned(BOARDS[3], 0.92), front)

# --- The roof ------------------------------------------------------------------------------------------
roof = house.gable_roof(WIDE, LONG, EAVE, RIDGE, SHINGLES, 13, z=-LONG / 2, over=0.5, ends=0.6, pieces=3, thick=0.06, step=0.03,
                        under=toned(FRAME, 0.9), edge=toned(SHINGLES[2], 0.8))
house.barge(roof, toned(BOARDS[3], 0.95), high=0.17, thick=0.035, up=0.02)
house.ridge_cap(roof, toned(SHINGLES[2], 0.85), wide=0.17, thick=0.03, more=0.02)
# The short board that covers the meeting of the barge boards at each gable's top.
for z in (0.6 + 0.03, -LONG - 0.6 - 0.065):
    house.box((-0.075, RIDGE - 0.32, z), (0.075, RIDGE + 0.2, z + 0.035), toned(BOARDS[3], 0.9))

# --- By the door ---------------------------------------------------------------------------------------
house.lamp(front, -1.15, 2.15, IRON)
hoop(house, (1.75, 1.2, 0.115), (0, 0, 1), 0.3, 0.08, [RING, RED], sides=8, round=4)

body = house.node('body')
bake_shade([body], reach=0.55, darkest=0.6)
darken_low(body, -0.3, 0.45, 0.28)

# --- From far off --------------------------------------------------------------------------------------
# The walls in the mean of the boards' tones and the roof in that of the shingles, wet at the foot like the
# near shape's, and the way in as a dark plate on the lake gable.
def mean(tones):
    """The tone midway between `tones`."""
    return '#%02x%02x%02x' % tuple(round(sum(int(tone[k:k + 2], 16) for tone in tones) / len(tones)) for k in (1, 3, 5))


BOARD, SHINGLE = mean(BOARDS), mean(SHINGLES)
simple = House()
simple.box((-W - 0.04, FOOT, -LONG - 0.04), (W + 0.04, EAVE, 0.04), BOARD)
simple.box((-MOUTH, FOOT + 0.02, -LONG - 0.06), (MOUTH, EAVE, -LONG - 0.02), INSIDE)
over, ends = 0.5, 0.6
for side in (-1, 1):
    eave = (side * (W + over), EAVE - over * STEEP)
    ring = [(0, RIDGE + 0.1), (eave[0], eave[1] + 0.1), (eave[0], eave[1]), (side * W, EAVE), (0, RIDGE)]
    simple.loft([[(x, y, z) for x, y in ring] for z in (ends, -LONG - ends)], SHINGLE)
for z in (0.02, -LONG - 0.02):
    simple.loft([[(-W, EAVE - 0.02, z0), (W, EAVE - 0.02, z0), (0, RIDGE - 0.02, z0)] for z0 in (z - 0.02, z + 0.02)], BOARD)
far = simple.node('far')
bake_shade([far], reach=0.55, darkest=0.6)
darken_low(far, -0.3, 0.45, 0.28)

export('prop', __file__)
