# A house of the lanes above the harbour, traced from no. 13 in Knøsesmauet in Bergen: two storeys of lapped boards, yellow
# there, on a high rendered foot, a hipped roof of red tiles, and in the middle of its front a bay that goes on up through
# the eaves to a third storey under a little hipped roof of its own; a pair of blue doors on the left, up steps along the
# wall. Photographs (Wikimedia Commons, kept while it was drawn in .probe/refs/bergen): "kno-13b" (from down the lane,
# straight before it: the measure), "kno-13" (from its left corner: the roof, the landing and its rail).
#
# What was taken from them, in metres, the doors being 2.3 high with the pane over them:
#   the front    6.6 wide; the foot high enough for five steps (theirs is 1.5, this one 0.85: the ground here falls less);
#                5.2 from the floor to the eaves, which stand out a third of a metre
#   the bay      3 wide, flush with the front, 1.7 higher, its roof a little over the ridge of the house's
#   the windows  white, upright, two leaves of three panes, a board with a fretted edge over each: two to the right of the
#                doors on each floor, a narrow one over the doors, one in the bay
#   the doors    dark blue, in a broad white frame with a cornice; before them a landing of the same render, its steps down
#                to the right along the wall, a thin black rail along both
# What is not no. 13's: the sides and the back, which its neighbours hide: here it stands alone, so each side has two
# windows a storey, as the front has beside its doors; and the lamp by the door, which is the
# street's and stands on a bracket at the corner there.
#
#   walls, roof   white: the game paints each house (see kit/port)
#   house         all the rest
#
# X to the right as you stand in front of it, Y up, Z out of the front (see kit/house).
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.coast import lantern, pane, rise, skirt  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import DARK, PANES, House, toned, walls  # noqa: E402
from kit.port import (BOARDS, BRICK, FLUE, IRON, PLAIN, TILES, UNDER, boards_round, corner_boards, sash, shade_boards,  # noqa: E402
                      window)
from kit.works.base import bake_shade, darken_low  # noqa: E402

W, D = 6.6, 6.6
FLOOR, EAVE, RIDGE = 0.85, 6.05, 8.7
# The bay: its middle and its width across the front, how far back it goes into the roof, and its eaves and its ridge.
BAY, WIDE, BACK, TOP, PEAK = 0.05, 3.0, -0.9, 7.75, 9.05
WHITE, DOOR, RENDER, ZINC = '#f4f2ea', '#2c4478', '#cfc8a8', '#8b8f8c'

start()
house, boards, cover = House(), House(), House()
on = walls(W, D)
front, back, left, right = (on[name] for name in ('front', 'back', 'left', 'right'))

# --- The walls, those of the bay going on up, white boards on their corners ------------------------------------------------
boards_round(boards, W, D, FLOOR - 0.02, EAVE)
LONG, MIDDLE = D / 2 + 0.02 - BACK, (D / 2 + 0.02 + BACK) / 2
boards_round(boards, WIDE, LONG, EAVE - 0.02, TOP, x=BAY, z=MIDDLE)
corner_boards(house, W, D, FLOOR - 0.02, EAVE, WHITE, wide=0.16)
for side in (-1, 1):
    x = BAY + side * WIDE / 2
    house.box((min(x - side * 0.14, x + side * 0.075), EAVE, D / 2 - 0.1), (max(x - side * 0.14, x + side * 0.075), TOP, D / 2 + 0.1), WHITE, soft=True)
# The cornices under the eaves: a white board all round, and round the bay.
house.box((-W / 2 - 0.1, EAVE - 0.24, -D / 2 - 0.1), (W / 2 + 0.1, EAVE + 0.02, D / 2 + 0.1), WHITE)
house.box((BAY - WIDE / 2 - 0.1, TOP - 0.2, BACK), (BAY + WIDE / 2 + 0.1, TOP + 0.02, D / 2 + 0.12), WHITE)
# The bay's walls go on up behind its cornice to the underside of its roof.
house.box((BAY - WIDE / 2 + 0.03, TOP, BACK + 0.02), (BAY + WIDE / 2 - 0.03, TOP + 0.2, D / 2 - 0.03), WHITE)

# --- The roofs: the house's, its eaves broken off where the bay goes up through them, and the bay's -------------------------
OUT = 0.34
X, Z, HIP, FLAT = W / 2 + OUT, D / 2 + OUT, 0.5, 0.04
A, B = BAY - WIDE / 2 - 0.02, BAY + WIDE / 2 + 0.02
MAIN = ([(-X, Z), (A, Z), (A, D / 2 - 0.15), (B, D / 2 - 0.15), (B, Z), (X, Z), (X, -Z), (-X, -Z)],
        [(-HIP, FLAT), (-HIP, FLAT), (-HIP, FLAT), (HIP, FLAT), (HIP, FLAT), (HIP, FLAT), (HIP, -FLAT), (-HIP, -FLAT)])
