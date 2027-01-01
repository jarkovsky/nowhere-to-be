# A tall fisherman's cabin with its gable to the water, traced from the ochre cabin at Sakrisøy in Lofoten: narrow and
# two floors high under a steep roof, boards with a batten over every joint, two windows side by side below and one
# up in the gable, all in broad white casings, white boards up the gables, and its door round the side off a railed
# landing with steps down. Photographs (Wikimedia Commons, kept while it was drawn in .probe/refs/rorbu): "A cabin in
# Sakrisøy" (the gable, square on, and the landing), "Sakrisøy 04" (the row of them on their poles, from over the water).
#
# What was taken from them, in metres, the pair of windows being 2.1 across in its casing:
#   the gable 4.7 wide, the walls 3.0 from the floor to the eaves and the ridge 2.2 over them: a roof at 43 degrees
#   the pair of windows with their middle 1.4 over the floor, each of two leaves of three panes; the one in the gable
#   3.8 up, smaller; a lamp under each end of the eaves
#   the landing by the door on the right-hand side, 1.2 wide, railed with two boards and a flat one on top, its
#   steps going down along the wall
# What is not Sakrisøy's: that one stands on a low base on the quay, and the row beside it on poles over the water;
# here it stands on poles as they do, with a deck before the gable that the landing runs into. Its depth, some 6,
# and its other three sides are on no photograph.
#
#   walls            the boards, which are white: the game paints them the colour of each cabin, ochre or red
#   house            all the rest. Its front is the gable with the pair of windows, towards the water
#
# X to the right as you stand in front of it, Y up, Z out of the front (see kit/house).
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.coast import blend, far_node, lantern, pane, sash, seen_as  # noqa: E402
from kit.house import DARK, PANES, House, chance, toned, walls  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

W, D = 4.7, 6.0
LIFT, EAVE, RIDGE = 1.3, 4.3, 6.5
#: How far the deck stands out in front, how wide the landing along the side is, and how far into the ground the poles go.
OUT, SIDE, DRIVEN = 1.6, 1.25, -1.0

PAINT = ['#ffffff', '#f0f0f0']
WHITE, DOOR, IRON, UNDER = '#f1ede2', '#f1ede2', '#3a3632', '#6f665c'
SHEET = ['#5c6166', '#63686d', '#565b60']
POLE = ['#5d4a39', '#66523f', '#554334']
PLANK = ['#8f8a80', '#99948a', '#858076']


def gable(u):
    """How high a gable wall goes, `u` from its middle."""
    return EAVE + (RIDGE - EAVE) * (1 - abs(u) / (W / 2))


def along(house, x0, x1, y, z0, z1, tones, count, thick=0.07, gap=0.025):
    """Boards lying side by side from `x0` to `x1`, their length from `z0` to `z1`, with a groove between each two."""
    ring, around = [(x0, y - thick)], [tones[0]]
    each = (x1 - x0) / count
    for k in range(count):
        a, b = x0 + each * k, x0 + each * (k + 1)
        tone = tones[int(chance(k, 2.9) * len(tones))]
        ring += [(a + (gap / 2 if k else 0), y), (b - (gap / 2 if k + 1 < count else 0), y)]
        around += [tone, tone]
        if k + 1 < count:
            ring.append((b, y - gap))
            around.append(tone)
    ring.append((x1, y - thick))
    around.append(tones[0])
    return house.loft([[Vector((x, h, z)) for x, h in ring] for z in (z1, z0)], around)


start()
house = House()
on = walls(W, D)
front, back, left, right = (on[name] for name in ('front', 'back', 'left', 'right'))

# --- The walls: upright boards, a batten over every joint ------------------------------------------------------------
house.gabled(W, D, LIFT - 0.02, EAVE, RIDGE, PAINT[1], {})
for place in (front, back):
    house.boarded(place, W / 2, LIFT - 0.02, gable, [], PAINT[0], pitch=W / 15, wide=0.075, thick=0.03)
for place in (left, right):
    house.boarded(place, D / 2, LIFT - 0.02, lambda u: EAVE, [], PAINT[0], pitch=0.3, wide=0.075, thick=0.03)
