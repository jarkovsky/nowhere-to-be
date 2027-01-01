# A sandcastle as children and a father build one in an afternoon: a keep in two steps with turrets on it, buttresses
# at its corners and a turret of its own on one side, a moat with the sand from it thrown up in a bank, four towers
# turned out of a bucket, and the bucket and the spade left beside it.
#
# Traced from "Castelo de areia - panoramio.jpg" on Wikimedia Commons, with the head of the one lying behind it as the
# measure. Taken from it:
#   - the keep, 0.95 m high, leaning in from a foot 1.3 m broad to a top of 0.5 m, in two steps of nearly the same height
#   - four turrets with pointed caps on its top, in pairs, and a lower one on the right-hand step
#   - the front marked in courses, with a row of round scallops at the head of each panel
#   - buttresses that run out to both sides into the sand
#   - the lollipop stuck in between the turrets: here it is a paper flag
#
#   castle   all of it; far is the same from far off
# Its front looks along +Z, Y up; the sand is at 0 (see kit/house).
#
# Blender -b --factory-startup -P models/sandcastle.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

SAND, DAMP, DRY, WOOD, RED, BLUE = '#c7ad78', '#a98f60', '#d8c08c', '#b08a58', '#d2492f', '#3d7fb0'

start()
castle = House()


def block(house, x, z, low, high, foot, top, courses, tone, salt=0):
    """A heap patted square that leans in, with a scored line between each two of its courses."""
    rings, tones = [], []
    for k in range(courses):
        for t, by in ((k / courses, 0.0), ((k + 0.84) / courses, 0.0), ((k + 0.92) / courses, 0.014)):
            a = foot[0] + (top[0] - foot[0]) * t - by
            b = foot[1] + (top[1] - foot[1]) * t - by
            y = low + (high - low) * t
            c = min(a, b) * 0.18
            jog = 0.012 * (chance(k, salt) - 0.5)
            rings.append([Vector((x + u + jog, y, z + v)) for u, v in ((-a, -b + c), (-a + c, -b), (a - c, -b), (a, -b + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c))])
    a, b, c = top[0], top[1], min(top) * 0.18
    rings.append([Vector((x + u, high, z + v)) for u, v in ((-a, -b + c), (-a + c, -b), (a - c, -b), (a, -b + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c))])
    house.loft(rings, tone, 40, ends=DRY)


def turret(house, x, z, low, high, radius, cap, sides=7, tone=SAND):
    house.lathe((x, low, z), [(radius * 1.12, 0), (radius, high - low), (radius * 1.22, high - low + 0.008, DAMP), (radius * 1.16, high - low + 0.03), (radius * 0.55, high - low + cap * 0.55), (0, high - low + cap)], tone, sides=sides, crease=45, phase=0.2)


def scallops(house, x0, x1, y, z, lean, count):
    """A row of round marks standing a finger's breadth out of the front, each like a small shell."""
    each = (x1 - x0) / count
    for k in range(count):
        x = x0 + each * (k + 0.5)
        r = each * 0.46
        ring = [(x + math.cos(math.pi * i / 4) * r, y + math.sin(math.pi * i / 4) * r * 0.9) for i in range(5)]
        house.loft([[Vector((u, v, z - 0.03 - (v - y) * lean)) for u, v in ring], [Vector((u, v, z + 0.012 - (v - y) * lean)) for u, v in ring]], toned(DRY, 0.97))


# The bank round it, the moat, and the sand the keep stands on.
count = 16
for ring, (r0, r1, high) in enumerate(((0.9, 1.15, 0.085),)):
    rows = []
    for k in range(count):
        a = 2 * math.pi * k / count
        wave = 1 + 0.07 * (chance(k, 3.1) - 0.5)
        h = high * (0.7 + 0.6 * chance(k, 1.7))
        d = Vector((math.sin(a), 0, math.cos(a) * 0.92))
        rows.append([d * (r0 * wave) - Vector((0, 0.1, 0)), d * (r0 * wave + 0.05) + Vector((0, h * 0.8, 0)), d * ((r0 + r1) / 2 * wave) + Vector((0, h, 0)), d * (r1 * wave + 0.03) - Vector((0, 0.1, 0))])
    faces = []
    for one, two in zip(rows, rows[1:] + rows[:1]):
        for i in range(4):
            j = (i + 1) % 4
            faces.append(([one[i], one[j], two[j], two[i]], DAMP if i == 0 else toned(SAND, 1.04)))
    castle.solid(faces, 70)