OVER = ([(BAY - WIDE / 2 - OUT, D / 2 + OUT + 0.02), (BAY + WIDE / 2 + OUT, D / 2 + OUT + 0.02), (BAY + WIDE / 2 + OUT, BACK - 0.3), (BAY - WIDE / 2 - OUT, BACK - 0.3)],
        [(BAY - FLAT, 1.75), (BAY + FLAT, 1.75), (BAY + FLAT, -0.5), (BAY - FLAT, -0.5)])


def roofs(to, lower, upper, pieces, step):
    """Both roofs, in so many courses each."""
    skirt(to, *MAIN, rise(EAVE + 0.02, RIDGE, lower), TILES if step else [TILES[2]], pieces, step=step, thick=0.1, under=UNDER)
    skirt(to, *OVER, rise(TOP + 0.02, PEAK, upper), TILES if step else [TILES[2]], 1, step=step, thick=0.09, under=UNDER)


roofs(cover, 6, 3, [1, 1, 1, 1, 1, 1, 1, 1], 0.05)
# Tiles over the ridge of the bay's, which covers that of the other.
cover.beam((BAY, PEAK + 0.02, 1.8), (BAY, PEAK + 0.02, -0.5), 0.26, 0.12, TILES[1])

# --- The windows ----------------------------------------------------------------------------------------------------------
LOW, HIGH, ATTIC = FLOOR + 1.52, FLOOR + 4.08, 6.92
TALL = (0.84, 1.24)
for place, lights in ((front, ((0.05, LOW, *TALL, PANES[0]), (1.6, LOW, *TALL, PANES[0]), (-2.3, HIGH, 0.42, 1.24, DARK), (0.05, HIGH, *TALL, PANES[2]),
                              (1.6, HIGH, *TALL, PANES[1]))),
                      (front.moved(d=0.02), ((BAY, ATTIC, 0.84, 0.98, PANES[3]),)),
                      (left, ((-1.6, LOW, *TALL, PANES[1]), (1.6, LOW, *TALL, DARK), (-1.6, HIGH, *TALL, DARK), (1.6, HIGH, *TALL, PANES[2]))),
                      (right, ((-1.6, LOW, *TALL, PANES[3]), (1.6, LOW, *TALL, PANES[1]), (-1.6, HIGH, *TALL, PANES[0]), (1.6, HIGH, *TALL, DARK))),
                      (back, ((-1.6, LOW, *TALL, PANES[1]), (1.6, HIGH, *TALL, DARK)))):
    for u, v, wide, high, glass in lights:
        window(house, house, place, u, v, wide, high, glass, WHITE, WHITE, bars=(1 if wide > 0.5 else 0, 2), trim=0.08)

# --- The doors under a pane and a cornice, the landing, its steps down to the right, the rail --------------------------------
ENTRY, HEAD = -2.25, FLOOR + 2.28
sash(house, front, ENTRY, (FLOOR + HEAD) / 2, 1.0, HEAD - FLOOR, DOOR, WHITE, bars=(0, 0), casing=0.16)
house.sill(front, ENTRY - 0.78, ENTRY + 0.78, HEAD + 0.27, 0.26, WHITE, thick=0.13, back=0.0)
pane(house, front, ENTRY - 0.45, HEAD - 0.28, ENTRY + 0.45, HEAD - 0.05, PANES[0], DOOR, out=0.085, back=0.06)
for side in (-1, 1):
    for v0, v1 in ((0.12, 0.7), (0.8, 1.88)):
        house.box((ENTRY + side * 0.24 - 0.16, FLOOR + v0, 0.06), (ENTRY + side * 0.24 + 0.16, FLOOR + v1, 0.088), toned(DOOR, 1.35), front, soft=True)
house.box((ENTRY + 0.03, FLOOR + 1.0, 0.06), (ENTRY + 0.07, FLOOR + 1.12, 0.13), '#c9b98a', front, soft=True)
lantern(house, front, ENTRY + 0.98, FLOOR + 1.95, IRON)
FACE = 1.3
LAND = (-W / 2 + 0.02, ENTRY + 0.85)
STEPS, RUN = 4, 0.36
house.box((LAND[0], -1.1, D / 2 - 0.02), (LAND[1], FLOOR - 0.03, D / 2 + FACE), RENDER, top=toned(RENDER, 0.82))
for k in range(STEPS):
    y = (FLOOR - 0.03) * (STEPS - k) / (STEPS + 1)
    house.box((LAND[1] + RUN * k - 0.02, -1.1, D / 2 - 0.02), (LAND[1] + RUN * (k + 1), y, D / 2 + FACE - 0.02 - 0.005 * k), RENDER, top=toned(RENDER, 0.82))
