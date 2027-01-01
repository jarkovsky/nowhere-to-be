# The forest's hunting lodge: a tall house of hewn logs, notched over each other at its corners. Its upper storey stands
# out over an arcade of braced posts, with a boarded gallery hung before half of it, which is reached by stairs up the end
# of the house; over it a steep roof of grey shingles, and antlers on the gallery over the door and up in the gable.
#
# Traced from the Jagdhütte Bärnriedlau in the Sengsengebirge, Upper Austria (six photographs on Wikimedia Commons: its
# front square on and from both sides, both its ends with its back, and its corner close to). What was measured from them,
# the gallery's boards being 1.15 m high:
#   the logs      hewn flat and laid dry, seven to a storey, 0.32 m each, their heads 0.25 m past the corners; the heads of
#                 an inner wall's logs come through the front
#   the arcade    1.8 m deep: posts of 0.24 m with a brace to each side under a beam, over which the floor beams run out
#                 to carry the gallery
#   the gallery   1 m deep, boards upright below and open between its posts above, its foot cut up between the beams
#   the roof      49 degrees, its gables of upright boards, that stand out over the log walls, with a hatch in each
#   the back      shingled up to a narrow roof under the upper storey; the stack clad in shingles too, with two pipes
# The real one is seven bays long: here it is five, and the other way round, so that the plain end of logs, where the
# firewood is stacked, faces the road.
#
#   house         all of it
#   far.house     the same walls, gallery and roof in plain shapes
#
# Its origin is on the ground under the middle of the roof, the arcade towards +Z and the stairs at its right.
#
# Blender -b --factory-startup -P models/forestlodge.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import DARK, PANES, House, Place, chance, toned  # noqa: E402

LOGS = ['#8a7863', '#7b6a57', '#96846d', '#84705a', '#8d7057', '#72634f']
LOW_LOGS = ['#74644f', '#695a48', '#7f6e59', '#6f5b48']
CORE, POST, BOARDS = '#2f2721', '#77695a', ['#85735f', '#937f69', '#79674f', '#8f7458', '#9c8a74']
GABLE, UNDER = ['#5d4c3d', '#6a5644', '#54453a'], '#86694b'
SHINGLE, CLAD = ['#8c8d8a', '#838583', '#939490', '#888781', '#7e807f'], ['#a8764d', '#9c6b45', '#b38358', '#8f6747']
FRAME, SHUTTER, STONE = '#a67c52', '#b98a5c', ['#a39e92', '#948f84', '#b0aa9d']
ANTLER, SKULL = '#cdbb98', '#ded2b8'

#: The log walls: half the house's length, the back, the front of each storey, and the heights.
X, BACK, LOW_FRONT, FRONT, OUT = 5.3, -3.4, 0.75, 2.45, 3.5
SOLE, FLOOR, TOP, COURSE = 0.22, 2.72, 4.98, 0.322
#: The gallery's ends, the roof's foot and ridge, and how far the gables stand out.
GALLERY, GX = (0.15, 5.55), 5.62
HALF, EAVE = 3.75, 4.9
RIDGE = EAVE + HALF * 1.14
POSTS = (-5.2, -3.1, -1.0, 1.1, 3.2, 5.25)
upright = (0, 0, 1)
start()
house = House()


def log_wall(a, b, low, count, tones, salt, past=0.27, thick=0.26):
    """Hewn logs on each other from `a` to `b` (x, z), each a little other than the next."""
    (x0, z0), (x1, z1) = a, b
    long = math.hypot(x1 - x0, z1 - z0)
    dx, dz = (x1 - x0) / long, (z1 - z0) / long
    for k in range(count):
        y = low + (k + 0.5) * COURSE
        one, two = (past + 0.1 * (chance(k, salt, e) - 0.5) for e in (1, 2))
        off = 0.035 * (chance(k, salt, 3) - 0.5)
        house.beam((x0 - dx * one + dz * off, y, z0 - dz * one - dx * off), (x1 + dx * two + dz * off, y + 0.03 * (chance(k, salt, 4) - 0.5), z1 + dz * two - dx * off),
                   thick + 0.05 * (chance(k, salt, 5) - 0.5), COURSE - 0.015 - 0.02 * chance(k, salt, 6), toned(tones[int(chance(k, salt, 7) * len(tones))], 0.94 + 0.12 * chance(k, salt, 8)))


