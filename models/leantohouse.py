# The yellow house of the fjord village, traced from the old schoolhouse at Rand in Stryn: lapped boards under a roof
# of turf, tall windows of six panes in sage green casings, and along its back a lean-to under a roof of its own
# that carries on from the house's, with the door in it. Photograph (Wikimedia Commons, kept while it was drawn in
# .probe/refs/leantohouse): "2012-07 Gamle Rand skule", its gable end and the lean-to, from below.
#
# What was taken from it, in metres, a window in its casing being 0.9 wide and 1.4 high:
#   the gable 5.2 wide, its walls 2.1 from their sill to the eaves, seven boards; the ridge 2.0 over the eaves: a
#   roof at 38 degrees, its barge boards meeting plainly at the top
#   two windows in the gable, 1.25 and 1.05 either side of its middle, and one of four panes up in it
#   the lean-to 2.1 deep, set back a hand's width from the gable, its floor a step lower than the house's and its
#   eaves 0.7 lower; its roof at 13 degrees from under the house's eaves; a low door in its long wall, by the gable end
#   the trim sage green and the bars of the windows white; a black stove pipe at the ridge
# What is not on the photograph: how long it is (taken as 8.4, by the run of its roof) and its long sides, which are
# given the same windows, two to the schoolroom. Its footing is poured; here it is of field stones, as the village's.
#
#   walls            the boards, which are white: the game paints them the colour of each house
#   house            all the rest. Its front is a long side; the photograph's gable is its left end, the lean-to behind
#
# X to the right as you stand in front of it, Y up, Z out of the front (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.coast import blend, far_node, foot_far, lantern, lapped, lapped_round, sash, seen_as, stone_foot, turfed  # noqa: E402
from kit.house import PANES, House, Place, toned, walls  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

W, D = 8.4, 5.2
FLOOR, EAVE, RIDGE = 0.55, 2.65, 4.65
#: How much of a board shows, and where the boards meet up a wall and on up a gable, to just under the ridge.
LAP = (EAVE - FLOOR) / 7
ROWS = [FLOOR + LAP * k for k in range(8)]
GABLE = [EAVE + LAP * k for k in range(7)] + [RIDGE - 0.02]
#: The lean-to: from where to where along the back wall, how deep, its floor, its eaves and where its roof meets the house.
LEFT, RIGHT, DEEP = -W / 2 + 0.1, 1.0, 2.1
# Its six boards are a shade narrower than the house's, so that no two of them meet the house's at the same height.
LOW, HIGH, MEET = FLOOR - LAP, FLOOR + LAP * 5 - 0.035, EAVE - 0.17
BACK = -D / 2 - DEEP
LEAN = [LOW + (HIGH - LOW) * k / 6 for k in range(7)]

PAINT = ['#ffffff', '#f2f2f2', '#e6e6e6']
WHITE, TRIM, DOOR, IRON = '#f1ede2', '#71896c', '#4c6351', '#2f2c29'
TURF = ['#6f8a46', '#748f4a', '#6a8443', '#78924d']
EARTH, UNDER, GRASS = '#4a3d2e', '#7d6a52', '#8ba558'
FIELD = ['#b5aa97', '#c4b79e', '#a59985', '#b09f87', '#bdb3a1', '#978a78']


def half(v):
    """Half the width of a gable at the height `v`."""
    return D / 2 * (RIDGE - v) / (RIDGE - EAVE)


start()
house = House()
on = walls(W, D)
#: The lean-to's long wall, and its two ends as seen from outside each.
behind = Place(((LEFT + RIGHT) / 2, 0, BACK), (-1, 0, 0))
ends = {'left': Place((LEFT, 0, -D / 2 - DEEP / 2), (0, 0, 1)), 'right': Place((RIGHT, 0, -D / 2 - DEEP / 2), (0, 0, -1))}
long = RIGHT - LEFT

# --- The walls: lapped boards round the house, up its gables and round the lean-to ---------------------------------
house.gabled(W, D, FLOOR - 0.04, EAVE - 0.01, RIDGE - 0.01, PAINT[1], {}, axis='x')
lapped_round(house, [(-W / 2, D / 2), (W / 2, D / 2), (W / 2, -D / 2), (-W / 2, -D / 2)], ROWS, PAINT, salt=30)
for salt, name in enumerate(('left', 'right')):
    lapped(house, on[name], lambda v: -half(v), half, GABLE, PAINT, salt=35 + salt)
# The lean-to: a box that leans on the back wall, a finger short of it, and its three walls of boards.
house.loft([[Vector((x, y, z)) for z, y in ((-D / 2 - 0.03, LOW - 0.04), (BACK, LOW - 0.04), (BACK, HIGH - 0.01), (-D / 2 - 0.03, MEET - 0.01))]
            for x in (LEFT, RIGHT)], PAINT[1])
