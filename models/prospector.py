# The cabin on the flat: one room of split juniper logs notched over each other at the corners, their ends left as
# they were, under a low roof of poles, brush and red earth that grass has come up in. A door stands open in its
# gable, a window looks out of its side, a chimney of the land's own stone climbs its far end, and a lean-to of
# posts and brush gives it the only shade for a mile. Beside it a bit of rail fence and a washtub. Traced from
# photographs of the ones that still stand in such country. Its door faces along Z.
#
#   cabin   all of it
#   glow    the window's pane, for a light at night
#   far     what stands in for it from afar
#
# Blender -b --factory-startup -P models/prospector.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.wayside import rock  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

LOGS = ('#a98560', '#b5936d', '#96734f', '#a27b57')
END, POST, DARK, MUD = '#c4a47c', '#6d543d', '#2a2019', '#a5785a'
EARTH, STONE, RED, GRASS, BRUSH = '#a27f62', '#b58a68', '#a0705a', '#c4ae78', '#94805e'
PANE = '#7d8f8f'
W, D, EAVE, RIDGE = 2.3, 2.9, 1.98, 2.72
COURSES = 8
THICK = EAVE / COURSES

start()
house = House()


def log(a, b, r, salt, tone=None, sides=6):
    """A log from `a` to `b`: six-sided, a little thicker at its butt, never quite straight, paler where it is cut."""
    a, b = Vector(a), Vector(b)
    if salt % 2:
        a, b = b, a
    way = (b - a).normalized()
    side = way.cross(Vector((0, 1, 0))).normalized()
    up = side.cross(way)
    rings = []
    for t, grow in ((0, 1.07), (0.5, 1.0), (1, 0.92)) if (b - a).length > 9 else ((0, 1.05), (1, 0.95)):
        at = a.lerp(b, t) + (side * (chance(salt, 1.1) - 0.5) + up * (chance(salt, 2.2) - 0.5) * 0.5) * (0.05 if t == 0.5 else 0)
        turn = chance(salt, 3.3) * 0.6
        rings.append([at + (side * math.cos(turn + 2 * math.pi * k / sides) + up * math.sin(turn + 2 * math.pi * k / sides)) * r * grow for k in range(sides)])
    house.loft(rings, tone or LOGS[int(chance(salt, 7.7) * 4)], 62, END)


# --- The walls: logs over each other, those of the sides half a log lower than those of the ends -----------
DOOR = (-0.25, 0.75, 1.72)           # from, to and how high, in the front
WINDOW = (-0.45, 0.45, 0.86, 1.52)   # from and to along the right side, and its foot and head
STICK = 0.34
salt = 0
for k in range(COURSES):
    for sz in (1, -1):
        y = THICK * (k + 0.5)
        reach = W + STICK * (0.55 + 0.7 * chance(k, sz, 4.0))
        salt += 1
        if sz > 0 and y < DOOR[2]:
            log((-reach, y, D), (DOOR[0], y, D), THICK * 0.56, salt)
            salt += 1
            log((DOOR[1], y, D), (reach, y, D), THICK * 0.56, salt)
        else:
            log((-reach, y, sz * D), (reach, y, sz * D), THICK * 0.56, salt)
    for sx in (1, -1):
        y = THICK * k + 0.02
        reach = D + STICK * (0.55 + 0.7 * chance(k, sx, 9.0))
        salt += 1
        if sx > 0 and WINDOW[2] < y < WINDOW[3]:
            log((W, y, -reach), (W, y, WINDOW[0]), THICK * 0.56, salt)
            salt += 1
            log((W, y, WINDOW[1]), (W, y, reach), THICK * 0.56, salt)
        else:
            log((sx * W, y, -reach), (sx * W, y, reach), THICK * 0.56, salt)
# The gables, each log shorter than the one under it.
for sz in (1, -1):
    for k in range(3):
        y = EAVE + THICK * (k + 0.5)
        reach = W * (1 - (y - EAVE) / (RIDGE - EAVE)) + 0.12
        salt += 1
        if reach > 0.3:
            log((-reach, y, sz * D), (reach, y, sz * D), THICK * 0.56, salt)
