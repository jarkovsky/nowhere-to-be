# The harbour office of the port town, traced from the old one of Bergen on the corner of Dreggsallmenningen and the wharf: a
# house of dark brick, its ground floor striped with bands of stone, a portal of stone with a broken round pediment, a curved
# gable over the middle of its front, and at the corner to the harbour a plain square tower with a gallery, a round lookout
# room and a dome of green copper. Photographs (Wikimedia Commons, kept while it was drawn in .probe/refs/bergen): "brygg-5"
# (from the wharf, at its left edge: the tower, the roof), "dregg-5141" and "dregg-5142" (the front with the portal and the
# gables), "dregg-5140" (the portal), "dregg-5144" (the ground floor's cross windows).
#
# What was taken from them, the door and a storey being as high as people need. The real one is five storeys and a street
# long; it is told as one of its bays, two storeys high, with its corner:
#   the front    brick, the ground floor in bands of brick and stone as high as each other, a stone cornice under a gutter
#                of copper; cross windows below, windows of four leaves above, all in dark frames, under stone lintels
#   the portal   twin doors of reddish wood under a round head, a column at either side, over them two quarter rounds of a
#                pediment with a shield between; an iron lantern on both sides
#   the gable    a storey high and as wide as the portal, two steps curving in, a round top, one window in it
#   the tower    square, plain, four windows one over the other, a cornice, the gallery's rail; the room on it round, half as
#                wide, with round-headed windows; the dome a half round with a knob
#   the roof     dark glazed tiles
# What is not Bergen's: the back and the side away from the tower, which no photograph shows; the flagstaff on the dome.
#
#   office        all of it. Its front is the side with the portal, the tower at its right end
#
# X to the right as you stand in front of it, Y up, Z out of the front (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.coast import banded, lantern, rise, skirt  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import DARK, PANES, House, Place, toned, walls  # noqa: E402
from kit.port import IRON, STEP, arched, framed, sash  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

BRICKS, STONE, PALE, FRAME = '#7d4b3d', '#b0a48f', '#c2b7a2', '#3a302c'
SLATES = ['#46434c', '#3e3b44', '#4d4a53']
COPPER, VERDIGRIS, WOOD, RAIL = '#5d8f78', '#6c9f87', '#8e4f28', '#3b4544'
FLOOR, STRIPED, EAVE, RIDGE = 0.45, 3.5, 6.5, 9.2
# The house between `L` and `R` across and `D` deep; the tower's middle and its width, and where its gallery is.
L, R, D = -6.3, 4.4, 7.5
TX, TZ, T, DECK = 4.65, 2.2, 3.7, 12.0
W, MID = R - L, (L + R) / 2

start()
house = House()


def box_of(x0, x1, z0, z1):
    return [(x0, z1), (x1, z1), (x1, z0), (x0, z0)]


BODY = box_of(L, R, -D / 2, D / 2)
TOWER = box_of(TX - T / 2, TX + T / 2, TZ - T / 2, TZ + T / 2)
on = walls(W, D, x=MID)
up = walls(T, T, x=TX, z=TZ)
front, back, left, right = (on[name] for name in ('front', 'back', 'left', 'right'))

# --- The walls: brick and stone by turns below, brick above; the cornice and the copper gutter on it ------------------------
BANDS = 8
heights = [FLOOR - 0.02] + [FLOOR + (STRIPED - FLOOR) * k / BANDS for k in range(1, BANDS + 1)]
banded(house, BODY, heights + [EAVE], [STONE if k % 2 else BRICKS for k in range(BANDS)] + [BRICKS])
banded(house, TOWER, heights + [6.5, DECK], [STONE if k % 2 else BRICKS for k in range(BANDS)] + [BRICKS, BRICKS])


def course(to, outline_of, y, high, out, tone):
    """A moulding round a box at the height `y`, `high` and standing `out` of it."""
    to.loft([[(x, v, z) for x, z in outline_of(by)] for v, by in ((y, 0.02), (y + high * 0.6, out), (y + high, out))], tone)


