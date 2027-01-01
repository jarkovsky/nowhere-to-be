# The church of the port town, traced from Nykirken, the New Church by the harbour of Bergen: a white rendered tower before a
# broad white nave, a black hipped roof that breaks to a gentler slope half way up, and on the tower a helm of green copper:
# a swelling foot with a clock in each side, an open lantern, a bell-shaped cap and a thin spire under a cross. Photographs
# (Wikimedia Commons, kept while it was drawn in .probe/refs/bergen): "nykirken" (from across the square, straight before
# the tower: the measure), "nykirken-2" (from near by: the portal, the windows, the porch), "nykirken-side" (from above and
# behind: the nave's roof, the shape of the helm).
#
# What was taken from them, as shares of the tower's width, which is told at 4.1 m (the real one's is twice that):
#   the tower    its shaft two and a half widths high, drawn in a hand over a string course level with the nave's eaves;
#                three small round-headed windows one over the other in niches on every side that shows, a square one with a
#                stone frame over the portal
#   the helm     1.85 widths from the cornice to the cross: the foot a little wider than the shaft and swelling, the lantern
#                two fifths of it, the cap wider again, the spire half the height
#   the nave     its eaves one width up, tall round-headed windows with fine bars in its walls
#   the portal   a dark green door under a round head, in a frame of grey stone with a curved pediment
#   the porch    a small one under a hipped black roof in the corner left of the tower
# What is not Nykirken's: the nave is two and a half towers wide where theirs is five, and ends square at the back.
#
#   church        all of it. Its front is the tower with the portal
#
# X to the right as you stand in front of it, Y up, Z out of the front (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.coast import lantern, pane, rise, skirt  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import DARK, PANES, House, toned, walls  # noqa: E402
from kit.port import IRON, STEP, arched, framed, round_headed, sash  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

WHITE, FRAME, LEAD = '#f1efe8', '#e2dfd5', '#4b5357'
SLATES = ['#353a40', '#2e3338', '#3b4046']
COPPER, VERDIGRIS, DEEP = '#5d8f78', '#6c9f87', '#3f6857'
STONE, DOOR, DARKNESS = '#a29a88', '#2d4438', '#22302b'
FLOOR = 0.4
# The nave: its width, and how far back and forward it goes; its eaves, the break in its roof and the ridge.
NAVE, BACK, FRONT, EAVE, BREAK, RIDGE = 10.4, -7.6, 3.0, 4.35, 6.35, 7.65
DEEP_N, MID = FRONT - BACK, (FRONT + BACK) / 2
# The tower: its width, its middle, the string course, and where the helm begins.
T, TZ, STRING, TOP = 4.1, 5.0, 4.1, 10.3

start()
house = House()


def square(half, z=TZ, x=0.0):
    return [(x - half, z + half), (x + half, z + half), (x + half, z - half), (x - half, z - half)]


def helm(to, sides):
    """The helm: the swelling foot, which is square, and what stands on it, which has eight sides or `sides`."""
    half = math.sqrt(2)
    to.lathe((0, 0, TZ), [(r * half, y) for r, y in ((2.1, TOP - 0.06), (2.3, TOP + 0.1), (2.3, TOP + 0.24), (2.12, TOP + 0.3), (2.24, TOP + 0.62), (2.14, TOP + 0.95),
                                                      (1.7, TOP + 1.25), (1.22, TOP + 1.5), (1.12, TOP + 1.8))], COPPER, sides=4, crease=50, phase=math.pi / 4)
    y = TOP + 1.8
    to.lathe((0, 0, TZ), [(1.22, y - 0.04), (1.22, y + 0.14), (0.98, y + 0.22), (0.9, y + 0.3), (0.9, y + 1.62), (1.2, y + 1.74), (1.2, y + 1.9, VERDIGRIS), (1.08, y + 2.0),
                          (1.02, y + 2.35), (0.66, y + 2.8), (0.5, y + 3.05), (0.3, y + 3.6), (0.16, y + 4.4), (0.07, y + 5.2)], COPPER, sides=sides, crease=50,
             phase=math.pi / 8)
    return y