# --- The ground floor: a sole of stones, log walls, and the floor of slabs under the arcade.
for s in range(9):
    for z, deep in ((FRONT + 0.1, 0.5),):
        x = -X + 0.1 + (s + 0.5) * (2 * X - 0.2) / 9
        house.box((x - 0.56, -0.75, z - deep / 2), (x + 0.56 + 0.03 * chance(s, z), 0.1 + 0.07 * chance(s, z, 2), z + deep / 2 + 0.06 * chance(s, z, 3)), STONE[int(chance(s, z, 4) * 3)])
house.box((-X - 0.34, -0.75, BACK - 0.34), (X + 0.34, 0.09, FRONT), STONE[1])
house.box((-X + 0.05, 0.05, BACK + 0.05), (X - 0.05, FLOOR - 0.05, LOW_FRONT - 0.05), CORE)
courses = 7
log_wall((-X, LOW_FRONT), (X, LOW_FRONT), 0.12, courses, LOW_LOGS, 11)
log_wall((-X, BACK), (X, BACK), 0.12, courses, LOW_LOGS, 12)
for side, salt in ((-1, 13), (1, 14)):
    log_wall((side * X, BACK), (side * X, LOW_FRONT), 0.12 + COURSE / 2, courses, LOW_LOGS, salt)
    house.box((side * X - 0.13, 0.05, BACK + 0.2), (side * X + 0.13, 0.12 + COURSE / 2, LOW_FRONT - 0.2), STONE[0])

# --- The upper storey, its logs out to the posts, and the heads of an inner wall's.
house.box((-X + 0.05, FLOOR - 0.1, BACK + 0.05), (X - 0.05, TOP + 0.1, FRONT - 0.05), CORE)
log_wall((-X, FRONT), (X, FRONT), FLOOR, courses, LOGS, 21)
log_wall((-X, BACK), (X, BACK), FLOOR, courses, LOGS, 22)
for side, salt in ((-1, 23), (1, 24)):
    log_wall((side * X, BACK), (side * X, FRONT), FLOOR - COURSE / 2, courses, LOGS, salt)
for k in range(courses - 1):
    house.box((-1.72 + 0.02 * chance(k, 31), FLOOR + (k + 0.58) * COURSE, FRONT - 0.1), (-1.48 - 0.02 * chance(k, 32), FLOOR + (k + 1.4) * COURSE, FRONT + 0.3 + 0.07 * chance(k, 33)), toned(LOGS[k % 6], 0.9), soft=True)

# --- The arcade: posts with two braces each under a beam, and the floor beams over it.
house.beam((-X - 0.3, FLOOR - 0.37, FRONT), (X + 0.3, FLOOR - 0.37, FRONT), 0.22, 0.24, POST)
for n, x in enumerate(POSTS):
    house.beam((x, 0.05, FRONT), (x, FLOOR - 0.45, FRONT), 0.22, 0.22, toned(POST, 0.95 + 0.04 * (n % 3)), up=upright, soft=False)
    for s in (-1, 1):
        if abs(x + s * 0.7) < X + 0.2:
            house.beam((x + s * 0.06, 1.62, FRONT + 0.03), (x + s * 0.68, FLOOR - 0.45, FRONT + 0.03), 0.1, 0.13, toned(POST, 1.1))
joists = [-5.05, -4.2, -3.35, -2.5, -1.65, -0.8] + [GALLERY[0] + 0.12 + k * (GALLERY[1] - GALLERY[0] - 0.24) / 7 for k in range(8)]
for n, x in enumerate(joists):
    reach = OUT - 0.02 if x > 0.1 else FRONT + 0.4
    y = FLOOR - 0.15
    house.loft([[(x + w, h, z) for z, h in ((LOW_FRONT, y - 0.11), (reach - 0.25, y - 0.11), (reach, y + 0.02), (reach, y + 0.1), (LOW_FRONT, y + 0.1))] for w in (-0.1, 0.1)], toned(POST, 0.9 + 0.05 * (n % 3)), 60)

# --- The gallery: its floor, boards below, posts and a rail, and its boarded ends up to the roof.
g0, g1 = GALLERY
house.box((g0, FLOOR - 0.05, FRONT), (g1, FLOOR + 0.03, OUT - 0.03), UNDER)
each = (g1 - g0) / 20
for k in range(20):
    x = g0 + (k + 0.5) * each
    # The foot of the boards is cut up between one floor beam and the next.
    near_beam = min(abs(x - j) for j in joists)
    foot = FLOOR - 0.24 + min(0.17, 0.5 * max(0, near_beam - 0.1))
    house.box((x - each / 2 + 0.008, foot, OUT - 0.02), (x + each / 2 - 0.008, FLOOR + 1.12 + 0.02 * chance(k, 41), OUT + 0.02 + 0.006 * (k % 2)), toned(BOARDS[int(chance(k, 42) * 5)], 0.92 + 0.16 * chance(k, 43)))