# The mud between the logs, and the dark of the room.
house.box((-W + 0.06, 0, -D + 0.06), (W - 0.06, EAVE, D - 0.06), MUD)
house.box((DOOR[0] - 0.02, 0.06, D - 0.12), (DOOR[1] + 0.02, DOOR[2] + 0.02, D - 0.045), DARK)
house.box((W - 0.12, WINDOW[2], WINDOW[0]), (W - 0.045, WINDOW[3], WINDOW[1]), DARK)
# The frames of the door and of the window, and the door itself, open against the wall.
for x in (DOOR[0] - 0.02, DOOR[1] + 0.02):
    house.box((x - 0.07, 0, D - 0.16), (x + 0.07, DOOR[2] + 0.05, D + 0.17), POST)
house.box((DOOR[0] - 0.2, DOOR[2] + 0.02, D - 0.16), (DOOR[1] + 0.2, DOOR[2] + 0.17, D + 0.19), POST)
for z in (WINDOW[0], WINDOW[1]):
    house.box((W - 0.16, WINDOW[2] - 0.05, z - 0.055), (W + 0.17, WINDOW[3] + 0.05, z + 0.055), POST)
for y in (WINDOW[2] - 0.05, WINDOW[3] + 0.05):
    house.box((W - 0.16, y - 0.05, WINDOW[0] - 0.12), (W + 0.19, y + 0.05, WINDOW[1] + 0.12), POST)
house.bar((W - 0.02, WINDOW[2], 0), (W - 0.02, WINDOW[3], 0), (1, 0, 0), 0.05, 0.04, POST)
hinge, swing = Vector((DOOR[1] + 0.05, 0, D + 0.2)), Vector((math.cos(0.5), 0, math.sin(0.5)))
across = Vector((-swing.z, 0, swing.x))
for k in range(4):
    a, b = hinge + swing * (0.02 + 0.235 * k), hinge + swing * (0.24 + 0.235 * k)
    house.loft([[p + Vector((0, y, 0)) + across * t for p, t in ((a, 0), (b, 0), (b, 0.045), (a, 0.045))] for y in (0.05 + 0.03 * chance(k, 3), 1.66 - 0.05 * chance(k, 8))], toned(LOGS[k % 2], 0.9))
for y in (0.35, 1.35):
    house.beam(hinge + Vector((0, y, 0)) + across * 0.07, hinge + swing * 0.94 + Vector((0, y, 0)) + across * 0.07, 0.04, 0.13, POST)
house.box((DOOR[0] - 0.1, -0.1, D + 0.12), (DOOR[1] + 0.15, 0.07, D + 0.72), STONE, bevel=0.03)

# --- The roof: poles down each slope, brush, then earth ----------------------------------------------------
OVER, ENDS = 0.5, 0.62
fall = (RIDGE - EAVE) / W
for sz in (-1, 0, 1):
    log((0, RIDGE - 0.02, -D - ENDS - 0.15) if sz == 0 else (sz * W * 0.55, RIDGE - 0.02 - W * 0.55 * fall, -D - ENDS - 0.1),
        (0, RIDGE - 0.02, D + ENDS + 0.22) if sz == 0 else (sz * W * 0.55, RIDGE - 0.02 - W * 0.55 * fall, D + ENDS + 0.1 + 0.1 * sz), 0.115, 40 + sz)
