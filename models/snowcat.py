# The snowcat that brings the mountain hotel its supplies, and the sledge behind it.
#
# The cat is traced from a small American one of the seventies with a cab for the crew (a photograph on Wikimedia
# Commons): two rubber bands with steel cleats across them, each round four wheels with tyres, and over them a narrow
# body of folded red-orange sheet whose front is nearly all windscreen, leaning far back; two doors to a side, a black
# band with four square lamps under the glass, a flat bed with a rail behind, a beacon and a lamp on a stalk on the roof.
# The blade is the one such cats carry, and the sledge a plain one of steel runners and boards: those two are the game's.
#
#   snowcat   the cat over the origin, its front to +Z, the sledge 4.8 m behind it
#   far
#
# HOTEL.snowcat and HOTEL.sledge in src/world/alpine.js say where they stand.
#
# Blender -b --factory-startup -P models/snowcat.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import DARK, LAMP, House, toned  # noqa: E402
from kit.peaks.far import take_after  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

RED, DEEP = '#cf4a26', '#a83a1e'
RUBBER, CLEAT, TYRE, HUB = '#26272a', '#5b5f63', '#303235', '#b9bdbf'
BLACK, STEEL, BLADE = '#222426', '#8d9397', '#c9a227'
WOOD, CRATE, CANVAS, ROPE, SNOW = '#8b6a48', '#a98658', '#56694a', '#c4b48e', '#eef3f8'
AMBER = '#e59a1f'
IN, OUT = 0.34, 1.08  # the inner and the outer edge of a track
REAR, FRONT, RADIUS = -1.32, 1.22, 0.37
SLEDGE = -4.8


def slab(house, corners, low, high, colour, face=None):
    """A thin sheet lying on the four `corners` of a panel, from `low` to `high` out of it, its front in `face`."""
    corners = [Vector(corner) for corner in corners]
    out = (corners[1] - corners[0]).cross(corners[2] - corners[1]).normalized()
    one, two = [corner + out * low for corner in corners], [corner + out * high for corner in corners]
    faces = [(one, colour), (two, face or colour)]
    for i in range(len(corners)):
        j = (i + 1) % len(corners)
        faces.append(([one[i], one[j], two[j], two[i]], colour))
    house.solid(faces)


def within(corners, u0, v0, u1, v1):
    """The part of a panel (its corners from the lower left, round to the right) from u0 to u1 along and v0 to v1 up it."""
    a, b, c, d = (Vector(corner) for corner in corners)
    return [a.lerp(b, u).lerp(d.lerp(c, u), v) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]


def glazed(house, panel, u0, v0, u1, v1, rim=0.045):
    """A window in a rubber seal in a panel of the cab."""
    corners = within(panel, u0, v0, u1, v1)
    slab(house, corners, -0.01, 0.014, BLACK)
    wide, high = (corners[1] - corners[0]).length, (corners[3] - corners[0]).length
    slab(house, within(corners, rim / wide, rim / high, 1 - rim / wide, 1 - rim / high), 0.0, 0.022, BLACK, DARK)


def run(steps, out=0.0):
    """The line of a track from the side: [(z, y), the way out there], along the ground, round the front and back on top."""
    line = []
    low, top = RADIUS, RADIUS + 0.02
    for k in range(steps + 1):
        a = -math.pi / 2 + math.pi * k / steps
        line.append(((FRONT + math.cos(a) * (RADIUS + out), low + 0.04 + math.sin(a) * (RADIUS + out)), (math.cos(a), math.sin(a))))
    for k in range(steps + 1):
        a = math.pi / 2 + math.pi * k / steps
        line.append(((REAR + math.cos(a) * (RADIUS + out), top + 0.02 + math.sin(a) * (RADIUS + out)), (math.cos(a), math.sin(a))))
    return line


