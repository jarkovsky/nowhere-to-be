# The gate tower of the castle on the crag over the reservoir: a square tower of rubble with corners of dressed granite, the
# way in going through under an arch, set back outside in the square frame that the drawbridge was drawn up into; two
# loopholes over that, and a steep roof of red tiles that flares at the eaves, with a little dormer in it.
#
# Traced from the south gate of the castle of Zvíkov (see kit/cragstone for the photographs). What they give, with the
# tower's width as 1:
#   - from the road to the eaves it is as tall as it is wide
#   - the roof is half as tall as that and its ridge 0.37 long, over a front of 1.07
#   - the frame round the arch is of dressed granite, and its top is a third of the way up; the arch is a flat bow
#   - two loopholes stand a hand apart over the middle, with great stones on both sides of them
#   - the corners are of long and short stones of the same granite, grey beside the warm rubble
# The way through is wider than the real one: it keeps the 8 by 5.5 m clear that the vehicles are driven through. So the
# tower is less deep than it is wide, and its roof steeper in front than at the sides.
#
# Its places are those of src/world/landmarks/gorgecastle.js: X across the way, Y up from the courtyard, +Z into the courtyard.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.cragstone import DAMP, GRANITE, HOLLOW, IRON, MORTAR, OAK, TILES, UNDER, arch, granite, quoins, rubble  # noqa: E402
from kit.far import far_node, not_too_dark, seen_as  # noqa: E402
from kit.grand import hip_roof, shares  # noqa: E402
from kit.house import DARK, LAMP, PANES, House, Opening, Place, even_walls, rect, toned  # noqa: E402
from kit.lakestone import stone, triangles, weather  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

BUDGET = 4620
W, OUT, IN = 6.5, -3.5, 2.5
MID, DEEP = (OUT + IN) / 2, (IN - OUT) / 2
BOTTOM, SILL, CLEAR, CROWN, EAVE, RIDGE = -3.4, -2.9, 5.5, 1.1, 13.0, 19.7
WAY = 8.0
#: The frame that the drawbridge was drawn up into: half its width, its top, and how deep it is set in.
FRAME, LINTEL, SET = 4.55, 7.35, 0.24

ON = {
    'out': Place((0, 0, OUT), (-1, 0, 0)),
    'in': Place((0, 0, IN), (1, 0, 0)),
    'right': Place((W, 0, MID), (0, 0, -1)),
    'left': Place((-W, 0, MID), (0, 0, 1)),
}


def loophole(u, low, high, glass, wide=0.34):
    return Opening(rect(u - wide / 2, low, u + wide / 2, high), [(0.0, 0.0, GRANITE[2]), (0.0, -0.28, GRANITE[2])], glass)


def shell(house, plain=False):
    """The tower's walls and the way through them, as one shell. Gives back the openings of each wall."""
    way = arch(0, SILL, WAY, CLEAR, CROWN, 4 if plain else 8)
    through = Opening(way, [(0.0, 0.0, MORTAR)], MORTAR, arch=True)
    recess = Opening(rect(-FRAME, SILL - 0.01, FRAME, LINTEL), [(0.0, 0.0, GRANITE[0]), (0.0, -SET, GRANITE[0])], (GRANITE[0], [through], (1.5,)))
    openings = {
        'out': [] if plain else [loophole(-0.8, 9.0, 10.3, PANES[1]), loophole(0.8, 9.0, 10.3, DARK)],
        'in': [] if plain else [loophole(-2.3, 9.2, 10.5, PANES[2], 0.5), loophole(2.3, 9.2, 10.5, PANES[0], 0.5)],
        'right': [] if plain else [loophole(0.2, 10.3, 11.5, DARK)],
        'left': [] if plain else [loophole(-0.2, 10.3, 11.5, PANES[3])],
    }
    levels = (-0.4, 2.6, 8.4) if plain else (-0.4, 1.5, 4.0, 8.4, 11.6)
    faces = []
    for name, on in ON.items():
        half = W if name in ('out', 'in') else DEEP
        last = {'out': [recess], 'in': [through]}.get(name, [])
        house.surface(faces, on, [(BOTTOM, -half, half), (EAVE, -half, half)], openings[name] + last, MORTAR, levels)
        if last:
            # What fills the way is the last face laid: it is open.
            faces.pop()
    ends = [[ON['out'](u, v, -SET) for u, v in way], [ON['in'](-u, v) for u, v in way]]
    count = len(way)
    for i in range(count):
        j = (i + 1) % count
        faces.append(([ends[0][i], ends[0][j], ends[1][j], ends[1][i]], MORTAR if i != 0 else GRANITE[2]))
    for y in (BOTTOM, EAVE):
        faces.append(([Vector((x, y, z)) for x, z in ((-W, OUT), (W, OUT), (W, IN), (-W, IN))], MORTAR))
    house.solid(faces)
    return openings


