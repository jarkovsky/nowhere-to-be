# What the beavers have built and felled at the head of the gorge's north arm: their lodge on the bank, their dam of sticks
# across the water, and the stumps they left.
#
# Traced from these:
#   the lodge, in the wetland at Starina: https://commons.wikimedia.org/wiki/File:Starina,_bobrí_hrad..jpg
#   the dam, on a brook at Zottegem:      https://commons.wikimedia.org/wiki/File:Molenbeek_Zottegem_11.jpg
#   the stump, by the Isar in Munich:     https://commons.wikimedia.org/wiki/File:Tree_gnawed_by_a_beaver_in_Munich_05.jpg
# What the photographs give:
#   - the lodge is a low wide mound of mud, a quarter as high as it is wide, with its top to one side
#   - the sticks on it lie every way, most of them flat along the slope and across one another, as thick as an arm and many of
#     them longer than a man; peeled, they have gone pale and grey in the sun, and dead grass and green fill the gaps between
#   - round its foot, by the water, lies a skirt of fresh ones, peeled and nearly white
#   - the dam is sticks laid along it and poked into it from below, with mud and turf on the water's side up to its edge
#   - a gnawed trunk tapers from above and below to a waist, in bites as wide as two teeth that leave it ribbed, pale
#     where it is fresh; a felled one ends there in a point
#
#   lodge     5 m across, about its middle on the ground
#   dam       a length of the dam, 4 m from its left end along X, the deep water behind it, Y from the water
#   stump.a, stump.b     about their middles on the ground: one gnawed to a point, one with its end still to fall
#   far.lodge, far.dam
#
# X to the right, Y up, Z to the front (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

MUD, MUD_WET, TURF, STRAW = '#8a7656', '#77664b', '#8b8453', '#a08c60'
OLD = ['#b5a78f', '#a39378', '#c4b8a1', '#9a8a70', '#b0a187']
#: The mound and its sticks as one, from a long way off.
MIXED = '#9a8a68'
FRESH = ['#dcc79c', '#d2ba8a', '#e4d4ae']
BARK, CUT, CUT_OLD = '#6a5a49', '#d2b582', '#a98e66'
TOP = (0.35, 1.22, -0.2)
WIDE, DEEP = 2.55, 2.3


def cone(a, s):
    """A point of the lodge: `a` round it, `s` of the way down from its top."""
    lumpy = 1 + 0.07 * math.sin(3 * a + 1.0) + 0.05 * math.sin(5 * a)
    x, z = math.cos(a) * WIDE * lumpy, math.sin(a) * DEEP * lumpy
    # Round on top, and steepest over its foot.
    fall = s ** 1.7
    return Vector((TOP[0] * (1 - s) + x * s, TOP[1] * (1 - fall), TOP[2] * (1 - s) + z * s))


def stick(house, a, b, thick, colour, sides=3):
    """A stick from one point to another, gnawed to a slant at either end."""
    a, b = Vector(a), Vector(b)
    way = (b - a).normalized()
    side = way.cross(Vector((0, 1, 0)))
    side = side.normalized() if side.length > 0.05 else Vector((1, 0, 0))
    up = side.cross(way)
    ring = [side * math.cos(t) * thick + up * math.sin(t) * thick for t in (math.pi / 2 + 2 * math.pi * k / sides for k in range(sides))]
    return house.loft([[a + c + way * (0.05 if k else 0.0) for k, c in enumerate(ring)], [b + c * 0.72 - way * (0.05 if k else 0.0) for k, c in enumerate(ring)]], colour, 100)


