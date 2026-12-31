# What stands on the village's fire station and hangs on its walls (see firestation, whose places and measures these are):
# the square tower the hoses are dried in, with the siren and the aerials on its top, what is on the roof, the folded cap
# of its parapet, the flue, the rain pipes, the ladder and the small things on the walls, and across the front the
# brigade's name and badge, the lion on its shield, and the name of the town it was drawn from. To name another
# one, change TOWN.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.firehouse import DARK_METAL, GLASS, RED, RENDER, SIGN, STEEL, TRIM, WHITE
from kit.firehouse.craft import Craft, light_faces, weather
from kit.house import LAMP, Place, chance, rect, toned, walls
from kit.works.base import bake_shade

BRIGADE, TOWN = 'SBOR DOBROVOLNÝCH HASIČŮ', 'KOSTELEC NAD ORLICÍ'
LEFT, RIGHT, DEPTH, TOP = -12.5, 7.5, 16.0, 10.0
WIDTH, X, Z, THICK = RIGHT - LEFT, (LEFT + RIGHT) / 2, -DEPTH / 2, 0.32
H, D = WIDTH / 2, DEPTH / 2 - THICK
#: The roof between the parapets.
ROOF = TOP - 0.32
MEMBRANE = '#b9bab5'

start()
house = Craft()
on = walls(WIDTH, DEPTH, X, Z)
front, rear = on['front'], on['back']

# The names, in type.
house.lettering(front, BRIGADE, 0.6, (-2.25 - X, 9.18), SIGN, space=1.16)
house.lettering(front, TOWN, 0.42, (-1.6 - X, 5.86), SIGN, space=1.2)


def smooth(points, steps=3):
    """A closed outline through `points`, rounded between them."""
    out, n = [], len(points)
    for i in range(n):
        p0, p1, p2, p3 = (points[(i + k - 1) % n] for k in range(4))
        for q in range(steps):
            t = q / steps
            out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(p0, p1, p2, p3)))
    return out


def turned(points, u, v, turn, size=1.0, flip=1):
    c, s = math.cos(turn), math.sin(turn)
    ring = [(u + flip * (a * c - b * s) * size, v + (a * s + b * c) * size) for a, b in points]
    return ring if flip > 0 else ring[::-1]


# The brigade's badge: two axes crossed behind a round shield with a helmet on it, and a ribbon under that.
u, v = -9.7 - X, 9.2
HANDLE = rect(-0.032, -0.72, 0.032, 0.62)
BLADE = [(-0.05, 0.26), (0.2, 0.22), (0.34, 0.12), (0.37, 0.36), (0.33, 0.6), (0.2, 0.5), (-0.05, 0.47), (-0.22, 0.37)]
for flip in (1, -1):
    house.slab(front, turned(HANDLE, u, v, -1.02, 1.15, flip), 0.0, 0.03 + 0.012 * flip, '#e9e4d6', 0.01)
    house.slab(front, turned(BLADE, u, v, -1.02, 1.15, flip), 0.0, 0.05, SIGN, 0.014)
ROUND = [(math.cos(2 * math.pi * k / 16), math.sin(2 * math.pi * k / 16)) for k in range(16)]
for r, tone, out in ((0.47, WHITE, 0.06), (0.41, SIGN, 0.075), (0.34, WHITE, 0.088)):
    house.slab(front, [(u + r * a, v + 0.03 + r * b) for a, b in ROUND], 0.0, out, tone, 0.012)
