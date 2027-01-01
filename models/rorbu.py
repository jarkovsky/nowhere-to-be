# A fisherman's cabin on stilts (rorbu), traced from one of the red cabins of Nusfjord in Lofoten, which stands on
# poles over the water with its long side to the fjord: upright boards with a batten over every joint, white frames
# and corner boards, a low roof of grey sheet metal, and a deck of weathered planks railed with three boards.
# Photographs (Wikimedia Commons, kept while it was drawn in .probe/refs/rorbu): "Lofoten Nusfjord 17" (the long side
# and a gable, from the shore), "Lofoten Nusfjord 13" (the cabins' doors, decks and rails), "Decay Henningsvær" (an
# old one: its poles and their braces).
#
# What was taken from them, in metres, a window in its casing being 1.2 high:
#   the walls 2.4 from the floor to the eaves and the ridge 1.35 over them: a roof at 30 degrees, hanging over a hand's
#   width, with white boards up the gables and none along the eaves; the floor a man's chest over the ground
#   on the long side three windows, their heads in one line a foot under the eaves: one of two leaves a tenth of the
#   way along, a small square one near the middle, a wider one three quarters along; a lamp under the eaves
#   poles a hand and a half thick under both long sides, a beam along their heads, and thinner poles slanting between
#   a deck on poles of its own, its rail three boards on the outside of square posts, a flat board on top
# What is not Nusfjord's: that one is some 9 long and its deck is at its end; here it is 7.2, as the spot is, and the
# deck runs along the front, where the door is, with steps down to the ground at one end. The fish under the far
# gable are hung there as on the old cabins.
#
#   walls            the boards, which are white: the game paints them the colour of each cabin, red or ochre
#   house            all the rest. Its front is the long side with the door and the deck, towards the water
#
# X to the right as you stand in front of it, Y up, Z out of the front (see kit/house).
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.coast import blend, far_node, lantern, pane, sash, seen_as, stockfish  # noqa: E402
from kit.house import DARK, PANES, House, toned, walls  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

W, D = 7.2, 4.6
LIFT, EAVE, RIDGE = 1.3, 3.7, 5.05
#: How far the deck stands out in front, and how far into the ground the poles go.
OUT, DRIVEN = 1.9, -1.0

PAINT = ['#ffffff', '#f0f0f0']
WHITE, DOOR, IRON, UNDER = '#f1ede2', '#3d5b6b', '#3a3632', '#6f665c'
SHEET = ['#8f979c', '#989fa4', '#878f94']
POLE = ['#5d4a39', '#66523f', '#554334']
PLANK = ['#8f8a80', '#99948a', '#858076']
FISH = ['#eadfc6', '#d8cbae', '#e2d5b8']


def gable(u):
    """How high a gable wall goes, `u` from its middle."""
    return EAVE + (RIDGE - EAVE) * (1 - abs(u) / (D / 2))


start()
house = House()
on = walls(W, D)

# --- The walls: upright boards, a batten over every joint ------------------------------------------------------------
house.gabled(W, D, LIFT - 0.02, EAVE, RIDGE, PAINT[1], {}, axis='x')
for name in ('front', 'back'):
    house.boarded(on[name], W / 2, LIFT - 0.02, lambda u: EAVE, [], PAINT[0], pitch=0.3, wide=0.075, thick=0.03)
for name in ('left', 'right'):
    house.boarded(on[name], D / 2, LIFT - 0.02, gable, [], PAINT[0], pitch=D / 15, wide=0.075, thick=0.03)
painted = house.node('walls')

# --- The windows and the door, in white casings --------------------------------------------------------------------
HEAD = EAVE - 0.42
back, front = on['back'], on['front']
sash(house, back, -2.7, HEAD - 0.5, 0.75, 1.0, PANES[0], WHITE, bars=(1, 1))
sash(house, back, -0.2, HEAD - 0.31, 0.5, 0.62, DARK, WHITE, bars=(1, 1), casing=0.08)
sash(house, back, 2.15, HEAD - 0.525, 1.0, 1.05, PANES[1], WHITE, bars=(1, 1))
sash(house, front, 0.5, HEAD - 0.5, 0.75, 1.0, PANES[2], WHITE, bars=(1, 1))
sash(house, front, 2.45, HEAD - 0.5, 0.75, 1.0, DARK, WHITE, bars=(1, 1))
sash(house, on['left'], 0.2, HEAD - 0.5, 0.75, 1.0, PANES[3], WHITE, bars=(1, 1))
ENTRY = -1.9
sash(house, front, ENTRY, LIFT + 1.0, 0.85, 1.94, DOOR, WHITE, bars=(0, 0))
# A pane in the door, and its handle.
pane(house, front, ENTRY - 0.22, LIFT + 1.2, ENTRY + 0.22, LIFT + 1.75, PANES[1], DOOR, out=0.085, back=0.05)
house.box((ENTRY + 0.3, LIFT + 0.98, 0.06), (ENTRY + 0.35, LIFT + 1.1, 0.115), IRON, front, soft=True)
lantern(house, front, ENTRY + 0.85, LIFT + 1.95, IRON)