def body_by(by):
    return box_of(L - by, R + by, -D / 2 - by, D / 2 + by)


def tower_by(by):
    return box_of(TX - T / 2 - by, TX + T / 2 + by, TZ - T / 2 - by, TZ + T / 2 + by)


for outline, y, high, out, tone in ((body_by, STRIPED, 0.16, 0.1, PALE), (body_by, EAVE - 0.3, 0.3, 0.26, PALE), (body_by, EAVE, 0.12, 0.34, COPPER),
                                    (tower_by, STRIPED, 0.16, 0.1, PALE), (tower_by, 6.35, 0.16, 0.1, PALE), (tower_by, 9.3, 0.14, 0.08, PALE)):
    course(house, outline, y, high, out, tone)
for outline in (body_by, tower_by):
    a, b = outline(0.08), outline(0.08)
    house.loft([[(x, -1.1, z) for x, z in a], [(x, FLOOR, z) for x, z in b]], STONE)

# --- The roof, hipped, and the curved gable over the portal ---------------------------------------------------------------------
ENTRY = -1.35
EAVES, TOPS = body_by(0.3), box_of(L + 3.0, R - 1.2, -0.05, 0.05)
skirt(house, EAVES, TOPS, rise(EAVE + 0.1, RIDGE, 6), SLATES, [3, 1, 3, 2], step=0.05, thick=0.1, under=toned(SLATES[0], 0.8))
house.beam((L + 2.95, RIDGE + 0.03, 0), (R - 1.2, RIDGE + 0.03, 0), 0.24, 0.12, SLATES[2])
HALF = 1.62
# The front's wall, measured from the middle of the house as the portal and the gable are.
face = front.moved(u=-MID)
SIDE = [(HALF, EAVE - 0.02), (HALF, EAVE + 1.05), (HALF - 0.16, EAVE + 1.1), (HALF - 0.42, EAVE + 1.3), (HALF - 0.52, EAVE + 1.62), (HALF - 0.52, EAVE + 1.95),
        (HALF - 0.66, EAVE + 2.02), (HALF - 0.86, EAVE + 2.3), (HALF - 0.9, EAVE + 2.55)]
CROWN = [(0.5, EAVE + 2.82), (0.0, EAVE + 2.95)]
GABLE = [(ENTRY + u, v) for u, v in SIDE + CROWN] + [(ENTRY - u, v) for u, v in (SIDE + CROWN[:1])[::-1]]
house.plate(face, GABLE, -1.9, 0.1, BRICKS, 40)
# Its stone: a coping over every step, a course across each.
house.box((ENTRY - HALF - 0.07, EAVE + 1.0, -0.3), (ENTRY + HALF + 0.07, EAVE + 1.13, 0.2), PALE, face)
house.box((ENTRY - HALF + 0.42, EAVE + 1.9, -0.3), (ENTRY + HALF - 0.42, EAVE + 2.02, 0.19), PALE, face)
cap = [(0.84, EAVE + 2.5), (0.84, EAVE + 2.6), (0.52, EAVE + 2.9), (0.0, EAVE + 3.05)]
house.plate(face, [(ENTRY + u, v) for u, v in cap] + [(ENTRY - u, v) for u, v in cap[:3][::-1]] + [(ENTRY, EAVE + 2.72)], -0.3, 0.19, PALE, 30)
for side in (-1, 1):
    scroll = [(ENTRY + side * u, v) for u, v in ((HALF - 0.04, EAVE + 1.12), (HALF + 0.04, EAVE + 1.4), (HALF - 0.14, EAVE + 1.5), (HALF - 0.42, EAVE + 1.92), (HALF - 0.56, EAVE + 1.92), (HALF - 0.46, EAVE + 1.12))]
    house.plate(face, scroll, -0.1, 0.17, PALE, 180)


