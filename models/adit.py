# The mouth of an old mine in the foot of a hill, boarded up a metre inside, and the small things in the yard before
# it, each a node that the game sets down by itself.
#
# Traced from the Neubeschert-Glück adit at Altenberg in the Ore Mountains, photographed in June 2006:
# commons.wikimedia.org/wiki/File:Altenberg_NG-Stollen_(1)_2006-06-28.jpg. Taken from it, the rails as the measure:
#   the wall        rough stones, reddish grey, no two alike, a hand to two feet long, in wide pale joints; about
#                   twice as high as the mouth and three times as wide
#   the coping      one pale slab along the top, a hand thick, standing out over the face a little
#   the mouth       a low arch of nine cut stones on upright sides, a little higher than it is wide; the rails run
#                   in at its middle
#   the wing        at the left the wall goes on as a lower one of dark stones laid dry, turned away from the
#                   mouth, with a bank of earth and grass behind it, falling as it goes. Here one on the right too
# It is open there, behind a gate of iron bars. Here it is closed, as such workings are when they are given up:
# planks nailed across a set of pit props.
# The barrel is the oak one in commons.wikimedia.org/wiki/File:Barrel_(AM_613347).jpg: two hoops close together at
# either end, a broad middle, its head sunk in. The pick is .../File:Pick_(AM_607366-1).jpg: a head two thirds as long
# as its handle, drooping to a point at one end and an edge at the other.
#
#   mouth    the wall, its wings, the mouth; the origin is in the middle of the mouth, 0.6 m before the wall
#   track    a length of the rails on two sleepers, laid end to end from the mouth; it runs from its origin to
#            the front
#   buffer   what stops the carts where the rails end: a baulk on two posts, each with a strut behind it
#   spoil    the heap of rock that was tipped out of them
#   barrel   one, to stand by a wall
#   pick     leaning on a wall, which is at the back of it, at Z 0
#
# X is to the right as one looks at the front, Y up, Z to the front (see kit/house).
#
# Blender -b --factory-startup -P models/adit.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, Opening, Place, chance, toned  # noqa: E402
from kit.valley import squared  # noqa: E402
from kit.wayside import mound, rock  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

STONES = ['#988778', '#8f7f74', '#9f8d7f', '#8c7e75', '#9a8375']
DRY = ['#82776c', '#796f66', '#8b8075', '#7e7164']
MORTAR, SHADOW, COPING = '#c3b8a5', '#4d4640', '#bdb5a4'
EARTH, MOSS, DARK = '#8b7f4c', '#7d8148', '#120f0d'
TIMBER, PROP, PLANKS = '#8a7050', '#5f4b37', ['#8e7753', '#9b8561', '#836c4b']
IRON = '#4a4743'
RUBBLE = ['#8c877b', '#7f796e', '#989082', '#756f65']

#: The wall: how far it reaches to either side, its top, its foot in the ground, its face and how deep it is.
HALF, TOP, FOOT, FACE, DEEP = 3.4, 4.42, -0.7, -0.6, 3.6
#: The mouth: how far to either side, where its arch begins and how high that rises.
OPEN, SPRING, CROWN = 1.1, 2.2, 2.82
RISE = CROWN - SPRING
ROUND = (OPEN ** 2 + RISE ** 2) / (2 * RISE)
CENTRE = CROWN - ROUND
TURN = math.asin(OPEN / ROUND)
#: How deep the stones of the arch are.
RING = 0.42
#: Where the boards are, how deep the dark behind them.
BOARDS, END = -1.6, 2.5
#: The wings: where they begin and end, and how high they are there.
WING = ((HALF - 0.05, FACE - 0.05, 3.25), (5.85, -3.1, 1.45))


def arched(count):
    """The outline of the mouth, its arch in `count` pieces."""
    bow = [(ROUND * math.sin(a), CENTRE + ROUND * math.cos(a)) for a in (TURN - 2 * TURN * k / count for k in range(count + 1))]
    return [(-OPEN, -0.15), (OPEN, -0.15)] + bow


def clear(v):
    """How far from the middle the stones of the wall keep at the height `v`: outside the arch."""
    low = CENTRE + (ROUND + RING) * math.cos(TURN)
    if v < low:
        return OPEN + 0.01 + max(0.0, v - SPRING) * 0.9
    outer = ROUND + RING + 0.02
    return math.sqrt(max(0.0, outer ** 2 - (v - CENTRE) ** 2))