# --- The nave: white walls on a plinth, the broken roof ------------------------------------------------------------------
house.box((-NAVE / 2, FLOOR - 0.02, BACK), (NAVE / 2, EAVE, FRONT), WHITE)
house.box((-NAVE / 2 - 0.07, -1.2, BACK - 0.07), (NAVE / 2 + 0.07, FLOOR, FRONT + 0.07), STONE, bevel=0.03)
house.box((-NAVE / 2 - 0.14, EAVE - 0.25, BACK - 0.14), (NAVE / 2 + 0.14, EAVE + 0.01, FRONT + 0.14), FRAME)
X, Z = NAVE / 2 + 0.38, DEEP_N / 2 + 0.38


def around(x, z):
    return [(-x, MID + z), (x, MID + z), (x, MID - z), (-x, MID - z)]


INNER = (X - 1.55, Z - 1.55)
skirt(house, around(X, Z), around(*INNER), rise(EAVE, BREAK, 5), SLATES, 3, step=0.05, thick=0.1, under=toned(SLATES[0], 0.8))
skirt(house, around(INNER[0] + 0.05, INNER[1] + 0.05), around(2.3, 0.05), rise(BREAK - 0.02, RIDGE, 5), SLATES, 2, step=0.05, thick=0.1,
      under=toned(SLATES[0], 0.8))
house.beam((-2.35, RIDGE + 0.03, MID), (2.35, RIDGE + 0.03, MID), 0.24, 0.12, SLATES[2])
on = walls(NAVE, DEEP_N, z=MID)
LOW, SPRING, HALF = 1.35, 3.05, 0.48
for name, spots in (('left', (-3.5, 0.0, 3.5)), ('right', (-3.5, 0.0, 3.5)), ('back', (-3.2, 3.2)), ('front', (-3.95, 3.72))):
    for k, u in enumerate(spots):
        round_headed(house, on[name], u, LOW, SPRING, HALF, PANES[(k + len(name)) % 4], FRAME, LEAD, casing=0.12, out=0.06, deep=0.03)
        house.bar(on[name](u - HALF, (LOW + (LOW + SPRING) / 2) / 2, 0.03), on[name](u + HALF, (LOW + (LOW + SPRING) / 2) / 2, 0.03), on[name].out, 0.035, 0.02, LEAD)

# --- The tower: the foot, the string course in copper, the shaft drawn in above it ----------------------------------------
house.loft([[(x, y, z) for x, z in square(half)] for y, half in ((FLOOR - 0.02, T / 2), (STRING, T / 2 - 0.02))], WHITE)
house.loft([[(x, y, z) for x, z in square(half)] for y, half in ((STRING, T / 2 - 0.1), (TOP, T / 2 - 0.16))], WHITE)
house.loft([[(x, y, z) for x, z in square(half)] for y, half in ((STRING - 0.03, T / 2 + 0.05), (STRING + 0.03, T / 2 + 0.05), (STRING + 0.12, T / 2 - 0.1))], COPPER)
house.loft([[(x, y, z) for x, z in square(half)] for y, half in ((TOP - 0.3, T / 2 - 0.15), (TOP - 0.14, T / 2 - 0.02), (TOP - 0.04, T / 2 + 0.02))], FRAME)
house.box((-T / 2 - 0.07, -1.2, TZ - T / 2 - 0.07), (T / 2 + 0.07, FLOOR, TZ + T / 2 + 0.07), STONE, bevel=0.03)
sides = walls(T, T, z=TZ)
for name in ('front', 'left', 'right', 'back'):
    place = sides[name]
    for k, v in enumerate((5.0, 6.8, 8.6)):
        if name == 'back' and k < 2:
            continue
        inset = place.moved(d=-0.1 - 0.06 * (v - STRING) / (TOP - STRING))
        framed(house, inset, arched(0, v, v + 0.5, 0.3, 4), DARK if (k + len(name)) % 2 else PANES[k], FRAME, 0.14, 0.05, 0.02, crease=40)
        house.sill(inset, -0.5, 0.5, v - 0.1, 0.14, FRAME, thick=0.08, back=0.0)