painted = house.node('walls')

# --- The windows and the door, in white casings --------------------------------------------------------------------
LOW, HIGH = LIFT + 1.4, LIFT + 3.8
for u, glass in ((-0.535, PANES[0]), (0.535, PANES[1])):
    sash(house, front, u, LOW, 0.89, 1.0, glass, WHITE, bars=(1, 2))
sash(house, front, 0, HIGH, 0.7, 0.78, DARK, WHITE, bars=(1, 2))
sash(house, left, -1.4, LOW, 0.75, 1.0, PANES[2], WHITE, bars=(1, 2))
sash(house, left, 1.5, LOW, 0.75, 1.0, DARK, WHITE, bars=(1, 2))
sash(house, back, 0.7, LOW, 0.75, 1.0, PANES[3], WHITE, bars=(1, 2))
sash(house, back, 0, HIGH, 0.7, 0.78, DARK, WHITE, bars=(1, 2))
#: The door, along the right-hand wall from its middle (the front is to the left there).
ENTRY = -0.75
sash(house, right, ENTRY, LIFT + 1.0, 0.85, 1.94, DOOR, WHITE, bars=(0, 0))
pane(house, right, ENTRY - 0.24, LIFT + 1.15, ENTRY + 0.24, LIFT + 1.75, PANES[2], DOOR, out=0.085, back=0.05)
house.box((ENTRY - 0.36, LIFT + 0.98, 0.06), (ENTRY - 0.31, LIFT + 1.1, 0.115), IRON, right, soft=True)
lantern(house, right, ENTRY + 0.85, LIFT + 1.95, IRON)
lantern(house, front, -W / 2 + 0.45, EAVE - 0.55, IRON)

# The corner boards.
for sx in (-1, 1):
    for sz in (-1, 1):
        x, z = sx * W / 2, sz * D / 2
        house.box((min(x - sx * 0.11, x + sx * 0.05), LIFT - 0.03, min(z - sz * 0.11, z + sz * 0.05)),
                  (max(x - sx * 0.11, x + sx * 0.05), EAVE + 0.01, max(z - sz * 0.11, z + sz * 0.05)), WHITE, soft=True)

# --- The roof: dark sheets, broad white boards up the gables, a flue of pipe ------------------------------------------
roof = house.gable_roof(W, D, EAVE, RIDGE, SHEET, 1, over=0.3, ends=0.32, pieces=4, thick=0.07, step=0, under=UNDER)
house.barge(roof, WHITE, high=0.21, thick=0.045, up=0.02)
house.ridge_cap(roof, SHEET[2], wide=0.2, thick=0.03)
FLUE = (0.75, -1.7)
flue_foot = RIDGE - (RIDGE - EAVE) * abs(FLUE[0]) / (W / 2)
house.pipe([(FLUE[0], flue_foot - 0.1, FLUE[1]), (FLUE[0], RIDGE + 0.45, FLUE[1])], 0.085, IRON, 6)
house.lathe((FLUE[0], RIDGE + 0.45, FLUE[1]), [(0.1, -0.02), (0.15, 0.03), (0.15, 0.06), (0.0, 0.16)], toned(IRON, 1.15), 6, 60)

# --- What it stands on: poles, a beam along their heads under each side, thinner poles slanting between ----------------
house.box((-W / 2 - 0.02, LIFT - 0.2, -D / 2 - 0.02), (W / 2 + 0.02, LIFT - 0.005, D / 2 + 0.02), POLE[1])
ROWS = (-W / 2 + 0.2, W / 2 - 0.2)
STANDS = (-D / 2 + 0.25, -1.0, 1.0, D / 2 - 0.25)
for x in ROWS:
    house.beam((x, LIFT - 0.29, -D / 2 - 0.12), (x, LIFT - 0.29, D / 2 + 0.12), 0.18, 0.2, POLE[0])
    for k, z in enumerate(STANDS):
        house.box((x - 0.1, DRIVEN, z - 0.1), (x + 0.1, LIFT - 0.2, z + 0.1), POLE[k % 3], soft=True)
    # Along the row, from the foot of each end pole to the head of the next: let into both.
    for side in (-1, 1):
        house.beam((x, 0.05, side * (D / 2 - 0.25)), (x, LIFT - 0.42, side * 1.0), 0.09, 0.09, POLE[2])