def lodge(distant):
    house = House()
    around, down = (9, 3) if distant else (14, 4)
    rings = [[cone(2 * math.pi * k / around, (i + 1) / down) for k in range(around)] for i in range(down)]
    low = [Vector((p.x * 1.03, -0.7, p.z * 1.03)) for p in rings[-1]]
    top = cone(0, 0)
    faces = []
    for k in range(around):
        j = (k + 1) % around
        faces.append(([top, rings[0][j], rings[0][k]], MIXED if distant else MUD))
        for i, (one, two) in enumerate(zip(rings, rings[1:] + [low])):
            # Mud, dead grass and green by turns, and wet over the water.
            tone = MUD_WET if i >= down - 1 else MIXED if distant else (MUD, TURF, MUD, STRAW)[int(chance(i, k, 1.1) * 4)]
            faces.append(([one[k], one[j], two[j], two[k]], tone))
    faces.append((low, MUD_WET))
    house.solid(faces, 40)
    count = 18 if distant else 52
    for n in range(count):
        # Golden turns round the top, so that they lie all over it, and each turned its own way along the slope.
        a, s0 = n * 2.39996, 0.1 + 0.8 * math.sqrt((n + 0.5) / count)
        turn = math.pi * chance(n, 5.3)
        half = 0.5 + 0.5 * chance(n, 4.1)
        thick = (0.06 if distant else 0.046) + 0.024 * chance(n, 6.1)
        # Both its ends on the mound, and lifted by half of what the mound swells between them.
        by, down_it = max(-0.9, min(0.9, math.cos(turn) * half / (WIDE * s0))), math.sin(turn) * half / WIDE
        p, q = cone(a - by, max(0.02, s0 - down_it)), cone(a + by, min(1.02, s0 + down_it))
        swell = max(0, cone(a, s0).y - (p.y + q.y) / 2)
        over = Vector((0, min(0.09, swell * 0.6) + thick * 0.5, 0))
        stick(house, p + over, q + over, thick, (OLD + FRESH[:1])[int(chance(n, 7.7) * 6)])
    for n in range(7 if distant else 20):
        a = n * 2 * math.pi / (7 if distant else 20) + 0.2 * chance(n, 8.3)
        out = cone(a, 0.95 if distant else 1.0)
        along = Vector((-math.sin(a), 0, math.cos(a)))
        long = 0.5 + 0.5 * chance(n, 9.1)
        lift = 0.06 + 0.1 * chance(n, 3.7)
        stick(house, out - along * long + Vector((0, lift, 0)), out * 1.04 + along * long + Vector((0, lift * 0.4, 0)), 0.05 if distant else 0.032, FRESH[n % 3])
    return house


def dam(distant):
    """4 m of it, its crest 0.45 m over the water at the back and its foot 1.5 m under. What it has in front lies down its slope."""
    house = House()
    long = 4.0
    ring = [(-0.55, -1.5), (-0.5, -0.05), (-0.32, 0.3), (0.0, 0.36), (0.3, 0.1), (1.0, -1.5)]
    steps = 2 if distant else 5
    rows = []
    for i in range(steps + 1):
        x = long * i / steps
        ends = i in (0, steps)
        rows.append([Vector((x, y + (0 if ends or y < -1 else 0.1 * (chance(i, k, 2.2) - 0.5)), z + (0 if ends or y < -1 else 0.12 * (chance(i, k, 3.1) - 0.5)))) for k, (z, y) in enumerate(ring)])
    tones = [MUD_WET, TURF, MUD, MUD, MUD_WET, MUD_WET]
    faces = []
    for i in range(steps):
        for k in range(len(ring)):
            j = (k + 1) % len(ring)
            faces.append(([rows[i][k], rows[i][j], rows[i + 1][j], rows[i + 1][k]], toned(tones[k], 0.95 + 0.1 * chance(i, k, 5.5))))
    faces += [(rows[0], MUD_WET), (rows[-1], MUD_WET)]
    house.solid(faces, 40)
    # Along it, over one another.
    for n in range(7 if distant else 17):
        share = chance(n, 1.3)
        y, z = 0.42 - 0.9 * share, 0.02 + 0.5 * share
        x = long * (n + 0.5) / (7 if distant else 17)
        half = 0.65 + 0.35 * chance(n, 2.1)
        a, b = max(0.02, x - half), min(long - 0.02, x + half)
        rise, skew = 0.14 * (chance(n, 4.7) - 0.5), 0.5 * (chance(n, 3.3) - 0.5) * (1 - share)
        stick(house, (a, y - rise, z + 0.06 + skew), (b, y + rise, z + 0.02 - skew), (0.065 if distant else 0.04) + 0.02 * chance(n, 6.9), (OLD + FRESH[:1])[int(chance(n, 7.1) * 5)])
    # Thrown across it from below, lying on it at every slant, a few with their ends in the air.
    for n in range(4 if distant else 13):
        x = long * (n + 0.5) / (4 if distant else 13) + 0.2 * (chance(n, 8.8) - 0.5)
        lean = 1.9 * (chance(n, 9.7) - 0.5)
        foot, tip = min(long - 0.05, max(0.05, x + lean)), min(long - 0.05, max(0.05, x - lean * 0.45))
        up = 0.24 * chance(n, 3.9) if n % 4 == 0 else 0
        stick(house, (foot, -0.3, 0.78), (tip, 0.6 + up, -0.18 - 0.25 * chance(n, 5.9)), (0.06 if distant else 0.036) + 0.018 * chance(n, 2.7), (FRESH[:2] + OLD)[int(chance(n, 1.9) * 7)])
    return house


