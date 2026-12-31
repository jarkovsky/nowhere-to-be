# The low wing of the village's fire station, at a right angle to it along the right-hand side of its yard, and the gate
# between the two (see firestation, whose frame this is drawn in), after those of the one in Kostelec nad Orlicí. From the
# gate: a small door, two doors each with a window beside it under a canopy of clear sheets bowed out on steel brackets, up
# two granite steps, and three garages in deep red frames that stand on granite. From photographs taken in the yard: the
# canopy as high as the doors' frames, each garage a little wider than the last, the flat roof edged in black.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.firehouse import DARK_METAL, GRANITE, RED, STEEL, TRIM, WHITE
from kit.firehouse.craft import PORTAL, Craft, light_faces, weather
from kit.house import DARK, LAMP, PANES, Place, chance, toned, walls
from kit.works.base import bake_shade

#: Where it stands, as in VILLAGE.fireStation in src/world/layout.js.
LEFT, RIGHT, BACK, FRONT, TOP = 9.5, 17.5, -3.0, 21.0, 4.5
X, Z, WIDTH, DEPTH = (LEFT + RIGHT) / 2, (BACK + FRONT) / 2, RIGHT - LEFT, FRONT - BACK
RENDER, BLACK, FROST = '#bcb7ad', '#3d4144', '#8ea0a4'
#: The garages: the middle of each along the wall, and how wide its door is.
GARAGES, HEAD, THICK = ((1.5, 2.8), (5.15, 2.9), (9.35, 3.7)), 3.3, 0.3
ROWS = (0.6, 1.5, 2.7, 3.8)

start()
house = Craft()
on = walls(WIDTH, DEPTH, X, Z)
yard, front, right = on['left'], on['front'], on['right']
half, end = DEPTH / 2, WIDTH / 2
#: The doors along the yard: the middle of each, and whether a window shares its frame.
DOORS = ((-10.6, False), (-8.3, True), (-4.7, True))
FLOOR = 0.17
streaks = []


def leaf(u):
    return (u - 0.45, 0.0, u + 0.45, 2.35, 0.14, RED, RED)


holes = [leaf(u) for u, _ in DOORS] + [(u + 0.55, 1.15, u + 1.8, 2.35, 0.14, RED, PANES[k]) for k, (u, wide) in enumerate(DOORS) if wide]
holes += [(u - wide / 2, 0.0, u + wide / 2, HEAD, 0.16, RED, DARK_METAL) for u, wide in GARAGES]
# The wall along the yard runs past the ends of the others.
for hole in holes:
    assert hole[0] > -half and hole[2] < half
house.wall(yard, -half, half, 0.0, TOP, holes, RENDER, THICK, 0.045, ROWS, [-half + 2.0 * k for k in range(1, 12)], cap=False)
house.wall(right, -half, half, 0.0, TOP, [(u - 0.75, 2.4, u + 0.75, 3.2, 0.16, RENDER, DARK if k % 2 else PANES[2]) for k, u in enumerate((-9, -5, 5, 9))],
           RENDER, THICK, 0.045, ROWS, [-half + 3.0 * k for k in range(1, 8)], cap=False)
house.wall(front, -end + THICK, end - THICK, 0.0, TOP, [(1.9, 0.0, 2.9, 2.35, 0.14, RED, RED)], RENDER, THICK, 0.045, ROWS, (-2.0, 0.0), (False, False), cap=False)
house.wall(on['back'], -end + THICK, end - THICK, 0.0, TOP, [], RENDER, THICK, 0.045, ROWS, (-1.5, 1.5), (False, False), cap=False)


def door(place, u, wide=0.9, glass=True):
    """A door: its leaf framed, a light over a panel, a handle."""
    w = wide / 2
    house.frame(place, u - w - 0.09, -0.09, u + w + 0.09, 2.44, 0.12, -0.05, 0.035, RED, 0.015)
    house.frame(place, u - w + 0.03, 0.05, u + w - 0.03, 2.3, 0.1, -0.15, -0.085, toned(RED, 1.05), 0.015)
    if glass:
        house.plaque(place, u - w + 0.12, 1.12, u + w - 0.12, 2.21, -0.15, -0.115, FROST, 0.01)
        house.plaque(place, u - w + 0.06, 0.98, u + w - 0.06, 1.12, -0.15, -0.095, toned(RED, 1.05), 0.012)
    house.plaque(place, u - w + 0.13, 0.2, u + w - 0.13, 0.94 if glass else 2.15, -0.15, -0.105, toned(RED, 0.94), 0.025)
    house.plaque(place, u + w - 0.12, 1.0, u + w - 0.07, 1.2, -0.1, -0.03, STEEL, 0.012)