for side in (-1, 1):
    slope = lambda s, lift: Vector((side * s, RIDGE + 0.1 - s * fall + lift, 0))
    count = 7
    for k in range(count):
        z = -D - ENDS + (2 * (D + ENDS)) * (k + 0.5) / count
        far_end = W + OVER + 0.16 * chance(k, side, 5.0)
        a, b = slope(W * 0.75, 0.0), slope(far_end, 0.0)
        house.beam(a + Vector((0, 0, z)), b + Vector((0, 0, z + 0.05 * (chance(k, side) - 0.5))), 0.12, 0.1, LOGS[(k * 7) % 4])
    # Brush under the earth, then the earth, heaped unevenly, its edge crumbled.
    for low, high, tone, reach, end in ((0.04, 0.13, BRUSH, W + OVER - 0.06, D + ENDS - 0.03), (0.12, 0.27, EARTH, W + OVER - 0.16, D + ENDS - 0.12)):
        steps, runs = 5, (0.0, 0.5, 1.0)
        rows = []
        for i in range(steps + 1):
            z = -end + 2 * end * i / steps
            row = []
            for t in runs:
                s = t * (reach - 0.14 * chance(i, side, low * 50)) if t else 0
                lump = (0.1 * (chance(i, t * 3, side) - 0.4) if tone == EARTH else 0) * (1 if 0 < i < steps else 0.4) if t else 0
                row.append(slope(s, high + lump - (0.05 if t == 1 else 0)) + Vector((0, 0, z)))
            row.append(slope(reach - 0.12, low) + Vector((0, 0, z)))
            row.append(slope(0, low) + Vector((0, 0, z)))
            rows.append(row)
        house.loft(rows, [toned(tone, 1.06), toned(tone, 0.92), toned(tone, 0.8), tone, tone] if tone == EARTH else tone, 50)
# Tufts of dry grass that came up on it.
for k in range(8):
    side = -1 if k % 2 else 1
    s, z = 0.3 + chance(k, 1) * (W - 0.1), (chance(k, 2) - 0.5) * 2 * (D + 0.3)
    at = Vector((side * s, RIDGE + 0.32 - s * fall, z))
    for j in range(1):
        lean = Vector((chance(k, j, 5) - 0.5, 0, chance(k, j, 6) - 0.5)) * 0.3
        across = Vector((-lean.z, 0, lean.x)).normalized() * 0.07
        house.solid([([at - across, at + across, at + lean + Vector((0, 0.26 + 0.12 * chance(k, j), 0))], GRASS),
                     ([at + across, at + lean * -0.35, at + lean + Vector((0, 0.26 + 0.12 * chance(k, j), 0))], GRASS),
                     ([at + lean * -0.35, at - across, at + lean + Vector((0, 0.26 + 0.12 * chance(k, j), 0))], GRASS),
                     ([at + across, at - across, at + lean * -0.35], GRASS)], 180)

# --- The chimney, of flat stones ------------------------------------------------------------------------------
y = -0.2
for k in range(8):
    high = 0.38 + 0.1 * chance(k, 1.0)
    wide = (0.72 if y < 1.3 else 0.46) + 0.07 * chance(k, 2.0)
    deep = (0.5 if y < 1.3 else 0.36) + 0.05 * chance(k, 3.0)
    x = 0.3 + 0.06 * (chance(k, 4.0) - 0.5)
    house.box((x - wide, y, -D - 0.3 - deep), (x + wide, y + high + 0.02, -D - 0.02 - 0.015 * (k % 2)), (STONE, RED, '#c7986f')[k % 3])
    y += high
house.box((0.1, y - 0.1, -D - 0.55), (0.5, y + 0.035, -D - 0.22), DARK)

# --- The lean-to on its left -------------------------------------------------------------------------------------
LX = -W - 2.5
for z in (-1.5, 0.35, 2.2):
    log((LX + 0.1 * chance(z, 3), -0.3, z), (LX, 1.86, z), 0.085, int(50 + z * 3), sides=5)
log((LX, 1.94, -1.95), (LX, 1.9, 2.65), 0.085, 60)
for k in range(5):
    z = -1.75 + k * 1.02
    log((LX - 0.35, 1.98, z), (-W + 0.05, 2.1, z + 0.1), 0.06, 61 + k, sides=5)
rows = []
for i in range(8):
    z = -2.0 + 4.7 * i / 7
    edge = LX - 0.55 - 0.3 * chance(i, 6.0)
    heap = 0.1 * chance(i, 7.0)
    rows.append([Vector((edge, 2.02, z)), Vector((edge + 0.4, 2.2 + heap, z)), Vector((-W - 0.8, 2.3 + heap, z)), Vector((-W + 0.25, 2.18, z)), Vector((-W + 0.1, 2.12, z))])