lapped_round(house, [(LEFT, -D / 2 + 0.04), (LEFT, BACK), (RIGHT, BACK), (RIGHT, -D / 2 + 0.04)], LEAN, PAINT, salt=38, closed=False)
# And up each of its ends, under its roof. Seen from outside, the house is to the right of the left end and to the
# left of the right one.
top = [HIGH, (HIGH + MEET) / 2, MEET]
for name, place in ends.items():
    side = 1 if name == 'left' else -1
    reach = lambda v, side=side: side * (DEEP * (v - HIGH) / (MEET - HIGH) - DEEP / 2)  # noqa: E731
    # Both, as the boards below them, run on a little way into the house's wall.
    if side > 0:
        lapped(house, place, reach, DEEP / 2 + 0.04, top, PAINT, salt=42)
    else:
        lapped(house, place, -DEEP / 2 - 0.04, reach, top, PAINT, salt=43)
painted = house.node('walls')

# --- The windows: tall, of six panes, their casings green and their bars white ------------------------------------
middle = FLOOR + 0.6 + 0.61
for place, u, glass in ((on['left'], 1.25, PANES[0]), (on['left'], -1.05, PANES[2]), (on['front'], -2.1, PANES[1]), (on['front'], 2.1, PANES[3])):
    sash(house, place, u, middle, 0.72, 1.22, glass, TRIM, leads=WHITE)
# One of four panes up in the gable that the photograph shows.
sash(house, on['left'], 0.1, EAVE + 0.66, 0.6, 0.66, PANES[1], TRIM, bars=(1, 1), casing=0.08, leads=WHITE)
#: The door in the lean-to's long wall, by the gable end, which is to the right as you stand before it.
ENTRY, HEAD = (long / 2 - 1.3, long / 2 - 0.5), LOW + 1.66
entry = sum(ENTRY) / 2
sash(house, behind, entry, (LOW + 0.03 + HEAD) / 2, ENTRY[1] - ENTRY[0], HEAD - LOW - 0.03, DOOR, TRIM, bars=(0, 0))
for u in (entry - 0.13, entry + 0.13):
    house.bar(behind(u, LOW + 0.06, 0.065), behind(u, HEAD - 0.03, 0.065), behind.out, 0.02, 0.012, toned(DOOR, 0.75))
house.box((entry - 0.31, LOW + 0.95, 0.06), (entry - 0.26, LOW + 1.07, 0.115), IRON, behind, soft=True)
lantern(house, behind, ENTRY[0] - 0.36, LOW + 1.5, IRON)
# A slab of stone before the door.
house.box((entry - 0.62, -0.5, 0.02), (entry + 0.62, LOW - 0.06, 0.7), FIELD[0], behind, top=FIELD[1])

# The corner boards, of the house and of the lean-to.
for x, z, low, high in ([(sx * W / 2, sz * D / 2, FLOOR, EAVE) for sx in (-1, 1) for sz in (-1, 1)]
                        + [(LEFT, BACK, LOW, HIGH), (RIGHT, BACK, LOW, HIGH)]):
    house.box((x - 0.075, low - 0.03, z - 0.075), (x + 0.075, high, z + 0.075), TRIM, soft=True)

# --- The roofs: turf on the house, and the lean-to's turf carrying on from under its eaves --------------------------
turf = turfed(house, D, W, EAVE, RIDGE, TURF, TRIM, courses=3, pieces=2, hooks=2, teeth=8, crossed=False)
drop = Vector((0, HIGH - MEET, -DEEP))
slant = drop.length
house.slope((LEFT - 0.25, MEET, -D / 2 + 0.02), (1, 0, 0), drop, long + 0.5, slant * (DEEP + 0.32) / DEEP, TURF, 2, pieces=2, thick=0.2, step=0.012,
            under=UNDER, edge=EARTH, salt=9)


def trimmed(to):
    """Puts the boards that hold the lean-to's turf on the house `to`: one up each end of it, and one along its eaves."""
    rise = Vector((0, 0.18, 0))
    for x in (LEFT - 0.27, RIGHT + 0.27):
        top = Vector((x, MEET, -D / 2 - 0.3)) + rise
        to.beam(tuple(top), tuple(top + drop * ((DEEP + 0.06) / DEEP)), 0.045, 0.3, TRIM, soft=False)
    foot = Vector((0, MEET, -D / 2)) + drop * ((DEEP + 0.34) / DEEP) + rise * 0.55
    to.beam((LEFT - 0.25, foot.y, foot.z), (RIGHT + 0.25, foot.y, foot.z), 0.045, 0.2, TRIM)


trimmed(house)