for u, wide in DOORS:
    door(yard, u)
    if wide:
        house.frame(yard, u + 0.46, 1.06, u + 1.89, 2.436, 0.12, -0.05, 0.03, RED, 0.015)
        house.frame(yard, u + 0.57, 1.17, u + 1.78, 2.33, 0.05, -0.15, -0.08, toned(RED, 1.05), 0.012)
        house.sill(yard, u + 0.5, u + 1.92, 1.09, 0.1, TRIM, 0.04, 0.0)
        streaks += [(yard(u + s, 1.05), 0.4, 0.9, 0.14) for s in (0.55, 1.8)]
door(front, 2.4, 1.0, False)
for u in (-9, -5, 5, 9):
    house.frame(right, u - 0.76, 2.39, u + 0.76, 3.21, 0.08, -0.17, -0.07, RED)
    house.plaque(right, u - 0.03, 2.45, u + 0.03, 3.15, -0.17, -0.09, RED, 0.01)
    house.sill(right, u - 0.82, u + 0.82, 2.41, 0.07, TRIM, 0.035, -0.14)
    streaks += [(right(u + s, 2.4), 0.45, 1.4, 0.15) for s in (-0.75, 0.75)]

# The garages.
for k, (u, wide) in enumerate(GARAGES):
    house.portal(yard, u, wide / 2, HEAD, 0.0, k + 2.4, 0.19)
    house.sectional(yard.moved(d=-0.1), u, wide / 2 - 0.005, HEAD - 0.01, 3 if wide < 3.5 else 4, still=True)
    house.lettering(yard, '456'[k], 0.2, (u, HEAD + PORTAL / 2), WHITE, 0.185, 0.015, bold=0.012)

# The plinth of granite between the doors.
edges = [-half - 0.05, -10.6 - 0.56, -10.6 + 0.56, -8.3 - 0.56, -8.3 + 0.56, -4.7 - 0.56, -4.7 + 0.56]
for u, wide in GARAGES:
    edges += [u - wide / 2 - PORTAL - 0.02, u + wide / 2 + PORTAL + 0.02]
edges.append(half + 0.05)
for k, (a, b) in enumerate(zip(edges[::2], edges[1::2])):
    if b - a > 0.08:
        house.plinth(yard, a, b, k + 0.4, 0.56)
house.plinth(front, -end - 0.05, 2.4 - 0.62, 21.4, 0.56, long=1.3)
house.plinth(front, 2.4 + 0.62, end + 0.05, 22.4, 0.56)
house.plinth(right, -half - 0.05, half + 0.05, 23.4, 0.56, long=3.0)

# The roof: its black edge folded over the walls, sheets of membrane, ventilators, a mast with its aerial.
section = [(-0.5, TOP - 0.02), (0.16, TOP - 0.02), (0.16, TOP + 0.0), (0.2, TOP + 0.0), (0.2, TOP + 0.2), (0.17, TOP + 0.23), (-0.5, TOP + 0.24)]
for place, a, b, count in ((yard, -half - 0.02, half + 0.2, 5), (right, -half - 0.2, half + 0.02, 3), (front, -end + 0.51, end - 0.51, 2), (on['back'], -end + 0.51, end - 0.51, 2)):
    for k in range(count):
        u0, u1 = a + (b - a) * k / count, a + (b - a) * (k + 1) / count
        house.loft([[place(u, v, d) for d, v in section] for u in (u0 + 0.004, u1 - 0.004)], toned(BLACK, 1.1 - 0.12 * chance(k, a)), 40)
for k in range(6):
    z0, z1 = BACK + 0.3 + (DEPTH - 0.6) * k / 6, BACK + 0.3 + (DEPTH - 0.6) * (k + 1) / 6
    house.box((LEFT + 0.3, TOP - 0.1 - 0.02 * (k % 2), z0 - 0.03), (RIGHT - 0.3 - 0.02 * (k % 2), TOP + 0.16 + 0.012 * (k % 2), z1 + 0.03), toned('#b4b5b0', 0.93 + 0.1 * chance(k, 6.1)))
up = lambda x, z: Place((x, TOP + 0.15, z), (1, 0, 0), (0, 0, -1))
for x, z in ((12.4, 1.6), (14.9, 8.6), (12.4, 15.4)):
    house.plaque(up(x, z), -0.32, -0.32, 0.32, 0.32, -0.05, 0.62, '#c9c5ba', 0.03)
    house.plaque(up(x, z), -0.42, -0.42, 0.42, 0.42, 0.68, 0.78, DARK_METAL, 0.04)
    house.box((x - 0.2, TOP + 0.7, z - 0.2), (x + 0.2, TOP + 0.86, z + 0.2), '#2b2724')
