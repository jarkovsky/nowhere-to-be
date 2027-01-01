# The long house of the fjord village, traced from the fjord farmer's house at the open-air museum in Ålesund, which
# stands by the water on a base of dry stone: a long, tall house of wide lapped boards under a roof of turf, a door
# in one end with a railed landing before it, and few, small windows. Photographs (Wikimedia Commons, kept while it
# was drawn in .probe/refs/longhouse): "Sunnmore" (the door's end and the long side, from across the water),
# "Fjordmannsstove" (the long side, nearly square on), "Alesund Sunnmore museum Fjordmannstove 02" (from far off).
#
# What was taken from them, in metres, the landing's rail being 0.95 high and a window 1.0 in its casing:
#   the walls 2.8 from their sill to the eaves, eight wide boards; some 9.6 long and 4.8 deep; the ridge 1.9 over
#   the eaves: a roof at 38 degrees, steeper than the other houses', its barge boards meeting plainly at the top
#   on the long side to the water one window a fifth of the way along, a pair past the middle and a narrow one near
#   the far end, their sills 1.1 up the wall; a small window up in each gable
#   the door in the left end, a little behind its middle; before it a landing 1.2 wide from the back corner to
#   just past the door, railed with three boards, stepped up to from behind
#   no chimney: the smoke of its hearth went out through the roof
# What is not the museum's: its boards are tarred brown and stand on grey rock piled a man's height; here they take the
# paint of the house's spot, with the white trim and the low footing of field stones the village has. The side away
# from the water is on no photograph, and has one window.
#
#   walls            the boards, which are white: the game paints them the colour of each house
#   house            all the rest. Its front is the long side with the windows; its door is round the left-hand end
#
# X to the right as you stand in front of it, Y up, Z out of the front (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.coast import blend, far_node, foot_far, lapped, lapped_round, sash, seen_as, stone_foot, turfed  # noqa: E402
from kit.house import DARK, PANES, House, toned, walls  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

W, D = 9.6, 4.8
FLOOR, EAVE, RIDGE = 0.5, 3.3, 5.2
#: How much of a board shows, and where the boards meet up a wall and on up a gable, to just under the ridge.
LAP = (EAVE - FLOOR) / 8
ROWS = [FLOOR + LAP * k for k in range(9)]
GABLE = [EAVE + LAP * k for k in range(6)] + [RIDGE - 0.02]

PAINT = ['#ffffff', '#f2f2f2', '#e6e6e6']
WHITE, DOOR, IRON = '#f1ede2', '#5b4a3a', '#3a3632'
TURF = ['#6f8a46', '#748f4a', '#6a8443', '#78924d']
FIELD = ['#b5aa97', '#c4b79e', '#a59985', '#b09f87', '#bdb3a1', '#978a78']
DECK, RAIL, UNDER, GRASS = ['#8a765c', '#93806a', '#806c54'], '#7b6a55', '#7d6a52', '#8ba558'


def half(v):
    """Half the width of a gable at the height `v`."""
    return D / 2 * (RIDGE - v) / (RIDGE - EAVE)


start()
house = House()
on = walls(W, D)

# --- The walls: wide lapped boards on all four and up the gables, the casings standing on them -------------------
house.gabled(W, D, FLOOR - 0.04, EAVE - 0.01, RIDGE - 0.01, PAINT[1], {}, axis='x')
lapped_round(house, [(-W / 2, D / 2), (W / 2, D / 2), (W / 2, -D / 2), (-W / 2, -D / 2)], ROWS, PAINT, proud=0.06, salt=20)
for salt, name in enumerate(('left', 'right')):
    lapped(house, on[name], lambda v: -half(v), half, GABLE, PAINT, proud=0.06, salt=25 + salt)
painted = house.node('walls')

# --- The windows: small, far apart, and the door in the left end ---------------------------------------------------
SILL = FLOOR + 1.18
middle, tall = SILL + 0.42, 0.84
sash(house, on['front'], -2.8, middle, 0.5, tall, PANES[0], WHITE)
# The pair: two windows in one casing, a post between them.
PAIR = 1.25
sash(house, on['front'], PAIR, middle, 1.12, tall, PANES[1], WHITE, bars=(3, 2))
house.bar(on['front'](PAIR, middle - tall / 2, 0.065), on['front'](PAIR, middle + tall / 2, 0.065), on['front'].out, 0.11, 0.05, WHITE)
sash(house, on['front'], 3.65, middle, 0.36, tall, DARK, WHITE)
sash(house, on['back'], -1.6, middle, 0.5, tall, PANES[2], WHITE)
for name, glass in (('left', PANES[3]), ('right', DARK)):
    sash(house, on[name], 0, EAVE + 0.82, 0.42, 0.62, glass, WHITE, bars=(1, 1), casing=0.07, lead=0.035)
#: The door, along the left end from its middle (the front is to the right there), and how high it is.
ENTRY, HEAD = (-0.72, 0.08), FLOOR + 1.85
entry = sum(ENTRY) / 2
left = on['left']
sash(house, left, entry, (FLOOR + 0.03 + HEAD) / 2, ENTRY[1] - ENTRY[0], HEAD - FLOOR - 0.03, DOOR, WHITE, bars=(0, 0))
for u in (entry - 0.13, entry + 0.13):
    house.bar(left(u, FLOOR + 0.06, 0.065), left(u, HEAD - 0.03, 0.065), left.out, 0.02, 0.012, toned(DOOR, 0.7))
