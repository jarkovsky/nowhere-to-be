# A wooden house of the Nordland coast, traced from one of the houses behind the quay at Nusfjord in Lofoten: long,
# a floor and a half high, upright boards with a batten over every joint, the windows in broad grey-green casings
# with a board to shed the rain over each, grey-green corner boards, and a roof of dark sheets. Photographs (Wikimedia
# Commons, kept while it was drawn in .probe/refs/nordlandshus): "Houses of Nusfjord in Flakstad, Nordland, Norway,
# 2022 June" (two of them, a gable and a long side each), "... 2022 June - 3" (the same from the other end).
#
# What was taken from them, in metres, a window of two leaves being 1.0 across in its casing:
#   the walls 3.25 to the eaves, of which the upper floor's knee wall is the top 0.7; the roof at 36 degrees, hanging
#   over little, its barge boards the colour of the casings
#   on the gable a window below, right of the middle, and one above, left of it; on the long side one near each end
#   and no more: wide stretches of plain wall
#   over the door of the next house a narrow sloping board on two brackets, and a lamp beside it
# What is not Nusfjord's: the footing of field stones (theirs stand in the grass on what cannot be seen), and the door
# in the long side, which the next house has in its gable up a flight of steps. The back is on no photograph.
#
#   walls            the boards, which are white: the game paints them the colour of each house
#   roof             the sheets, white too, and painted as well: dark on most, red on one
#   house            all the rest. Its front is the long side with the door
#
# X to the right as you stand in front of it, Y up, Z out of the front (see kit/house).
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.coast import blend, far_node, foot_far, lantern, sash, seen_as, stone_foot  # noqa: E402
from kit.house import DARK, PANES, House, toned, walls  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

W, D = 7.2, 5.4
FLOOR, EAVE, RIDGE = 0.35, 3.6, 5.55

PAINT = ['#ffffff', '#f0f0f0']
ROOF = ['#ffffff', '#f4f4f4', '#ececec']
TRIM, DOOR, IRON = '#9aa39a', '#6f7f78', '#3a3632'
FIELD = ['#b5aa97', '#c4b79e', '#a59985', '#b09f87', '#bdb3a1', '#978a78']
BRICK = ['#8a5a48', '#7d5040', '#6b6460']
SLED = ['#8a6a49', '#3a3632']


def gable(u):
    """How high a gable wall goes, `u` from its middle."""
    return EAVE + (RIDGE - EAVE) * (1 - abs(u) / (D / 2))


def window(place, u, v, width, height, glass, bars=(1, 2)):
    """A window in its casing, with a board over it that sheds the rain."""
    sash(house, place, u, v, width, height, glass, TRIM, bars=bars, casing=0.1)
    top = v + height / 2 + 0.1
    house.sill(place, u - width / 2 - 0.16, u + width / 2 + 0.16, top + 0.07, 0.2, toned(TRIM, 0.9), thick=0.05, back=0.0)


start()
house = House()
on = walls(W, D)
front, back, left, right = (on[name] for name in ('front', 'back', 'left', 'right'))

# --- The walls: upright boards, a batten over every joint ------------------------------------------------------------
house.gabled(W, D, FLOOR - 0.02, EAVE, RIDGE, PAINT[1], {}, axis='x')
for place in (front, back):
    house.boarded(place, W / 2, FLOOR - 0.02, lambda u: EAVE, [], PAINT[0], pitch=0.3, wide=0.08, thick=0.03)
for place in (left, right):
    house.boarded(place, D / 2, FLOOR - 0.02, gable, [], PAINT[0], pitch=D / 18, wide=0.08, thick=0.03)
painted = house.node('walls')

# --- The roof: sheets, painted by the game ------------------------------------------------------------------------------
roof = house.gable_roof(D, W, EAVE, RIDGE, ROOF, 1, axis='x', over=0.3, ends=0.28, pieces=5, thick=0.07, step=0, under=ROOF[2])
house.ridge_cap(roof, ROOF[1], wide=0.2, thick=0.03)
sheets = house.node('roof')

