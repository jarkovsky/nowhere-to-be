# The spillway of the gorge's great dam, in the lengths it is laid from: its headworks, three bays between piers under the
# crest with a steel gate raised in each; its chute of stone setts between low walls; and the basin at the foot of it with the
# sill that the water spills over into the river.
#
# Traced from the dam over Brno, of 1940 (see kit/damworks for the other photographs):
#   https://commons.wikimedia.org/wiki/File:Brno-Kníničky,_hráz_přehrady,_odtok_2024-09-17_15.26.10.jpg
#   https://commons.wikimedia.org/wiki/File:Brno,_přehrada,_pohled_na_hráz_od_řeky_(01).jpg
# What the photographs give, with a bay as 1:
#   - the piers are a quarter as thick, their noses over the chute square with the edges taken off, and each ends in a head
#     under the beam of the crest that stands a little out all round
#   - a pier's foot goes on down the chute as a low ridge that thins out to nothing
#   - over the bays runs one deep beam, and the crest's slab on that
#   - the chute is laid in setts, black where the water runs and dry grey under the piers, with white lime between the two
#   - the walls at its sides come down from the crest in a curve and run on low beside it
#   - the gates are steel, ribbed across; here each hangs from two arms
#
#   head    from the crest's edge to 11.8 m out of the dam's line, the walls coming down to the height they keep
#   chute   a length of the chute, 3.76 m out and 5.22 m down
#   basin   a length of the basin, 3.5 m, its floor under the water
#   sill    its end
#   far.<each>
#
# `head` is about the middle of the dam's line and the top of the walkway, `chute` about the middle of its floor where it
# begins, `basin` and `sill` about the middle of the water where they do. X across, Y up, Z down the river.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.damworks import ALGAE, CONCRETE, COPING, HOLLOW, LIME, STEEL, STEEL_DARK, WET, cast, ran, streak  # noqa: E402
from kit.far import far_node  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402

BATTER, HALF, WALL = 0.72, 6.0, 0.6
OUTER = HALF + WALL
BAYS, PIERS, THICK = (-4.3, 0.0, 4.3), (-2.15, 2.15), 0.45
LIP, NOSE, END, BEAM = 7.8, 9.4, 11.8, -0.95
RUN, DROP = 3.76, 3.76 / BATTER
SETTS = ['#77715f', '#6c6756', '#80796a', '#736c5b']
DRY = ['#a29b8a', '#989181', '#aaa392']


def chute_at(z):
    """How high the chute's floor is, from the top of the walkway."""
    return -(z - 5.0) / BATTER + 0.25


def prism(house, x0, x1, outline, colour, crease=30, tones=None):
    """A block from `x0` to `x1` with the outline (z, y)."""
    a, b = ([Vector((x, y, z)) for z, y in outline] for x in (x0, x1))
    faces = [(a, colour), (b, colour)]
    for i in range(len(outline)):
        j = (i + 1) % len(outline)
        faces.append(([a[i], a[j], b[j], b[i]], tones[i] if tones and tones[i] else colour))
    return house.solid(faces, crease)


def setts(house, top, bottom, courses, salt, thick=0.6):
    """The floor of the chute from `top` (z, y) to `bottom`, in so many courses: from far off, of none, only what is wet and
    what is dry under the piers."""
    (z0, y0), (z1, y1) = top, bottom
    # Its edges are a hair inside the walls.
    plain, courses, across, end = not courses, courses or 1, 15 if courses else 5, HALF - 0.025
    edges = [-end, -2.8, -1.2, 1.2, 2.8, end] if plain else [-end + 2 * end * k / across for k in range(across + 1)]
    grid = [[Vector((x, y0 + (y1 - y0) * c / courses, z0 + (z1 - z0) * c / courses)) for x in edges] for c in range(courses + 1)]
    faces = []
    for c in range(courses):
        for k in range(across):
            middle = (edges[k] + edges[k + 1]) / 2
            dry = min(abs(middle - p) for p in PIERS) < 0.7
            tones = DRY if dry else SETTS
            tone = '#a19a89' if dry else '#736e5d'
            if not plain:
                tone = toned(tones[int(chance(c, k, salt) * len(tones))], 0.97 + 0.06 * chance(k, c, salt + 2))
            faces.append(([grid[c][k], grid[c][k + 1], grid[c + 1][k + 1], grid[c + 1][k]], tone))
    low = [[p - Vector((0, thick, 0)) for p in (row[0], row[-1])] for row in (grid[0], grid[-1])]
    faces.append(([low[0][0], low[0][1], low[1][1], low[1][0]], CONCRETE[3]))
    faces.append((grid[0] + [low[0][1], low[0][0]], CONCRETE[3]))
    faces.append((grid[-1] + [low[1][1], low[1][0]], CONCRETE[3]))
    for e in (0, 1):
        faces.append(([row[-e] for row in grid] + [low[1][e], low[0][e]], CONCRETE[3]))
    house.solid(faces, 20)


def side_walls(house, outline, salt):
    """The two walls beside the water, with the outline (z, y): its first corners, along the top, from the dam down."""
    for s in (-1, 1):
        a, b = sorted((s * (HALF - 0.03), s * OUTER))
        prism(house, a, b, outline, cast(salt, s + 3), tones=[COPING] + [None] * 3)