def body(house, count, lined=True):
    """The wall behind its stones, with the mouth in it."""
    front = Place((0, 0, FACE), (1, 0, 0))
    rings = [(0, 0, toned(STONES[1], 0.8)), (0, -0.8, SHADOW), (0, -END, SHADOW)] if lined else [(0, 0, SHADOW), (0, BOARDS - FACE, SHADOW)]
    hole = Opening(arched(count), rings, DARK, arch=True)
    house.slab_wall(front, [(FOOT, -HALF, HALF), (TOP, -HALF, HALF)], [hole], MORTAR, DEEP)
    return front


def prism(house, foot, corners, side, top, cuts=1):
    """A block of earth: `corners` are (x, height, z) round its top. Each triangle of a top of four corners is drawn in
    `cuts` strips, so that a far shape can have each in a shade of its own."""
    low, high = [Vector((x, foot, z)) for x, _, z in corners], [Vector(corner) for corner in corners]
    faces = [(low, side)]
    if cuts == 1:
        faces.append((high, top))
    else:
        for tip, one, two in ((high[0], high[3], high[1]), (high[2], high[1], high[3])):
            lines = [(tip.lerp(one, k / cuts), tip.lerp(two, k / cuts)) for k in range(cuts + 1)]
            faces += [([a, c, d, b] if k else [a, c, d], top) for k, ((a, b), (c, d)) in enumerate(zip(lines, lines[1:]))]
    for i in range(len(corners)):
        j = (i + 1) % len(corners)
        faces.append(([low[i], low[j], high[j], high[i]], side))
    house.solid(faces)


def banks(house, side, cuts=1):
    """The earth behind a wing, falling away from the wall to the hill."""
    (x0, z0, y0), (x1, z1, y1) = WING
    prism(house, FOOT, [(side * x0, y0 - 0.1, z0 - 0.12), (side * (x1 - 0.1), y1 - 0.1, z1 - 0.1), (side * 4.95, 1.3, -4.05), (side * x0, 3.5, -4.15)], toned(DRY[1], 0.72), EARTH, cuts)


def over(house):
    """The earth on top of the wall, up to its coping."""
    prism(house, TOP - 0.1, [(-HALF + 0.03, TOP + 0.1, FACE - 0.4), (HALF - 0.03, TOP + 0.1, FACE - 0.4), (HALF - 0.1, TOP + 0.5, FACE - DEEP + 0.05), (-HALF + 0.1, TOP + 0.4, FACE - DEEP + 0.05)], EARTH, EARTH)


def rubblework(house, place, levels, left, right, tones, hole=None, long=0.6, joint=0.022, out=0.05, back=0.05, wave=0.05, pairs=0.3, salt=0):
    """The face of a wall of rough stones laid in wide joints, over whatever is drawn behind it, which is the mortar
    that shows between them: a course between each two of `levels`, from `left` to `right` (each how far along
    `place` the wall reaches at a height), its stones about `long` and no two alike, one on another where chance has
    it. The lines between the courses waver by `wave`. `hole` says how far to either side of the middle the stones
    keep off at a height: an arch."""
    last = len(levels) - 1

    def line(k, u):
        return levels[k] + (0 if k in (0, last) else wave * math.sin(1.9 * u + 2.3 * k + salt))

    for k in range(last):
        middle = (levels[k] + levels[k + 1]) / 2
        half = hole(middle) if hole else 0
        # Beside the top of an arch they keep off it square rather than taper to a splinter along it.
        keep = (lambda v, least=hole(levels[k]) - 0.3: max(hole(v), least)) if half else None
        runs = [(left, lambda v: -keep(v)), (keep, right)] if half else [(left, right)]
        for side, (start, end) in enumerate(runs):
            reach = end(middle) - start(middle)
            at, cuts = 0.0, [0.0]
            while at < 1 - 1e-6:
                at += long * (0.55 + 0.95 * chance(k, len(cuts), salt, side)) / reach
                at = 1.0 if (1 - at) * reach < long * 0.45 else at
                cuts.append(at)
            for m, (t0, t1) in enumerate(zip(cuts, cuts[1:])):
                mark = salt * 101 + k * 17 + m * 3 + side * 7
                split = (0.0, 0.4 + 0.2 * chance(mark, 1), 1.0) if chance(mark, 2) < pairs and levels[k + 1] - levels[k] > 0.48 else (0.0, 1.0)
                for part, (s0, s1) in enumerate(zip(split, split[1:])):
                    def spot(t, s):
                        v = levels[k] + (levels[k + 1] - levels[k]) * s
                        u = start(v) + (end(v) - start(v)) * t
                        return Vector((u, line(k, u) * (1 - s) + line(k + 1, u) * s))

                    ring = [spot(t0, s0), spot(t1, s0), spot(t1, s1), spot(t0, s1)]
                    heart = sum(ring, Vector((0, 0))) / 4
                    # Half of them have a corner knocked off, but not those at the ends, which hold the others.
                    worn = int(chance(mark, part, 3) * 8)
                    if worn < 4 and 0 < m < len(cuts) - 2:
                        a, b, c = ring[worn - 1], ring[worn], ring[(worn + 1) % 4]
                        ring[worn:worn + 1] = [b.lerp(a, 0.28), b.lerp(c, 0.28)]
                    tone = tones[int(chance(mark, part, 4) * len(tones))]
                    proud = out * (0.6 + 0.8 * chance(mark, part, 5))

                    def drawn(by, d, loose):
                        return [place(*(p + (heart - p).normalized() * by * (1 + loose * chance(mark, part, i, 6))), d) for i, p in enumerate(ring)]

                    house.loft([drawn(joint * 1.3, -back, 0), drawn(joint * 2.3, proud, 0.9)], tone, crease=180)
    return house