RAIL = D / 2 + FACE - 0.09
foot = LAND[1] + RUN * (STEPS - 0.4)
posts = [(LAND[0] + 0.06, FLOOR), (LAND[1] - 0.08, FLOOR), (foot, FLOOR / (STEPS + 1))]
for x, y in posts:
    house.beam((x, y - 0.06, RAIL), (x, y + 0.95, RAIL), 0.045, 0.045, IRON, up=(0, 0, 1))
for lift in (0.5, 0.93):
    for (x0, y0), (x1, y1) in zip(posts, posts[1:]):
        house.beam((x0, y0 + lift, RAIL), (x1, y1 + lift, RAIL), 0.035, 0.035, IRON)
# The back door and its two steps; the chimney; the rendered foot.
sash(house, back, 1.6, FLOOR + 1.02, 0.9, 2.0, DOOR, WHITE, bars=(0, 0), casing=0.1)
for k in (0, 1):
    house.box((0.9 - 0.02 * k, -0.9, -0.02), (2.3 + 0.02 * k, FLOOR - 0.1 - 0.35 * k, 0.5 + 0.4 * k), RENDER, back, top=toned(RENDER, 0.82))
STACK = (-1.5, -1.7, RIDGE + 0.55)
house.chimney(STACK[0], STACK[1], RIDGE - 2.0, STACK[2], 0.56, 0.56, BRICK, FLUE)
house.box((-W / 2 - 0.06, -1.1, -D / 2 - 0.06), (W / 2 + 0.06, FLOOR, D / 2 + 0.06), RENDER, bevel=0.03)
# A downpipe at two of its corners.
for side in (-1, 1):
    x, z = side * (W / 2 + 0.13), -side * (D / 2 - 0.3)
    house.pipe([(side * (X - 0.05), EAVE - 0.02, z), (x, EAVE - 0.4, z), (x, 0.1, z)], 0.045, ZINC, 4, 180)

painted, sheets, body = boards.node('walls'), cover.node('roof'), house.node('house')
bake_shade([painted, sheets, body], reach=1.0, darkest=0.5)
shade_boards(painted, EAVE)
for node in (painted, body):
    darken_low(node, 0.0, 1.9, 0.09)

# --- From far away: the walls and the bay, the roofs, the cornices, the foot with the landing and its steps, doors, chimney --
simple = House()
simple.box((-W / 2 - 0.035, FLOOR - 0.02, -D / 2 - 0.035), (W / 2 + 0.035, EAVE - 0.22, D / 2 + 0.035), PLAIN)
simple.box((BAY - WIDE / 2 - 0.035, EAVE, BACK), (BAY + WIDE / 2 + 0.035, TOP - 0.18, D / 2 + 0.055), PLAIN)
plain = far_node(simple, 'far.walls')
roofs(simple, 1, 1, 1, 0)
over = far_node(simple, 'far.roof')
simple.box((-W / 2 - 0.1, EAVE - 0.24, -D / 2 - 0.1), (W / 2 + 0.1, EAVE + 0.02, D / 2 + 0.1), WHITE)
simple.box((BAY - WIDE / 2 - 0.1, TOP - 0.2, BACK), (BAY + WIDE / 2 + 0.1, TOP + 0.02, D / 2 + 0.12), WHITE)
simple.box((-W / 2 - 0.06, -1.1, -D / 2 - 0.06), (W / 2 + 0.06, FLOOR, D / 2 + 0.06), RENDER)
simple.box((LAND[0], -1.1, D / 2), (LAND[1], FLOOR - 0.03, D / 2 + FACE), RENDER)
END = LAND[1] + RUN * STEPS
simple.loft([[(LAND[1], -1.1, z), (END, -1.1, z), (END, 0.12, z), (LAND[1], FLOOR - 0.15, z)] for z in (D / 2, D / 2 + FACE - 0.03)], RENDER)
simple.box((0.88, -0.9, 0.0), (2.32, FLOOR - 0.28, 0.72), RENDER, back)
simple.box((ENTRY - 0.5, FLOOR, 0.0), (ENTRY + 0.5, HEAD, 0.07), DOOR, front)
simple.box((ENTRY - 0.72, HEAD, 0.0), (ENTRY + 0.72, HEAD + 0.27, 0.2), WHITE, front)
simple.box((1.15, FLOOR, 0.0), (2.05, FLOOR + 2.02, 0.07), DOOR, back)
simple.box((STACK[0] - 0.3, RIDGE - 2.0, STACK[1] - 0.3), (STACK[0] + 0.3, STACK[2], STACK[1] + 0.3), BRICK)
seen_as([plain, over, far_node(simple, 'far')], [painted, sheets, body], painted=[plain, over])

export('prop', __file__)