def head(distant):
    house = House()
    # The crest over it: the walkway, its slab, and the beam over the bays.
    house.box((-OUTER + 0.01, -0.3, 4.3), (OUTER - 0.01, 0.03, LIP + 0.16), COPING)
    house.box((-OUTER + 0.05, BEAM, 4.6), (OUTER - 0.05, -0.28, LIP), CONCRETE[0])
    # What closes the bays at the back, a dark wall as far out as the hillside under the crest comes up behind it, and the lip the water comes over.
    lip = chute_at(LIP)
    house.box((-OUTER + 0.02, lip - 1.6, 4.62), (OUTER - 0.02, BEAM + 0.05, 7.05), HOLLOW)
    prism(house, -HALF, HALF, [(6.9, lip - 1.5), (6.9, lip + 0.02), (LIP - 0.5, lip + 0.02), (LIP, lip), (LIP, lip - 1.5)], SETTS[1])
    setts(house, (LIP - 0.02, lip + 0.02), (END, chute_at(END)), 0 if distant else 6, 3)
    # The piers.
    for p in PIERS:
        cut = 0.14
        foot = chute_at(NOSE) - 0.7
        plan = [(p - THICK, 5.0), (p + THICK, 5.0), (p + THICK, NOSE - cut), (p + THICK - cut, NOSE), (p - THICK + cut, NOSE), (p - THICK, NOSE - cut)]
        if distant:
            plan = [(p - THICK, 5.0), (p + THICK, 5.0), (p + THICK, NOSE), (p - THICK, NOSE)]
        house.loft([[Vector((x, y, z)) for x, z in plan] for y in ((foot, -0.34) if distant else (foot, -4.0, -2.5, -0.9))], CONCRETE[2], 20)
        if not distant:
            grown = [(x + math.copysign(0.09, x - p), z + (0.09 if z > 6 else 0)) for x, z in plan]
            house.loft([[Vector((x, y, z)) for x, z in ring] for ring, y in ((plan, -0.95), (grown, -0.78), (grown, -0.31))], COPING, 20)
        # The ridge its foot goes on as.
        y0, y1 = chute_at(NOSE - 0.1), chute_at(END)
        house.loft([[Vector((p - THICK, y0 - 0.3, NOSE - 0.1)), Vector((p + THICK, y0 - 0.3, NOSE - 0.1)), Vector((p + THICK, y0 + 0.55, NOSE - 0.1)), Vector((p - THICK, y0 + 0.55, NOSE - 0.1))],
                    [Vector((p - 0.1, y1 - 0.3, END - 0.3)), Vector((p + 0.1, y1 - 0.3, END - 0.3)), Vector((p + 0.1, y1 + 0.47, END - 0.3)), Vector((p - 0.1, y1 + 0.47, END - 0.3))]], DRY[2])
    # The walls: as tall as the crest beside the bays, then down in a curve to the height they keep.
    low = chute_at(END) + 1.2
    curve = [(NOSE, -0.34)] + ([] if distant else [(NOSE + 0.35, -2.6), (NOSE + 0.9, -5.2), (NOSE + 1.6, -7.05)]) + [(END, low)]
    if distant:
        curve = [(NOSE, -0.34), (NOSE + 0.9, -5.2), (END, low)]
    for s in (-1, 1):
        a, b = sorted((s * (HALF - 0.03), s * OUTER))
        outline = [(4.7, -0.34)] + curve + [(END, chute_at(END) - 1.4), (4.7, chute_at(6.0) - 2.2)]
        prism(house, a, b, outline, cast(3, 5), 40)
        if not distant:
            def on(u, y, proud, s=s, x=OUTER):
                return Vector((s * (x + proud), y, u))
            for n, (u, top, long, wide, paint) in enumerate(((6.2, -0.36, 2.0, 0.3, LIME), (8.3, -0.36, 3.2, 0.34, WET), (9.0, -0.36, 2.2, 0.28, LIME))):
                streak(house, on, ran(u, top, long, wide, n + 31), paint)
    # The gates, drawn up: a curved skin with ribs across it, hung from two arms to the piers' noses.
    axle = Vector((0, -2.1, 9.15))
    for b in BAYS:
        half = 1.68
        skin = []
        steps = 2 if distant else 5
        for k in range(steps + 1):
            turn = math.radians(148 - 32 * k / steps)
            skin.append((axle.z + math.cos(turn) * 2.35 + 0.0, axle.y + math.sin(turn) * 2.35 - 1.0))
        outline = skin + [(z - 0.1, y - 0.03) for z, y in reversed(skin)]
        prism(house, b - half, b + half, outline, STEEL, 40)
        if distant:
            continue
        for z, y in skin[:-1:2]:
            house.box((b - half + 0.04, y - 0.05, z - 0.02), (b + half - 0.04, y + 0.05, z + 0.12), STEEL_DARK)
        for s in (-1, 1):
            x = b + s * (half - 0.3)
            house.beam((x, skin[1][1], skin[1][0] + 0.04), (x, axle.y - 1.1, axle.z), 0.12, 0.16, STEEL_DARK)
            house.beam((x, axle.y - 1.1, axle.z), (b + s * (half + 0.3), axle.y - 1.1, axle.z), 0.16, 0.16, STEEL_DARK)
    # The lime between where it is wet and where it is dry, and what has run down the piers.
    def floor(u, y, proud):
        return Vector((u, y + proud, 5.0 + (0.25 - y) * BATTER + proud))

    for n, u in enumerate((-2.95, -1.3, 1.3, 2.95)):
        streak(house, floor, ran(u, -4.4 - 0.5 * chance(n, 3.3), 4.5, 0.3, n + 50, steps=2), LIME, 0.03 if distant else 0.01)
    if not distant:
        for p in PIERS:
            def nose(u, y, proud):
                return Vector((u, y, NOSE + proud))
            streak(house, nose, ran(p + 0.08, -0.97, 2.6, 0.34, 3 + p), LIME, 0.022)
            streak(house, nose, ran(p - 0.16, -2.2, 2.6, 0.24, 5 + p), WET)
    return house