# The corner boards.
for sx in (-1, 1):
    for sz in (-1, 1):
        x, z = sx * W / 2, sz * D / 2
        house.box((min(x - sx * 0.11, x + sx * 0.05), LIFT - 0.03, min(z - sz * 0.11, z + sz * 0.05)),
                  (max(x - sx * 0.11, x + sx * 0.05), EAVE + 0.01, max(z - sz * 0.11, z + sz * 0.05)), WHITE, soft=True)

# --- The roof: sheets of grey metal, white boards up the gables, a flue of pipe ---------------------------------------
roof = house.gable_roof(D, W, EAVE, RIDGE, SHEET, 1, axis='x', over=0.28, ends=0.3, pieces=4, thick=0.07, step=0,
                        under=UNDER)
house.barge(roof, WHITE, high=0.17, thick=0.04, up=0.02)
house.ridge_cap(roof, SHEET[2], wide=0.2, thick=0.03)
FLUE = (2.3, -0.75)
flue_foot = RIDGE - (RIDGE - EAVE) * abs(FLUE[1]) / (D / 2)
house.pipe([(FLUE[0], flue_foot - 0.1, FLUE[1]), (FLUE[0], RIDGE + 0.5, FLUE[1])], 0.085, IRON, 6)
house.lathe((FLUE[0], RIDGE + 0.5, FLUE[1]), [(0.1, -0.02), (0.15, 0.03), (0.15, 0.06), (0.0, 0.16)], toned(IRON, 1.15), 6, 60)

# --- What it stands on: poles, a beam along their heads under each long side, thinner poles slanting between ------------
house.box((-W / 2 - 0.02, LIFT - 0.2, -D / 2 - 0.02), (W / 2 + 0.02, LIFT - 0.005, D / 2 + 0.02), POLE[1])
ROWS = (-D / 2 + 0.2, D / 2 - 0.2)
STANDS = (-W / 2 + 0.25, -1.15, 1.15, W / 2 - 0.25)
for z in ROWS:
    house.beam((-W / 2 - 0.12, LIFT - 0.29, z), (W / 2 + 0.12, LIFT - 0.29, z), 0.18, 0.2, POLE[0])
    for k, x in enumerate(STANDS):
        house.box((x - 0.1, DRIVEN, z - 0.1), (x + 0.1, LIFT - 0.2, z + 0.1), POLE[k % 3], soft=True)
    # Along the row, from the foot of each end pole to the head of the next: let into both.
    for side in (-1, 1):
        house.beam((side * (W / 2 - 0.25), 0.05, z), (side * 1.15, LIFT - 0.42, z), 0.09, 0.09, POLE[2])
# Across, at each end and in the middle.
for x, way in zip(STANDS, (1, -1, 1, -1)):
    house.beam((x, 0.05, way * ROWS[0]), (x, LIFT - 0.42, way * ROWS[1]), 0.09, 0.09, POLE[1])

# --- The deck in front: planks on a beam and poles of their own, railed, with steps down at the left end -------------
EDGE = D / 2 + OUT
# The planks end a thumb's width inside the posts' outer faces: two faces nearly in one plane flicker from far off.
house.deck((-W / 2 + 0.03, LIFT - 0.03, D / 2 + 0.03), (W / 2 - 0.03, LIFT - 0.03, EDGE - 0.03), PLANK, 8, thick=0.07)
house.beam((-W / 2 + 0.02, LIFT - 0.19, EDGE - 0.14), (W / 2 - 0.02, LIFT - 0.19, EDGE - 0.14), 0.16, 0.2, POLE[0])
for k, x in enumerate(STANDS):
    house.box((x - 0.09, DRIVEN, EDGE - 0.23), (x + 0.09, LIFT - 0.12, EDGE - 0.05), POLE[(k + 1) % 3], soft=True)
for x in (-W / 2 + 0.4, W / 2 - 0.4):
    house.beam((x, LIFT - 0.26, D / 2 - 0.1), (x, LIFT - 0.26, EDGE - 0.1), 0.12, 0.14, POLE[2])
# The rail: square posts through the edge of the planks, three boards on the outside of them, a flat one on top.
RAIL = LIFT + 0.98
posts = [(x, EDGE - 0.05) for x in (-W / 2 + 0.05, -W / 6, W / 6, W / 2 - 0.05)] + [(W / 2 - 0.05, D / 2 + 0.75)]
for x, z in posts:
    house.box((x - 0.045, LIFT - 0.3, z - 0.045), (x + 0.045, RAIL - 0.02, z + 0.045), PLANK[2], soft=True)
for k, v in enumerate((0.3, 0.6)):
    house.box((-W / 2, LIFT + v - 0.06, EDGE), (W / 2 + 0.03, LIFT + v + 0.06, EDGE + 0.03), PLANK[k], soft=True)
    house.box((W / 2, LIFT + v - 0.05, D / 2 + 0.06), (W / 2 + 0.03, LIFT + v + 0.07, EDGE - 0.005), PLANK[1 - k], soft=True)
