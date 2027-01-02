# The inside of the village's fire station (see firestation, whose places and measures these are), after that of the one in
# Kostelec nad Orlicí: what is seen of its first two bays once the door is up. White walls over a dado of brown and ochre
# bricks, a floor of worn concrete with a drain and white lines to keep between. The second bay is clear from the door
# to the back wall, where the brigade's coats and helmets hang; along the wall to the right of it stand the lockers, a file of their own: firestationlockers. The first has room for the
# brigade's other engine, tool chests along its back wall, a hose on its drum, and the pole down from upstairs.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.firehouse.craft import Craft, light_faces
from kit.house import Place, chance, toned
from kit.works.base import bake_shade

#: The inside of the walls and the ceiling, and the floor.
X0, X1, FRONT, BACK, TOP, FLOOR = -12.2, 0.5, -0.3, -15.7, 5.5, 0.09
BAYS, DOOR, HEAD = (-8.7, -2.7), 2.3, 4.6
#: How far in from the wall the doors run up, and how high they then lie.
RUN, LIE = 0.1, 5.0
LINING, DADO = 0.03, 2.35
WALL, WHITE, CONCRETE, FRAME = '#f3f0e6', '#f7f5ee', '#8f8f8a', '#c5281f'
BRICK, BRICKS = '#8d6a3c', ['#a5803f', '#7a5634', '#b08c4a', '#936b3a']
RED, STEEL, DARK, BRASS, BLUE = '#c7312a', '#9da5a6', '#30353a', '#d9a93c', '#2f5fa8'

start()
room = Craft()
LEFT = Place((X0, 0, (FRONT + BACK) / 2), (0, 0, -1))
RIGHT = Place((X1, 0, (FRONT + BACK) / 2), (0, 0, 1))
MID = (X0 + X1) / 2
AHEAD = Place((MID, 0, BACK), (1, 0, 0))
BEHIND = Place((MID, 0, FRONT), (-1, 0, 0))
HALF, WIDE = (FRONT - BACK) / 2, (X1 - X0) / 2