def track(house, side, steps):
    a, b = side * IN, side * OUT
    outer, inner = [at for at, _ in run(steps)], [at for at, _ in run(steps, -0.045)]
    count = len(outer)
    faces = []
    for i in range(count):
        j = (i + 1) % count
        for line in (outer, inner):
            faces.append(([Vector((a, line[i][1], line[i][0])), Vector((a, line[j][1], line[j][0])), Vector((b, line[j][1], line[j][0])), Vector((b, line[i][1], line[i][0]))], RUBBER))
        for x in (a, b):
            faces.append(([Vector((x, outer[i][1], outer[i][0])), Vector((x, outer[j][1], outer[j][0])), Vector((x, inner[j][1], inner[j][0])), Vector((x, inner[i][1], inner[i][0]))], RUBBER))
    house.solid(faces, 40)


def cleats(house, side, apart):
    """Bars of steel across the band, all the way round."""
    line = run(8)
    points = [Vector((0, y, z)) for (z, y), _ in line]
    ways = [Vector((0, y, z)) for _, (z, y) in line]
    total = sum((points[(i + 1) % len(points)] - points[i]).length for i in range(len(points)))
    count = round(total / apart)
    i, gone = 0, 0.0
    for k in range(count):
        want = (k + 0.5) * total / count
        while True:
            j = (i + 1) % len(points)
            long = (points[j] - points[i]).length
            if gone + long >= want:
                break
            gone, i = gone + long, j
        t = (want - gone) / long
        at, out = points[i].lerp(points[j], t), ways[i].lerp(ways[j], t).normalized()
        x = side * (IN + OUT) / 2
        house.bar(Vector((x - 0.4, at.y, at.z)) - out * 0.008, Vector((x + 0.4, at.y, at.z)) - out * 0.008, out, 0.05, 0.045, CLEAT)


def wide(y):
    return 0.73 - 0.085 * (y - 0.85)


PROFILE = [(1.34, 0.72), (1.55, 0.98), (1.52, 1.2), (1.02, 2.1), (0.9, 2.16), (-0.66, 2.1), (-0.74, 2.03), (-0.8, 0.84), (-0.8, 0.72)]


def at(side, z, y):
    return Vector((side * wide(y), y, z))


def body(house, profile, colour):
    house.loft([[at(side, z, y) for z, y in profile] for side in (-1, 1)], colour, 25)


start()
house = House()
for side in (-1, 1):
    track(house, side, 8)
    cleats(house, side, 0.25)
    for z in (-1.3, -0.48, 0.36, 1.2):
        x = side * 0.71
        house.pipe([(x - 0.17, 0.41, z), (x + 0.17, 0.41, z)], 0.31, TYRE, 12, 40)
        house.pipe([(x + side * 0.1, 0.41, z), (x + side * 0.185, 0.41, z)], 0.17, HUB, 8, 40)
# What is between the tracks, and the axles.
house.box((-0.32, 0.3, -1.45), (0.32, 0.76, 1.3), BLACK)
for z in (-1.3, -0.48, 0.36, 1.2):
    house.box((-0.72, 0.37, z - 0.04), (0.72, 0.45, z + 0.04), BLACK, soft=True)
body(house, PROFILE, RED)
house.box((-0.74, 0.7, -1.62), (0.74, 0.86, -0.78), DEEP)
# The windscreen, the doors and the windows, each panel from its lower left as seen from outside.
nose = [at(-1, 1.52, 1.2), at(1, 1.52, 1.2), at(1, 1.02, 2.1), at(-1, 1.02, 2.1)]
glazed(house, nose, 0.05, 0.05, 0.95, 0.94)
for a, b in ((0.3, 0.1), (0.62, 0.42)):
    foot, tip = within(nose, a, 0.02, a, 0.02)[0], within(nose, b, 0.6, b, 0.6)[0]
    out = (nose[1] - nose[0]).cross(nose[3] - nose[0]).normalized()
    house.bar(foot + out * 0.022, tip + out * 0.022, out, 0.025, 0.02, BLACK)