for z in (4.9, 12.0):
    house.plaque(up(14.6, z), -0.75, -0.6, 0.75, 0.6, -0.05, 0.24, TRIM, 0.03)
    house.loft([[up(14.6, z)(a * s, b * s * 0.8, d) for a, b in ((-1, -0.75), (-0.75, -1), (0.75, -1), (1, -0.75), (1, 0.75), (0.75, 1), (-0.75, 1), (-1, 0.75))] for s, d in ((0.68, 0.22), (0.62, 0.36), (0.42, 0.46), (0.14, 0.5))], '#cfdadb', 60)

# The rain pipes, in black, with their hoppers and clips.
for u in (-1.62, half - 0.22):
    house.pipe([yard(u, 0.1, 0.16), yard(u, 4.1, 0.16), yard(u, 4.35, 0.06)], 0.055, BLACK, 8)
    house.plaque(yard, u - 0.12, 4.18, u + 0.12, 4.44, -0.02, 0.2, BLACK, 0.025)
    for v in (0.8, 2.2, 3.6):
        house.box((u - 0.075, v, -0.01), (u + 0.075, v + 0.045, 0.225), toned(BLACK, 1.25), yard)
    streaks.append((yard(u, 4.2), 0.5, 3.0, 0.1))

# The steps up to the doors, of long granite blocks, and the scraper by the first.
for u0, u1, count in ((-9.35, -2.4, 5), (-11.35, -9.85, 1)):
    for k in range(count):
        a, b = u0 + (u1 - u0) * k / count, u0 + (u1 - u0) * (k + 1) / count
        tone = GRANITE[int(chance(k, u0, 4.6) * 4)]
        house.plaque(yard, a + 0.006, -0.1, b - 0.006, FLOOR, -0.05, 0.95 - 0.01 * chance(k, 8.8), tone, 0.025)
        house.plaque(yard, a + (0.006 if k else -0.012), -0.1, b - (0.006 if k < count - 1 else -0.012), 0.1, 0.0, 1.27 - 0.012 * chance(k, 1.8), toned(tone, 1.04), 0.025)


def canopy(u0, u1, sheets):
    """Clear sheets bowed out from the wall, held by steel ribs with a stay under each, and a gutter along their foot."""
    bow = [(3.36 - 0.66 * (1 - math.cos(a)), 1.4 * math.sin(a)) for a in (0, 0.4, 0.8, 1.15, 1.5)]
    for k in range(sheets):
        a, b = (u0 + (u1 - u0) * (k + side) / sheets for side in (0.02, 0.98))
        ring = bow + [(v - 0.03, d) for v, d in bow[::-1]]
        house.loft([[yard(u, v, d) for v, d in ring] for u in (a, b)], ('#bccacc', '#c6d2d3', '#b4c3c6')[k % 3], 50)
    for k in range(sheets + 1):
        u = u0 + (u1 - u0) * k / sheets
        ribs = [(v + 0.018, d * 1.012) for v, d in bow] + [(v - 0.06, d * 1.012) for v, d in bow[::-1]]
        house.loft([[yard(u + side, v, d) for v, d in ribs] for side in (-0.03, 0.03)], STEEL, 50)
        house.pipe([yard(u, 2.62, 0.02), yard(u, 2.74, 1.3)], 0.02, STEEL, 5)
        house.plaque(yard, u - 0.05, 2.5, u + 0.05, 3.44, -0.01, 0.03, STEEL, 0.01)
    house.block((u0 - 0.05, 3.35, -0.06), (u1 + 0.05, 3.44, 0.06), STEEL, 0.012, yard)
    foot = bow[-1]
    house.pipe([yard(u0 - 0.03, foot[0] - 0.03, foot[1] + 0.03), yard(u1 + 0.03, foot[0] - 0.03, foot[1] + 0.03)], 0.04, STEEL, 6)


canopy(-9.4, -2.7, 4)
canopy(-11.4, -9.72, 1)
# A notice in its case, a bench by the doors, the lamps by the garages, a box for the plugs, and a pot of flowers.
house.plaque(yard, -6.1, 1.05, -5.4, 2.2, -0.01, 0.07, WHITE, 0.015)
house.plaque(yard, -6.02, 1.13, -5.48, 2.12, 0.04, 0.076, '#dcd9cc', 0.004)
for v0, v1, tone in ((1.75, 2.05, '#9ab0ba'), (1.3, 1.66, '#e4ddc2')):
    house.plaque(yard, -5.95, v0, -5.55, v1, 0.06, 0.082, tone, 0.003)
