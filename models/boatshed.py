# The boathouse on the shore of the hamlet's lake: a low, wide shed of upright planks gone grey, every plank a
# shade of its own, under a shallow roof of wooden shingles that hangs far out all round on purlins whose ends
# show under its edges. The gable towards the land has a plank door on two long straps and a walkway of planks
# up to it; the one towards the water is open under its tie beam, for the boat inside on its two bearers.
#
# Traced from the boathouse on the Obersee, above the Königssee in the Berchtesgaden Alps:
#   https://commons.wikimedia.org/wiki/File:Bootshaus_am_Obersee.jpg  (its landward gable square on, the door open)
#   https://commons.wikimedia.org/wiki/File:Obersee_mit_Bootshaus.jpg  (the same from the side, the door shut)
# What the photographs give, taking the door as 1.9 m tall:
#   - the gable is 6.3 m across and its eaves are 1.65 m above the walkway, lower than the top of the door
#   - the ridge is 3.5 m above the walkway: the roof rises 29 degrees
#   - the roof is 7.2 m across, so it hangs 0.45 m out over each wall, and as far out over the gable
#   - the planks are 0.2 to 0.35 m wide, butted, from pale grey to nearly black where the wet has stood in them
#   - the door is 0.95 m wide, in the middle, of five planks under two straps; the walkway is as wide as the door
#   - a block under the roof's edge at the ridge and near each eave: the ends of the purlins
# Neither shows how long it is or its side to the water. Here it is 7.0 m long, enough for a rowing boat of
# 4.4 m, and open to the water as boathouses on these lakes are; and it stands on the shore, not in the shallows.
#
# Its places are those of src/world/landmarks/hamlet.js: X to the right as you stand at the water looking in,
# Y up, Z out of the open front towards the water (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.house import House, Place
from kit.lakeland import plank_wall
from kit.works.base import bake_shade, darken_low
from mathutils import Vector

#: The outline alone, in one colour, to set beside the photograph before anything else is made.
PLAIN = os.environ.get('PLAIN') == '1'

WIDE, LONG = 6.0, 7.0
W, L = WIDE / 2, LONG / 2
EAVE, SLOPE = 1.8, math.radians(28.7)
RIDGE = EAVE + W * math.tan(SLOPE)
OVER, VERGE, THICK = 0.5, 0.45, 0.07
#: How far the planks go into the ground, and the tie beam across the open front.
SUNK, TIE = 0.4, EAVE - 0.22
DOOR = (-0.475, 0.06, 0.475, 1.96)

PLANKS = ['#8b7c69', '#7a6c5b', '#97876f', '#6b5e50', '#857563', '#5b4f44']
INSIDE, BEAM = '#4d443b', '#6a5c4d'
SHINGLES, SHINGLE_UNDER, SHINGLE_EDGE = ['#8c867b', '#7e786e', '#979186', '#868075'], '#5a5148', '#6f695f'
VERGE_BOARD, STRAP = '#75695a', '#b3a791'
WALK = ['#a39683', '#94887a', '#ada08c']
if PLAIN:
    PLANKS = [PLANKS[0]]
    SHINGLES = [SHINGLES[0]]


def under_roof(u):
    """How high a gable's planks go at `u` from its middle: to just under the shingles."""
    return EAVE + (RIDGE - EAVE) * (1 - abs(u) / W) - 0.05


start()
house = House()

# --- The walls: the two long ones, the gable to the land, and the gable over the open front ----------------------
for side, salt in ((-1, 1), (1, 2)):
    plank_wall(house, Place((side * W, 0, 0), (0, 0, -side)), L, -SUNK, lambda u: EAVE - 0.05, PLANKS, INSIDE, 0.29, THICK, salt)
# The gables stand a little in from the ends of the long walls, and run into them.
back = Place((0, 0, -L + 0.025), (-1, 0, 0))
plank_wall(house, back, W - 0.035, -SUNK, under_roof, PLANKS, INSIDE, 0.3, THICK, 3)
front = Place((0, 0, L - 0.025), (1, 0, 0))
plank_wall(house, front, W - 0.035, TIE + 0.04, under_roof, PLANKS, INSIDE, 0.3, THICK, 4)
# The tie beam under that gable, on a post at each corner.
house.box((-W + 0.03, TIE - 0.14, L - 0.21), (W - 0.03, TIE + 0.08, L - 0.05), BEAM)
for side in (-1, 1):
    x0, x1 = sorted((side * (W - 0.03), side * (W - THICK - 0.17)))
    house.box((x0, -SUNK, L - 0.22), (x1, TIE - 0.12, L - 0.04), BEAM)

# --- The roof: shingles in courses, a board along the ridge, boards up the verges, the purlins' ends -------------
roof = house.gable_roof(WIDE, LONG, EAVE, RIDGE, SHINGLES, 7, over=OVER, ends=VERGE, axis='z', pieces=3, thick=0.08, step=0.04,
                        under=SHINGLE_UNDER, edge=SHINGLE_EDGE, salt=6)
if not PLAIN:
    house.ridge_cap(roof, SHINGLE_EDGE, wide=0.2, thick=0.04, more=0.02)
    house.barge(roof, VERGE_BOARD, high=0.16, thick=0.04, up=0.03)
    for z0, z1 in ((-L - VERGE + 0.03, -L + 0.2), (L - 0.2, L + VERGE - 0.03)):
        for u in (-W + 0.1, 0.0, W - 0.1):
            y = EAVE + (RIDGE - EAVE) * (1 - abs(u) / W) - 0.06
            house.box((u - 0.08, y - 0.17, z0), (u + 0.08, y, z1), BEAM, soft=True)

    # --- The door to the land, shut, and the walkway up to it ---------------------------------------------------
    u0, v0, u1, v1 = DOOR
    house.box((u0, v0, -0.02), (u1, v1, 0.035), PLANKS[2], back)
    for v in (v0 + 0.32, v1 - 0.32):
        house.bar(back(u0 - 0.04, v, 0.035), back(u1 - 0.1, v, 0.035), back.out, 0.07, 0.02, STRAP)
    house.deck((-0.55, 0.06, -L - 2.7), (0.55, 0.06, -L + 0.01), WALK, 8, thick=0.14, gap=0.03)

    # --- Inside: the two bearers the boat lies on -----------------------------------------------------------------
    for z in (-1.1, 1.3):
        house.box((-0.85, -0.1, z - 0.09), (0.85, 0.2, z + 0.09), BEAM)

body = house.node('body')
bake_shade([body], reach=1.2, darkest=0.5)
if not PLAIN:
    darken_low(body, 0.0, 0.9, 0.14)

    # Far away: the walls and their gables as one block, the roof as two slabs.
    house.loft([[Vector((x, y, z)) for x, y in ((-W, -SUNK), (W, -SUNK), (W, EAVE), (0, RIDGE - 0.05), (-W, EAVE))] for z in (-L, L)], PLANKS[0])
    drop = (OVER + 0.02) * math.tan(SLOPE)
    for side in (-1, 1):
        house.loft([[Vector((side * x, y, z)) for x, y in ((0, RIDGE + 0.02), (W + OVER, EAVE - drop + 0.02), (W + OVER, EAVE - drop + 0.14), (0, RIDGE + 0.16))]
                    for z in (-L - VERGE, L + VERGE)], SHINGLES[0])
    far = house.node('far')
    bake_shade([far], reach=1.2, darkest=0.6)

export('prop', __file__)