# --- The windows: dark frames, a lintel and a sill of stone each -------------------------------------------------------------------
def light(place, u, v, wide, high, glass, bars):
    sash(house, place, u, v, wide, high, glass, FRAME, bars=bars, casing=0.07, deep=0.03)
    house.box((u - wide / 2 - 0.2, v + high / 2 + 0.07, -0.02), (u + wide / 2 + 0.2, v + high / 2 + 0.3, 0.13), PALE, place, soft=True)
    house.sill(place, u - wide / 2 - 0.14, u + wide / 2 + 0.14, v - high / 2 - 0.06, 0.16, PALE, thick=0.1, back=0.0)


LOW, HIGH = 1.95, 4.95
for place, spots in ((front, ((-4.1, PANES[0]), (-2.1, PANES[2]), (2.15, PANES[1]))), (back, ((-3.6, PANES[1]), (0.0, PANES[3]), (3.6, DARK))), (left, ((-1.9, PANES[2]), (1.9, PANES[0])))):
    for k, (u, glass) in enumerate(spots):
        # The front's own three: two left of the portal and one right of it.
        at = (u - MID + (0.35 if u < -3 else -0.9 if u < 0 else 0.0)) if place is front else u
        if place is not front or k != 1:
            light(place, at, LOW, 1.15, 1.6, glass, (1, 1))
        light(place, at if k != 1 or place is not front else ENTRY - MID, HIGH, 1.0, 1.5, PANES[(k + 1) % 4] if glass != PANES[3] else DARK, (1, 2))
light(face.moved(d=0.1), ENTRY, EAVE + 1.5, 0.7, 0.62, PANES[3], (1, 1))
for v, glass in ((1.95, PANES[0]), (4.95, PANES[1]), (7.9, DARK), (10.5, PANES[2])):
    light(up['front'], 0, v, 0.95, 1.4, glass, (1, 2))
    light(up['right'], 0, v, 0.95, 1.4, PANES[3] if glass == DARK else glass, (1, 2))
light(up['back'], 0, 10.5, 0.95, 1.4, DARK, (1, 2))
light(up['left'], 0, 10.5, 0.95, 1.4, PANES[0], (1, 2))

# --- The portal -------------------------------------------------------------------------------------------------------------------
gate = front.moved(u=ENTRY - MID)
framed(house, gate, arched(0, FLOOR, 1.85, 0.66), WOOD, STONE, 0.16, 0.2, 0.05, crease=40)
for side in (-1, 1):
    house.box((side * 0.33 - 0.22, FLOOR + 0.2, 0.0), (side * 0.33 + 0.22, FLOOR + 1.25, 0.08), toned(WOOD, 1.25), gate, soft=True)
    x, y, z = gate(side * 1.08, 0, 0.24)
    house.box((side * 1.08 - 0.22, FLOOR - 0.02, 0.0), (side * 1.08 + 0.22, FLOOR + 0.45, 0.46), PALE, gate)
    house.lathe((x, y, z), [(0.17, FLOOR + 0.4), (0.15, 2.45), (0.21, 2.55), (0.21, 2.66)], PALE, sides=8, crease=50)
    # The two quarter rounds of the broken pediment.
    arc = [(side * (0.44 + 0.98 * math.cos(math.pi / 2 * k / 4)), 2.84 + 0.56 * math.sin(math.pi / 2 * k / 4)) for k in range(5)]
    house.plate(gate, arc + [(side * 0.44, 2.84)], 0.0, 0.42, PALE, 30)
    lantern(house, gate, side * 1.75, 2.2, IRON)
house.bar(gate(0, FLOOR, 0.05), gate(0, 2.48, 0.05), gate.out, 0.05, 0.03, toned(WOOD, 0.7))
house.box((-1.48, 2.64, 0.0), (1.48, 2.86, 0.48), STONE, gate)
house.box((-0.4, 2.84, 0.0), (0.4, 3.3, 0.3), PALE, gate)
house.box((-1.6, -0.7, 0.0), (1.6, FLOOR - 0.06, 0.75), STEP, gate, bevel=0.03)
house.box((-1.85, -0.8, 0.0), (1.85, FLOOR - 0.24, 1.1), STEP, gate, bevel=0.03)