# The stove pipe, with its hat.
PIPE = (2.6, -0.45, 5.45)
house.pipe([Vector((PIPE[0], 3.9, PIPE[1])), Vector((PIPE[0], PIPE[2], PIPE[1]))], 0.1, IRON, sides=6)
house.lathe((PIPE[0], PIPE[2] + 0.06, PIPE[1]), [(0.19, 0.0), (0.19, 0.03), (0.02, 0.12)], IRON, 6, 40)

# --- The footings of field stones laid dry, deep enough for ground that falls away -----------------------------------
house.box((-W / 2 - 0.02, -1.3, -D / 2 - 0.02), (W / 2 + 0.02, FLOOR, D / 2 + 0.02), toned(FIELD[5], 0.6))
foot = [(-W / 2 - 0.02, D / 2 + 0.02), (W / 2 + 0.02, D / 2 + 0.02), (W / 2 + 0.02, -D / 2 - 0.02), (-W / 2 - 0.02, -D / 2 - 0.02)]
# Round from the front: small stones on bigger ones that stand in the ground, so that none hangs over a hollow in it,
# and behind, where the ground is highest and the lean-to hides half of the wall, one course set deep.
LAID, LOWER = [], []
stone_foot(house, foot, FLOOR - 0.005, lambda wall: [0.78] if wall == 2 else [0.36, 0.62], FIELD, salt=7, size=1.3, pairs=0.2,
           clear=[(x, -D / 2, 0.55) for x in (-3.6, -2.5, -1.4, -0.3, 0.6)], laid=LAID)
# The lean-to's: one course, low.
house.box((LEFT - 0.02, -1.2, BACK - 0.02), (RIGHT + 0.02, LOW, -D / 2 - 0.05), toned(FIELD[5], 0.6))
stone_foot(house, [(LEFT - 0.02, -D / 2 - 0.1), (LEFT - 0.02, BACK - 0.02), (RIGHT + 0.02, BACK - 0.02), (RIGHT + 0.02, -D / 2 - 0.1)],
           LOW - 0.005, lambda wall: [] if wall == 3 else [0.6], FIELD, salt=8, size=1.6, pairs=0.0, clear=[(behind(entry, 0, 0).x, BACK, 0.7)],
           laid=LOWER)

body = house.node('house')
bake_shade([painted, body], reach=1.0, darkest=0.5)
for node in (painted, body):
    darken_low(node, 0.3, 1.6, 0.08)

# --- From far away: the walls with the shade under their eaves, the lean-to, the two footings, the roofs and the grass
# along the ridge, the lean-to's boards, the door, its slab and the pipe, each surface in the colour the house shows there ---------------
simple = House()
simple.gabled(W + 0.1, D + 0.1, FLOOR - 0.03, EAVE - 0.01, RIDGE - 0.01, PAINT[1], {}, axis='x', levels=(EAVE - 0.7, EAVE - 0.35))
simple.loft([[Vector((x, y, z)) for z, y in ((-D / 2 - 0.03, LOW - 0.03), (BACK - 0.05, LOW - 0.03), (BACK - 0.05, HIGH), (-D / 2 - 0.03, MEET))]
             for x in (LEFT - 0.05, RIGHT + 0.05)], PAINT[1])
plain = far_node(simple, 'far.walls')
foot_far(simple, LAID, FLOOR, -1.3, toned(FIELD[5], 0.6), blend(FIELD))
foot_far(simple, LOWER, LOW, -1.2, toned(FIELD[5], 0.6), blend(FIELD))
simple.gable_roof(D, W, EAVE, RIDGE, [blend(TURF)], 1, axis='x', over=0.45, ends=0.32, pieces=1, thick=0.3, step=0, under=UNDER, edge=TRIM)
crown = RIDGE + 0.3 * math.cos(math.atan2(RIDGE - EAVE, D / 2))
simple.box((-W / 2 - 0.26, RIDGE, -0.07), (W / 2 + 0.26, crown + 0.2, 0.07), GRASS)
simple.slope((LEFT - 0.25, MEET, -D / 2 + 0.02), (1, 0, 0), drop, long + 0.5, slant * (DEEP + 0.32) / DEEP, [blend(TURF)], 1, pieces=1, thick=0.2,
             step=0, under=UNDER, edge=EARTH)
trimmed(simple)
simple.box((ENTRY[0] + 0.09, LOW + 0.03, 0.02), (ENTRY[1] - 0.09, HEAD - 0.09, 0.1), DOOR, behind)
simple.box((entry - 0.62, -0.5, 0.02), (entry + 0.62, LOW - 0.06, 0.7), FIELD[0], behind)
simple.box((PIPE[0] - 0.09, 3.9, PIPE[1] - 0.09), (PIPE[0] + 0.09, PIPE[2] + 0.1, PIPE[1] + 0.09), IRON)
seen_as([plain, far_node(simple, 'far')], [painted, body], painted=[plain])

export('prop', __file__)