house.beam((g0 - 0.05, FLOOR + 1.16, OUT + 0.01), (g1 + 0.05, FLOOR + 1.16, OUT + 0.01), 0.15, 0.08, POST)
house.beam((g0 - 0.05, TOP - 0.1, OUT - 0.02), (g1 + 0.05, TOP - 0.1, OUT - 0.02), 0.14, 0.17, POST)
for j in joists[6:]:
    house.beam((j, FLOOR - 0.1, OUT + 0.035), (j, TOP - 0.1, OUT + 0.035), 0.1, 0.09, POST, up=upright)
for x, tall in ((g0, True), (g1, False)):
    for k in range(4):
        z = FRONT + 0.14 + (k + 0.5) * (OUT - FRONT - 0.14) / 4
        # The end by the stairs is open over the landing.
        house.box((x - 0.02, FLOOR - 0.1, z - 0.11), (x + 0.02, TOP if tall or k > 2 else FLOOR - 0.02, z + 0.11), toned(BOARDS[(k * 2 + tall) % 5], 0.95), soft=True)

# --- The stairs up the right end to the gallery.
SX, (z0, y0), (z1, y1) = (5.72, 6.62), (-2.0, 0.0), (2.5, FLOOR)
for k in range(12):
    t = (k + 0.9) / 12
    z, y = z0 + (z1 - z0) * t, y0 + (y1 - y0) * t
    house.box((SX[0] + 0.03, y - 0.03, z - 0.17), (SX[1] - 0.03, y + 0.02, z + 0.17), toned(UNDER, 0.9 + 0.1 * (k % 2)), soft=True)
for x in SX:
    house.beam((x, y0 - 0.1, z0 - 0.15), (x, y1 - 0.1, z1 + 0.05), 0.06, 0.28, POST)
for k in range(12):
    t0, t1 = (k + 0.03) / 12, (k + 0.97) / 12
    at = lambda t, up: (y0 + (y1 - y0) * t + up, z0 + (z1 - z0) * t)
    (ya, za), (yb, zb) = at(t0, 0), at(t1, 0)
    house.loft([[(x, ya + 0.05, za), (x, yb + 0.05, zb), (x, yb + 1.0, zb), (x, ya + 1.0, za)] for x in (SX[1] + 0.03, SX[1] + 0.06)], toned(BOARDS[(k * 3) % 5], 1.0), 180)
house.beam((SX[1] + 0.045, y0 + 1.03, z0 - 0.05), (SX[1] + 0.045, y1 + 1.03, z1 + 0.05), 0.11, 0.08, POST)
house.beam((SX[1] + 0.03, -0.3, z0 - 0.05), (SX[1] + 0.03, 1.1, z0 - 0.05), 0.13, 0.13, POST, up=upright)
house.box((g1 - 0.05, FLOOR - 0.06, FRONT + 0.05), (SX[1] + 0.06, FLOOR + 0.02, OUT - 0.06), UNDER)
for z in (OUT - 0.12,):
    house.beam((SX[1], 0.0, z), (SX[1], FLOOR + 1.05, z), 0.16, 0.16, POST, up=upright)
for k in range(5):
    x = g1 + (k + 0.5) * (SX[1] - g1 + 0.06) / 5
    house.box((x - 0.1, FLOOR - 0.12, OUT - 0.05), (x + 0.1, FLOOR + 1.1, OUT - 0.02), BOARDS[(k * 2 + 1) % 5], soft=True)
for k in range(4):
    z = FRONT + 0.25 + k * 0.25
    house.box((SX[1] + 0.04, FLOOR - 0.12, z - 0.11), (SX[1] + 0.07, FLOOR + 1.08, z + 0.11), BOARDS[(k * 2) % 5], soft=True)