house.loft(rows, BRUSH, 60)

# --- About it: a rail fence, a washtub, a bench, a round of wood, stones -----------------------------------------
posts = [(3.6, 3.9), (5.3, 4.5), (7.1, 4.3), (8.6, 5.0)]
for k, (x, z) in enumerate(posts):
    log((x, -0.3, z), (x + 0.05, 1.15 + 0.12 * chance(k, 1), z + 0.03), 0.085, 70 + k, sides=5)
for k, ((ax, az), (bx, bz)) in enumerate(zip(posts, posts[1:])):
    for y in (0.45, 0.9):
        drop = 0.42 if (k, y) == (2, 0.9) else 0
        log((ax - 0.2, y, az + 0.1), (bx + 0.2, y + 0.05 - drop, bz + 0.1), 0.055, 80 + k * 2 + int(y * 2), sides=5)
house.lathe((-1.45, 0.42, D + 0.62), [(0.3, 0.0), (0.37, 0.27, '#8f918b'), (0.39, 0.29), (0.35, 0.28), (0.29, 0.06, '#5d5b55')], '#9a9c96', 12)
house.box((-2.05, 0.34, D + 0.42), (-0.85, 0.42, D + 0.82), LOGS[1])
for x in (-1.9, -1.0):
    log((x - 0.02, -0.1, D + 0.62), (x, 0.37, D + 0.62), 0.09, 90 + int(x * -3), sides=5)
for k in range(3):
    log((3.05 + 0.02 * k, 0.12 + 0.17 * (k // 2) * 1.05, -1.6 + 0.24 * (k % 2) + 0.12 * (k // 2)), (3.95, 0.12 + 0.17 * (k // 2) * 1.05, -1.6 + 0.24 * (k % 2) + 0.12 * (k // 2)), 0.11, 95 + k, sides=5)
for k, (x, z, size) in enumerate(((-2.9, 3.4, 0.24), (2.9, -3.4, 0.34))):
    rock(house, (x, 0, z), (size, size * 0.7, size), (STONE, RED)[k % 2], salt=k + 3)
cabin = house.node('cabin')

house.box((W - 0.05, WINDOW[2] + 0.02, WINDOW[0] + 0.03), (W - 0.035, WINDOW[3] - 0.02, WINDOW[1] - 0.03), PANE)
glow = house.node('glow', origin=(W - 0.04, (WINDOW[2] + WINDOW[3]) / 2, 0))

# --- From afar -----------------------------------------------------------------------------------------------------
house.loft([[Vector((x, y, z)) for x, y in ((-W - 0.1, -0.2), (W + 0.1, -0.2), (W + 0.1, EAVE), (0, RIDGE), (-W - 0.1, EAVE))] for z in (-D - 0.1, D + 0.1)], LOGS[0])
top = [(-W - OVER, EAVE - 0.1), (0, RIDGE + 0.05), (W + OVER, EAVE - 0.1), (W + OVER, EAVE + 0.1), (0, RIDGE + 0.36), (-W - OVER, EAVE + 0.1)]
house.loft([[Vector((x, y, z)) for x, y in top] for z in (-D - ENDS, D + ENDS)], EARTH)
house.box((DOOR[0], 0, D), (DOOR[1], DOOR[2], D + 0.13), DARK)
house.box((W, WINDOW[2], WINDOW[0]), (W + 0.13, WINDOW[3], WINDOW[1]), DARK)
house.box((-0.35, -0.2, -D - 0.8), (0.95, 3.2, -D - 0.1), STONE)
house.box((LX - 0.6, 2.0, -2), (-W + 0.1, 2.3, 2.7), BRUSH)
for z in (-1.5, 2.2):
    house.box((LX - 0.09, -0.3, z - 0.09), (LX + 0.09, 2.05, z + 0.09), POST)
far = house.node('far')

bake_shade([cabin], reach=1.1, darkest=0.45)
bake_shade([far], reach=1.1, darkest=0.55)
export('prop', __file__)