# --- The windows and the door, in grey-green casings --------------------------------------------------------------------
LOW, HIGH = FLOOR + 1.55, EAVE + 0.55
window(front, 0.7, LOW, 0.8, 1.1, PANES[0])
window(front, 2.6, LOW, 0.8, 1.1, PANES[1])
window(back, -2.3, LOW, 0.8, 1.1, PANES[2])
window(back, 2.2, LOW, 0.8, 1.1, DARK)
window(left, 0.95, LOW, 0.8, 1.1, PANES[3])
window(left, -0.5, HIGH, 0.7, 0.9, DARK)
window(right, 0.0, HIGH, 0.7, 0.9, PANES[1])
ENTRY = -1.7
sash(house, front, ENTRY, FLOOR + 1.0, 0.9, 1.96, DOOR, TRIM, bars=(0, 0), casing=0.1)
for u in (ENTRY - 0.15, ENTRY + 0.15):
    house.bar(front(u, FLOOR + 0.08, 0.065), front(u, FLOOR + 1.9, 0.065), front.out, 0.02, 0.012, toned(DOOR, 0.75))
house.box((ENTRY + 0.31, FLOOR + 0.98, 0.06), (ENTRY + 0.36, FLOOR + 1.1, 0.115), IRON, front, soft=True)
# The board over the door, on two brackets, and the lamp beside it.
CANOPY = FLOOR + 2.22


def canopy(to):
    """Puts the board over the door on the house `to`."""
    to.loft([[front(u, CANOPY + 0.2, -0.01), front(u, CANOPY + 0.05, 0.62), front(u, CANOPY, 0.62), front(u, CANOPY + 0.15, -0.01)]
             for u in (ENTRY - 0.72, ENTRY + 0.72)], toned(TRIM, 0.85))


canopy(house)
for u in (ENTRY - 0.6, ENTRY + 0.6):
    house.beam(front(u, CANOPY - 0.35, 0.02), front(u, CANOPY + 0.04, 0.5), 0.05, 0.06, TRIM)
lantern(house, front, ENTRY + 0.95, FLOOR + 1.85, IRON)
# Two steps of stone up to it.
house.box((ENTRY - 0.85, -0.5, D / 2 - 0.02), (ENTRY + 0.85, 0.15, D / 2 + 0.95), FIELD[0], bevel=0.03, top=FIELD[1])
house.box((ENTRY - 0.7, -0.4, D / 2 - 0.01), (ENTRY + 0.7, FLOOR - 0.03, D / 2 + 0.5), FIELD[3], bevel=0.03, top=FIELD[1])

# The corner boards, and the boards up the gables.
for sx in (-1, 1):
    for sz in (-1, 1):
        x, z = sx * W / 2, sz * D / 2
        house.box((min(x - sx * 0.14, x + sx * 0.05), FLOOR - 0.03, min(z - sz * 0.14, z + sz * 0.05)),
                  (max(x - sx * 0.14, x + sx * 0.05), EAVE + 0.01, max(z - sz * 0.14, z + sz * 0.05)), TRIM, soft=True)
house.barge(roof, TRIM, high=0.19, thick=0.045, up=0.02)

# --- The chimney, of brick, behind the ridge ------------------------------------------------------------------------------
CHIMNEY = (2.0, -0.6, RIDGE + 0.75)
house.chimney(CHIMNEY[0], CHIMNEY[1], RIDGE - 0.9, CHIMNEY[2], 0.5, 0.5, BRICK[0], BRICK[2])

# --- The footing of field stones laid dry, low, deep enough for ground that falls away ------------------------------------
house.box((-W / 2 - 0.02, -1.0, -D / 2 - 0.02), (W / 2 + 0.02, FLOOR, D / 2 + 0.02), toned(FIELD[5], 0.6))
foot = [(-W / 2 - 0.02, D / 2 + 0.02), (W / 2 + 0.02, D / 2 + 0.02), (W / 2 + 0.02, -D / 2 - 0.02), (-W / 2 - 0.02, -D / 2 - 0.02)]
LAID = []
stone_foot(house, foot, FLOOR - 0.005, [0.5], FIELD, salt=9, size=1.0, pairs=0.25, laid=LAID)

