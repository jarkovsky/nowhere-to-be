# What the gardens of the port town on the hill have in them, each a piece of its own that the game sets down. Photographs
# (Wikimedia Commons, kept while it was drawn in .probe/refs/garden): "forester" (Forester's Cottage garden, geograph 1193556:
# the hedge along the lane), "washing" (Washing line, geograph 474349: nine things on a line across a lawn), "lupins2"
# (Lupinus polyphyllus, 2025: one spire from its foot to its tip).
#
# What was taken from them, in metres:
#   hedge    clipped square, as high as a man's chest and half as thick, its top level and its sides a little in toward the top;
#            brown-green, darker at the foot, where it stands on bare stems; no two hands of it clipped quite alike
#   washing  a line from post to post at a height to reach, sagging in the middle, and on it a day's wash hung by its hems:
#            slate-blue, blue, a pair of light trousers, a cobalt shirt, a pale green one, a striped one, a white dress, a towel
#            and a small pink cloth at the end
#   bed      a bed of turned earth under a wall, two metres long: tall spikes of lupins in blue and pink at the back, low
#            round plants in yellow and white before them
# They stand apart in the file, each about its own origin. The hedge runs 1.2 m to the right from its own, so that lengths of it
# are set end to end; the washing stands with its middle at its own, its line along X.
#
# X to the right, Y up, Z out of the front (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

HEDGE = ['#5f6f3d', '#68763f', '#566839', '#6f7a46']
POLE, LINE = '#8b7f6e', '#c9c4b6'
WASH = [('towel', '#46637f', 0.5, 0.86), ('towel', '#54779f', 0.52, 0.62), ('trousers', '#8fb0cf', 0.4, 0.98), ('shirt', '#3a5fa8', 0.5, 0.6),
        ('shirt', '#b9cfae', 0.5, 0.56), ('shirt', '#dfe4e6', 0.48, 0.54), ('dress', '#f0efe9', 0.46, 1.05), ('towel', '#8d9cae', 0.42, 0.95),
        ('towel', '#e0b3b4', 0.3, 0.5)]
SOIL, LEAF = '#4f3d2e', ['#56743b', '#628045', '#4b6934']
SPIRES, LOW = ['#5a63b0', '#c76a9a', '#7c80c8', '#d8d6e6'], ['#e2b93f', '#f0ede0', '#d9743a']
AT = {'hedge': -4.2, 'washing': 0.0, 'bed': 4.2}

start()
house = House()

# --- The hedge: one length of 1.2 m. Its two ends are alike, so that one goes on from another ----------------------------------
X, LONG = AT['hedge'], 1.2
ROUND = [(0.25, -0.25), (0.31, 0.3), (0.29, 0.72), (0.23, 1.04), (-0.23, 1.04), (-0.29, 0.72), (-0.31, 0.3), (-0.25, -0.25)]
rings = []
STATIONS = (0.0, 0.23, 0.5, 0.74, 0.98, 1.2)
for k, x in enumerate(STATIONS):
    loose = 0.0 if k in (0, len(STATIONS) - 1) else 1.0
    rings.append([Vector((X + x, y + loose * 0.07 * (chance(k, i, 3.1) - 0.5), z * (1 + loose * 0.24 * (chance(k, i, 7.7) - 0.5)))) for i, (z, y) in enumerate(ROUND)])
faces = [(rings[0], HEDGE[0]), (rings[-1], HEDGE[0])]
for k, (one, two) in enumerate(zip(rings, rings[1:])):
    for i in range(len(ROUND)):
        j = (i + 1) % len(ROUND)
        tone = HEDGE[int(chance(k, i, 1.9) * 4)]
        # Each patch of it is two faces that lie a little differently, as clipped leaves do.
        if (k + i) % 2:
            faces += [([one[i], one[j], two[j]], tone), ([one[i], two[j], two[i]], toned(tone, 0.94))]
        else:
            faces += [([one[i], one[j], two[i]], toned(tone, 0.95)), ([one[j], two[j], two[i]], tone)]
house.solid(faces)
hedge = house.node('hedge', (X, 0, 0))

