# The other boathouse of the fjord village, traced from an old naust at Tisnes outside Tromsø: long and low, of
# upright boards laid one over the joint of two, red once and worn; a roof of corrugated iron gone to rust; in the
# gable to the water a pair of plank doors, and a hatch up under the ridge for the masts and oars. Before the doors
# a slip of poles runs down into the water. Photographs (Wikimedia Commons, kept while it was drawn in
# .probe/refs/naust): "Boathouse - Tisnes outside of Tromsø P1", its door gable and one long side in low sun; and for
# the slip "Adventelva outlet IMG 3625", two runners with poles across them.
#
# What was taken from them, in metres, its door being 1.9 high:
#   the gable 4.4 wide, its walls 2.0 at the corners and its ridge 1.7 over that: a roof at 38 degrees, of sheets of
#   iron (a stride wide there, wider here), hardly out over the walls
#   twice as long as it is wide: 8.6
#   the doors 2.2 wide together, a little to the left of the middle; the left one stands open, as it does there, and
#   all that shows inside is the dark
#   the hatch 0.8 wide and 0.4 high in a frame of bare boards, half way from the doors' head to the ridge
#   bare grey boards up the gables and at the corners
# What is not the photograph's: the boards' width, a hand's length there and 0.26 here.
#
#   walls            the boards, which are white: the game paints them
#   house            all the rest. Its front is the gable with the doors, and the slip runs on from it
#
# X to the right as you stand in front of it, Y up, Z out of the front (see kit/house).
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.coast import blend, chance, far_node, planks, sash, seen_as  # noqa: E402
from kit.house import DARK, House, Place, walls  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

W, D = 4.4, 8.6
EAVE, RIDGE = 2.0, 3.7
#: The doorway, from where to where along the front, and how high.
DOORWAY, HEAD = (-1.25, 0.95), 1.9
#: How wide a board is, and how far into the ground the boards go.
BOARD, SUNK = 0.26, -0.35

PAINT = ['#ffffff', '#f0f0f0', '#e2e2e2', '#f7f7f7']
BARE = ['#9d998e', '#a8a498', '#918d83', '#b1ad9f']
DOOR = ['#8b9184', '#959b8d', '#81877b']
IRON = ['#8a4a30', '#7d4129', '#96553a', '#84503a', '#733a26']
RUST, GAP, UNDER = '#6e4734', '#241f1c', '#5b3a2b'
POLE = ['#7d6c57', '#70604d', '#88765f']


def under_roof(u):
    """How high a gable is `u` from its middle, a little short of the roof."""
    return EAVE + (RIDGE - EAVE) * (1 - abs(u) / (W / 2)) - 0.05


start()
house = House()
on = walls(W, D)
front = on['front']

# --- The walls: a box, and on it the boards that lie over the joints of those under them ------------------------------
house.gabled(W, D, -0.9, EAVE - 0.03, RIDGE - 0.1, PAINT[2], {})


def boards(place, u0, u1, low, top, salt):
    """The upper boards of a wall on `place` from `u0` to `u1`: each stands proud of the wall from `low` up to `top`,
    a height or what gives one for how far along, and a little less than its own width from the next."""
    count = max(1, round((u1 - u0) / (BOARD * 1.9)))
    each = (u1 - u0) / count
    high = top if callable(top) else (lambda u: top)
    for k in range(count):
        a, b = u0 + each * (k + 0.5) - BOARD / 2, u0 + each * (k + 0.5) + BOARD / 2
        rings = [[place(a, v(a), -0.02), place(b, v(b), -0.02), place(b, v(b), 0.024), place(a, v(a), 0.024)] for v in ((lambda u: low), high)]
        house.loft(rings, PAINT[int(chance(k, salt) * len(PAINT))], crease=180)


for salt, name in enumerate(('left', 'right')):
    boards(on[name], -D / 2, D / 2, SUNK, EAVE - 0.02, 20 + salt)
boards(on['back'], -W / 2, W / 2, SUNK, under_roof, 22)
# The front, either side of the doorway and over it.
boards(front, -W / 2, DOORWAY[0] - 0.1, SUNK, under_roof, 23)
boards(front, DOORWAY[1] + 0.1, W / 2, SUNK, under_roof, 24)
boards(front, DOORWAY[0], DOORWAY[1], HEAD + 0.13, under_roof, 25)
painted = house.node('walls')

# --- The doors: the right one shut, the left one standing open on the dark -------------------------------------------
middle = sum(DOORWAY) / 2
house.box((DOORWAY[0] - 0.02, SUNK, -0.02), (DOORWAY[1] + 0.02, HEAD + 0.02, 0.006), GAP, front)
shut = front.moved(d=0.014)
planks(house, shut, middle + 0.01, DOORWAY[1], 0.07, HEAD, DOOR, wide=0.27, proud=0.012, back=0.04, salt=6)
for v in (0.45, 1.5):
    house.box((middle + 0.06, v - 0.06, 0.02), (DOORWAY[1] - 0.04, v + 0.06, 0.06), DOOR[2], front, soft=True)
    house.box((DOORWAY[1] - 0.55, v - 0.022, 0.05), (DOORWAY[1] + 0.07, v + 0.022, 0.085), RUST, front, soft=True)