def gnawed(pointed):
    """A stump, ribbed by their teeth: up to a point, or to a waist and out again to where the trunk broke."""
    house = House()
    sides, r = 10, 0.16 if pointed else 0.2
    if pointed:
        profile = [(1.25, -0.2, BARK), (1.02, 0.06, BARK), (1.0, 0.24, CUT), (0.8, 0.34, CUT), (0.55, 0.42, CUT), (0.3, 0.5, CUT), (0.05, 0.57, CUT)]
    else:
        profile = [(1.3, -0.2, BARK), (1.05, 0.08, BARK), (1.0, 0.26, CUT_OLD), (0.72, 0.36, CUT_OLD), (0.36, 0.45, CUT), (0.4, 0.52, CUT), (0.8, 0.64, CUT_OLD), (1.0, 0.74, BARK), (0.995, 1.02, CUT_OLD)]
    rings, tones = [], []
    for i, (share, y, tone) in enumerate(profile):
        bitten = tone != BARK and share < 0.99 and (pointed or i != 4)
        ring = []
        for k in range(sides):
            a = 2 * math.pi * k / sides
            # A bite goes in between two ribs, and those of the next row lie across them.
            by = (0.8 if (k + i) % 2 else 1.06) if bitten else 1 + 0.05 * math.sin(2 * a)
            ring.append(Vector((math.sin(a) * r * share * by, y + (0.02 * ((k + i) % 2) if bitten else 0), math.cos(a) * r * share * by)))
        rings.append(ring)
        tones.append(tone)
    # Below its waist and above it, each a solid of its own.
    waist = len(rings) - 1 if pointed else 4
    for first, last in ((0, waist), (waist, len(rings) - 1)):
        if first == last:
            continue
        faces = [(rings[first], tones[first]), (rings[last], tones[last])]
        for i in range(first, last):
            for k in range(sides):
                j = (k + 1) % sides
                faces.append(([rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]], tones[i]))
        house.solid(faces, 25)
    # Chips round its foot.
    for n in range(7):
        a, out = n * 2.4, r + 0.08 + 0.22 * chance(n, 2.3)
        x, z = math.sin(a) * out, math.cos(a) * out
        house.beam((x - 0.04, 0.015, z), (x + 0.04, 0.03, z + 0.03), 0.045, 0.016, CUT)
    return house


start()
for name, make, aside in (('lodge', lodge, 0.0), ('dam', dam, 8.0)):
    nodes = []
    for distant in (False, True):
        house = make(distant)
        for corner in house.shape.verts:
            corner.co.x -= aside
        if distant:
            far = far_node(house, 'far.' + name, origin=(aside, 0, 0))
            seen_as([far], nodes)
        else:
            near = house.node(name, origin=(aside, 0, 0))
            bake_shade([near], floor=False, reach=0.35, darkest=0.8)
            nodes.append(near)
for name, pointed, aside in (('stump.a', True, 16.0), ('stump.b', False, 18.0)):
    house = gnawed(pointed)
    for corner in house.shape.verts:
        corner.co.x -= aside
    bake_shade([house.node(name, origin=(aside, 0, 0))], reach=0.3, darkest=0.6)

export('landmark', __file__)