for z, way in ((STANDS[0], 1), (STANDS[-1], -1)):
    house.beam((way * ROWS[0], 0.05, z), (way * ROWS[1], LIFT - 0.42, z), 0.09, 0.09, POLE[1])

# --- The deck before the gable and the landing along the side, on a beam and poles of their own, railed ---------------
EDGE, FAR, STEP = D / 2 + OUT, W / 2 + SIDE, -1.3
# The planks end a thumb's width inside the posts' outer faces: two faces nearly in one plane flicker from far off.
house.deck((-W / 2 + 0.03, LIFT - 0.03, D / 2 + 0.03), (FAR - 0.03, LIFT - 0.03, EDGE - 0.03), PLANK, 6, thick=0.07)
along(house, W / 2 + 0.03, FAR - 0.03, LIFT - 0.03, STEP + 0.03, D / 2 + 0.02, PLANK, 4)


def carried(to, soft):
    """Puts what carries the deck and the landing under the house `to`: a beam under the edge of each, poles under
    those, their corners `soft` on the near shape, and the beams that run out to them from the house."""
    to.beam((-W / 2 + 0.02, LIFT - 0.19, EDGE - 0.14), (FAR - 0.02, LIFT - 0.19, EDGE - 0.14), 0.16, 0.2, POLE[0])
    to.beam((FAR - 0.14, LIFT - 0.19, STEP + 0.02), (FAR - 0.14, LIFT - 0.19, EDGE - 0.2), 0.16, 0.2, POLE[1])
    poles = [(-W / 2 + 0.2, EDGE - 0.14), (0.4, EDGE - 0.14), (FAR - 0.14, EDGE - 0.14), (FAR - 0.14, 1.5), (FAR - 0.14, STEP + 0.2)]
    for k, (x, z) in enumerate(poles):
        to.box((x - 0.09, DRIVEN, z - 0.09), (x + 0.09, LIFT - 0.12, z + 0.09), POLE[(k + 1) % 3], soft=soft)
    for x in (-W / 2 + 0.4, W / 2 - 0.4):
        to.beam((x, LIFT - 0.26, D / 2 - 0.1), (x, LIFT - 0.26, EDGE - 0.1), 0.12, 0.14, POLE[2])
    for z in (STEP + 0.4, 1.6):
        to.beam((W / 2 - 0.1, LIFT - 0.26, z), (FAR - 0.1, LIFT - 0.26, z), 0.12, 0.14, POLE[2])


carried(house, True)
# The rail: square posts through the edge of the planks, two boards on the outside of them, a flat one on top.
RAIL = LIFT + 0.98
posts = [(-W / 2 + 0.05, EDGE - 0.05), (-W / 2 + 0.05, D / 2 + 0.75), (-0.2, EDGE - 0.05), (1.9, EDGE - 0.05), (FAR - 0.05, EDGE - 0.05),
         (FAR - 0.05, 1.55), (FAR - 0.05, STEP + 0.05)]
for x, z in posts:
    house.box((x - 0.045, LIFT - 0.3, z - 0.045), (x + 0.045, RAIL - 0.02, z + 0.045), PLANK[2], soft=True)
for k, v in enumerate((0.3, 0.62)):
    house.box((-W / 2 - 0.03, LIFT + v - 0.06, EDGE), (FAR + 0.03, LIFT + v + 0.06, EDGE + 0.03), PLANK[k], soft=True)
    house.box((FAR, LIFT + v - 0.05, STEP), (FAR + 0.03, LIFT + v + 0.07, EDGE - 0.005), PLANK[1 - k], soft=True)
    house.box((-W / 2 - 0.03, LIFT + v - 0.05, D / 2 + 0.06), (-W / 2, LIFT + v + 0.07, EDGE - 0.005), PLANK[1 - k], soft=True)