back = [at(1, -0.8, 0.9), at(-1, -0.8, 0.9), at(-1, -0.74, 2.03), at(1, -0.74, 2.03)]
glazed(house, back, 0.14, 0.45, 0.86, 0.93)
for side in (-1, 1):
    def panel(z0, y0, z1, y1, lean=0.0):
        """A panel of the cab's side between two heights, `lean` how far its front edge leans back to the top."""
        low = [(z0, y0), (z1, y0)] if side < 0 else [(z1, y0), (z0, y0)]
        front = max(z0, z1)
        return [at(side, *low[0]), at(side, *low[1])] + [at(side, z - (lean if z == front else 0), y1) for z in (low[1][0], low[0][0])]

    glazed(house, panel(0.32, 1.36, 1.16, 2.02, 0.28), 0, 0, 1, 1)
    glazed(house, panel(-0.56, 1.36, 0.08, 2.02), 0, 0, 1, 1)
    # The gaps round the two doors, their handles, and the mirror.
    for z, y0, y1 in ((0.2, 0.86, 2.06), (-0.64, 0.86, 2.06), (1.24, 0.86, 1.3)):
        slab(house, panel(z - 0.008, y0, z + 0.008, y1), 0.0, 0.004, BLACK)
    slab(house, panel(0.26, 1.2, 0.42, 1.24), 0.0, 0.035, HUB)
    slab(house, panel(-0.02, 1.2, 0.14, 1.24), 0.0, 0.035, HUB)
    house.beam(at(side, 1.12, 1.45), at(side, 1.12, 1.45) + Vector((side * 0.2, 0.06, 0.02)), 0.025, 0.025, HUB)
    house.box((min(side * 0.84, side * 0.98), 1.42, 1.1), (max(side * 0.84, side * 0.98), 1.7, 1.15), HUB)
# The black band with its four lamps, and the grille under it.
front = [at(-1, 1.55, 0.98), at(1, 1.55, 0.98), at(1, 1.525, 1.17), at(-1, 1.525, 1.17)]
slab(house, within(front, 0.015, 0.0, 0.985, 1.0), 0.0, 0.02, BLACK)
for u in (0.03, 0.14, 0.76, 0.87):
    slab(house, within(front, u, 0.16, u + 0.1, 0.86), 0.01, 0.035, HUB, LAMP)
under = [Vector((-0.36, 0.5, 1.33)), Vector((0.36, 0.5, 1.33)), Vector((0.42, 0.97, 1.56)), Vector((-0.42, 0.97, 1.56))]
slab(house, under, -0.14, 0.02, BLACK)
# On the roof: a ledge round it, the beacon, the lamp on its stalk, and what snow the heater has left.
house.pipe([(-0.2, 2.1, 0.66), (-0.2, 2.2, 0.66)], 0.1, BLACK, 8, 40)
house.pipe([(-0.2, 2.19, 0.66), (-0.2, 2.34, 0.66)], 0.08, AMBER, 8, 40)
house.pipe([(0.18, 2.1, 0.74), (0.18, 2.36, 0.74)], 0.02, BLACK, 4, 180)
house.pipe([(0.18, 2.4, 0.68), (0.18, 2.4, 0.8)], 0.1, BLACK, 8, 40)
house.pipe([(0.18, 2.4, 0.79), (0.18, 2.4, 0.815)], 0.08, LAMP, 8, 40)
house.loft([[Vector((x * r, y, z0 + z * r)) for x, z in ((-0.58, 0.48), (-0.5, 0.56), (0.5, 0.56), (0.58, 0.48), (0.58, -0.5), (0.5, -0.58), (-0.5, -0.58), (-0.58, -0.5))] for r, y, z0 in ((1.0, 2.1, -0.08), (1.0, 2.2, -0.08), (0.86, 2.27, -0.08))], SNOW, 60)
# The bed: its rail, a can and a shovel.
for x in (-0.68, 0.68):
    house.pipe([(x, 0.84, -0.86), (x, 1.24, -0.86), (x, 1.24, -1.58), (x, 0.84, -1.58)], 0.022, BLACK, 4, 180)
    house.bar((x, 1.05, -0.86), (x, 1.05, -1.58), (1, 0, 0), 0.03, 0.02, BLACK)