for u in (-0.72, 3.33, 7.05):
    house.plaque(yard, u - 0.12, 3.86, u + 0.12, 3.96, -0.01, 0.16, DARK_METAL, 0.02)
    house.plaque(yard, u - 0.1, 3.74, u + 0.1, 3.87, -0.01, 0.14, LAMP, 0.03)
house.plaque(yard, -0.95, 1.2, -0.7, 1.55, -0.01, 0.1, TRIM, 0.02)
wood = '#a5763f'
for d in (0.32, 0.46, 0.6):
    house.plaque(yard, -3.35, FLOOR + 0.42, -2.55, FLOOR + 0.46, d - 0.055, d + 0.055, wood, 0.01)
for u in (-3.25, -2.65):
    house.box((u - 0.03, FLOOR - 0.01, 0.28), (u + 0.03, FLOOR + 0.42, 0.64), DARK_METAL, yard)
pot = yard(-7.1, FLOOR, 0.35)
house.lathe(pot, [(0.17, -0.01), (0.25, 0.32), (0.28, 0.33), (0.28, 0.4), (0.24, 0.4, '#4a3a2c'), (0.0, 0.41)], '#b0603a', 8, 40)
for k in range(7):
    a, r = 2.4 * k, 0.05 + 0.02 * k
    at = pot + Place((0, 0, 0), (1, 0, 0))(math.cos(a) * r, 0.46 + 0.05 * chance(k, 2.0), math.sin(a) * r)
    house.lathe(at, [(0.0, -0.1), (0.08, -0.02), (0.07, 0.05), (0.0, 0.09)], '#d8432b' if k % 3 else '#6b8f3f', 5, 180)

# The gate, 'At Florian's': a slab on the two walls, a board with the name under it, and a sun of bars, its rays going
# out from the middle of its foot over red sheets.
GX0, GX1, GZ = 7.5, 9.5, -2.2
gate = walls(GX1 - GX0, 1.0, (GX0 + GX1) / 2, GZ - 0.5)['front']
house.block((GX0 + 0.01, 3.18, GZ - 1.6), (GX1 + 0.05, 3.42, GZ + 0.4), RENDER, 0.03)
house.block((GX0 + 0.01, 3.4, GZ - 1.65), (GX1 + 0.05, 3.47, GZ + 0.46), TRIM, 0.015)
house.plaque(gate, -0.99, 2.62, 0.99, 3.19, -0.12, 0.12, '#dedad0', 0.02)
house.lettering(gate, 'U Floriana', 0.24, (0, 2.9), '#b8301d', 0.12, 0.014, space=1.05)
house.box((-0.99, 0.06, -0.05), (0.99, 2.62, 0.0), '#a3241a', gate)
for side in (-1, 1):
    house.plaque(gate, side * 0.94 - 0.045, 0.0, side * 0.94 + 0.045, 2.615, 0.0, 0.08, RED, 0.015)
house.plaque(gate, -0.03, 0.0, 0.03, 2.62, 0.0, 0.07, DARK_METAL, 0.012)
for k in range(1, 12):
    a = math.pi * k / 12
    reach = min(0.9 / max(abs(math.cos(a)), 1e-6), 1.55 / max(math.sin(a), 1e-6))
    if k != 6:
        house.bar(gate(0.24 * math.cos(a), 1.0 + 0.24 * math.sin(a), 0), gate(reach * math.cos(a), 1.0 + reach * math.sin(a), 0), gate.out, 0.05, 0.045, '#efa83c')
for r, out, tone in ((0.3, 0.06, '#e09a30'), (0.22, 0.085, '#f4bd45')):
    house.slab(gate, [(r * math.cos(a), 1.0 + r * math.sin(a)) for a in (math.pi * k / 10 for k in range(11))], 0.0, out, tone, 0.012)
for k in range(-4, 5):
    if k:
        house.pipe([gate(0.2 * k, 0.05, 0.02), gate(0.2 * k, 1.0, 0.02)], 0.016, DARK_METAL, 5)
for v in (0.12, 1.0):
    house.plaque(gate, -0.9, v - 0.03, 0.9, v + 0.03, 0.0, 0.06, DARK_METAL, 0.01)
body = house.node('body')

light_faces(body)
bake_shade([body], reach=1.1, darkest=0.5)
for k in range(8):
    streaks.append((yard(-half + 1.2 + 3.1 * k, TOP), 0.6, 0.8 + 0.8 * chance(k, 7.4), 0.12))
    streaks.append((right(-half + 1.2 + 3.1 * k, TOP), 0.8, 1.2 + 1.6 * chance(k, 3.4), 0.16))
weather(body, RENDER, [(0.0, 0.7), (0.6, 0.82), (1.5, 0.95), (2.7, 1.0), (TOP, 1.0)], streaks, 0.09, 8.3)
export('landmark', __file__)