# --- The washing ------------------------------------------------------------------------------------------------------------------
X, HALF, TOP = AT['washing'], 2.6, 1.95


def line_at(x):
    """How high the line hangs at `x` from its middle."""
    return TOP - 0.17 * (1 - (x / HALF) ** 2)


def posts(to, sides):
    for s in (-1, 1):
        to.lathe((X + s * HALF, 0, 0), [(0.055, -0.5), (0.045, TOP + 0.1), (0.0, TOP + 0.13)], POLE, sides=sides, crease=60)


posts(house, 5)
for s in (-1, 1):
    house.beam((X + s * (HALF - 0.02), TOP - 0.55, 0), (X + s * (HALF - 0.4), 0.0, 0), 0.05, 0.05, POLE, up=(0, 0, 1))
knots = [-HALF + 2 * HALF * k / 6 for k in range(7)]
house.loft([[Vector((X + x, line_at(x) + h, d)) for h, d in ((0.012, 0), (-0.008, 0.012), (-0.008, -0.012))] for x in knots], LINE, 180)


def cloth(to, outline, colour, salt, waves=True):
    """A piece of washing: its outline [(across, down)], thin, its foot blown a little out of the line's plane."""
    blow = 0.1 * (chance(salt, 2.3) - 0.3) if waves else 0.0
    front, back = ([Vector((x, y, d + blow * max(0.0, (outline[0][1] - y)) ** 1.5)) for x, y in outline] for d in (0.016, -0.012))
    faces = [(front, colour), (back[::-1], toned(colour, 0.9))]
    for i in range(len(outline)):
        j = (i + 1) % len(outline)
        faces.append(([front[i], front[j], back[j], back[i]], toned(colour, 0.95)))
    to.solid(faces, 180)


def hang(to, plain=False):
    x = -HALF + 0.42
    for k, (kind, colour, wide, drop) in enumerate(WASH):
        a, b = X + x, X + x + wide
        top = min(line_at(x), line_at(x + wide)) - 0.0
        low, m = top - drop, (a + b) / 2
        if plain or kind == 'towel':
            shape = [(a, top), (b, top), (b - 0.01, low), (a + 0.015, low + 0.01)]
        elif kind == 'trousers':
            shape = [(a, top), (b, top), (b + 0.03, low), (m + 0.05, low + 0.02), (m, top - 0.34), (m - 0.05, low), (a - 0.03, low + 0.02)]
        elif kind == 'shirt':
            # By its hem, its sleeves hanging.
            shape = [(a + 0.07, top), (b - 0.07, top), (b - 0.06, low + 0.2), (b + 0.05, low - 0.08), (b - 0.07, low - 0.1), (b - 0.14, low), (a + 0.14, low), (a + 0.07, low - 0.1),
                     (a - 0.05, low - 0.08), (a + 0.06, low + 0.2)]
        else:
            shape = [(a + 0.07, top), (b - 0.07, top), (b - 0.1, top - 0.38), (b + 0.05, low), (a - 0.05, low), (a + 0.1, top - 0.38)]
        cloth(to, shape, colour, k + 1)
        if k == 5 and not plain:
            for h in (0.14, 0.27, 0.4):
                to.box((a + 0.085, top - h - 0.03, 0.0), (b - 0.085, top - h + 0.03, 0.03), '#3f5f9a', soft=True)
        x += wide + (0.02 if k not in (6,) else 0.22)


hang(house)
washing = house.node('washing', (X, 0, 0))

# --- The bed ------------------------------------------------------------------------------------------------------------------------
X = AT['bed']


def earth(to):
    to.loft([[Vector((X + x, y, z)) for z, y in ((-0.36 * w, -0.3), (0.4 * w, -0.3), (0.38 * w, 0.03), (0.1, h), (-0.36 * w, h * 0.8))] for x, w, h in
             ((-1.0, 0.8, 0.05), (-0.55, 1.0, 0.1), (0.1, 1.04, 0.09), (0.6, 1.0, 0.11), (1.0, 0.8, 0.05))], SOIL, 60)