front = sides['front']
top = helm(house, 8)
# The clock in each side of the helm's foot: a round dial in a copper ring, leaning out of the swell.
for name in ('front', 'left', 'right', 'back'):
    place = sides[name]
    dial = [(math.cos(math.pi * k / 5) * 0.44, TOP + 0.72 + math.sin(math.pi * k / 5) * 0.44) for k in range(10)]
    ring = [(u * 1.32, TOP + 0.72 + (v - TOP - 0.72) * 1.32) for u, v in dial]
    house.plate(place, ring, -0.25, 0.26, VERDIGRIS, 40)
    house.plate(place, dial, 0.2, 0.285, '#26343c', 40)
    for u, v in ((0.0, 0.33), (0.2, 0.06)):
        house.bar(place(0, TOP + 0.72, 0.28), place(u, TOP + 0.72 + v, 0.28), place.out, 0.06, 0.02, '#d8b45c')
# The lantern's openings: dark, with round heads.
for k in range(8):
    angle = math.pi / 4 * k
    flat = 0.9 * math.cos(math.pi / 8)
    from_mid = type(front)((math.sin(angle) * flat, 0, TZ + math.cos(angle) * flat), (math.cos(angle), 0, -math.sin(angle)))
    house.plate(from_mid, arched(0, top + 0.42, top + 1.15, 0.2, 4), -0.05, 0.02, DARKNESS, 40)
house.lathe((0, top + 5.28, TZ), [(0, -0.13), (0.1, -0.09), (0.14, 0), (0.1, 0.09), (0, 0.13)], '#c9a24a', sides=8, crease=60)
house.beam((0, top + 5.35, TZ), (0, top + 6.1, TZ), 0.06, 0.06, IRON, up=(0, 0, 1))
house.beam((-0.24, top + 5.85, TZ), (0.24, top + 5.85, TZ), 0.04, 0.05, IRON)

# --- The portal: a green door with a round head in a frame of stone, a curved pediment, the square window over it ------------
framed(house, front, arched(0, FLOOR, 1.75, 0.62), DOOR, STONE, 0.16, 0.14, 0.03, crease=40)
for side in (-1, 1):
    house.box((side * 1.0 - 0.15, FLOOR - 0.02, 0.0), (side * 1.0 + 0.15, 2.5, 0.2), toned(STONE, 1.08), front)
    house.box((side * 0.31 - 0.2, FLOOR + 0.2, 0.0), (side * 0.31 + 0.2, FLOOR + 1.3, 0.055), toned(DOOR, 1.3), front, soft=True)
house.bar(front(0, FLOOR, 0.03), front(0, 2.34, 0.03), front.out, 0.05, 0.03, toned(DOOR, 0.7))
house.box((-1.24, 2.5, 0.0), (1.24, 2.64, 0.28), STONE, front)
house.plate(front, [(-1.12, 2.63), (1.12, 2.63), (0.85, 2.84), (0.45, 2.98), (0, 3.03), (-0.45, 2.98), (-0.85, 2.84)], 0.0, 0.2, toned(STONE, 1.08))
sash(house, front, 0, 3.47, 0.62, 0.62, PANES[1], STONE, bars=(1, 1), casing=0.12, leads=WHITE)
for side in (-1, 1):
    lantern(house, front, side * 1.5, 2.35, IRON)
house.box((-1.35, -0.7, 0.0), (1.35, FLOOR - 0.06, 0.45), STEP, front, bevel=0.03)
house.box((-1.6, -0.8, 0.0), (1.6, FLOOR - 0.22, 0.85), STEP, front, bevel=0.03)

# --- The porch in the corner left of the tower ------------------------------------------------------------------------------
PX, PZ, P = -3.02, 5.1, 0.95
# Its roof: a hip at the outer corner, the rest of it inside the walls of the tower and the nave.
HOOD = ([(PX - P - 0.2, PZ + P + 0.2), (PX + P + 0.6, PZ + P + 0.2), (PX + P + 0.6, FRONT - 1.0), (PX - P - 0.2, FRONT - 1.0)],
        [(PX + P + 0.1, FRONT - 0.4), (PX + P + 0.2, FRONT - 0.4), (PX + P + 0.2, FRONT - 0.5), (PX + P + 0.1, FRONT - 0.5)])