# --- A kick sledge leant against the wall by the door: two long runners, a seat on two uprights, a bar to hold ---------
SX = -3.05
for side in (-1, 1):
    house.beam((SX + side * 0.2, 0.02, D / 2 + 0.25), (SX + side * 0.2, 0.05, D / 2 + 1.95), 0.03, 0.03, SLED[1])
    # The uprights stand inside the runners, no face of one in the plane of another's.
    house.beam((SX + side * 0.15, 0.03, D / 2 + 0.55), (SX + side * 0.15, 0.92, D / 2 + 0.42), 0.035, 0.04, SLED[0], up=(1, 0, 0))
    house.beam((SX + side * 0.11, 0.03, D / 2 + 0.8), (SX + side * 0.11, 0.42, D / 2 + 0.76), 0.03, 0.03, SLED[0], up=(1, 0, 0))
house.box((SX - 0.22, 0.4, D / 2 + 0.47), (SX + 0.22, 0.435, D / 2 + 0.78), SLED[0], soft=True)
house.beam((SX - 0.25, 0.9, D / 2 + 0.42), (SX + 0.25, 0.9, D / 2 + 0.42), 0.035, 0.035, SLED[0])
# Its feet: a cross bar under the uprights, which the runners are fixed to.
house.beam((SX - 0.21, 0.045, D / 2 + 0.56), (SX + 0.21, 0.045, D / 2 + 0.56), 0.04, 0.025, SLED[1])

body = house.node('house')
bake_shade([painted, sheets, body], reach=1.0, darkest=0.5)
for node in (painted, body):
    darken_low(node, 0.3, 1.6, 0.08)

# --- From far away: the walls with the shade under their eaves, the roof, the footing, the chimney and its flue, the
# door, the board over it and the two steps, each surface in the colour the house shows there. The sledge is too thin
# to be seen from there -----------------------------------------------------------------------------------------------
simple = House()
simple.gabled(W + 0.06, D + 0.06, FLOOR - 0.02, EAVE, RIDGE, PAINT[1], {}, axis='x', levels=(EAVE - 0.7, EAVE - 0.35))
plain = far_node(simple, 'far.walls')
# The roof in the same sheets as the near one, since each is lit in its own way.
simple.gable_roof(D, W, EAVE, RIDGE, ROOF, 1, axis='x', over=0.3, ends=0.28, pieces=5, thick=0.09, step=0, under=ROOF[2])
cover = far_node(simple, 'far.roof')
foot_far(simple, LAID, FLOOR, -1.0, toned(FIELD[5], 0.6), blend(FIELD))
simple.box((CHIMNEY[0] - 0.3, RIDGE - 0.9, CHIMNEY[1] - 0.3), (CHIMNEY[0] + 0.3, CHIMNEY[2], CHIMNEY[1] + 0.3), BRICK[0])
simple.box((CHIMNEY[0] - 0.14, CHIMNEY[2] - 0.05, CHIMNEY[1] - 0.14), (CHIMNEY[0] + 0.14, CHIMNEY[2] + 0.02, CHIMNEY[1] + 0.14), '#2b2724')
simple.box((ENTRY - 0.36, FLOOR + 0.03, 0.02), (ENTRY + 0.36, FLOOR + 1.9, 0.1), DOOR, front)
canopy(simple)
simple.box((ENTRY - 0.85, -0.5, D / 2 - 0.02), (ENTRY + 0.85, 0.15, D / 2 + 0.95), FIELD[0])
simple.box((ENTRY - 0.7, -0.4, D / 2 - 0.01), (ENTRY + 0.7, FLOOR - 0.03, D / 2 + 0.5), FIELD[3])
seen_as([plain, cover, far_node(simple, 'far')], [painted, sheets, body], painted=[plain, cover])

export('prop', __file__)