# --- The roof space and its boarded gables, and the roof of shingles over them.
slope = (RIDGE - EAVE) / HALF
house.loft([[(x, y, z) for z, y in ((-HALF + 0.06, TOP), (HALF - 0.06, TOP), (0, RIDGE - 0.05))] for x in (-GX, GX)], [UNDER, GABLE[0], GABLE[0]], ends=GABLE[0])
gables = {-1: Place((-GX, 0, 0), (0, 0, 1)), 1: Place((GX, 0, 0), (0, 0, -1))}
for side, place in gables.items():
    count = 16
    for k in range(count):
        u = -HALF + 0.1 + (k + 0.5) * (2 * HALF - 0.2) / count
        half = (HALF - 0.1) / count - 0.008
        peak = lambda a: max(TOP, RIDGE - 0.06 - abs(a) * slope)
        foot = TOP - 0.12 - 0.03 * (k % 2)
        house.plate(place, [(u - half, foot), (u + half, foot), (u + half, peak(u + half)), (u - half, peak(u - half))], 0.0, 0.03 + 0.012 * (k % 2), toned(GABLE[int(chance(k, side, 51) * 3)], 0.95 + 0.3 * chance(k, side, 52)))
    house.box((-0.3, 6.35, 0.03), (0.3, 7.25, 0.075), toned(POST, 1.05), place)
roof = house.gable_roof(2 * HALF, 2 * GX, EAVE, RIDGE, SHINGLE, 16, over=0.45, ends=0.4, axis='x', pieces=6, thick=0.1, step=0.035, under=UNDER, edge='#9a7350', salt=7)
house.ridge_cap(roof, '#6e706e', wide=0.2, thick=0.05)
house.barge(roof, '#a37a52', high=0.2, thick=0.04, up=-0.02)

# --- The stack, clad in shingles, with its two pipes.
SMOKE = (-2.5, RIDGE + 1.55, -1.25)
x, _, z = SMOKE
for k in range(6):
    low, high = RIDGE - 2.0 + k * 0.5, RIDGE - 1.5 + k * 0.5 + 0.03
    a, b = 0.46, 0.43
    house.loft([[(x - w, y, z - w), (x + w, y, z - w), (x + w, y, z + w), (x - w, y, z + w)] for y, w in ((low, a), (high, b))], toned('#9a8571', 0.92 + 0.05 * (k % 3)))
house.box((x - 0.5, RIDGE + 1.0, z - 0.5), (x + 0.5, RIDGE + 1.08, z + 0.5), '#6f6a62')
for s in (-0.2, 0.2):
    house.pipe([(x + s, RIDGE + 1.0, z), (x + s, SMOKE[1], z)], 0.1, '#8f9391', 7)

# --- The back: shingled up to a narrow roof.
def shingled(place, half, low, high, rows, pieces, salt):
    for k in range(rows):
        y0, y1 = low + (high - low) * k / rows, low + (high - low) * (k + 1) / rows
        for p in range(pieces):
            a, b = (-half + 2 * half * (p + q) / pieces for q in (0.004 + 0.003 * (k % 2), 0.996 - 0.003 * (k % 2)))
            house.loft([[place(u, v, d) for v, d in ((y0, -0.01 * (k % 2)), (y0, 0.07), (y1 + 0.03, 0.035), (y1 + 0.03, -0.01 * (k % 2)))] for u in (a, b)], toned(CLAD[int(chance(k, p, salt) * 4)], 0.94 + 0.1 * chance(k, p, salt, 2)))


back = Place((0, 0, BACK - 0.14), (-1, 0, 0))
shingled(back, X - 0.15, 0.15, 2.2, 6, 5, 61)
for x in (-4.9, -2.45, 0.0, 2.45, 4.9):
    house.beam((x, -0.5, BACK - 0.3), (x, 2.45, BACK - 0.3), 0.18, 0.18, POST, up=upright)
house.slope((-X - 0.1, 2.72, BACK - 0.1), (1, 0, 0), (0, -0.28, -0.5), 2 * X + 0.2, 0.62, CLAD, 2, pieces=7, thick=0.06, under=UNDER, salt=9)