HELMET = smooth([(-0.25, -0.1), (0.25, -0.1), (0.19, 0.0), (0.16, 0.13), (0.06, 0.23), (-0.06, 0.23), (-0.16, 0.13), (-0.19, 0.0)], 2)
house.slab(front, [(u + a, v + 0.04 + b) for a, b in HELMET], 0.0, 0.112, '#a32c20', 0.02)
house.slab(front, [(u + a, v + 0.04 + b) for a, b in ((-0.022, -0.02), (0.022, -0.02), (0.022, 0.29), (-0.022, 0.29))], 0.0, 0.13, '#d9a93c', 0.008)
RIBBON = [(-0.62, -0.42), (-0.5, -0.36), (-0.58, -0.54), (-0.36, -0.5), (0.0, -0.57), (0.36, -0.5), (0.58, -0.54), (0.5, -0.36), (0.62, -0.42), (0.6, -0.27), (0.36, -0.32), (0.0, -0.39), (-0.36, -0.32), (-0.6, -0.27)]
house.slab(front, [(u + a, v + b) for a, b in RIBBON[:2] + RIBBON[3:6] + RIBBON[7:]], 0.0, 0.105, '#efe9da', 0.012)

# The lion on its shield, up on its hind legs with its two tails.
u, v = 5.4 - X, 9.16
SHIELD = smooth([(-0.36, 0.46), (-0.37, 0.1), (-0.3, -0.22), (0.0, -0.52), (0.3, -0.22), (0.37, 0.1), (0.36, 0.46), (0.0, 0.43)], 3)
house.slab(front, [(u + a * 1.13, v + b * 1.11) for a, b in SHIELD], 0.0, 0.04, WHITE, 0.012)
house.slab(front, [(u + a, v + b) for a, b in SHIELD], 0.0, 0.055, '#b8261a', 0.012)
LION = [(-0.07, 0.36), (-0.17, 0.31), (-0.2, 0.23), (-0.12, 0.2), (-0.11, 0.13), (-0.26, 0.17), (-0.28, 0.1), (-0.13, 0.05), (-0.25, 0.0), (-0.25, -0.07), (-0.09, -0.03),
        (-0.07, -0.12), (-0.2, -0.2), (-0.19, -0.29), (-0.08, -0.25), (0.02, -0.15), (0.03, -0.3), (-0.03, -0.39), (0.1, -0.39), (0.13, -0.22), (0.15, -0.08), (0.23, -0.02), (0.24, 0.1),
        (0.17, 0.2), (0.25, 0.3), (0.2, 0.37), (0.12, 0.31), (0.12, 0.17), (0.16, 0.06), (0.11, 0.02), (0.06, 0.14), (0.05, 0.28)]
house.slab(front, [(u + a * 1.02, v + b * 1.02) for a, b in LION], 0.0, 0.075, '#f7f4ea', 0.006)

# The parapet's cap: folded metal in lengths, standing out over the walls.
for name, half, count in (('front', H + 0.09, 6), ('back', H + 0.09, 4), ('left', D - 0.02, 3), ('right', D - 0.02, 3)):
    # Those along the sides a hair lower, where they meet the others at the corners.
    place, lower = on[name], 0.004 if name in ('left', 'right') else 0
    section = [(-THICK - 0.08, TOP - 0.1), (0.09, TOP - 0.1), (0.09, TOP + 0.03), (0.07, TOP + 0.052), (-THICK - 0.06, TOP + 0.035), (-THICK - 0.08, TOP + 0.015)]
    for k in range(count):
        a, b = -half + 2 * half * k / count, -half + 2 * half * (k + 1) / count
        house.loft([[place(s, y - lower, d) for d, y in section] for s in (a + 0.005, b - 0.005)], toned(TRIM, 1 - 0.06 * chance(k, half, 3.3)), 50)
# The roof: sheets of grey membrane lapped over each other, and what stands on it.
sheets = 9
for k in range(sheets):
    a, b = LEFT + THICK - 0.05 + (WIDTH - 2 * THICK + 0.1) * k / sheets, LEFT + THICK - 0.05 + (WIDTH - 2 * THICK + 0.1) * (k + 1) / sheets
    house.box((a - 0.03, ROOF - 0.12 - 0.02 * (k % 2), -DEPTH + THICK - 0.05 - 0.02 * (k % 2)), (b + 0.03, ROOF + 0.012 * (k % 2), -THICK + 0.05 + 0.02 * (k % 2)), toned(MEMBRANE, 0.93 + 0.1 * chance(k, 2.7)))