def lining(place, u0, u1, low=0.0, salt=0):
    """A stretch of wall: bricks as high as a hand reaches, some lighter and some darker, and white over them."""
    if low < DADO:
        # The courses, each worn round where it meets the next, and a rail of wood along the top of them.
        line = [(DADO, -0.05), (low, -0.05), (low, LINING)]
        for k in range(1, 7):
            line += [(k * 0.34 - 0.02, LINING), (k * 0.34, LINING - 0.018), (k * 0.34 + 0.02, LINING)]
        line.append((DADO, LINING))
        room.loft([[place(u, v, d) for v, d in line] for u in (u0, u1)], BRICK, 180)
        room.plaque(place, u0 + 0.005, DADO - 0.05, u1 - 0.005, DADO + 0.05, -0.01, LINING + 0.03, '#6d5231', 0.012)
        # Every ninth place or so in the courses has a brick of another tone.
        slots = int((u1 - u0) / 0.68)
        for k in range(slots * 6):
            if chance(k, salt, 1.7) < 0.11:
                u, v = u0 + 0.06 + 0.68 * (k % slots), 0.36 + 0.34 * (k // slots)
                room.plaque(place, u, v, u + 0.6, v + 0.3, -0.01, LINING + 0.008, BRICKS[int(chance(k, salt, 8.1) * 4)], 0.012)
        low = DADO
    room.box((u0, low, -0.045), (u1, TOP, LINING), WALL, place)


SIDE = DOOR + 0.12
lining(LEFT, -HALF, HALF, salt=1)
lining(RIGHT, -HALF, HALF, salt=2)
for place, way, gaps in ((AHEAD, 1, []), (BEHIND, -1, [BAYS[1], BAYS[0]])):
    at = -WIDE
    for gap in gaps:
        gap = (gap - MID) * way
        lining(place, at, gap - SIDE, salt=3 + way)
        lining(place, gap - SIDE, gap + SIDE, HEAD + 0.14)
        at = gap + SIDE
    lining(place, at, WIDE, salt=5 + way)
room.box((X0, TOP, BACK), (X1, TOP + 0.05, FRONT), WHITE)
for z in (-4.2, -8.0, -11.8):
    room.block((X0 - 0.05, TOP - 0.34, z - 0.15), (X1 + 0.05, TOP + 0.02, z + 0.15), toned(WALL, 0.88), 0.03)
# The trays of the long lamps, which the game lights.
for z in (-2.6, -6.2, -10.0, -13.6):
    for x in BAYS[::-1]:
        room.loft([[(x + dx, y, z + end) for dx, y in ((-0.2, TOP + 0.01), (-0.24, TOP - 0.06), (-0.2, TOP - 0.075), (0.2, TOP - 0.075), (0.24, TOP - 0.06), (0.2, TOP + 0.01))] for end in (-1.05, 1.05)], STEEL, 40)
# A steel post between the bays, and pipes along the wall under the ceiling.
for z in (-8.08, -7.95):
    room.box((-5.79, 0.05, z), (-5.61, TOP, z + 0.03), STEEL)
room.box((-5.715, 0.05, -8.06), (-5.685, TOP, -7.94), toned(STEEL, 0.9))
room.block((-5.9, 0.05, -8.2), (-5.5, 0.12, -7.8), toned(STEEL, 0.8), 0.012)
for k in range(5):
    room.box((-5.8, 0.3 + 0.36 * k, -8.09), (-5.6, 0.48 + 0.36 * k, -7.91), '#d9b23c' if k % 2 == 0 else DARK)
for v, tone, r in ((4.75, '#e2b93a', 0.035), (4.6, STEEL, 0.03)):
    room.pipe([RIGHT(-HALF, v, 0.1), RIGHT(HALF, v, 0.1)], r, tone, 7)
    for k in range(7):
        room.box((-HALF + 1.0 + 2.2 * k - 0.02, v - r - 0.01, 0.01), (-HALF + 1.0 + 2.2 * k + 0.02, v + r + 0.01, 0.1 + r + 0.012), toned(STEEL, 0.8), RIGHT)

# The floor, with its lines to drive between and the drain down the middle of each bay.
# It is cast in slabs, with a joint between them.
room.box((X0 + 0.01, 0.0, BACK - 0.25), (X1 - 0.01, FLOOR - 0.02, FRONT + 0.25), toned(CONCRETE, 0.55))
DOWN = Place((0, 0, 0), (1, 0, 0), (0, 0, -1))
for i in range(3):
    for k in range(4):
        a, b = X0 + 0.01 + (X1 - X0 - 0.02) * i / 3, X0 + 0.01 + (X1 - X0 - 0.02) * (i + 1) / 3
        c, d = -FRONT - 0.25 + (FRONT - BACK + 0.5) * k / 4, -FRONT - 0.25 + (FRONT - BACK + 0.5) * (k + 1) / 4
        room.plaque(DOWN, a + 0.008, c + 0.008, b - 0.008, d - 0.008, 0.02, FLOOR, toned(CONCRETE, 0.95 + 0.09 * chance(i, k, 2.0)), 0.01)
for x in (BAYS[1] - 2.05, BAYS[1] + 2.05):
    room.box((x - 0.06, 0.05, BACK + 0.5), (x + 0.06, FLOOR + 0.012, FRONT - 0.5), WHITE)
for bay in BAYS:
    room.box((bay - 0.14, 0.05, BACK + 2.4), (bay + 0.14, FLOOR + 0.008, FRONT - 1.8), toned(CONCRETE, 0.45))
    for k in range(38):
        z = BACK + 2.5 + 0.292 * k
        room.box((bay - 0.12, 0.05, z), (bay + 0.12, FLOOR + 0.016, z + 0.2), '#6b7072')

# The rails the doors run up on.
for bay, wall, way in ((BAYS[0], FRONT, -1), (BAYS[1], FRONT, -1)):
    for side in (-1, 1):
        x, z = bay + side * (DOOR + 0.13), wall + way * RUN
        points = [(x, 0.05, z), (x, 4.6, z), (x, LIE - 0.12, z + way * 0.12), (x, LIE, z + way * 0.4), (x, LIE, z + way * 5.2)]
        room.pipe(points, 0.045, STEEL, 6)
        room.box((x - 0.02, LIE, z + way * 5.0 - 0.02), (x + 0.02, TOP, z + way * 5.0 + 0.02), STEEL, soft=True)

def drum(place, u, v, d0, d1, radius, colour, sides=10, face=None):
    """A round thing that stands out of `place`: a coil of hose, a wheel."""
    rings = [[place(u + math.cos(2 * math.pi * k / sides) * r, v + math.sin(2 * math.pi * k / sides) * r, d) for k in range(sides)]
             for r, d in ((radius, d0), (radius, d1 - 0.03), (radius - 0.03, d1))]
    room.loft(rings, colour, 40, face)


def door(place, u, wide=1.0, high=2.1):
    room.frame(place, u - wide / 2 - 0.09, 0.0, u + wide / 2 + 0.09, high + 0.09, 0.1, 0.0, LINING + 0.07, FRAME)
    room.box((u - wide / 2, 0.05, -0.04), (u + wide / 2, high, LINING + 0.03), '#d6d1c4', place)
    for v0, v1 in ((0.25, 0.95), (1.2, 1.95)):
        room.plaque(place, u - wide / 2 + 0.16, v0, u + wide / 2 - 0.16, v1, 0.0, LINING + 0.05, '#cdc8ba', 0.02)
    room.plaque(place, u + wide / 2 - 0.13, 0.98, u + wide / 2 - 0.07, 1.16, 0.0, LINING + 0.05, STEEL, 0.008)
    room.block((u + wide / 2 - 0.24, 1.07, LINING + 0.07), (u + wide / 2 - 0.08, 1.1, LINING + 0.1), DARK, 0.008, place)


# A hose hung over its white drum, by the front door and on the far wall.
for place, u in ((RIGHT, 6.3), (LEFT, -3.4)):
    drum(place, u, 1.55, LINING, 0.24, 0.24, WHITE, 10)
    ring = [(u + math.sin(a) * 0.29, 1.2 + math.cos(a) * 0.66) for a in (2 * math.pi * k / 10 for k in range(11))]
    for d in (0.1, 0.17):
        room.pipe([place(a, v, d) for a, v in ring[:10]] + [place(ring[0][0] + 0.02, ring[0][1], d)], 0.04, DARK, 6)
door(RIGHT, -6.4)
door(LEFT, 3.4)
# Radiators, brooms on their hooks, an extinguisher and a ladder along the far wall.
for u in (-1.6, 0.6):
    for k in range(10):
        room.plaque(LEFT, u - 0.75 + 0.15 * k + 0.012, 0.35, u - 0.6 + 0.15 * k - 0.012, 1.15, 0.05, 0.17, WHITE, 0.03)
    room.box((u - 0.71, 0.42, 0.06), (u + 0.71, 1.08, 0.12), toned(WHITE, 0.85), LEFT)
    room.pipe([LEFT(u - 0.8, 0.06, 0.1), LEFT(u - 0.8, 0.45, 0.1), LEFT(u - 0.7, 0.45, 0.1)], 0.02, STEEL, 5)
for u, tone in ((-5.4, WHITE), (-5.0, BRASS), (-4.65, STEEL)):
    room.beam(LEFT(u, 0.75, 0.08), LEFT(u, 2.45, 0.08), 0.035, 0.035, tone, up=(0, 0, 1))
    room.box((u - 0.17, 2.4, 0.04), (u + 0.17, 2.56, 0.14), tone if tone == BRASS else BLUE, LEFT)
for v in (3.0, 3.42):
    room.beam(LEFT(-3.6, v, 0.09), LEFT(3.4, v, 0.09), 0.05, 0.09, STEEL)
for k in range(9):
    room.beam(LEFT(-3.3 + k * 0.8, 3.0, 0.09), LEFT(-3.3 + k * 0.8, 3.42, 0.09), 0.04, 0.04, STEEL, up=(0, 0, 1))
room.lathe(LEFT(4.6, 0.75, 0.17), [(0.09, 0.0), (0.09, 0.45), (0.04, 0.53), (0.04, 0.6), (0.0, 0.62)], RED, 8)

# Along the back of the first bay: tool chests, a bench between them with a vice, and a board of tools over it.
u0 = X0 - MID
for a, b in ((0.5, 1.5), (4.1, 5.1)):
    room.plaque(AHEAD, u0 + a, 0.16, u0 + b, 1.12, 0.05, 0.62, RED, 0.025)
    room.block((u0 + a - 0.01, 1.11, 0.04), (u0 + b + 0.01, 1.15, 0.65), DARK, 0.012, AHEAD)
    for k in range(4):
        room.plaque(AHEAD, u0 + a + 0.05, 0.24 + k * 0.21, u0 + b - 0.05, 0.42 + k * 0.21, 0.6, 0.645, toned(RED, 0.92), 0.012)
        room.box((u0 + a + 0.25, 0.36 + k * 0.21, 0.63), (u0 + b - 0.25, 0.39 + k * 0.21, 0.67), STEEL, AHEAD, soft=True)
    for x in (a + 0.12, b - 0.12):
        room.box((u0 + x - 0.05, 0.05, 0.1), (u0 + x + 0.05, 0.17, 0.56), DARK, AHEAD, soft=True)
for k in range(3):
    room.plaque(AHEAD, u0 + 1.6, 0.9, u0 + 4.0, 0.98 - 0.003 * (k % 2), LINING + 0.225 * k, LINING + 0.22 + 0.225 * k, toned('#a98a5e', 0.93 + 0.07 * k), 0.012)
room.box((u0 + 1.7, 0.3, 0.12), (u0 + 3.9, 0.34, 0.6), '#94774f', AHEAD)
for k in range(3):
    room.block((u0 + 1.85 + 0.65 * k, 0.34, 0.16), (u0 + 2.35 + 0.65 * k, 0.62 + 0.05 * (k % 2), 0.55), (BLUE, '#d9b23c', DARK)[k], 0.03, AHEAD)
for a in (1.68, 3.92):
    room.box((u0 + a - 0.05, 0.05, 0.1), (u0 + a + 0.05, 0.9, 0.64), STEEL, AHEAD, soft=True)
room.block((u0 + 3.34, 0.97, 0.42), (u0 + 3.52, 1.1, 0.62), BLUE, 0.02, AHEAD)
for d0, d1 in ((0.38, 0.52), (0.58, 0.72)):
    room.block((u0 + 3.3, 1.08, d0), (u0 + 3.56, 1.22, d1), BLUE, 0.02, AHEAD)
room.pipe([AHEAD(u0 + 3.43, 1.12, 0.7), AHEAD(u0 + 3.43, 1.12, 0.86)], 0.018, STEEL, 6)
room.pipe([AHEAD(u0 + 3.32, 1.12, 0.84), AHEAD(u0 + 3.54, 1.12, 0.84)], 0.01, STEEL, 5)
room.box((u0 + 1.8, 0.98, 0.2), (u0 + 2.4, 1.24, 0.5), '#d8dcdc', AHEAD, bevel=0.03)
room.plaque(AHEAD, u0 + 1.7, 1.45, u0 + 3.9, 2.25, LINING - 0.01, 0.07, '#d2d5d4', 0.012)
for k, (h, tone) in enumerate(((0.5, STEEL), (0.38, RED), (0.55, DARK), (0.3, STEEL), (0.45, BLUE), (0.5, STEEL), (0.34, RED))):
    u = u0 + 1.935 + k * 0.29
    room.plaque(AHEAD, u - 0.022, 2.13 - h, u + 0.022, 2.08, 0.06, 0.1, tone, 0.01)
    # Heads of hammers and of spanners in turn.
    if k % 2:
        room.block((u - 0.09, 2.04, 0.065), (u + 0.09, 2.12, 0.13), STEEL, 0.012, AHEAD)
    else:
        room.slab(AHEAD, [(u + 0.055 * math.cos(t), 2.08 + 0.055 * math.sin(t)) for t in (math.pi * (0.62 + k2 / 4.7) for k2 in range(9))], 0.06, 0.108, STEEL, 0.008)
# On the back wall of the bay that is driven into, which its driver faces: a shelf with hooks under it for coats, which the
# game hangs there from firestationlockers, and high over that the brigade's shield, a flame before crossed axes, and a clock.
cx = BAYS[1] - MID
room.block((cx - 1.75, 2.01, 0.0), (cx + 1.75, 2.05, 0.5), '#a98a5e', 0.012, AHEAD)
for u in (cx - 1.5, cx + 1.5):
    room.slab(AHEAD, [(u - 0.02, 1.56), (u + 0.02, 1.56), (u + 0.02, 2.02), (u - 0.02, 2.02)], 0.0, 0.34, '#8f7248', 0.006)
room.plaque(AHEAD, cx - 1.68, 1.58, cx + 1.68, 1.7, 0.0, LINING + 0.05, '#8f7248', 0.01)
drum(AHEAD, cx, 3.82, LINING - 0.02, 0.1, 0.78, BRASS, 16)
drum(AHEAD, cx, 3.82, 0.08, 0.13, 0.69, RED, 16)
for way in (-1, 1):
    # An axe: its handle, its blade to one side of the top of it and a spike to the other.
    at = lambda a, b: (cx + way * (a * 0.72 - b * 0.69), 3.82 + a * 0.69 + b * 0.72)
    room.slab(AHEAD, [at(a, b) for a, b in ((-0.58, -0.03), (0.52, -0.03), (0.52, 0.03), (-0.58, 0.03))][::way], 0.11, 0.155, '#b98a4e', 0.008)
    room.slab(AHEAD, [at(a, b) for a, b in ((0.3, 0.02), (0.46, 0.02), (0.52, 0.2), (0.38, 0.24), (0.22, 0.2))][::way], 0.12, 0.17, '#e4e7e6', 0.008)
    room.slab(AHEAD, [at(a, b) for a, b in ((0.34, -0.02), (0.39, -0.2), (0.44, -0.02))][::-way], 0.12, 0.165, '#e4e7e6', 0.006)
FLAME = [(0.0, -0.44), (0.2, -0.38), (0.31, -0.2), (0.3, 0.0), (0.2, 0.16), (0.15, 0.04), (0.08, 0.26), (-0.06, 0.48), (-0.07, 0.24), (-0.18, 0.1), (-0.3, -0.06), (-0.31, -0.22), (-0.2, -0.38)]
room.slab(AHEAD, [(cx + a, 3.82 + b) for a, b in FLAME], 0.14, 0.2, '#f2b13a', 0.012)
room.slab(AHEAD, [(cx + a * 0.5, 3.69 + b * 0.5) for a, b in FLAME], 0.18, 0.22, '#fff3cf', 0.008)
drum(AHEAD, cx + 1.85, 3.9, LINING - 0.02, 0.1, 0.34, DARK, 12)
drum(AHEAD, cx + 1.85, 3.9, 0.08, 0.115, 0.3, WHITE, 12)
for k in range(4):
    t = math.pi * k / 2
    a, b = math.sin(t), math.cos(t)
    room.beam(AHEAD(cx + 1.85 + a * 0.22, 3.9 + b * 0.22, 0.118), AHEAD(cx + 1.85 + a * 0.27, 3.9 + b * 0.27, 0.118), 0.018, 0.012, DARK, up=(0, 0, 1))
for t, far in ((math.pi * 0.33, 0.14), (math.pi * 1.67, 0.21)):
    room.beam(AHEAD(cx + 1.85, 3.9, 0.123), AHEAD(cx + 1.85 + math.sin(t) * far, 3.9 + math.cos(t) * far, 0.123), 0.024, 0.012, DARK, up=(0, 0, 1))
# The blue washer by it, on its two wheels.
wx, wz = -6.35, -14.7
room.box((wx - 0.28, 0.24, wz - 0.4), (wx + 0.28, 0.8, wz + 0.4), BLUE, bevel=0.08)
room.pipe([(wx - 0.24, 0.6, wz - 0.4), (wx - 0.24, 1.15, wz - 0.55), (wx + 0.24, 1.15, wz - 0.55), (wx + 0.24, 0.6, wz - 0.4)], 0.025, DARK, 5)
for side in (-1, 1):
    drum(Place((wx + side * 0.28, 0, wz - 0.2), (0, 0, -side)), 0, 0.27, 0.0, 0.1, 0.18, DARK, 9)

# The pole, its mat, and the hole it comes down through.
px, pz = -5.7, -12.4
room.pipe([(px, 0.08, pz), (px, TOP - 0.02, pz)], 0.055, BRASS, 8)
room.lathe((px, 0.05, pz), [(0.5, 0.0), (0.5, 0.1), (0.43, 0.15), (0.0, 0.151)], RED, 12)
room.lathe((px, TOP - 0.07, pz), [(0.62, 0.0), (0.62, 0.08)], '#e2b93a', 12)
room.lathe((px, TOP - 0.078, pz), [(0.52, 0.0), (0.52, 0.05)], DARK, 12)

body = room.node('room')

light_faces(body)
bake_shade([body], reach=1.1, darkest=0.5, floor=False)
export('landmark', __file__)
