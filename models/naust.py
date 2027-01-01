# A boathouse of the fjord village, traced from a naust in Vesterålen: upright boards with a batten over every joint,
# painted red; white boards up its gables and at its corners; and in the gable to the water a pair of wide doors of
# bare boards gone grey, each braced by a slanting board between two ledges and hung on long iron hinges. Before the
# doors a slip of poles runs down into the water. Photographs (Wikimedia Commons, kept while it was drawn in
# .probe/refs/naust): "Boathouse Vesterålen", its door gable and one side, in snow; and for the slip "Adventelva
# outlet IMG 3625", two runners with poles across them.
#
# What was taken from them, in metres, the two doors being 2.9 wide together and 2.1 high:
#   the gable 4.6 wide, its walls 2.3 at the corners and its ridge 1.45 over that: a roof at 32 degrees, thin and
#   dark, of felt under laths, a hand's width out over the walls
#   the doors in a frame of boards 0.14 wide, its lintel longer than the doors are wide; across each door a ledge a
#   quarter and three quarters of the way up, and a brace slanting up from the hinges between them
#   the boards up the gables 0.16 high and those at the corners 0.15 wide, white
#   the slip's runners 1.6 apart, a pole across them at every long stride
# What is not the photograph's: how long it is, taken as 7 (its side is seen nearly end on), and its battens, which are
# a hand's length apart there and 0.4 here. It stands on the ground as that one does, with no footing to be seen.
#
#   walls            the boards and their battens, which are white: the game paints them
#   house            all the rest. Its front is the gable with the doors, and the slip runs on from it
#
# X to the right as you stand in front of it, Y up, Z out of the front (see kit/house).
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.coast import blend, far_node, planks, seen_as  # noqa: E402
from kit.house import House, toned, walls  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

W, D = 4.6, 7.0
EAVE, RIDGE = 2.3, 3.75
#: The two doors together, and how high they are.
DOORS, HEAD = 2.9, 2.1
#: How far apart the battens are, and how far into the ground the boards go.
APART, SUNK = 0.4, -0.35

PAINT = ['#ffffff', '#f2f2f2', '#e6e6e6']
WHITE = '#f1ede2'
GREY = ['#a9a69c', '#b4b0a4', '#9c988e', '#bdb9ac']
FELT = ['#4d4f4c', '#474946', '#545653']
RUST, GAP, UNDER = '#6e4734', '#2b2622', '#6d5f4e'
POLE = ['#7d6c57', '#70604d', '#88765f']


def under_roof(u):
    """How high a gable is `u` from its middle, a little short of the roof."""
    return EAVE + (RIDGE - EAVE) * (1 - abs(u) / (W / 2)) - 0.06


start()
house = House()
on = walls(W, D)
front = on['front']

# --- The walls: one box down into the ground, and a batten over every joint of its boards ----------------------------
house.gabled(W, D, -0.9, EAVE, RIDGE, PAINT[1], {})
for wall, (name, long) in enumerate((('front', W), ('right', D), ('back', W), ('left', D))):
    count = round(long / APART)
    for k in range(1, count):
        u = -long / 2 + long * k / count
        gable = name in ('front', 'back')
        # Over the doors they begin at the lintel.
        low = HEAD + 0.15 if name == 'front' and abs(u) < DOORS / 2 + 0.16 else SUNK
        high = under_roof(u) if gable else EAVE - 0.02
        house.bar(on[name](u, low, 0), on[name](u, high, 0), on[name].out, 0.055, 0.03, PAINT[(k + wall) % 3])
painted = house.node('walls')

# --- The doors: bare boards in a frame, ledged, braced and hinged -----------------------------------------------------
half = DOORS / 2
leaf = front.moved(d=0.02)
for side in (-1, 1):
    inner, outer = side * 0.015, side * half
    planks(house, leaf, min(inner, outer), max(inner, outer), 0.07, HEAD, GREY, wide=0.2, proud=0.012, back=0.05, salt=4 + side)
    for k, v in enumerate((0.52, 1.6)):
        house.box((min(inner, outer) + 0.05, v - 0.065, 0.028), (max(inner, outer) - 0.05, v + 0.065, 0.066), GREY[k + 1], front, soft=True)
        # A strap of iron from the frame along each ledge.
        strap = sorted((outer + side * 0.06, outer - side * 0.62))
        house.box((strap[0], v - 0.024, 0.058), (strap[1], v + 0.024, 0.082), RUST, front, soft=True)
    house.beam(front(outer - side * 0.12, 0.6, 0.04), front(inner + side * 0.14, 1.52, 0.04), 0.11, 0.03, GREY[3], up=tuple(front.out))
    # The frame's side.
    post = sorted((outer, outer + side * 0.14))
    house.box((post[0], SUNK, -0.02), (post[1], HEAD + 0.02, 0.06), WHITE, front, soft=True)