up = lambda x, z: Place((x, ROOF, z), (1, 0, 0), (0, 0, -1))
for x, z in ((-9.0, -5.2), (-9.0, -10.6), (-3.2, -7.8)):
    # Domed rooflights on their curbs.
    house.plaque(up(x, z), -0.75, -0.75, 0.75, 0.75, -0.05, 0.3, TRIM, 0.03)
    dome = [[up(x, z)(a * s, b * s, d) for a, b in ((-1, -0.75), (-0.75, -1), (0.75, -1), (1, -0.75), (1, 0.75), (0.75, 1), (-0.75, 1), (-1, 0.75))] for s, d in ((0.68, 0.28), (0.64, 0.42), (0.45, 0.54), (0.16, 0.59))]
    house.loft(dome, '#cfdadb', 60)
for x, z in ((0.6, -4.6), (0.6, -6.3)):
    # The units that cool the rooms, their fans under a grille.
    house.box((x - 0.5, ROOF - 0.02, z - 0.35), (x + 0.5, ROOF + 0.1, z + 0.35), DARK_METAL)
    house.plaque(up(x, z), -0.58, -0.42, 0.58, 0.42, 0.08, 0.92, '#dcdcd6', 0.035)
    face = Place((x, ROOF, z + 0.42), (1, 0, 0))
    house.slab(face, [(0.33 * a - 0.12, 0.5 + 0.33 * b) for a, b in ROUND], -0.02, 0.025, DARK_METAL, 0.012)
    house.slab(face, [(0.13 * a - 0.12, 0.5 + 0.13 * b) for a, b in ROUND[::2]], 0.0, 0.04, toned(DARK_METAL, 1.5), 0.01)
for x, z, r, h in ((-6.2, -12.6, 0.11, 0.9), (-5.3, -12.6, 0.08, 0.7), (-10.8, -13.4, 0.13, 1.1)):
    house.lathe((x, ROOF - 0.05, z), [(r * 2, 0.0), (r * 1.1, 0.12), (r, 0.16), (r, h), (r * 1.7, h + 0.04), (r * 1.7, h + 0.12), (0.0, h + 0.24)], STEEL, 6, 50)
# The wire against lightning on its little feet along the front parapet.
house.pipe([(LEFT + 0.1, TOP + 0.13, -0.14), (RIGHT - 0.1, TOP + 0.13, -0.14)], 0.014, STEEL, 3)
for k in range(5):
    house.box((LEFT + 0.6 + 4.7 * k - 0.03, TOP + 0.03, -0.17), (LEFT + 0.6 + 4.7 * k + 0.03, TOP + 0.135, -0.11), STEEL)

# The flue up the left-hand wall.
house.pipe([(LEFT - 0.32, 1.4, -4.0), (LEFT - 0.32, 11.2, -4.0)], 0.15, STEEL, 9)
house.lathe((LEFT - 0.32, 11.15, -4.0), [(0.15, 0.0), (0.24, 0.06), (0.24, 0.12), (0.03, 0.3), (0.0, 0.31)], STEEL, 9, 50)
house.pipe([(LEFT - 0.32, 1.75, -4.0), (LEFT + 0.05, 1.75, -4.0)], 0.13, toned(STEEL, 0.9), 10)
for y in (4.0, 8.6):
    house.lathe((LEFT - 0.32, y, -4.0), [(0.15, 0.0), (0.17, 0.01), (0.17, 0.07), (0.15, 0.08)], toned(STEEL, 0.85), 9, 50)
    house.box((LEFT - 0.2, y + 0.015, -4.03), (LEFT + 0.01, y + 0.065, -3.97), toned(STEEL, 0.8))