house.box((-W / 2 - 0.02, RAIL - 0.02, EDGE - 0.1), (W / 2 + 0.05, RAIL + 0.02, EDGE + 0.04), PLANK[1], soft=True)
house.box((W / 2 - 0.1, RAIL - 0.03, D / 2 + 0.06), (W / 2 + 0.04, RAIL + 0.01, EDGE - 0.11), PLANK[0], soft=True)
# The steps: two cheeks down to the ground and into it, five treads between them.
FOOT, GOING = -W / 2 - 1.75, 1.75 / 5


def steps(to, soft):
    """Builds the steps into the house `to`: the near ones with their treads' corners `soft`, the far ones plain."""
    for z in (D / 2 + 0.5, EDGE - 0.3):
        to.beam((-W / 2 + 0.02, LIFT - 0.15, z), (FOOT - 0.45, -0.5, z), 0.06, 0.22, PLANK[2])
    for k in range(1, 6):
        x, y = -W / 2 - GOING * (k - 0.5), LIFT - 0.03 - (LIFT / 5) * k * 0.95
        to.box((x - 0.15, y - 0.04, D / 2 + 0.52), (x + 0.15, y, EDGE - 0.32), PLANK[k % 3], soft=soft)


steps(house, True)
# A bench under the window.
house.box((0.6, LIFT + 0.4, D / 2 + 0.2), (2.3, LIFT + 0.45, D / 2 + 0.55), PLANK[1], soft=True)
for x in (0.75, 2.15):
    house.box((x - 0.03, LIFT - 0.03, D / 2 + 0.24), (x + 0.03, LIFT + 0.41, D / 2 + 0.51), PLANK[2], soft=True)

# --- Stockfish under the far gable: a pole on two pegs, the fish tied in pairs by their tails ---------------------------
right = on['right']
HUNG = EAVE - 0.2
house.bar(right(-1.45, HUNG, 0.22), right(1.45, HUNG, 0.22), right.out, 0.05, 0.05, POLE[0])
for u in (-1.3, 1.3):
    house.box((u - 0.025, HUNG - 0.07, 0.0), (u + 0.025, HUNG - 0.025, 0.27), POLE[2], right, soft=True)
for k in range(7):
    u = -0.9 + 0.3 * k
    stockfish(house, right(u, HUNG - 0.02, 0.22 + (0.03 if k % 2 else -0.03)), 0.62 + 0.05 * ((k * 7) % 3), FISH[k % 3], across=right.right)

body = house.node('house')
bake_shade([painted, body], reach=1.0, darkest=0.5)
for node in (painted, body):
    darken_low(node, 0.3, 1.6, 0.08)

# --- From far away: the walls with the shade under their eaves, the roof and its flue, the door, the frame on its
# poles, the deck on its own and the steps, each surface in the colour the cabin shows there. The rail, the bench and
# the fish are too thin to be seen from there -----------------------------------------------------------------------
simple = House()
simple.gabled(W + 0.06, D + 0.06, LIFT - 0.02, EAVE, RIDGE, PAINT[1], {}, axis='x', levels=(EAVE - 0.7, EAVE - 0.35))
plain = far_node(simple, 'far.walls')
simple.gable_roof(D, W, EAVE, RIDGE, [blend(SHEET)], 1, axis='x', over=0.28, ends=0.3, pieces=1, thick=0.09, step=0, under=UNDER, edge=WHITE)
simple.box((FLUE[0] - 0.085, flue_foot - 0.1, FLUE[1] - 0.085), (FLUE[0] + 0.085, RIDGE + 0.6, FLUE[1] + 0.085), IRON)
simple.box((ENTRY - 0.34, LIFT + 0.03, 0.02), (ENTRY + 0.34, LIFT + 1.9, 0.1), DOOR, front)
simple.box((-W / 2 - 0.02, LIFT - 0.39, -D / 2 - 0.02), (W / 2 + 0.02, LIFT - 0.005, D / 2 + 0.02), POLE[1])
# The deck: its planks as one board, the beam under their edge and the two that carry them from the house.
simple.box((-W / 2 + 0.03, LIFT - 0.1, D / 2 + 0.03), (W / 2 - 0.03, LIFT - 0.03, EDGE - 0.03), PLANK[0])
simple.beam((-W / 2 + 0.02, LIFT - 0.19, EDGE - 0.14), (W / 2 - 0.02, LIFT - 0.19, EDGE - 0.14), 0.16, 0.2, POLE[0])
for x in (-W / 2 + 0.4, W / 2 - 0.4):
    simple.beam((x, LIFT - 0.26, D / 2 - 0.1), (x, LIFT - 0.26, EDGE - 0.1), 0.12, 0.14, POLE[2])
for z in ROWS:
    for x in STANDS:
        simple.box((x - 0.1, DRIVEN, z - 0.1), (x + 0.1, LIFT - 0.2, z + 0.1), POLE[0])
for x in STANDS:
    simple.box((x - 0.09, DRIVEN, EDGE - 0.23), (x + 0.09, LIFT - 0.12, EDGE - 0.05), POLE[1])
steps(simple, False)
seen_as([plain, far_node(simple, 'far')], [painted, body], painted=[plain])

export('prop', __file__)