house.bar((-0.68, 1.24, -1.58), (0.68, 1.24, -1.58), (0, 0, -1), 0.04, 0.03, BLACK)
house.box((-0.55, 0.86, -1.3), (-0.2, 1.32, -1.13), '#4a5a3c', bevel=0.04)
house.box((-0.05, 0.86, -1.45), (0.55, 1.16, -0.95), CRATE, bevel=0.02)
# The blade, held up clear of the snow, its arms and its ram.
curve = [(1.86, 0.2), (1.8, 0.38), (1.79, 0.56), (1.83, 0.74), (1.93, 0.9)]
rings = []
for x in (-1.22, 1.22):
    rings.append([Vector((x, y, z + 0.05)) for z, y in curve] + [Vector((x, y, z - 0.02)) for z, y in reversed(curve)])
house.loft(rings, [BLADE] * len(rings[0]), 40)
house.box((-1.24, 0.14, 1.86), (1.24, 0.24, 1.93), STEEL, soft=True)
for x in (-0.85, 0.0, 0.85):
    house.bar((x, 0.24, 1.79), (x, 0.78, 1.77), (0, 0, -1), 0.06, 0.06, toned(BLADE, 0.8))
for side in (-1, 1):
    house.beam((side * 0.24, 0.42, 1.2), (side * 0.5, 0.42, 1.8), 0.1, 0.1, BLACK)
house.pipe([(0, 0.66, 1.3), (0, 0.6, 1.8)], 0.045, STEEL, 6)

# --- The sledge -------------------------------------------------------------------------------------------------------------------------
S = SLEDGE
for side in (-1, 1):
    x = side * 0.58
    house.pipe([(x, 0.05, S - 1.25), (x, 0.05, S + 0.95), (x, 0.16, S + 1.22), (x, 0.4, S + 1.34)], 0.045, STEEL, 5, 180)
    for z in (-0.95, 0.0, 0.85):
        house.box((x - 0.03, 0.05, S + z - 0.04), (x + 0.03, 0.36, S + z + 0.04), STEEL, soft=True)
for z in (-0.95, 0.0, 0.85):
    house.box((-0.66, 0.3, S + z - 0.05), (0.66, 0.38, S + z + 0.05), toned(WOOD, 0.8), soft=True)
for k in range(5):
    x = -0.58 + 0.29 * k
    house.box((x - 0.135, 0.38, S - 1.2), (x + 0.135, 0.42, S + 1.16), toned(WOOD, 0.94 + 0.07 * (k % 3)))
house.bar((-0.62, 0.4, S + 1.3), (0.62, 0.4, S + 1.3), (0, 1, 0), 0.06, 0.05, STEEL)
house.pipe([(-0.5, 0.4, S + 1.28), (0, 0.42, S + 2.3), (0, 0.5, S + 3.25)], 0.03, BLACK, 4, 180)
house.pipe([(0.5, 0.4, S + 1.28), (0, 0.42, S + 2.3)], 0.03, BLACK, 4, 180)
# Two crates with their slats, and the rest under a canvas with a rope over it.
for x0, x1, z0, z1, high in ((-0.6, 0.02, -1.14, -0.5, 0.5), (0.08, 0.6, -1.1, -0.52, 0.38)):
    house.box((x0, 0.42, S + z0), (x1, 0.42 + high, S + z1), CRATE)
    for y in (0.5, 0.42 + high - 0.09):
        house.box((x0 - 0.018, y, S + z0 - 0.018), (x1 + 0.018, y + 0.07, S + z1 + 0.018), toned(CRATE, 0.82))
shape = [(-0.62, 0.42), (0.62, 0.42), (0.6, 0.8), (0.42, 1.0), (0.05, 1.05), (-0.34, 0.96), (-0.58, 0.84)]
lumps = [(-0.4, 0.84), (-0.3, 1.0), (0.2, 1.06), (0.7, 0.92), (0.98, 0.5), (1.04, 0.2)]
house.loft([[Vector((x * (0.94 + 0.05 * (k % 2)), 0.42 + (y - 0.42) * h, S + z)) for x, y in shape] for k, (z, h) in enumerate(lumps)], CANVAS, 50)
for z, h in ((-0.1, 1.02), (0.5, 0.99)):
    house.pipe([(x * 0.99, 0.43 + (y - 0.42) * h, S + z) for x, y in shape[1:] + shape[:1]], 0.018, ROPE, 3, 180)