# --- The top of the tower: the cornice, the gallery's deck and rail, the lookout's round room and the dome ---------------------------
course(house, tower_by, DECK - 0.35, 0.38, 0.34, PALE)
GALLERY = T / 2 + 0.28
posts = [(sx * GALLERY, sz * GALLERY) for sx, sz in ((-1, 1), (0, 1), (1, 1), (1, 0), (1, -1), (0, -1), (-1, -1), (-1, 0))]
for x, z in posts:
    house.beam((TX + x, DECK, TZ + z), (TX + x, DECK + 1.0, TZ + z), 0.06, 0.06, RAIL, up=(0, 0, 1))
for lift in (0.35, 0.68, 0.98):
    for (x0, z0), (x1, z1) in zip(posts[::2], posts[2::2] + posts[:1]):
        # Each ends just inside the corner posts, short of the next.
        u, w = (0.024 * ((b > a) - (b < a)) for a, b in ((x0, x1), (z0, z1)))
        house.beam((TX + x0 + u, DECK + lift, TZ + z0 + w), (TX + x1 - u, DECK + lift, TZ + z1 - w), 0.045, 0.045, RAIL)
ROOM, SIDES = 1.28, 12
house.lathe((TX, 0, TZ), [(ROOM + 0.1, DECK), (ROOM + 0.1, DECK + 0.25), (ROOM, DECK + 0.3), (ROOM, DECK + 1.95)], BRICKS, sides=SIDES, crease=40, phase=math.pi / SIDES)
house.lathe((TX, 0, TZ), [(ROOM + 0.02, DECK + 1.85), (ROOM + 0.2, DECK + 1.98), (ROOM + 0.2, DECK + 2.12, COPPER), (ROOM + 0.04, DECK + 2.2), (ROOM, DECK + 2.5, VERDIGRIS),
                          (ROOM - 0.2, DECK + 2.95), (ROOM - 0.6, DECK + 3.3), (0.16, DECK + 3.48), (0.12, DECK + 3.7), (0.2, DECK + 3.82), (0.12, DECK + 3.95), (0.0, DECK + 4.0)],
            PALE, sides=SIDES, crease=40, phase=math.pi / SIDES)