# The pipes that bring the water down from the roof, and the ladder up to it.
for place, u in ((rear, -9.55), (rear, 9.55), (on['right'], -6.9)):
    house.pipe([place(u, 0.1, 0.13), place(u, 9.3, 0.13), place(u, 9.55, 0.02)], 0.06, STEEL, 6)
    house.plaque(place, u - 0.15, 9.42, u + 0.15, 9.75, -0.02, 0.2, STEEL, 0.03)
    for v in (2.2, 7.0):
        house.box((u - 0.085, v, -0.01), (u + 0.085, v + 0.05, 0.2), toned(STEEL, 0.8), place)
for side in (-0.22, 0.22):
    house.beam(rear(-3.85 + side, 2.6, 0.2), rear(-3.85 + side, 10.8, 0.2), 0.045, 0.045, STEEL, up=rear.out)
    for v in (3.0, 6.0, 9.2):
        house.box((-3.85 + side - 0.02, v, -0.02), (-3.85 + side + 0.02, v + 0.05, 0.2), STEEL, rear)
for k in range(13):
    house.beam(rear(-4.07, 2.9 + 0.62 * k, 0.2), rear(-3.63, 2.9 + 0.62 * k, 0.2), 0.03, 0.03, STEEL)
# The meters' cupboard by the back door, a lamp over there, and grilles in the side walls.
house.plaque(rear, -2.6, 0.55, -1.4, 1.9, -0.02, 0.14, '#cfcabd', 0.025)
house.plaque(rear, -2.01, 0.6, -1.99, 1.85, 0.12, 0.146, toned('#cfcabd', 0.6), 0.003)
house.plaque(rear, 4.0, 3.9, 4.3, 4.1, -0.02, 0.22, LAMP, 0.03)
for name, us in (('left', (-6.2, 0.2)), ('right', (0.5,))):
    for u in us:
        house.frame(on[name], u - 0.35, 3.3, u + 0.35, 3.75, 0.05, -0.02, 0.05, STEEL)
        for k in range(3):
            house.bar(on[name](u - 0.31, 3.4 + 0.125 * k, 0.0), on[name](u + 0.31, 3.4 + 0.125 * k, 0.0), on[name].out, 0.085, 0.035, toned(STEEL, 0.8))
# By the way in the letter box and the bell; along the front the plates and the grilles.
a = 5.55 - X
house.plaque(front, a, 1.2, a + 0.24, 1.62, -0.01, 0.13, STEEL, 0.02)
house.plaque(front, a + 0.02, 1.5, a + 0.22, 1.53, 0.1, 0.142, DARK_METAL, 0.005)
for a, v, w, h, tone in ((-5.62, 2.35, 0.42, 0.3, WHITE), (-5.72, 1.3, 0.26, 0.36, TRIM), (0.06, 2.2, 0.2, 0.2, '#6b5134'), (-12.0, 1.7, 0.34, 0.5, STEEL)):
    house.plaque(front, a - X - w / 2, v - h / 2, a - X + w / 2, v + h / 2, -0.01, 0.035, tone, 0.012)
for a in (-5.7, 0.05):
    house.plaque(front, a - X - 0.13, 0.62, a - X + 0.13, 0.86, -0.01, 0.025, STEEL, 0.008)
    for k in range(3):
        house.bar(front(a - X - 0.1, 0.68 + 0.06 * k, 0.02), front(a - X + 0.1, 0.68 + 0.06 * k, 0.02), front.out, 0.03, 0.018, toned(STEEL, 0.7))

