# What stands about the yard of the village's fire station (see firestation), each about its own origin at its foot,
# facing +Z (see kit/house): one of the three white flagpoles, its flag hanging in the still air, in the colours of the
# country, of the town and of the brigade; the tall lamp over the yard; the board with the notices; the round lid of the
# well in the lawn. And what the yard is laid with, their tops at the level of the ground there, side by side with more of
# the same: `setts`, a square of granite blocks; `paving`, a length of the path; `kerb`, three stones of it, and `drain`,
# the grating before a garage.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.firehouse import DARK_METAL, RED, SIGN, STEEL, TRIM, WHITE
from kit.firehouse.craft import Craft, light_faces
from kit.house import LAMP, Place, chance, toned
from kit.works.base import bake_shade

UP = Place((0, 0, 0), (1, 0, 0), (0, 0, -1))
nodes = {}


def done(name, reach, darkest, floor=True):
    node = nodes[name] = house.node(name)
    light_faces(node)
    bake_shade([node], reach=reach, darkest=darkest, floor=floor)


start()
house = Craft()
# The foot of cast concrete, the plate and its bolts, the pole in two lengths, the line down it and the cleat it is tied to.
house.lathe((0, 0, 0), [(0.32, -0.3), (0.32, 0.05), (0.29, 0.08), (0.0, 0.08)], '#b2b0a8', 12, 50)
house.plaque(UP, -0.17, -0.17, 0.17, 0.17, 0.06, 0.105, STEEL, 0.01)
for x in (-0.12, 0.12):
    for z in (-0.12, 0.12):
        house.lathe((x, 0.1, z), [(0.022, 0.0), (0.022, 0.035), (0.0, 0.04)], DARK_METAL, 5)
house.lathe((0, 0, 0), [(0.1, 0.09), (0.1, 0.32, WHITE), (0.085, 0.34), (0.08, 4.4), (0.088, 4.42), (0.088, 4.52), (0.068, 4.54), (0.05, 9.0), (0.05, 9.04, '#c9a545'), (0.09, 9.08), (0.1, 9.15), (0.07, 9.23), (0.0, 9.25)], STEEL, 10, 50)
house.plaque(Place((0, 0, 0), (1, 0, 0)), -0.02, 1.08, 0.02, 1.34, 0.06, 0.13, STEEL, 0.01)
house.pipe([(0.0, 1.2, 0.13), (0.02, 4.4, 0.115), (0.04, 8.7, 0.075)], 0.007, '#d9d6cc', 3)
done('pole', 0.5, 0.6)


def flag(name, bands):
    """A flag on a yard at the top of the pole, hanging in deep folds that close towards its foot. `bands` are its colours
    from the pole out, each (colour, how many strips it is made of, where it ends from 0 to 1 at so far down)."""
    global house
    house = Craft()
    wide, high, down = 1.15, 2.6, 8
    around = [tone for tone, count, _ in bands for _ in range(count)]
    across = len(around)
    house.pipe([(0.03, 8.72, 0.0), (0.16 + wide, 8.72, 0.0)], 0.022, STEEL, 6)
    house.lathe((0.16 + wide, 8.72 - 0.03, 0.0), [(0.0, 0.0), (0.035, 0.03), (0.0, 0.06)], '#c9a545', 6)

    def at(s, t, back):
        drawn = 1 - 0.2 * t ** 1.3
        swing = (0.035 + 0.085 * t) * math.sin(s * math.pi * 5 + 0.7 * t) + 0.03 * t * math.sin(s * 23 + 2)
        sag = 0.035 * math.sin(s * math.pi * 5) * t
        return (0.12 + wide * (s * drawn + 0.06 * t), 8.71 - high * t - sag, swing - (0.014 if back else 0))

    def lines(t):
        """How far out the edges of the strips are, so far down."""
        out = [0.0]
        for _, count, until in bands:
            first, last = out[-1], until(t)
            out += [first + (last - first) * (k + 1) / count for k in range(count)]
        return out

    grid = [[(s, j / down) for s in lines(j / down)] for j in range(down + 1)]
    faces = []
    for one, two in zip(grid, grid[1:]):
        for i in range(across):
            faces.append(([at(*p, False) for p in (two[i], two[i + 1], one[i + 1], one[i])], around[i]))
            faces.append(([at(*p, True) for p in (one[i], one[i + 1], two[i + 1], two[i])], around[i]))
        for edge, tone in ((0, around[0]), (across, around[-1])):
            faces.append(([at(*one[edge], False), at(*two[edge], False), at(*two[edge], True), at(*one[edge], True)], tone))
    for line in (grid[0], grid[-1]):
        for i in range(across):
            faces.append(([at(*line[i], False), at(*line[i + 1], False), at(*line[i + 1], True), at(*line[i], True)], around[i]))
    house.solid(faces, 180)
    done(name, 0.25, 0.45, False)