house.loft([[Vector((x * r, y, S + 0.18 + z * r)) for x, z in ((-0.4, 0.34), (0.38, 0.36), (0.42, -0.34), (-0.36, -0.36))] for r, y in ((1.0, 0.95), (0.98, 1.08), (0.6, 1.13))], SNOW, 60)
near = house.node('snowcat')

# --- The far shape ------------------------------------------------------------------------------------------------------------------------
plain = House()
for side in (-1, 1):
    a, b = sorted((side * IN, side * (OUT + 0.01)))
    line = [at_ for at_, _ in run(3, 0.03)]
    plain.loft([[Vector((x, y, z)) for z, y in line] for x in (a, b)], CLEAT, ends=TYRE)
plain.box((-0.34, 0.3, -1.45), (0.34, 0.74, 1.4), BLACK)
body(plain, [PROFILE[i] for i in (0, 1, 2, 3, 5, 7, 8)], RED)
plain.box((-0.74, 0.7, -1.62), (0.74, 0.86, -0.78), DEEP)
slab(plain, within(nose, 0.05, 0.05, 0.95, 0.94), -0.05, 0.02, '#465a63')
slab(plain, within(back, 0.14, 0.45, 0.86, 0.93), -0.05, 0.02, '#465a63')
for side in (-1, 1):
    for z0, z1, lean in ((0.32, 1.16, 0.28), (-0.56, 0.08, 0.0)):
        ends = (z0, z1) if side < 0 else (z1, z0)
        slab(plain, [at(side, ends[0], 1.36), at(side, ends[1], 1.36)] + [at(side, z - (lean if z == z1 else 0), 2.02) for z in (ends[1], ends[0])], -0.05, 0.02, '#465a63')
slab(plain, within(front, 0.015, 0.0, 0.985, 1.0), -0.02, 0.02, BLACK)
plain.box((-0.58, 2.05, -0.64), (0.58, 2.24, 0.46), SNOW)
plain.box((-0.28, 2.1, 0.58), (-0.12, 2.34, 0.74), AMBER)
plain.box((-0.05, 0.86, -1.45), (0.55, 1.2, -0.95), CRATE)
plain.box((-0.55, 0.86, -1.3), (-0.2, 1.32, -1.13), '#4a5a3c')
plain.loft([[Vector((x, y, z)) for z, y in ((1.84, 0.14), (1.92, 0.14), (1.86, 0.5), (1.99, 0.9), (1.9, 0.92), (1.76, 0.5))] for x in (-1.23, 1.23)], BLADE)
for side in (-1, 1):
    plain.beam((side * 0.24, 0.42, 1.2), (side * 0.5, 0.42, 1.8), 0.12, 0.12, BLACK, soft=False)
plain.box((-0.64, 0.28, S - 1.22), (0.64, 0.42, S + 1.3), WOOD)
for side in (-1, 1):
    plain.box((side * 0.58 - 0.045, 0.01, S - 1.25), (side * 0.58 + 0.045, 0.3, S + 1.1), STEEL)
plain.box((-0.61, 0.42, S - 1.15), (0.61, 0.88, S - 0.5), CRATE)
plain.loft([[Vector((x, 0.42 + (y - 0.42) * h, S + z)) for x, y in (shape[0], shape[1], shape[2], shape[4], shape[6])] for z, h in ((-0.4, 0.9), (0.6, 1.0), (1.02, 0.35))], CANVAS)
plain.box((-0.38, 0.9, S - 0.17), (0.4, 1.12, S + 0.52), SNOW)
far = plain.node('far')

bake_shade([near], reach=0.7, darkest=0.5)
bake_shade([far], reach=0.7, darkest=0.6)
take_after(far, [near], finest=1.0, within=18)
export('landmark', __file__)