# The tower: its walls, a door out on to the roof, the slab on it with a railing round, the siren, and a mast with aerials.
TX, TZ, T, HIGHEST = 5.4, -13.6, 1.65, 15.2
sides = walls(T * 2, T * 2, TX, TZ)
ROWS = (10.6, 11.6, 13.0, 14.5)
for name, half in (('front', T), ('back', T), ('left', T - 0.2), ('right', T - 0.2)):
    holes = [(-0.45, 12.6, 0.45, 14.3, 0.18, RENDER, GLASS)] if name == 'left' else []
    # Its walls stand on the roof, and the ones on the building's own are seen from the ground up there too.
    house.wall(sides[name], -half, half, ROOF - 0.1, HIGHEST, holes, RENDER, 0.2, 0.045, ROWS, (0.0,), (half == T, half == T), cap=False)
house.tall_window(sides['left'], 0.0, 13.45, 0.9, 1.7, RED, TRIM, 0, 0.18)
house.frame(sides['front'], -0.55, ROOF, 0.4, ROOF + 2.0, 0.07, -0.02, 0.05, TRIM)
house.plaque(sides['front'], -0.49, ROOF, 0.34, ROOF + 1.94, -0.02, 0.025, STEEL, 0.02)
house.plaque(Place((TX, HIGHEST, TZ), (1, 0, 0), (0, 0, -1)), -T - 0.13, -T - 0.13, T + 0.13, T + 0.13, -0.02, 0.16, TRIM, 0.03)
R, deck = T - 0.02, HIGHEST + 0.16
corners = [(-R, -R), (R, -R), (R, R), (-R, R)]
for y in (0.52, 1.02):
    for k, (a, b) in enumerate(zip(corners, corners[1:] + corners[:1])):
        lift = deck + y - 0.012 * (k % 2)
        house.pipe([(TX + a[0], lift, TZ + a[1]), (TX + b[0], lift, TZ + b[1])], 0.028, WHITE, 4)
for a, b in corners + [(0, -R), (R, 0), (0, R), (-R, 0)]:
    house.pipe([(TX + a, deck - 0.02, TZ + b), (TX + a, deck + 1.05, TZ + b)], 0.036, WHITE, 4)
sx, sz = TX - 0.55, TZ + 0.45
house.lathe((sx, deck - 0.02, sz), [(0.22, 0.0), (0.22, 0.05), (0.09, 0.08), (0.08, 0.86), (0.24, 0.92, DARK_METAL), (0.3, 1.0), (0.3, 1.12), (0.44, 1.16), (0.72, 1.2, '#b32a1c'), (0.74, 1.24), (0.6, 1.36), (0.3, 1.46), (0.08, 1.5), (0.0, 1.51)], STEEL, 10, 38)
mx, mz = TX + 0.75, TZ - 0.45
house.pipe([(mx, deck - 0.02, mz), (mx, deck + 3.7, mz)], 0.045, STEEL, 8)
for y, half in ((2.25, 0.55), (2.95, 0.4)):
    house.pipe([(mx - half, deck + y, mz), (mx + half, deck + y, mz)], 0.025, STEEL, 5)
for dx in (-0.52, 0.0, 0.52):
    house.plaque(Place((mx + dx, deck + 2.2, mz + 0.06), (1, 0, 0)), -0.08, -0.35, 0.08, 0.5, -0.02, 0.12, '#5b6063', 0.03)
house.slab(Place((mx, deck + 1.35, mz + 0.05), (0.8, 0, 0.6)), [(0.3 * a, 0.3 * b) for a, b in ROUND[::2]], 0.0, 0.09, WHITE, 0.05)
house.pipe([(TX + 1.3, deck - 0.02, TZ + 1.2), (TX + 1.3, deck + 2.9, TZ + 1.2)], 0.018, WHITE, 4)
body = house.node('body')

light_faces(body)
bake_shade([body], reach=1.2, darkest=0.5, floor=False)
streaks = [(sides[name](u, HIGHEST), 0.7, 2.6, 0.16) for name in sides for u in (-0.9, 0.9)]
weather(body, RENDER, [(ROOF, 0.82), (10.6, 0.95), (11.6, 1.0), (HIGHEST, 1.0)], streaks, 0.09, 3.1)
export('landmark', __file__)