# The country's hangs with its wedge at the top.
flag('flag.country', [('#f1efe8', 7, lambda t: min(t, 0.5)), ('#2c4a86', 6, lambda t: max(1 - t, 0.5)), ('#c22f26', 7, lambda t: 1)])
flag('flag.town', [('#e0b63a', 8, lambda t: 0.5), ('#2b5c9c', 8, lambda t: 1)])
flag('flag.brigade', [('#c22f26', 6, lambda t: 0.36), ('#f1efe8', 4, lambda t: 0.64), ('#c22f26', 6, lambda t: 1)])

# The lamp: a grey column in a pale foot with the little door to its wires, its arm reaching out in front of it.
house = Craft()
house.lathe((0, 0, 0), [(0.27, -0.3), (0.27, 0.42), (0.22, 0.5), (0.13, 0.55), (0.0, 0.55)], '#cbc8bf', 10, 40)
house.lathe((0, 0, 0), [(0.11, 0.5), (0.11, 1.7), (0.085, 1.78), (0.07, 5.0), (0.055, 7.6), (0.0, 7.62)], STEEL, 10, 45)
house.plaque(Place((0, 0, 0), (1, 0, 0)), -0.05, 0.85, 0.05, 1.25, 0.05, 0.122, toned(STEEL, 0.85), 0.008)
house.pipe([(0, 7.5, 0), (0, 7.9, 0.1), (0, 8.16, 0.4), (0, 8.28, 0.85), (0, 8.33, 1.7)], 0.04, STEEL, 7)
head = [(-0.05, 1.5, 0.05), (-0.15, 1.7, 0.09), (-0.17, 2.1, 0.09), (-0.11, 2.42, 0.05)]
house.loft([[(w * s, 8.33 + h * t, z) for s, t in ((1, -0.6), (0.9, 0.6), (0.4, 1.1), (-0.4, 1.1), (-0.9, 0.6), (-1, -0.6))] for w, z, h in head], DARK_METAL, 60)
house.plaque(Place((0, 8.29, 1.94), (1, 0, 0), (0, -1, 0)), -0.1, -0.2, 0.1, 0.2, -0.01, 0.025, LAMP, 0.01)
done('lamp', 0.5, 0.6)

# The board: a case on two posts under a little roof, the red number to ring in it, notices and a photograph.
house = Craft()
on = Place((0, 0, 0), (1, 0, 0))
for x in (-0.98, 0.98):
    house.block((x - 0.055, -0.3, -0.055), (x + 0.055, 2.26, 0.055), DARK_METAL, 0.012)
house.box((-0.93, 0.84, -0.05), (0.93, 2.12, 0.03), toned(TRIM, 0.95))
house.frame(on, -0.93, 0.82, 0.93, 2.14, 0.055, -0.07, 0.085, DARK_METAL, 0.01)
for x, lean in ((-1, 0.0), (1, 0.008)):
    # Two sheets of the roof, each folded over at the front.
    ring = [(2.24, -0.26), (2.26, -0.26), (2.36, 0.3), (2.33, 0.31), (2.29, 0.31), (2.29, 0.295), (2.33, 0.29)]
    house.loft([[(u, v + lean, d) for v, d in ring] for u in sorted((0.004 * x, 1.2 * x))], RED, 40)