start()

# --- The mouth ------------------------------------------------------------------------------------
house = House()
front = body(house, 10)
LEVELS = [-0.12, 0.46, 0.94, 1.5, 1.94, 2.45, 2.86, 3.32, 3.84, TOP - 0.02]
rubblework(house, front, LEVELS, lambda v: -HALF + 0.01, lambda v: HALF - 0.01, STONES, hole=clear, long=0.78, salt=3)
for side in (-1, 1):
    flank = Place((side * HALF, 0, FACE - 0.9), (0, 0, -side))
    rubblework(house, flank, [2.4, 3.0, 3.66, TOP - 0.02], *((lambda v: -0.88, lambda v: DEEP - 0.94) if side > 0 else (lambda v: 0.94 - DEEP, lambda v: 0.88)), STONES, long=0.95, pairs=0, salt=5 + side)
# The arch: nine stones, each cut to its place, a little into the mouth and a little before the wall.
for k in range(9):
    a, b = (TURN * (1 - 2 * (k + t) / 9) for t in (0.045, 0.955))
    inner, outer = ROUND - 0.03, ROUND + RING * (0.94 + 0.12 * chance(k, 6))
    ring = [(r * math.sin(t), CENTRE + r * math.cos(t)) for r, t in ((inner, a), (outer, a), (outer, b), (inner, b))]
    proud = 0.07 + 0.03 * chance(k, 2)
    house.loft([[front(u, v, -0.3) for u, v in ring], [front(u, v, proud) for u, v in ring]], toned(STONES[2], 0.94 + 0.16 * chance(k, 9)))
# The coping, in three lengths.
for k in range(3):
    x0, x1 = (-HALF - 0.08 + (2 * HALF + 0.16) * (k + t) / 3 for t in (0.002, 0.998))
    house.box((x0, TOP - 0.02, FACE - 0.42), (x1, TOP + 0.17 + 0.012 * k, FACE + 0.12), toned(COPING, 0.97 + 0.05 * chance(k, 3)), bevel=0.03)
over(house)
LYING = ((-2.7, -1.9, 0.5), (-0.4, -2.8, 0.62), (1.5, -1.7, 0.33), (2.6, -2.9, 0.52))
for x, z, size in LYING:
    rock(house, (x, TOP + 0.2, z), (size, size * 0.7, size * 0.8), DRY[int(size * 10) % 4], int(x * 10), 6)
for x, z, size in ((-1.6, -1.6, 0.6), (0.7, -1.5, 0.45), (2.3, -1.6, 0.5)):
    mound(house, (x, TOP + 0.13, z), (size, 0.2, size * 0.6), MOSS, int(x * 10), 7, rings=2)
# The wings: a wall laid dry, its joints dark, and the bank behind it.
for side in (-1, 1):
    (x0, z0, y0), (x1, z1, y1) = WING
    along = Vector((side * (x1 - x0), 0, z1 - z0))
    length = along.length
    banks(house, side)
    place = Place((side * x0, 0, z0), along.normalized()) if side > 0 else Place((side * x0, 0, z0), -along.normalized())
    top = lambda t: y0 + (y1 - y0) * t
    ring = [(0, FOOT), (length, FOOT), (length, top(1) - 0.06), (0, top(0) - 0.06)]
    if side < 0:
        ring = [(-u, v) for u, v in ring]
    house.loft([[place(u, v, -0.4) for u, v in ring], [place(u, v, 0.0) for u, v in ring]], toned(DRY[1], 0.72))
    # As high as it is at its near end, and each course stops where the top has come down to it.
    levels = [-0.5, 0.08, 0.84, 1.58, 2.2, 2.76, 3.3]

    def reach(v, side=side):
        # The footing runs on past the end of the wall, which stands on it.
        return length + 0.22 if v < 0.5 else length * min(1.0, max(0.06, (y0 + 0.08 - v) / (y0 - y1)))

    ends = (lambda v: 0.0, reach) if side > 0 else (lambda v: -reach(v), lambda v: 0.0)
    rubblework(house, place, levels, *ends, DRY, long=0.85, joint=0.008, out=0.11, back=0.2, wave=0.07, pairs=0, salt=21 + side)