house.box((PX - P, -1.2, FRONT - 0.1), (PX + P + 0.1, 2.15, PZ + P), WHITE)
skirt(house, *HOOD, rise(2.12, 3.6, 3), SLATES, 1, step=0.05, thick=0.08, under=toned(SLATES[0], 0.8))
porch = front.moved(u=PX, d=PZ + P - TZ - T / 2)
framed(house, porch, arched(0, 0.1, 1.35, 0.36, 4), '#8c8674', FRAME, 0.1, 0.06, 0.02, crease=40)

body = house.node('church')
bake_shade([body], reach=1.2, darkest=0.5)
darken_low(body, 0.3, 2.4, 0.08)

# --- From far away ------------------------------------------------------------------------------------------------------
simple = House()
simple.box((-NAVE / 2, FLOOR - 0.02, BACK), (NAVE / 2, EAVE, FRONT), WHITE)
simple.box((-NAVE / 2 - 0.07, -1.2, BACK - 0.07), (NAVE / 2 + 0.07, FLOOR, FRONT + 0.07), STONE)
simple.box((-NAVE / 2 - 0.14, EAVE - 0.25, BACK - 0.14), (NAVE / 2 + 0.14, EAVE + 0.01, FRONT + 0.14), FRAME)
skirt(simple, around(X, Z), around(*INNER), rise(EAVE, BREAK, 1), SLATES[:1], 1, step=0.02, thick=0.1, under=toned(SLATES[0], 0.8))
skirt(simple, around(INNER[0] + 0.05, INNER[1] + 0.05), around(2.3, 0.05), rise(BREAK, RIDGE + 0.04, 1), SLATES[:1], 1, step=0.02, thick=0.1,
      under=toned(SLATES[0], 0.8))
simple.loft([[(x, y, z) for x, z in square(half)] for y, half in ((FLOOR - 0.02, T / 2), (STRING, T / 2 - 0.02))], WHITE)
simple.loft([[(x, y, z) for x, z in square(half)] for y, half in ((STRING - 0.02, T / 2 - 0.08), (TOP, T / 2 - 0.14))], WHITE)
simple.box((-T / 2 - 0.07, -1.2, TZ - T / 2 - 0.07), (T / 2 + 0.07, FLOOR, TZ + T / 2 + 0.07), STONE)
helm(simple, 8)
for name in ('front', 'left', 'right', 'back'):
    ring = [(math.cos(math.pi * k / 4) * 0.56, TOP + 0.72 + math.sin(math.pi * k / 4) * 0.56) for k in range(8)]
    simple.plate(sides[name], ring, -0.25, 0.27, '#35483f')
for k in range(4):
    angle = math.pi / 2 * k
    flat = 0.9 * math.cos(math.pi / 8)
    from_mid = type(front)((math.sin(angle) * flat, 0, TZ + math.cos(angle) * flat), (math.cos(angle), 0, -math.sin(angle)))
    simple.box((-0.2, top + 0.42, -0.05), (0.2, top + 1.32, 0.02), DARKNESS, from_mid)
simple.beam((0, top + 5.1, TZ), (0, top + 6.1, TZ), 0.1, 0.1, IRON, up=(0, 0, 1))
simple.beam((-0.24, top + 5.85, TZ), (0.24, top + 5.85, TZ), 0.07, 0.07, IRON)
simple.box((-1.15, FLOOR, 0.0), (1.15, 2.64, 0.16), STONE, front)
simple.plate(front, [(-1.12, 2.6), (1.12, 2.6), (0.6, 2.94), (0, 3.03), (-0.6, 2.94)], 0.0, 0.2, STONE)
simple.box((-0.62, FLOOR, 0.0), (0.62, 2.2, 0.17), DOOR, front)
simple.box((-1.6, -0.8, 0.0), (1.6, FLOOR - 0.22, 0.85), STEP, front)
simple.box((-1.35, -0.7, 0.0), (1.35, FLOOR - 0.06, 0.45), STEP, front)
simple.box((PX - P, -1.2, FRONT - 0.1), (PX + P + 0.1, 2.15, PZ + P), WHITE)
skirt(simple, *HOOD, rise(2.12, 3.63, 1), SLATES[:1], 1, step=0.02, thick=0.08, under=toned(SLATES[0], 0.8))
simple.box((-0.36, 0.1, 0.0), (0.36, 1.6, 0.05), '#8c8674', porch)
seen_as([far_node(simple, 'far')], [body])

export('landmark', __file__)