# The dark between the two doors, the lintel over them and the sill they shut on.
house.box((-0.02, 0.07, -0.01), (0.02, HEAD, 0.012), GAP, front)
house.box((-half - 0.3, HEAD, -0.02), (half + 0.3, HEAD + 0.15, 0.075), toned(WHITE, 0.93), front, soft=True)
house.box((-half - 0.05, SUNK, -0.02), (half + 0.05, 0.07, 0.1), GREY[2], front, top=GREY[0])

# The corner boards.
for sx in (-1, 1):
    for sz in (-1, 1):
        house.box((sx * W / 2 - 0.075, SUNK, sz * D / 2 - 0.075), (sx * W / 2 + 0.075, EAVE, sz * D / 2 + 0.075), WHITE)

# --- The roof: felt in strips, a lath down the slope over every joint, white boards up the gables --------------------
roof = house.gable_roof(W, D, EAVE, RIDGE, FELT, 1, over=0.22, ends=0.3, pieces=4, thick=0.05, step=0, under=UNDER, edge=FELT[1], salt=2)
house.barge(roof, WHITE, high=0.16, thick=0.04, up=0.03)
house.ridge_cap(roof, FELT[2], wide=0.2, thick=0.03)
for down in roof['down']:
    out = roof['along'].cross(down)
    out = -out if out.y < 0 else out
    for k in range(1, 7):
        top = roof['start'] + roof['along'] * (roof['length'] * k / 7) + Vector((0, roof['top'], 0))
        house.bar(top + down * 0.12, top + down * (roof['reach'] - 0.03), out, 0.05, 0.028, FELT[1])

# --- The slip: two runners that lie on the ground from the sill to the bank's edge and go on down into the water, --
# --- poles across them; a trestle of two posts and a bearer where the bank falls away, and stakes further down ------
#: A runner's middle line, as (how far out, how high): on the ground as far as the bank's edge, then down, steep
#: enough to be a slope and not a floor.
SILL, EDGE, FOOT = (D / 2 + 0.1, 0.07), (D / 2 + 1.4, 0.07), (D / 2 + 4.5, -1.35)


def runner(z):
    """How high the middle of a runner is, `z` out from the middle of the boathouse."""
    return EDGE[1] + (FOOT[1] - EDGE[1]) * max(z - EDGE[0], 0.0) / (FOOT[0] - EDGE[0])


def slip(to, soft):
    """Builds the slip into the house `to`: the near one with its posts' corners `soft`, the far one plain."""
    for x in (-0.8, 0.8):
        # One timber, bent where the bank's edge is.
        to.loft([[Vector((x + u, y + v, z)) for u, v in ((0.08, -0.08), (-0.08, -0.08), (-0.08, 0.08), (0.08, 0.08))] for z, y in (SILL, EDGE, FOOT)],
                POLE[0], 180)
    for k, z in enumerate((D / 2 + 0.45, D / 2 + 1.0, D / 2 + 1.9, D / 2 + 2.55, D / 2 + 3.2, D / 2 + 3.85)):
        # Each lies on the runners and ends over them.
        to.beam((-0.87, runner(z) + 0.125, z), (0.87, runner(z) + 0.125, z), 0.11, 0.11, POLE[k % 3])
    # The bearer under the runners at the bank's edge, its ends in the two posts that carry it.
    trestle = EDGE[0] - 0.09
    to.beam((-0.96, -0.06, trestle), (0.96, -0.06, trestle), 0.11, 0.14, POLE[2])
    for z in (trestle, D / 2 + 2.4, D / 2 + 4.0):
        for x in (-0.95, 0.95):
            to.box((x - 0.065, -3.9, z - 0.065), (x + 0.065, runner(z) + 0.24, z + 0.065), POLE[1], soft=soft)


slip(house, True)

body = house.node('house')
bake_shade([painted, body], reach=1.0, darkest=0.5)
for node in (painted, body):
    darken_low(node, 0.2, 1.4, 0.08)

# --- From far away: the walls with a row at the ground and one under the eaves, the roof, the doors, their sill and
# the slip, each surface in the colour the boathouse shows there ------------------------------------------------------
simple = House()
simple.gabled(W + 0.06, D + 0.06, -0.9, EAVE, RIDGE, PAINT[1], {}, levels=(0.0, EAVE - 0.35))
plain = far_node(simple, 'far.walls')
simple.gable_roof(W, D, EAVE, RIDGE, [blend(FELT)], 1, over=0.22, ends=0.3, pieces=1, thick=0.08, step=0, under=UNDER, edge=WHITE)
simple.box((-half, 0.07, 0.03), (half, HEAD, 0.06), GREY[0], front)
simple.box((-half - 0.05, SUNK, 0.03), (half + 0.05, 0.07, 0.1), GREY[2], front)
slip(simple, False)
seen_as([plain, far_node(simple, 'far')], [painted, body], painted=[plain])

export('prop', __file__)