# The keep in its two steps, the buttresses, and the turrets.
block(castle, 0, 0, -0.1, 0.44, (0.6, 0.44), (0.43, 0.3), 4, SAND, 1)
block(castle, -0.03, -0.03, 0.42, 0.8, (0.33, 0.23), (0.235, 0.16), 3, SAND, 2)
for sx in (-1, 1):
    for sz in (-1, 1):
        block(castle, sx * 0.53, sz * 0.36, -0.1, 0.34, (0.17, 0.15), (0.075, 0.07), 2, toned(SAND, 0.97), sx + 2 * sz)
for x in (-0.2, 0.14):
    for z in (-0.14, 0.08):
        turret(castle, x, z, 0.74, 0.9, 0.062, 0.11)
turret(castle, 0.43, 0.1, 0.36, 0.56, 0.08, 0.14)
turret(castle, -0.42, -0.12, 0.36, 0.5, 0.075, 0.13)
scallops(castle, -0.36, 0.36, 0.33, 0.35, 0.28, 7)
scallops(castle, -0.25, 0.19, 0.68, 0.155, 0.2, 5)
castle.plate(lambda u, v, d: Vector((u, v, 0.395 - v * 0.24 + d)), [(-0.08, 0.0), (0.08, 0.0), (0.08, 0.13), (0.045, 0.19), (-0.045, 0.19), (-0.08, 0.13)], -0.05, 0.016, '#7d6947')
for x, y in ((-0.13, 0.58), (0.07, 0.58)):
    castle.box((x - 0.022, y - 0.035, 0.1), (x + 0.022, y + 0.035, 0.196 - (y - 0.42) * 0.14), '#7d6947')
# The flag.
castle.pipe([(-0.03, 0.75, -0.03), (-0.03, 1.2, -0.03)], 0.009, WOOD, sides=5)
castle.loft([[Vector((x, y, z)) for x, y, z in ((-0.03 + t * 0.24, 1.19 - 0.07 * t, -0.033 + w), (-0.03 + t * 0.24, 1.19 - 0.07 * t, -0.027 + w), (-0.03 + t * 0.24, 1.04 + 0.06 * t, -0.027 + w), (-0.03 + t * 0.24, 1.04 + 0.06 * t, -0.033 + w))] for t, w in ((0, 0), (0.5, 0.018), (1, -0.008))], RED)
# The towers out of the bucket, at the corners of the bank.
for k, (x, z) in enumerate(((-0.75, 0.66), (0.78, 0.62), (0.74, -0.66), (-0.78, -0.62))):
    castle.lathe((x, 0, z), [(0.17, -0.08), (0.135, 0.19, DRY), (0.115, 0.2), (0.11, 0.185), (0, 0.18)], toned(SAND, 0.96 + 0.04 * (k % 2)), sides=8, crease=45, phase=k)
    for i in range(5):
        a = 2 * math.pi * (i + 0.2 * k) / 5
        castle.box((x + math.sin(a) * 0.105 - 0.024, 0.17, z + math.cos(a) * 0.105 - 0.024), (x + math.sin(a) * 0.105 + 0.024, 0.235, z + math.cos(a) * 0.105 + 0.024), DRY)