# The open one, swung out past a right angle on its hinges at the doorway's left side.
swing = Vector((-0.2, 0, 0.98)).normalized()
leaf = Place(front(DOORWAY[0] - 0.03, 0, 0.07), tuple(swing))
planks(house, leaf, 0.0, middle - DOORWAY[0] - 0.01, 0.07, HEAD, DOOR, wide=0.27, proud=0.012, back=0.04, salt=9)
for v in (0.45, 1.5):
    house.box((0.05, v - 0.06, 0.0), (middle - DOORWAY[0] - 0.06, v + 0.06, 0.05), DOOR[2], leaf, soft=True)
# The frame: a post each side and a lintel, bare; and the sill.
for u in DOORWAY:
    side = -1 if u < middle else 1
    post = sorted((u, u + side * 0.12))
    house.box((post[0], SUNK, -0.02), (post[1], HEAD, 0.07), BARE[0], front, soft=True)
house.box((DOORWAY[0] - 0.2, HEAD, -0.02), (DOORWAY[1] + 0.2, HEAD + 0.13, 0.08), BARE[1], front, soft=True)
house.box((DOORWAY[0] - 0.05, SUNK, -0.02), (DOORWAY[1] + 0.05, 0.07, 0.1), BARE[2], front, top=BARE[0])
# The hatch under the ridge, shut with a dark pane.
sash(house, front, middle, HEAD + 0.72, 0.8, 0.4, DARK, BARE[1], bars=(1, 0), casing=0.08, out=0.085, deep=0.03)

# The corner boards, bare.
for sx in (-1, 1):
    for sz in (-1, 1):
        house.box((sx * W / 2 - 0.07, SUNK, sz * D / 2 - 0.07), (sx * W / 2 + 0.07, EAVE, sz * D / 2 + 0.07), BARE[(sx + sz) % 3])

# --- The roof: sheets of corrugated iron, rusted each to a red of its own, under a folded ridge ----------------------
roof = house.gable_roof(W, D, EAVE, RIDGE, IRON, 1, over=0.16, ends=0.2, pieces=7, thick=0.04, step=0, under=UNDER, edge=IRON[1], salt=4)
house.barge(roof, BARE[2], high=0.13, thick=0.035, up=0.015)
house.ridge_cap(roof, IRON[4], wide=0.24, thick=0.03)

# --- The slip: two runners from the sill down into the water, poles across them, posts where the bank falls away -----
#: Where a runner begins and ends, as (how far out, how high): steep enough to be a slope and not a floor.
SILL, FOOT = (D / 2 + 0.1, 0.05), (D / 2 + 4.25, -1.45)


def runner(share):
    """How far out and how high the middle of a runner is, `share` of the way down it."""
    return SILL[0] + (FOOT[0] - SILL[0]) * share, SILL[1] + (FOOT[1] - SILL[1]) * share


def slip(to, soft):
    """Builds the slip into the house `to`: the near one with its posts' corners `soft`, the far one plain."""
    for x in (middle - 0.7, middle + 0.7):
        to.beam((x, SILL[1], SILL[0]), (x, FOOT[1], FOOT[0]), 0.16, 0.16, POLE[2])
    for k, share in enumerate((0.14, 0.36, 0.58, 0.8)):
        z, y = runner(share)
        # Each lies on the runners and ends over them.
        to.beam((middle - 0.77, y + 0.125, z), (middle + 0.77, y + 0.125, z), 0.11, 0.11, POLE[(k + 1) % 3])
    for share in (0.5, 0.94):
        z, y = runner(share)
        for x in (middle - 0.85, middle + 0.85):
            to.box((x - 0.065, -3.9, z - 0.065), (x + 0.065, y + 0.24, z + 0.065), POLE[1], soft=soft)


slip(house, True)

# A pair of oars stood against the right wall, by the corner.
right = on['right']
for k, u in enumerate((-D / 2 + 0.7, -D / 2 + 0.95)):
    foot, top = right(u, 0.0, 0.42 - 0.05 * k), right(u + 0.03, 2.75, 0.06)
    house.beam(tuple(foot), tuple(top), 0.045, 0.045, POLE[2])
    blade = foot + (top - foot) * 0.74
    house.beam(tuple(blade), tuple(top + (top - foot) * 0.02), 0.13, 0.03, POLE[0], up=tuple(right.out))

body = house.node('house')
bake_shade([painted, body], reach=1.0, darkest=0.5)
for node in (painted, body):
    darken_low(node, 0.2, 1.4, 0.08)

# --- From far away: the walls with a row at the ground and one under the eaves, the roof, the doorway's dark half, its
# shut half and its sill, the leaf that stands open and the slip, each surface in the colour the boathouse shows there
simple = House()
simple.gabled(W + 0.06, D + 0.06, -0.9, EAVE, RIDGE, PAINT[1], {}, levels=(0.0, EAVE - 0.35))
plain = far_node(simple, 'far.walls')
simple.gable_roof(W, D, EAVE, RIDGE, [blend(IRON)], 1, over=0.16, ends=0.2, pieces=1, thick=0.07, step=0, under=UNDER, edge=IRON[1])
simple.box((DOORWAY[0], 0.07, 0.03), (middle, HEAD, 0.06), GAP, front)
simple.box((middle, 0.07, 0.03), (DOORWAY[1], HEAD, 0.06), DOOR[0], front)
simple.box((DOORWAY[0] - 0.05, SUNK, 0.03), (DOORWAY[1] + 0.05, 0.07, 0.1), BARE[2], front)
simple.box((0.0, 0.07, 0.0), (middle - DOORWAY[0] - 0.01, HEAD, 0.05), DOOR[0], leaf)
slip(simple, False)
seen_as([plain, far_node(simple, 'far')], [painted, body], painted=[plain])

export('prop', __file__)