# --- Windows: a frame of new wood nailed onto the logs, and one shutter folded back.
def light(place, u, v, glass, shutter=0, wide=0.62, high=0.84, out=0.24):
    w, h = wide / 2, high / 2
    for s in (-1, 1):
        house.box((u + s * (w + 0.05) - 0.05, v - h - 0.1, 0.0), (u + s * (w + 0.05) + 0.05, v + h + 0.1, out), FRAME, place, soft=True)
        house.box((u - w - 0.02, v + s * (h + 0.05) - 0.05, 0.0), (u + w + 0.02, v + s * (h + 0.05) + 0.05, out - 0.012), FRAME, place, soft=True)
    house.box((u - w - 0.02, v - h - 0.02, 0.01), (u + w + 0.02, v + h + 0.02, out - 0.05), glass, place)
    house.box((u - 0.025, v - h, 0.02), (u + 0.025, v + h, out - 0.02), FRAME, place, soft=True)
    house.box((u - w, v + 0.08, 0.02), (u + w, v + 0.12, out - 0.025), FRAME, place, soft=True)
    if shutter:
        a, b = sorted((u + shutter * (w + 0.12), u + shutter * (w + 0.12 + wide * 0.8)))
        house.box((a, v - h - 0.02, out - 0.03), (b, v + h + 0.02, out + 0.01), SHUTTER, place)


front, lower = Place((0, 0, FRONT), (1, 0, 0)), Place((0, 0, LOW_FRONT), (1, 0, 0))
left, right, rear = Place((-X, 0, 0), (0, 0, 1)), Place((X, 0, 0), (0, 0, -1)), Place((0, 0, BACK), (-1, 0, 0))
light(front, -3.55, 3.85, PANES[0], 1)
light(front, -0.55, 3.85, PANES[2], -1)
light(left, 0.55, 3.85, PANES[1], -1)
light(left, -2.0, 3.85, DARK, 0, 0.5, 0.6)
light(rear, -2.6, 3.85, DARK, 1)
light(rear, 1.6, 3.85, PANES[3], -1)
light(right, 1.6, 3.85, PANES[1], 0, 0.5, 0.6)
light(lower, -3.9, 1.45, PANES[2], 0, 0.6, 0.6)
light(lower, -0.1, 1.45, PANES[0], 0, 0.6, 0.6)
# The door, in the bay under the antlers, and the door onto the gallery over it.
for place, u, low, high in ((lower, 2.15, 0.1, 2.0), (front, 3.9, FLOOR, FLOOR + 1.9)):
    for s in (-1, 1):
        house.box((u + s * 0.52 - 0.07, low, 0.0), (u + s * 0.52 + 0.07, high + 0.1, 0.19), FRAME, place, soft=True)
    house.box((u - 0.6, high, 0.0), (u + 0.6, high + 0.14, 0.2), FRAME, place, soft=True)
    for k in range(4):
        house.box((u - 0.47 + k * 0.235, low, 0.02), (u - 0.245 + k * 0.235, high, 0.172), toned('#6b4e36', 0.95 + 0.08 * (k % 2)), place, soft=True)
    house.box((u + 0.33, low + 0.95, 0.15), (u + 0.38, low + 1.1, 0.21), '#2f2c29', place, soft=True)
house.lamp(lower.moved(d=0.13), 1.3, 1.85)


def antlers(place, u, v, size):
    """A pair of antlers on a skull and a shield."""
    at = lambda a, b, d: place(u + a * size, v + b * size, d * size if d > 0.05 else d)
    house.loft([[at(a, b, d) for a, b in ((0, -0.3), (0.16, -0.1), (0.17, 0.2), (0, 0.3), (-0.17, 0.2), (-0.16, -0.1))] for d in (0.0, 0.07)], '#6a4a32')
    house.loft([[at(a, b, d) for a, b in ((-0.05, -0.16), (0.05, -0.16), (0.085, 0.12), (-0.085, 0.12))] for d in (0.055, 0.17)], SKULL, 60)
    for s in (-1, 1):
        beam = [(0.05, 0.1, 0.13), (0.22, 0.17, 0.24), (0.44, 0.33, 0.33), (0.57, 0.58, 0.3), (0.55, 0.88, 0.22)]
        house.pipe([at(s * a, b, d) for a, b, d in beam], 0.03 * size, ANTLER, 5)
        for a, b in (((0.14, 0.14, 0.2), (0.17, 0.36, 0.38)), ((0.36, 0.27, 0.3), (0.38, 0.55, 0.42)), ((0.56, 0.54, 0.3), (0.78, 0.74, 0.34)), ((0.56, 0.74, 0.26), (0.38, 0.95, 0.3))):
            house.loft([[at(s * (p + dp), q + dq, d) for dp, dq in ((-r, -r), (r, -r), (0, r))] for (p, q, d), r in ((a, 0.028), (b, 0.007))], ANTLER, 120)