# A set of pit props just inside, and the planks nailed across it.
for side in (-1, 1):
    squared(house, (side * 0.9, -0.2, BOARDS - 0.17), (side * 0.88, 2.26, BOARDS - 0.17), 0.2, 0.2, PROP, up=(0, 0, 1))
squared(house, (-1.06, 2.36, BOARDS - 0.17), (1.06, 2.36, BOARDS - 0.17), 0.22, 0.2, PROP)
for k in range(6):
    y, tilt = 0.24 + k * 0.38, 0.07 * (chance(k, 4) - 0.5)
    house.beam((-1.04, y - tilt, BOARDS), (1.04, y + tilt, BOARDS), 0.05, 0.24 + 0.04 * chance(k, 8), PLANKS[k % 3], soft=False)
house.beam((-0.86, 0.2, BOARDS + 0.05), (0.84, 2.16, BOARDS + 0.05), 0.045, 0.17, toned(PLANKS[1], 1.06), soft=False)
mouth = house.node('mouth')

# --- The rails --------------------------------------------------------------------------------------
#: How long a piece of the track is, how far the rails are to either side of its middle, and how high their tops are.
PIECE, GAUGE, RAIL = 16.3 / 11, 0.31, 0.165
house = House()
for k, z in enumerate((0.36, 1.1)):
    askew = 0.05 * (chance(k, 7) - 0.5)
    house.beam((-0.52, 0.03, z - askew), (0.52, 0.03, z + askew), 0.17, 0.11, (PROP, toned(PROP, 0.86))[k], soft=False)
for side in (-1, 1):
    # A rail with a foot, a web and a head.
    ring = [(0.045, 0.084), (0.045, 0.1), (0.012, 0.112), (0.012, 0.134), (0.03, 0.14), (0.03, RAIL), (-0.03, RAIL), (-0.03, 0.14), (-0.012, 0.134), (-0.012, 0.112), (-0.045, 0.1), (-0.045, 0.084)]
    house.loft([[(side * GAUGE + x, y, z) for x, y in ring] for z in (0.0, PIECE)], IRON)
track = house.node('track')

# --- The end of the rails ---------------------------------------------------------------------------
house = House()
for side in (-1, 1):
    squared(house, (side * 0.48, -0.5, 0), (side * 0.48, 0.62, 0), 0.17, 0.17, PROP, up=(0, 0, 1))
    squared(house, (side * 0.48, -0.3, 0.52), (side * 0.48, 0.42, 0.08), 0.13, 0.13, PROP)
    house.box((side * 0.48 - 0.05, 0.2, -0.3), (side * 0.48 + 0.05, 0.54, -0.283), IRON)
squared(house, (-0.72, 0.37, -0.185), (0.72, 0.37, -0.185), 0.2, 0.28, TIMBER)
buffer = house.node('buffer')

# --- The heap ---------------------------------------------------------------------------------------
REACH = 4.6


def heap(house, sides, rings, tones, rough):
    """A heap with a flat top where the carts were tipped, steep below it and running out at its foot."""
    loops = []
    for k, (r, y) in enumerate(rings):
        loops.append([Vector((
            REACH * r * (1 + rough * (chance(i, 3) - 0.5)) * math.cos(2 * math.pi * (i + 0.5 * (k % 2)) / sides),
            y + rough * 1.1 * (chance(i, k, 8) - 0.5) * (1 if k else 0),
            0.9 * REACH * r * (1 + rough * (chance(i, 3) - 0.5)) * math.sin(2 * math.pi * (i + 0.5 * (k % 2)) / sides))) for i in range(sides)])
    faces = [(loops[0], tones[0])]
    for k, (one, two) in enumerate(zip(loops, loops[1:])):
        for i in range(sides):
            j, m = (i + 1) % sides, i if k % 2 else (i + 1) % sides
            # Between two rings turned half a step to each other lie triangles, one up and one down.
            tone = lambda n: tones[int(chance(i, k, n) * len(tones))]
            if k % 2:
                faces += [([one[i], one[j], two[j]], tone(1)), ([one[i], two[j], two[i]], tone(2))]
            else:
                faces += [([one[i], one[j], two[i]], tone(1)), ([one[j], two[j], two[i]], tone(2))]
    faces.append((loops[-1], tones[0]))
    house.solid(faces)