house.box((-W / 2 - 0.05, RAIL - 0.02, EDGE - 0.1), (FAR + 0.05, RAIL + 0.02, EDGE + 0.04), PLANK[1], soft=True)
house.box((FAR - 0.1, RAIL - 0.03, STEP - 0.02), (FAR + 0.04, RAIL + 0.01, EDGE - 0.11), PLANK[0], soft=True)
house.box((-W / 2 - 0.04, RAIL - 0.03, D / 2 + 0.06), (-W / 2 + 0.1, RAIL + 0.01, EDGE - 0.11), PLANK[0], soft=True)
# The steps, down along the wall towards the land: two cheeks to the ground and into it, five treads between them.
RUN = 1.75


def steps(to, soft):
    """Builds the steps into the house `to`: the near ones with their treads' corners `soft`, the far ones plain."""
    for x in (W / 2 + 0.16, FAR - 0.24):
        to.beam((x, LIFT - 0.15, STEP + 0.02), (x, -0.5, STEP - RUN - 0.45), 0.06, 0.22, PLANK[2], up=(1, 0, 0))
    for k in range(1, 6):
        z, y = STEP - RUN / 5 * (k - 0.5), LIFT - 0.03 - (LIFT / 5) * k * 0.95
        to.box((W / 2 + 0.18, y - 0.04, z - 0.15), (FAR - 0.26, y, z + 0.15), PLANK[k % 3], soft=soft)


steps(house, True)
# A bench under the pair of windows.
house.box((-0.85, LIFT + 0.4, D / 2 + 0.2), (0.85, LIFT + 0.45, D / 2 + 0.55), PLANK[1], soft=True)
for x in (-0.7, 0.7):
    house.box((x - 0.03, LIFT - 0.03, D / 2 + 0.24), (x + 0.03, LIFT + 0.41, D / 2 + 0.51), PLANK[2], soft=True)

body = house.node('house')
bake_shade([painted, body], reach=1.0, darkest=0.5)
for node in (painted, body):
    darken_low(node, 0.3, 1.6, 0.08)

# --- From far away: the walls with the shade under their eaves, the roof and its flue, the door, the frame on its
# poles, the deck and the landing on theirs and the steps, each surface in the colour the cabin shows there. The rail
# and the bench are too thin to be seen from there ------------------------------------------------------------------
simple = House()
simple.gabled(W + 0.06, D + 0.06, LIFT - 0.02, EAVE, RIDGE, PAINT[1], {}, levels=(EAVE - 0.7, EAVE - 0.35))
plain = far_node(simple, 'far.walls')
simple.gable_roof(W, D, EAVE, RIDGE, [blend(SHEET)], 1, over=0.3, ends=0.32, pieces=1, thick=0.09, step=0, under=UNDER, edge=WHITE)
simple.box((FLUE[0] - 0.085, flue_foot - 0.1, FLUE[1] - 0.085), (FLUE[0] + 0.085, RIDGE + 0.55, FLUE[1] + 0.085), IRON)
simple.box((ENTRY - 0.34, LIFT + 0.03, 0.02), (ENTRY + 0.34, LIFT + 1.9, 0.1), DOOR, right)
simple.box((-W / 2 - 0.02, LIFT - 0.39, -D / 2 - 0.02), (W / 2 + 0.02, LIFT - 0.005, D / 2 + 0.02), POLE[1])
for x in ROWS:
    for z in STANDS:
        simple.box((x - 0.1, DRIVEN, z - 0.1), (x + 0.1, LIFT - 0.2, z + 0.1), POLE[0])
# The planks of the deck and of the landing, each as one board.
simple.box((-W / 2 + 0.03, LIFT - 0.1, D / 2 + 0.03), (FAR - 0.03, LIFT - 0.03, EDGE - 0.03), PLANK[0])
simple.box((W / 2 + 0.03, LIFT - 0.1, STEP + 0.03), (FAR - 0.03, LIFT - 0.03, D / 2 + 0.03), PLANK[0])
carried(simple, False)
steps(simple, False)
seen_as([plain, far_node(simple, 'far')], [painted, body], painted=[plain])

export('prop', __file__)