for k in range(0, SIDES, 2):
    angle = 2 * math.pi * k / SIDES
    way = Vector((math.sin(angle), 0, math.cos(angle)))
    place = Place(Vector((TX, 0, TZ)) + way * (ROOM * math.cos(math.pi / SIDES)), (math.cos(angle), 0, -math.sin(angle)))
    framed(house, place, arched(0, DECK + 0.62, DECK + 1.3, 0.24, 4), PANES[k // 2 % 4], PALE, 0.07, 0.05, 0.02, crease=40)
house.beam((TX, DECK + 3.9, TZ), (TX, DECK + 6.2, TZ), 0.06, 0.06, '#e4e0d4', up=(0, 0, 1))
house.lathe((TX, DECK + 6.2, TZ), [(0, -0.1), (0.1, 0), (0, 0.1)], '#c9a24a', sides=6, crease=180)
# The chimneys, at the far end and behind the ridge; the back door.
house.chimney(-4.3, -0.9, RIDGE - 2.0, RIDGE + 0.9, 0.9, 0.6, BRICKS, toned(STONE, 0.8))
sash(house, back, 1.9, FLOOR + 1.03, 0.95, 2.0, WOOD, STONE, bars=(0, 0), casing=0.12, deep=0.03)
house.box((1.1, -0.7, 0.0), (2.7, FLOOR - 0.08, 0.6), STEP, back, bevel=0.03)

body = house.node('office')
bake_shade([body], reach=1.1, darkest=0.5)
darken_low(body, 0.3, 2.4, 0.08)

# --- From far away ------------------------------------------------------------------------------------------------------------------
simple = House()
banded(simple, BODY, heights + [EAVE], [STONE if k % 2 else BRICKS for k in range(BANDS)] + [BRICKS])
banded(simple, TOWER, heights + [DECK], [STONE if k % 2 else BRICKS for k in range(BANDS)] + [BRICKS])
for outline in (body_by, tower_by):
    a = outline(0.08)
    simple.loft([[(x, -1.1, z) for x, z in a], [(x, FLOOR, z) for x, z in a]], STONE)
course(simple, body_by, EAVE - 0.3, 0.3, 0.26, PALE)
course(simple, body_by, EAVE, 0.12, 0.34, COPPER)
course(simple, tower_by, DECK - 0.35, 0.38, 0.34, PALE)
skirt(simple, EAVES, TOPS, rise(EAVE + 0.1, RIDGE + 0.05, 1), SLATES[:1], 1, step=0.02, thick=0.1, under=toned(SLATES[0], 0.8))
simple.plate(face, [GABLE[k] for k in (0, 1, 3, 5, 8, 10, 12, 15, 17, 19, 20)], -1.9, 0.12, BRICKS)
simple.plate(face, [(ENTRY + u, v) for u, v in cap] + [(ENTRY - u, v) for u, v in cap[:3][::-1]] + [(ENTRY, EAVE + 2.72)], -0.3, 0.19, PALE)
simple.box((-1.3, FLOOR, 0.0), (1.3, 2.86, 0.4), STONE, gate)
simple.box((-0.66, FLOOR, 0.3), (0.66, 2.3, 0.42), WOOD, gate)
simple.plate(gate, [(-1.42, 2.84), (1.42, 2.84), (1.05, 3.2), (0.44, 3.4), (-0.44, 3.4), (-1.05, 3.2)], 0.0, 0.42, PALE)
simple.box((-1.85, -0.8, 0.0), (1.85, FLOOR - 0.24, 1.1), STEP, gate)
simple.box((-1.6, -0.7, 0.0), (1.6, FLOOR - 0.06, 0.75), STEP, gate)
for x, z in posts:
    simple.beam((TX + x, DECK, TZ + z), (TX + x, DECK + 1.0, TZ + z), 0.04, 0.04, RAIL, up=(0, 0, 1))
for (x0, z0), (x1, z1) in zip(posts[::2], posts[2::2] + posts[:1]):
    simple.beam((TX + x0, DECK + 0.95, TZ + z0), (TX + x1, DECK + 0.95, TZ + z1), 0.06, 0.06, RAIL)
simple.lathe((TX, 0, TZ), [(ROOM + 0.02, DECK), (ROOM + 0.02, DECK + 1.9)], BRICKS, sides=SIDES, phase=math.pi / SIDES)
simple.lathe((TX, 0, TZ), [(ROOM, DECK + 1.85), (ROOM + 0.2, DECK + 1.98), (ROOM + 0.2, DECK + 2.12, COPPER), (ROOM, DECK + 2.5), (ROOM - 0.2, DECK + 2.95), (0.3, DECK + 3.42),
                           (0.17, DECK + 3.9), (0, DECK + 4.0)], PALE, sides=8, phase=math.pi / SIDES)
simple.beam((TX, DECK + 3.9, TZ), (TX, DECK + 6.2, TZ), 0.07, 0.07, '#e4e0d4', up=(0, 0, 1))
simple.box((-4.3 - 0.47, RIDGE - 2.0, -0.9 - 0.32), (-4.3 + 0.47, RIDGE + 0.9, -0.9 + 0.32), BRICKS)
simple.box((1.9 - 0.5, FLOOR, 0.0), (1.9 + 0.5, FLOOR + 2.05, 0.06), WOOD, back)
simple.box((1.1, -0.7, 0.0), (2.7, FLOOR - 0.08, 0.6), STEP, back)
seen_as([far_node(simple, 'far')], [body])

export('landmark', __file__)