def roof(house, courses, pieces):
    eaves = [(-W - 0.5, IN + 0.5), (W + 0.5, IN + 0.5), (W + 0.5, OUT - 0.5), (-W - 0.5, OUT - 0.5)]
    ridge = [(-2.4, MID), (2.4, MID), (2.4, MID), (-2.4, MID)]
    line = shares(EAVE - 0.35, RIDGE, courses, 0.13)
    hip_roof(house, eaves, ridge, line, TILES, pieces, UNDER, step=0.07)
    return eaves, ridge, line


start()
house = House()
openings = shell(house)
eaves, ridge, line = roof(house, 11, (4, 2, 4, 2))
# The tiles along the ridge and down the four hips, and a ball at each end of the ridge.
house.pipe([(-2.5, RIDGE + 0.03, MID), (2.5, RIDGE + 0.03, MID)], 0.13, TILES[1], 5)
for (x, z), (x1, z1) in zip(eaves, ridge):
    points = [Vector((x + (x1 - x) * s, y + 0.07, z + (z1 - z) * s)) for s, y in line[::2] + [line[-1]]]
    house.pipe(points, 0.11, TILES[1], 4)
for x in (-2.4, 2.4):
    house.lathe((x, RIDGE, MID), [(0.05, 0.0), (0.05, 0.3), (0.13, 0.4), (0.13, 0.5), (0.0, 1.1)], IRON, 5, 60)


def slope_at(side, share):
    """A point of the front (-1) or the rear (1) slope in the middle of it: how high, and where along Z."""
    for (s0, y0), (s1, y1) in zip(line, line[1:]):
        if share <= s1:
            y = y0 + (y1 - y0) * (share - s0) / (s1 - s0)
            break
    foot = IN + 0.5 if side > 0 else OUT - 0.5
    return y, foot + (MID - foot) * share


# The dormers, one on each long slope: a little window under a roof of three tiles.
for side in (-1, 1):
    y, z = slope_at(side, 0.34)
    at = Place((0.0, y, z), (side, 0, 0))
    house.box((-0.34, -0.1, -1.0), (0.34, 0.62, 0.16), '#cfc6b2', at)
    house.box((-0.16, 0.06, 0.1), (0.16, 0.5, 0.19), PANES[2] if side < 0 else DARK, at)
    for s in (-1, 1):
        house.loft([[at(u, v, d) for u, v in ((0.0, 0.98), (s * 0.56, 0.5), (s * 0.56, 0.58), (0.0, 1.07))] for d in (0.34, -1.35)], TILES[2])

# The dressed corners, and the stones round the frame, the arch and the loopholes.
for k, (x, z, one, two) in enumerate(((-W, OUT, (1, 0), (0, 1)), (W, OUT, (-1, 0), (0, 1)), (W, IN, (-1, 0), (0, -1)), (-W, IN, (1, 0), (0, -1)))):
    quoins(house, (x, z), one, two, -1.3, EAVE - 0.5, salt=k * 7, rise=0.64, long=0.9, short=0.5)