house.box((entry + 0.27, 1.45, 0.06), (entry + 0.32, 1.57, 0.115), IRON, left, soft=True)
house.lamp(left, ENTRY[1] + 0.42, 2.25, IRON)

# The corner boards.
for sx in (-1, 1):
    for sz in (-1, 1):
        x, z = sx * W / 2, sz * D / 2
        house.box((x - 0.075, FLOOR - 0.03, z - 0.075), (x + 0.075, EAVE, z + 0.075), WHITE, soft=True)

# --- The landing before the door: boards on posts, railed on the side away from the house and at its front end ----
OUT, BACK, FRONT = 1.2, -D / 2, 0.55
edge = -W / 2 - OUT
house.deck((edge, FLOOR - 0.04, BACK), (-W / 2 - 0.06, FLOOR - 0.04, FRONT), DECK, 4, thick=0.08)
# The posts stand through the edge of the boards, and the rail's boards are nailed to the outside of them; no two
# boards are of the same height where they meet at the corner, and none ends in the face of a post.
posts = [(edge + 0.03, BACK + 0.07), (edge + 0.03, (BACK + FRONT) / 2), (edge + 0.03, FRONT - 0.03), (-W / 2 - 0.13, FRONT - 0.03)]
for x, z in posts:
    house.box((x - 0.05, -1.2, z - 0.05), (x + 0.05, FLOOR + 1.0, z + 0.05), RAIL, soft=True)
for k, v in enumerate((0.32, 0.6, 0.88)):
    house.box((edge - 0.045, FLOOR + v - 0.07, BACK + 0.005), (edge - 0.01, FLOOR + v + 0.07, FRONT + 0.005), toned(RAIL, 1.0 + 0.06 * k), soft=True)
    house.box((edge - 0.03, FLOOR + v - 0.06, FRONT + 0.01), (-W / 2 - 0.065, FLOOR + v + 0.075, FRONT + 0.045), toned(RAIL, 1.06 - 0.05 * k), soft=True)
# A slab of stone to step up on, behind.
house.box((edge + 0.1, -0.5, BACK - 0.62), (-W / 2 - 0.12, 0.2, BACK + 0.04), FIELD[0], top=FIELD[1])

# --- The roof: turf on boards and birch bark, held in by boards up the gables and a log along each eave ------------
turf = turfed(house, D, W, EAVE, RIDGE, TURF, WHITE, courses=3, pieces=3, hooks=2, teeth=11, crossed=False)

# --- The footing of field stones laid dry, deep enough for ground that falls away ------------------------------------
house.box((-W / 2 - 0.02, -1.3, -D / 2 - 0.02), (W / 2 + 0.02, FLOOR, D / 2 + 0.02), toned(FIELD[5], 0.6))
foot = [(-W / 2 - 0.02, D / 2 + 0.02), (W / 2 + 0.02, D / 2 + 0.02), (W / 2 + 0.02, -D / 2 - 0.02), (-W / 2 - 0.02, -D / 2 - 0.02)]
# Round from the front: the ground is highest behind the house, where one course shows, set deep. Elsewhere small
# stones lie on bigger ones that stand in the ground, so that none hangs over a hollow in it.
LAID = []
stone_foot(house, foot, FLOOR - 0.005, lambda wall: [0.78] if wall == 2 else [0.36, 0.62], FIELD, salt=5, size=1.05, pairs=0.3, laid=LAID)

body = house.node('house')
bake_shade([painted, body], reach=1.0, darkest=0.5)
for node in (painted, body):
    darken_low(node, 0.3, 1.6, 0.08)

# --- From far away ---------------------------------------------------------------------------------------------------
simple = House()
simple.gabled(W + 0.1, D + 0.1, FLOOR - 0.03, EAVE - 0.01, RIDGE - 0.01, PAINT[1], {}, axis='x', levels=(EAVE - 0.7, EAVE - 0.35))
plain = far_node(simple, 'far.walls')
foot_far(simple, LAID, FLOOR, -1.3, toned(FIELD[5], 0.6), blend(FIELD))
simple.gable_roof(D, W, EAVE, RIDGE, [blend(TURF)], 1, axis='x', over=0.45, ends=0.32, pieces=1, thick=0.3, step=0, under=UNDER, edge=WHITE)
# The long grass along the ridge, as one board of it.
crown = RIDGE + 0.3 * math.cos(math.atan2(RIDGE - EAVE, D / 2))
simple.box((-W / 2 - 0.26, RIDGE, -0.07), (W / 2 + 0.26, crown + 0.2, 0.07), GRASS)
simple.box((ENTRY[0] + 0.09, FLOOR + 0.03, 0.02), (ENTRY[1] - 0.09, HEAD - 0.09, 0.1), DOOR, left)
# The landing's boards, its rail as one board on each of its two sides, and the slab behind it.
simple.box((edge, FLOOR - 0.12, BACK), (-W / 2 - 0.04, FLOOR - 0.04, FRONT), DECK[0])
simple.box((edge - 0.045, FLOOR + 0.25, BACK), (edge, FLOOR + 0.95, FRONT + 0.045), RAIL)
simple.box((edge, FLOOR + 0.25, FRONT), (-W / 2 - 0.065, FLOOR + 0.95, FRONT + 0.045), RAIL)
simple.box((edge + 0.1, -0.5, BACK - 0.62), (-W / 2 - 0.12, 0.2, BACK + 0.04), FIELD[0])
seen_as([plain, far_node(simple, 'far')], [painted, body], painted=[plain])

export('prop', __file__)