def chute(distant):
    house = House()
    setts(house, (0, 0), (RUN, -DROP), 0 if distant else 6, 7)
    side_walls(house, [(0, 1.3), (RUN, 1.3 - DROP), (RUN, -DROP - 1.9), (0, -1.9)] if distant else [(0, 1.2), (RUN, 1.2 - DROP), (RUN, -DROP - 1.9), (0, -1.9)], 4)
    def floor(u, y, proud):
        return Vector((u, y + proud, -y * BATTER + proud))

    if distant:
        for u in (-3.0, 1.3):
            streak(house, floor, [(0.0, u - 0.16, u + 0.17), (-DROP, u - 0.16, u + 0.17)], LIME)
    else:
        for s in (-1, 1):
            a, b = sorted((s * (HALF - 0.06), s * (OUTER + 0.03)))
            prism(house, a, b, [(0, 1.2), (RUN, 1.2 - DROP), (RUN, 1.3 - DROP), (0, 1.3)], COPING)
        for n, (u, top, long) in enumerate(((-3.0, 0, DROP), (1.3, 0, DROP), (3.05, -0.5, 3.0), (-4.9, -1.2, 3.6), (-1.3, -0.2, 2.4))):
            whole = long == DROP
            rows = [(0.0, u - 0.17, u + 0.17), (-DROP * 0.5, u - 0.1, u + 0.22), (-DROP, u - 0.17, u + 0.17)] if whole else ran(u, top, long, 0.36, n + 70)
            streak(house, floor, rows, LIME)
    return house


def basin(distant):
    house = House()
    long = 3.5
    house.box((-HALF + 0.025, -2.3, 0), (HALF - 0.025, -0.32, long), ALGAE)
    for s in (-1, 1):
        a, b = sorted((s * (HALF - 0.03), s * OUTER))
        prism(house, a, b, [(0, 0.9), (long, 0.9), (long, 0.06), (long, -3.0), (0, -3.0), (0, 0.06)], cast(5, s + 3), 30)
        prism(house, *sorted((s * (HALF - 0.06), s * (OUTER + 0.03))), [(0, 0.9), (long, 0.9), (long, 1.0), (0, 1.0)], COPING)
        # The line the water leaves.
        house.box((min(s * (HALF - 0.045), s * HALF), -0.3, 0.01), (max(s * (HALF - 0.045), s * HALF), 0.16, long - 0.01), ALGAE)
        if not distant:
            def on(u, y, proud, s=s):
                return Vector((s * (OUTER + proud), y, u))
            for n, (u, l, w) in enumerate(((0.9, 1.3, 0.3), (2.4, 0.9, 0.3))):
                streak(house, on, ran(u, 0.88, l, w, n + 90), (WET, LIME)[n])
    return house


def sill(distant):
    house = House()
    half = 4.6
    for s in (-1, 1):
        a, b = sorted((s * half, s * OUTER))
        prism(house, a, b, [(0, 0.9), (WALL, 0.9), (WALL, -3.4), (0, -3.4)], cast(6, s + 3))
        house.box((a - 0.03, 0.89, -0.03), (b + 0.03, 1.0, WALL + 0.03), COPING)
    weir = [(0, -0.06), (0.12, 0.0), (WALL - 0.14, -0.02), (WALL, -0.16), (WALL + 0.1, -1.9), (WALL + 0.1, -3.4), (0, -3.4)]
    prism(house, -half, half, [weir[k] for k in (0, 2, 3, 5, 6)] if distant else weir, ALGAE, 30)
    return house


start()
for n, (name, make) in enumerate((('head', head), ('chute', chute), ('basin', basin), ('sill', sill))):
    aside = 16.0 * n
    for distant in (False, True):
        house = make(distant)
        for corner in house.shape.verts:
            corner.co.x -= aside
        if distant:
            far_node(house, 'far.' + name, origin=(aside, 0, 0))
        else:
            # Without baked shade: the lengths laid in a row are to be as light at their ends as between.
            house.node(name, origin=(aside, 0, 0))

export('landmark', __file__)