# The bucket on its side with sand in its mouth, its handle fallen down; the spade stuck in the bank.
turn = Vector((0.55, 0, 0.84)).normalized()
side, middle = turn.cross(Vector((0, 1, 0))), Vector((1.22, 0.115, 0.72))
rings = []
for out, r in ((0, 0.085), (0.02, 0.095), (0.21, 0.122), (0.212, 0.135), (0.232, 0.135), (0.232, 0.118), (0.1, 0.1)):
    rings.append([middle + turn * out + (side * math.cos(2 * math.pi * i / 9) + Vector((0, 1, 0)) * math.sin(2 * math.pi * i / 9)) * r for i in range(9)])
castle.loft(rings, BLUE, 40, ends=SAND)
lip = middle + turn * 0.222
castle.pipe([lip + side * 0.135, lip + side * 0.14 + turn * 0.09 - Vector((0, 0.06, 0)), lip + turn * 0.155 - Vector((0, 0.105, 0)), lip - side * 0.14 + turn * 0.09 - Vector((0, 0.06, 0)), lip - side * 0.135], 0.007, '#f1e8cf', sides=5)
foot, lean = Vector((-1.12, 0.0, 0.52)), Vector((-0.28, 1, 0.1)).normalized()
castle.pipe([foot + lean * 0.06, foot + lean * 0.55], 0.014, WOOD, sides=6)
castle.pipe([foot + lean * 0.55 - Vector((0.05, 0, 0.03)), foot + lean * 0.55 + Vector((0.05, 0, 0.03))], 0.016, RED, sides=6)
across = lean.cross(Vector((0, 0, 1))).normalized().cross(lean).normalized()
castle.loft([[foot + lean * t + across * (u * w) + lean.cross(across) * d for u, d in ((-1, 0.012), (0, -0.006), (1, 0.012), (1, 0.02), (0, 0.004), (-1, 0.02))] for t, w in ((-0.14, 0.055), (-0.05, 0.075), (0.1, 0.07), (0.13, 0.03))], RED, 50)
near = [castle.node('castle')]
bake_shade(near, reach=0.4, darkest=0.55)

# From far off: the bank, the two steps, the turrets as cones, the towers, the bucket.
rows = []
for k in range(10):
    d = Vector((math.sin(math.radians(36 * k)), 0, math.cos(math.radians(36 * k)) * 0.95))
    rows.append([d * r + Vector((0, y, 0)) for r, y in ((0.79, -0.1), (1.0, 0.08), (1.22, -0.1))])
castle.solid([([one[i], one[(i + 1) % 3], two[(i + 1) % 3], two[i]], SAND) for one, two in zip(rows, rows[1:] + rows[:1]) for i in range(3)], 70)
block(castle, 0, 0, -0.05, 0.44, (0.64, 0.47), (0.43, 0.3), 1, SAND)
block(castle, -0.03, -0.03, 0.42, 0.8, (0.33, 0.23), (0.235, 0.16), 1, SAND)
for x in (-0.2, 0.14):
    castle.lathe((x, 0.75, -0.03), [(0.08, 0), (0.07, 0.17), (0, 0.27)], DRY, sides=5)
for x, z in ((0.43, 0.1), (-0.42, -0.12)):
    castle.lathe((x, 0.34, z), [(0.09, 0), (0.08, 0.2), (0, 0.33)], DRY, sides=5)
for x, z in ((-0.75, 0.66), (0.78, 0.62), (0.74, -0.66), (-0.78, -0.62)):
    castle.lathe((x, 0, z), [(0.17, -0.05), (0.13, 0.22)], DRY, sides=5)
castle.pipe([(-0.03, 0.75, -0.03), (-0.03, 1.2, -0.03)], 0.014, WOOD, sides=3)
castle.box((-0.03, 1.06, -0.04), (0.19, 1.18, -0.02), RED)
castle.pipe([middle, middle + turn * 0.23], 0.13, BLUE, sides=6)
castle.pipe([foot - Vector((0, 0.05, 0)), foot + lean * 0.57], 0.02, RED, sides=3)
far = [far_node(castle, 'far')]
bake_shade(far, reach=0.4, darkest=0.6)
export('prop', __file__)