house.plaque(on, -0.87, 1.76, 0.87, 2.08, 0.02, 0.045, SIGN, 0.006)
house.lettering(on, 'HASIČI  150', 0.17, (0, 1.915), WHITE, 0.045, 0.012, bold=0.012)
for k, (u0, v0, u1, v1, tone) in enumerate(((-0.82, 0.93, -0.36, 1.68, WHITE), (-0.28, 1.28, 0.3, 1.68, WHITE), (-0.26, 0.92, 0.28, 1.21, '#e8dfc4'), (0.4, 0.96, 0.82, 1.66, '#e6cf8c'))):
    house.plaque(on, u0, v0, u1, v1, 0.02, 0.036 + 0.003 * k, tone, 0.003)
    for u in (u0 + 0.03, u1 - 0.03):
        house.lathe((u, v1 - 0.035, 0.0), [(0.012, 0.0), (0.0, 0.055)], RED, 4)
for k in range(8):
    long = 0.3 + 0.08 * chance(k, 3.0)
    house.box((-0.77, 1.52 - 0.07 * k, 0.03), (-0.77 + long, 1.545 - 0.07 * k, 0.04), '#777b7c')
house.box((-0.77, 1.58, 0.03), (-0.45, 1.63, 0.041), SIGN)
for k in range(3):
    house.box((-0.2, 1.12 - 0.06 * k, 0.03), (0.08 + 0.1 * chance(k, 5.0), 1.14 - 0.06 * k, 0.046), '#777b7c')
# The photograph, of the hills, and on the poster the engine.
house.box((-0.25, 1.31, 0.03), (0.27, 1.65, 0.043), '#8fb0c4')
house.slab(on, [(-0.25, 1.31), (0.27, 1.31), (0.27, 1.45), (0.14, 1.53), (0.03, 1.45), (-0.1, 1.56), (-0.25, 1.46)], 0.03, 0.048, '#5a7746', 0.003)
house.slab(on, [(0.45, 1.27), (0.77, 1.27), (0.77, 1.37), (0.72, 1.45), (0.65, 1.45), (0.65, 1.42), (0.45, 1.42)], 0.03, 0.052, '#c22f26', 0.004)
house.box((0.67, 1.375, 0.04), (0.735, 1.43, 0.056), '#36454d')
for u in (0.52, 0.7):
    house.slab(on, [(u + 0.042 * math.cos(math.pi * k / 4), 1.27 + 0.042 * math.sin(math.pi * k / 4)) for k in range(8)], 0.03, 0.06, DARK_METAL, 0.004)
house.box((0.45, 1.07, 0.03), (0.77, 1.12, 0.05), SIGN)
done('board', 0.35, 0.5)

# The well: rings of concrete and the iron lid on them, ribbed, with its two handles.
house = Craft()
house.lathe((0, 0, 0), [(0.66, -0.3), (0.66, 0.02), (0.63, 0.05), (0.6, 0.05), (0.6, 0.15), (0.57, 0.19), (0.47, 0.19, DARK_METAL), (0.46, 0.225), (0.42, 0.24), (0.38, 0.225), (0.0, 0.225)], '#aaa69b', 18, 40)
for k in range(-2, 3):
    long = math.sqrt(0.34 ** 2 - (0.13 * k) ** 2)
    house.box((-long, 0.21, 0.13 * k - 0.02), (long, 0.245, 0.13 * k + 0.02), toned(DARK_METAL, 1.25))
done('well', 0.4, 0.55)