off = {name: [] for name in ON}


def on_wall(name):
    return lambda u, y, side, sunk=0.0: ON[name](u, y, -sunk)


def dressed(name, a, b, low, high, n, proud=0.045):
    stone(house, on_wall(name), 1, a, b, low, high, granite(n, 5), proud=proud, salt=n)


n = 0
for name in ('out', 'in'):
    half, top = (FRAME, LINTEL) if name == 'out' else (WAY / 2, None)
    y = -0.9
    while y < (LINTEL if top else CLEAR) - 0.3:
        for s in (-1, 1):
            long = 0.62 if (n // 2) % 2 else 0.4
            a, b = sorted((s * (half + 0.012), s * (half + long)))
            dressed(name, a, b, y + 0.012, y + 0.56, n)
            n += 1
        y += 0.57
    off[name].append((-half - 0.66, half + 0.66, -3.0, y + 0.02))
    if top:
        # A lintel of five long stones over the frame.
        for k in range(5):
            a = -half - 0.5 + (2 * half + 1.0) * k / 5
            dressed(name, a + 0.012, a + (2 * half + 1.0) / 5 - 0.012, LINTEL + 0.015, LINTEL + 0.5, n)
            n += 1
        off[name].append((-half - 0.6, half + 0.6, LINTEL - 0.2, LINTEL + 0.55))
# The stones of the arch: wedges round its bow, on the courtyard's side on the wall and outside in the frame.
bow = arch(0, SILL, WAY, CLEAR, CROWN, 11)[2:]
for name, back in (('in', 0.0), ('out', -SET)):
    at = ON[name]
    for k, (p, q) in enumerate(zip(bow, bow[1:])):
        centre = Vector((0, CLEAR + CROWN - ((WAY / 2) ** 2 + CROWN ** 2) / (2 * CROWN)))
        outer = [(Vector(c) - centre).normalized() * 0.5 + Vector(c) for c in (p, q)]
        ring = [Vector(p) + (Vector(q) - Vector(p)) * 0.02, Vector(q) - (Vector(q) - Vector(p)) * 0.02, outer[1], outer[0]]
        ring = [c + (centre - c).normalized() * (0.0 if i > 1 else -0.01) for i, c in enumerate(ring)]
        house.loft([[at(c.x, c.y, d) for c in ring] for d in (back - 0.05, back + 0.05)], granite(k, 21))
off['in'].append((-WAY / 2 - 0.1, WAY / 2 + 0.1, CLEAR - 0.6, CLEAR + CROWN + 0.55))
for name, holes in openings.items():
    for hole in holes:
        (a, low), (b, _), (_, high), _ = hole.outline
        for s, x in ((-1, a), (1, b)):
            for k in range(2):
                u0, u1 = sorted((x + s * 0.012, x + s * (0.42 if k else 0.3)))
                half = (high - low) / 2
                dressed(name, u0, u1, low + k * half, low + (k + 1) * half - 0.015, n)
                n += 1
        dressed(name, a - 0.35, b + 0.35, high + 0.015, high + 0.3, n, 0.055)
        dressed(name, a - 0.3, b + 0.3, low - 0.24, low - 0.012, n + 1, 0.07)
        n += 2
        off[name].append((a - 0.47, b + 0.47, low - 0.28, high + 0.33))

# In the way: the bottoms of the portcullis' bars, drawn up over the arch's line, and the two leaves of the gate folded back.
house.box((-3.3, CLEAR + 0.5, OUT + 0.95), (3.3, CLEAR + 0.66, OUT + 1.07), OAK)
for k in range(9):
    x = -3.2 + 0.8 * k
    house.loft([[Vector((x + a * 0.06, CLEAR + 0.9, OUT + 1.01 + b * 0.06)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))],
                [Vector((x + a * 0.06, CLEAR + 0.3, OUT + 1.01 + b * 0.06)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))],
                [Vector((x, CLEAR + 0.1, OUT + 1.01))] * 4], IRON)