antlers(Place((2.15, 0, OUT + 0.03), (1, 0, 0)), 0.0, FLOOR + 0.5, 1.0)
antlers(gables[-1].moved(d=0.045), 0.0, 5.75, 0.9)
body = house.node('house')

# --- From far off.
simple = House()
simple.box((-X - 0.34, -0.75, BACK - 0.34), (X + 0.34, 0.12, FRONT + 0.3), STONE[1])
simple.box((-X - 0.15, 0.1, BACK - 0.15), (X + 0.15, FLOOR - 0.1, LOW_FRONT + 0.13), LOW_LOGS[0])
simple.box((-X - 0.13, FLOOR - 0.15, BACK - 0.13), (X + 0.13, TOP, FRONT + 0.13), LOGS[1])
simple.box((-X + 0.15, 0.15, BACK - 0.2), (X - 0.15, 2.2, BACK), CLAD[1])
simple.loft([[(x, y, z) for z, y in ((BACK, 2.3), (BACK - 0.63, 2.37), (BACK - 0.6, 2.47), (BACK, 2.8))] for x in (-X - 0.1, X + 0.1)], CLAD[0])
for n, x in enumerate(POSTS):
    simple.box((x - 0.12, 0.1, FRONT - 0.12), (x + 0.12, FLOOR, FRONT + 0.12), POST)
simple.box((-X - 0.3, FLOOR - 0.5, FRONT - 0.1), (X + 0.3, FLOOR - 0.05, FRONT + 0.2), POST)
simple.box((g0, FLOOR - 0.15, FRONT), (g1, FLOOR + 1.2, OUT + 0.04), BOARDS[0])
simple.box((g0 - 0.05, FLOOR + 1.1, FRONT), (g0 + 0.02, TOP, OUT + 0.07), BOARDS[2])
for x in (g0 + 0.06, (g0 + g1) / 2, g1 - 0.06):
    simple.box((x - 0.08, FLOOR + 1.1, OUT - 0.08), (x + 0.08, TOP, OUT + 0.06), POST)
simple.box((g1, FLOOR - 0.12, FRONT), (SX[1] + 0.07, FLOOR + 1.1, OUT - 0.02), BOARDS[1])
for x in (SX[0] + 0.05, SX[1] - 0.1):
    simple.loft([[(x + w, 0.0, z0), (x + w, y1 - 0.24, z1), (x + w, y1 + 0.04, z1), (x + w, 0.25, z0)] for w in (-0.05, 0.05)], UNDER)
simple.loft([[(x, y0 - 0.1, z0 - 0.1), (x, y1 - 0.1, z1), (x, y1 + 1.05, z1), (x, y0 + 1.05, z0 - 0.1)] for x in (SX[1] + 0.02, SX[1] + 0.07)], BOARDS[1])
simple.box((SX[1] - 0.08, 0, OUT - 0.2), (SX[1] + 0.08, FLOOR, OUT - 0.04), POST)
simple.loft([[(x, y, z) for z, y in ((-HALF, TOP - 0.1), (HALF, TOP - 0.1), (0, RIDGE))] for x in (-GX - 0.04, GX + 0.04)], GABLE[1])
down, lip = HALF + 0.3, 0.19
for s in (-1, 1):
    simple.loft([[(x, y, s * z) for z, y in ((0, RIDGE), (down, RIDGE - down * slope), (down, RIDGE - down * slope + lip), (0, RIDGE + lip + 0.02))] for x in (-GX - 0.43, GX + 0.43)], SHINGLE[1])
x, _, z = SMOKE
simple.box((x - 0.46, RIDGE - 2, z - 0.46), (x + 0.46, RIDGE + 1.08, z + 0.46), '#9a8571')
simple.box((x - 0.28, RIDGE + 1.0, z - 0.09), (x + 0.28, SMOKE[1], z + 0.09), '#8f9391')
for place, u, side in ((front, -3.55, 1), (front, -0.55, -1), (left, 0.55, -1), (rear, -2.6, 1), (rear, 1.6, -1)):
    a, b = sorted((u + side * 0.43, u + side * 0.93))
    simple.box((a, 3.41, 0.05), (b, 4.29, 0.24), SHUTTER, place)
for place in gables.values():
    simple.box((-0.3, 6.35, 0.0), (0.3, 7.25, 0.09), POST, place)
far = far_node(simple, 'far.house')
seen_as([far], [body])
export('landmark', __file__)