RINGS = [(1.04, -1.0), (0.9, 0.02), (0.71, 0.85), (0.48, 1.7), (0.24, 2.05)]
house = House()
heap(house, 12, RINGS, RUBBLE, 0.14)
for k in range(16):
    turn, r = 2 * math.pi * (k * 0.382 + 0.1 * chance(k, 1)), 0.28 + 0.5 * chance(k, 2)
    # How high the heap is there.
    high = -0.12 + next(y0 + (y1 - y0) * (r0 - r) / (r0 - r1) for (r0, y0), (r1, y1) in zip(RINGS[1:] + [(0.0, 2.05)], RINGS[2:] + [(-0.1, 2.05)]) if r1 <= r <= r0) if r < 0.9 else 0.0
    size = 0.24 + 0.4 * chance(k, 3) ** 2
    rock(house, (REACH * r * math.cos(turn), high, 0.9 * REACH * r * math.sin(turn)), (size * (0.9 + 0.5 * chance(k, 5)), size * 0.62, size), toned(RUBBLE[k % 4], 1.06), k + 40, 5)
spoil = house.node('spoil')

# --- By the hut -------------------------------------------------------------------------------------
house = House()
STAVES = ['#6f553a', '#7b6044', '#644c34']
# One skin from the foot to the head: the hoops are bands of it that stand a finger's breadth out.
house.lathe((0, 0, 0), [(0.276, 0.0), (0.284, 0.0, IRON), (0.316, 0.15, IRON), (0.308, 0.153, STAVES[0]), (0.338, 0.45), (0.308, 0.747), (0.316, 0.75, IRON), (0.284, 0.9, IRON), (0.25, 0.9, STAVES[2]), (0.245, 0.85, STAVES[1]), (0.0, 0.85)], STAVES[0], 12, 30)
barrel = house.node('barrel')

house = House()
foot, head = Vector((0, 0.0, 0.4)), Vector((0, 0.94, 0.07))
house.beam(foot, head, 0.045, 0.06, TIMBER, up=(0, 0, 1))
up = (head - foot).normalized()
eye = foot + up * 0.93
for side, wide, tip in ((-1, 0.012, 0.014), (1, 0.05, 0.008)):
    rings = []
    for x, drop, w, t in ((0.0, 0.0, 0.05, 0.04), (0.17, 0.022, 0.032, 0.028), (0.32, 0.085, wide / 2 + 0.006, tip)):
        at = eye + Vector((side * x, 0, 0)) - up * drop
        face = up.cross(Vector((1, 0, 0)))
        rings.append([at + up * a * t + face * b * w for a, b in ((-1, -1), (-1, 1), (1, 1), (1, -1))])
    house.loft(rings, IRON)
pick = house.node('pick')

for node in (mouth, track, buffer, spoil, barrel, pick):
    bake_shade([node], reach=0.9, darkest=0.55)

# --- From far off -----------------------------------------------------------------------------------
simple = House()
body(simple, 4, lined=False)
simple.box((-1.04, -0.1, BOARDS + 0.01), (1.04, 2.28, BOARDS + 0.05), PLANKS[0])
simple.box((-HALF - 0.08, TOP - 0.02, FACE - 0.42), (HALF + 0.08, TOP + 0.18, FACE + 0.12), COPING)
over(simple)
for x, z, size in LYING:
    if size > 0.4:
        rock(simple, (x, TOP + 0.2, z), (size, size * 0.7, size * 0.8), DRY[int(size * 10) % 4], int(x * 10), 4)
for side in (-1, 1):
    (x0, z0, y0), (x1, z1, y1) = WING
    banks(simple, side, cuts=3)
    n = Vector((side * (z0 - z1), 0, x1 - x0)).normalized() * 0.1
    corners = [Vector((side * x0, y0, z0)) + n, Vector((side * x1, y1, z1)) + n, Vector((side * x1, y1, z1)) - n * 2, Vector((side * x0, y0, z0)) - n * 2]
    prism(simple, FOOT, corners, DRY[0], DRY[0])
far_mouth = far_node(simple, 'far.mouth')
seen_as([far_mouth], [mouth])

simple = House()
heap(simple, 12, [RINGS[0], RINGS[1], (0.48, 1.74), (0.24, 2.08)], RUBBLE[:1], 0.1)
far_spoil = far_node(simple, 'far.spoil')
seen_as([far_spoil], [spoil])
export('landmark', __file__)