for s in (-1, 1):
    x = s * (WAY / 2 - 0.02)
    at = Place((x, 0, 0.3), (0, 0, s))
    for k in range(6):
        a = -1.9 + k * 0.6
        house.box((a + 0.01, 0.06, -0.06), (a + 0.59, 4.7, 0.05 + 0.015 * (k % 2)), toned(OAK, 0.92 + 0.05 * (k % 3)), at)
    for y in (0.7, 2.4, 4.1):
        house.box((-1.9, y, 0.04), (1.6, y + 0.12, 0.085), IRON, at)
# A lantern under the crown of the arch.
house.beam((0, CLEAR + CROWN + 0.1, 0.6), (0, CLEAR + 0.6, 0.6), 0.03, 0.03, IRON, up=(0, 0, 1))
house.lathe((0, CLEAR + 0.2, 0.6), [(0.05, 0.0), (0.13, 0.05), (0.17, 0.36), (0.0, 0.38)], LAMP, 6)
house.lathe((0, CLEAR + 0.54, 0.6), [(0.22, 0.0), (0.06, 0.14), (0.0, 0.14)], IRON, 6)

count = max(0, (BUDGET - triangles(house)) // 6)
rows = (-0.4, 1.5, 4.0, 8.4, 11.6)
for name, share, low in (('out', 0.36, -1.0), ('in', 0.36, 0.1), ('right', 0.14, 8.2), ('left', 0.14, 8.2)):
    half = (W if name in ('out', 'in') else DEEP) - 0.8
    marks = [(u, y) for u in (-half - 0.8, half + 0.8) for y in rows]
    rubble(house, on_wall(name), -half, half, low, EAVE - 0.45, int(count * share), marks, off[name], salt=len(name) * 3 + 2)

body = house.node('body')
bake_shade([body], floor=False, reach=1.2, darkest=0.45)
STOPS = [(BOTTOM, 0.6), (-0.4, 0.78), (1.5, 0.93), (4.0, 1.0), (11.6, 1.0), (EAVE, 0.74)]


def on_outside(node, colour):
    """Shades the outside walls of `node` by their height; those of the way through keep the shade they were given."""
    mesh = node.data
    keep = {}
    layer = mesh.attributes['_SHADE'].data
    for one in mesh.polygons:
        xs = [mesh.vertices[v].co for v in one.vertices]
        if all(abs(c.x) < WAY / 2 + 0.01 and c.z < CLEAR + CROWN + 0.02 for c in xs):
            for loop in one.loop_indices:
                keep[loop] = layer[loop].value
    even_walls(node, colour, STOPS)
    for loop, value in keep.items():
        layer[loop].value = value


on_outside(body, MORTAR)
weather(body, lambda p: (p.x + p.z * 1.3, p.y), lambda u: EAVE + 20, DAMP, foot=-0.3, reach=(2.4, 1.0), strength=(0.45, 0.0), mottle=0.09, salt=6)

# --- From far off: the walls and the way through them, the frame, the roof, the dressed corners as they are at that size ------
shell(house, plain=True)
roof(house, 5, 1)
for side in (-1, 1):
    y, z = slope_at(side, 0.34)
    at = Place((0.0, y, z), (side, 0, 0))
    house.loft([[at(u, v, d) for u, v in ((-0.45, 0.0), (0.45, 0.0), (0.5, 0.56), (0.0, 1.03), (-0.5, 0.56))] for d in (-1.0, 0.25)], TILES[2])
for s in (-1, 1):
    house.box((-1.9, 0.06, -0.06), (1.7, 4.7, 0.05), OAK, Place((s * (WAY / 2 - 0.02), 0, 0.3), (0, 0, s)))
far = far_node(house, 'far')
seen_as([far], [body])
not_too_dark([far])

export('landmark', __file__)