earth(house)
TALL = ((-0.78, -0.16), (-0.42, -0.2), (-0.08, -0.14), (0.3, -0.2), (0.7, -0.15))
SHORT = ((-0.62, 0.17), (-0.24, 0.2), (0.12, 0.16), (0.48, 0.19), (0.84, 0.15))


def lupins(to, sides, stems):
    for k, (x, z) in enumerate(TALL):
        r, high = 0.2 + 0.05 * chance(k, 1), 0.36 + 0.08 * chance(k, 2)
        to.lathe((X + x, 0.05, z), [(r * 0.5, 0.0), (r, high * 0.5), (r * 0.75, high * 0.85), (0.0, high)], LEAF[k % 3], sides=sides, crease=180, phase=k)
        for s in range(stems):
            a = 2.1 * s + k
            sx, sz, up = X + x + math.cos(a) * 0.1, z + math.sin(a) * 0.08, high + 0.02 + 0.2 * chance(k, s, 5)
            to.lathe((sx, up, sz), [(0.03, -0.05), (0.062, 0.05), (0.04, 0.24), (0.0, 0.4)], SPIRES[(k + (s == 2)) % 4], sides=5 if sides > 5 else 3, crease=180, phase=s)


def low_ones(to, sides, blooms):
    for k, (x, z) in enumerate(SHORT):
        r, high = 0.17 + 0.04 * chance(k, 8), 0.17 + 0.07 * chance(k, 9)
        to.lathe((X + x, 0.03, z), [(r * 0.7, 0.0), (r, high * 0.5), (r * 0.6, high * 0.92), (0.0, high)], LEAF[(k + 1) % 3], sides=sides, crease=180, phase=k)
        for s in range(blooms):
            a, d = 2.4 * s + k, r * (0.35 + 0.45 * (s % 2))
            to.lathe((X + x + math.cos(a) * d, 0.03 + high * (0.95 - 0.5 * (d / r) ** 2), z + math.sin(a) * d), [(0.05, 0.0), (0.045, 0.03), (0.0, 0.05)], LOW[k % 3],
                     sides=5, crease=180, phase=s)


lupins(house, 6, 3)
low_ones(house, 6, 5)
bed = house.node('bed', (X, 0, 0))

for node, reach in ((hedge, 0.5), (washing, 0.4), (bed, 0.4)):
    bake_shade([node], reach=reach, darkest=0.55)
darken_low(hedge, 0.0, 0.7, 0.22)

# --- From far away --------------------------------------------------------------------------------------------------------------------
simple = House()
X = AT['hedge']
for low, high, a, b in ((-0.25, 0.5, 0.29, 0.3), (0.5, 1.03, 0.3, 0.24)):
    simple.loft([[Vector((X + x, y, z)) for z, y in ((a, low), (b, high), (-b, high), (-a, low))] for x in (0.0, LONG)], HEDGE[1], 180)
seen_as([far_node(simple, 'far.hedge', origin=(X, 0, 0))], [hedge], reach=0.4, proud=0.1)
X = AT['washing']
posts(simple, 3)
hang(simple, True)
seen_as([far_node(simple, 'far.washing', origin=(X, 0, 0))], [washing], reach=0.3, proud=0.1)
X = AT['bed']
simple.box((X - 1.0, -0.3, -0.32), (X + 1.0, 0.08, 0.36), SOIL)
for k, (x, z) in enumerate(TALL):
    simple.lathe((X + x, 0.05, z), [(0.2, 0.0), (0.2, 0.3), (0.0, 0.42)], LEAF[k % 3], sides=4, crease=180, phase=k)
    simple.lathe((X + x, 0.4, z), [(0.13, 0.0), (0.0, 0.5)], SPIRES[k % 4], sides=3, crease=180, phase=k)
for k, (x, z) in enumerate(SHORT):
    simple.lathe((X + x, 0.03, z), [(0.19, 0.0), (0.17, 0.14, LOW[k % 3]), (0.0, 0.24)], LEAF[k % 3], sides=4, crease=180, phase=k)
far_node(simple, 'far.bed', origin=(X, 0, 0))

export('prop', __file__)