# So many stones across and out in a square of SETTS metres, in rows, the joints of one between those of the next. Each
# is a block worn round at its edges, a little higher or lower than the next, in a bed of sand.
SETTS, ACROSS, OUT = (4.0, 5.25), 12, 16
house = Craft()
w, d = SETTS[0] / ACROSS, SETTS[1] / OUT
x0, z0 = -SETTS[0] / 2, -SETTS[1] / 2
TONES = ['#858a8d', '#94989a', '#7b8083', '#9fa2a2', '#8f8b84', '#8b9194']
SAND = '#77736a'
house.box((x0, -0.6, z0), (-x0, -0.034, -z0), SAND)


def stone(a, b, c, e, tone, top, edge, foot=-0.05):
    """A block from (a, c) to (b, e) seen from above, its sides leaning in over its joints."""
    house.loft([[(a, foot, e), (b, foot, e), (b, foot, c), (a, foot, c)],
                [(a + edge, top, e - edge), (b - edge, top, e - edge), (b - edge, top, c + edge), (a + edge, top, c + edge)]], tone, 180)


for row in range(OUT):
    edges = [0.0] + [w * (k + (0.5 if row % 2 else 1.0)) for k in range(ACROSS)] + [SETTS[0]]
    edges = sorted({round(min(e, SETTS[0]), 4) for e in edges})
    for k, (a, b) in enumerate(zip(edges, edges[1:])):
        tone = toned(TONES[int(chance(k, row, 3.1) * 6)], 0.92 + 0.16 * chance(k, row, 8.4))
        stone(x0 + a + 0.004, x0 + b - 0.004, z0 + d * row + 0.004, z0 + d * (row + 1) - 0.004, tone, 0.006 - 0.012 * chance(row, k, 5.5), 0.026)
done('setts', 0.12, 0.6, False)

# The path: slabs of concrete two metres across, laid in a bond.
house = Craft()
LONG, WIDE, ROWS = 2.1, 1.96, 4
house.box((-WIDE / 2, -0.6, -LONG / 2), (WIDE / 2, -0.03, LONG / 2), SAND)
for row in range(ROWS):
    edges = [0, 0.25, 0.5, 0.75, 1] if row % 2 else [0, 0.125, 0.375, 0.625, 0.875, 1]
    for k, (a, b) in enumerate(zip(edges, edges[1:])):
        tone = toned('#b3aa99', 0.88 + 0.2 * chance(k, row, 2.6))
        c = -LONG / 2 + LONG * row / ROWS
        stone(-WIDE / 2 + WIDE * a + 0.003, -WIDE / 2 + WIDE * b - 0.003, c + 0.003, c + LONG / ROWS - 0.003, tone, 0.004 - 0.008 * chance(row, k, 1.5), 0.014)
done('paving', 0.12, 0.65, False)

# Kerbstones, along Z.
house = Craft()
KERB = 2.62
for k in range(3):
    a, b = -KERB / 2 + KERB * k / 3, -KERB / 2 + KERB * (k + 1) / 3
    stone(-0.08, 0.08, a + 0.004, b - 0.004, toned('#c3c0b7', 0.9 + 0.14 * chance(k, 4.4)), 0.026 - 0.006 * chance(k, 9.1), 0.016, -0.5)
done('kerb', 0.12, 0.7, False)

# The drain: a channel of concrete across the front of a garage and the iron bars over it.
house = Craft()
for z in (-0.13, 0.13):
    house.box((-2.1, -0.3, z - 0.035), (2.1, 0.012, z + 0.035), '#a9a69d')
house.box((-2.1, -0.3, -0.1), (2.1, -0.05, 0.1), '#33373a')
for k in range(42):
    x = -2.1 + 4.2 * (k + 0.5) / 42
    house.box((x - 0.022, -0.06, -0.098), (x + 0.022, 0.008 if k % 7 else 0.011, 0.098), DARK_METAL if k % 7 else '#6b7073')
done('drain', 0.1, 0.5, False)

export('landmark', __file__)
