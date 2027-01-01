# A dry stone wall of lava, turf along its top, in pieces that the game lays one after the other along any line and over any ground
# (see src/world/landmarks/highlands-fold.js): the big round sheepfold in the highlands is made of them, and the wall somebody has put up
# against the wind by the camp.
#
# Traced from the old fold Skaftholtsréttir in the south of Iceland: photographs at waymarking.com (WM19T02: the walls from outside, one
# from close by, and the whole ring from the air), and the round shelter Staðarborg (visitreykjanes.is) for how the stones lie. What was
# measured from them, in wall heights of 1.15 m: 0.83 thick at its foot and 0.52 at its head; three courses, the lowest the highest; a stone
# is 0.35 to 0.6 long, twice as long as high at most, its face broken, not dressed, and tight against the next; the turf is 0.15 thick at
# its crown, comes out over the stones by 0.05 and hangs down over them, with tussocks on it.
#
# `one`, `two` and `three` lie along X, 1.3 m from the middle of one to the middle of the next, and fit each other in any order: the courses
# of each stop where those of the next begin, a different way in or out for every course. `end` closes a wall that comes from -X. `far.one` is any of
# the three from further off, and `far.end` the end.
#
# Blender -b --factory-startup -P models/stonewall.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.highlands.stone import put  # noqa: E402
from kit.house import House, chance  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

STONE = ['#5b5657', '#676162', '#4f4b4d', '#726b68', '#5f5750', '#8a8576']
CORE = '#2f2c2d'
TURF = ['#868a52', '#959361', '#787f48', '#a69e66']
PITCH, HIGH = 1.3, 1.15
FOOT, HEAD = 0.95, 0.6
LEVELS = [-0.32, 0.43, 0.81, 1.15]
#: How far past the middle between two pieces each course runs, and how many stones it has in a piece.
JOINTS = [0.0, 0.12, -0.1]


def half(y):
    """Half the thickness of the wall at the height `y`."""
    return (FOOT + (HEAD - FOOT) * max(0.0, y) / HIGH) / 2


def uneven(x, salt, by):
    """Up to `by` up or down, and nothing where the piece meets the next."""
    return by * 2 * (chance(round(x, 3), salt, 2.2) - 0.5) * max(0.0, 1 - (2 * x / PITCH) ** 4)


def stone(house, cell, at, tone, salt):
    """One stone: `cell` is its outline on the wall, six (along, up) from its bottom left corner round to the left, and `at(u, v, d)`
    gives the place `d` out of the wall. Its face is broken: smaller than the stone, and no two of its corners as far out."""
    middle = Vector((sum(u for u, _ in cell) / 6, sum(v for _, v in cell) / 6))
    back, face = [], []
    bulge = 0.035 + 0.05 * chance(salt, 1.9)
    for k, corner in enumerate(cell):
        out = Vector(corner) - middle
        wide = middle + out * 1.03
        back.append(at(wide.x, wide.y, -0.13))
        near = middle + out * (0.74 + 0.16 * chance(k, salt, 4.4))
        face.append(at(near.x, near.y, bulge + 0.07 * (chance(k, salt, 7.1) - 0.5)))
    house.loft([back, face], tone)


def courses(house, salt, counts):
    """Both faces of a piece of wall."""
    for side in (-1, 1):
        def at(u, v, d):
            return Vector((u * side, v, side * (half(v) + d)))

        for c in range(3):
            key = salt + c * 5.3 + side * 1.7
            # Seen from its own side the joints run the other way.
            low, high = -PITCH / 2 + JOINTS[c] * side, PITCH / 2 + JOINTS[c] * side
            count = counts[(c + (side > 0)) % 3] if c else 2
            cuts = [low] + [low + (high - low) * (k + 0.34 * (chance(k, key) - 0.5)) / count for k in range(1, count)] + [high]
            for k, (a, b) in enumerate(zip(cuts, cuts[1:])):
                m = (a + b) / 2
                y = [[LEVELS[n] + (uneven(u * side, salt + n * 3.1, 0.09) if n else 0) for u in (a, m, b)] for n in (c, c + 1)]
                lean = 0.05 * (chance(k, key, 3.3) - 0.5)
                cell = [(a, y[0][0]), (m + lean, y[0][1] - 0.015), (b, y[0][2]), (b, y[1][2]), (m - lean, y[1][1] + 0.02), (a, y[1][0])]
                pick = int(chance(k, key, 9.2) * 5) if chance(k, key, 6.6) > 0.14 else 5
                stone(house, cell, at, STONE[pick], key + k * 2.9)
    house.loft([[Vector((x, y, z)) for y, z in ((-0.3, -0.36), (-0.3, 0.36), (1.1, 0.24), (1.1, -0.24))] for x in (-0.74, 0.74)], CORE)


def turf(house, places, salt, tones, closed=False):
    """The sod along the top through the places `places` along X, a stretch of it from each to the next in one of `tones`: the first and the
    last of those are the same in every piece, so that none shows where it stops. `closed` rounds its last end off."""
    rings, h = [], half(HIGH)
    for n, x in enumerate(places):
        own = 0.0 if n in (0, len(places) - 1) else 1.0
        shut = closed and n == len(places) - 1

        def off(k, by):
            return own * by * 2 * (chance(k, n, salt) - 0.5)
        ring = [(-h * 0.55, HIGH - 0.08), (-h - 0.05 + off(1, 0.03), HIGH - 0.1 + off(2, 0.11)), (-h - 0.04 + off(3, 0.03), HIGH + 0.05 + off(4, 0.03)),
                (-0.13 + off(5, 0.06), HIGH + 0.15 + off(6, 0.08)), (0.13 + off(5, 0.06), HIGH + 0.15 + off(7, 0.08)),
                (h + 0.04 + off(8, 0.03), HIGH + 0.05 + off(9, 0.03)), (h + 0.05 + off(10, 0.03), HIGH - 0.1 + off(11, 0.11)), (h * 0.55, HIGH - 0.08)]
        if shut:
            ring = [(z * 0.72, HIGH - 0.06 + (y - HIGH + 0.06) * 0.35) for z, y in ring]
        rings.append([Vector((x, y, z)) for z, y in ring])
    faces = [(rings[0], tones[0]), (rings[-1], tones[-1])]
    for n, (one, two) in enumerate(zip(rings, rings[1:])):
        for i in range(8):
            j = (i + 1) % 8
            # Paler where the wind and the sun get at it, along its crown.
            faces.append(([one[i], one[j], two[j], two[i]], TURF[1] if i == 3 and n % 3 != 1 else tones[n]))
    house.solid(faces, 62)


def tussock(house, x, z, y, size, tone, salt):
    """A tuft of long grass: blades that stand and lean out of one place."""
    for k in range(4):
        turn = 2 * math.pi * (k + 0.7 * chance(k, salt)) / 4
        out = Vector((math.cos(turn), 0, math.sin(turn)))
        across = Vector((-out.z, 0, out.x)) * 0.035
        foot = Vector((x, y - 0.05, z)) + out * 0.03
        tip = Vector((x, y + size * (0.75 + 0.5 * chance(k, salt, 3)), z)) + out * size * (0.45 + 0.5 * chance(k, salt, 5))
        a, b, c = foot - across, foot + across, foot - out * 0.05
        house.solid([([a, b, c], tone), ([a, b, tip], tone), ([b, c, tip], tone), ([c, a, tip], tone)], 180)


def piece(name, x, salt, counts, tones):
    house = House()
    courses(house, salt, counts)
    turf(house, [-PITCH / 2 - 0.01, -0.4, -0.06, 0.34, PITCH / 2 + 0.01], salt, [TURF[0], TURF[tones[0]], TURF[tones[1]], TURF[0]])
    for k in range(4):
        side = -1 if k % 2 else 1
        tussock(house, -0.48 + 0.32 * k + 0.1 * (chance(k, salt) - 0.5), side * (0.08 + 0.17 * chance(k, salt, 2)), HIGH + 0.13 - 0.05 * chance(k, salt, 2),
                0.13 + 0.09 * chance(k, salt, 8), TURF[tones[k % 3]], salt + k)
    return put(house, name, (x, 0, 0))


def last(name, x):
    """The end of a wall: big stones laid through it, their outer ends in line, and the sod come down over them."""
    house = House()
    for c in range(3):
        low, top = LEVELS[c], LEVELS[c + 1] - (0.03 if c == 2 else 0)
        for side in ((-1, 1) if c != 1 else (0,)):
            w, v = half(low) + 0.03, half(top) + 0.03
            a, b = (-1, 1) if side == 0 else (-1, 0.06) if side < 0 else (0.06, 1)
            salt = 40 + c * 3 + side
            jut = 0.24 + 0.07 * chance(salt, 1.1)

            def ring(at, by, bend=0.0):
                (za, zb), (ta, tb) = (a * w, b * w), (a * v, b * v)
                mid, tall = (za + zb) / 2, (low + top) / 2
                corners = [(za, low), (mid, low - 0.01), (zb, low), (tb, top), ((ta + tb) / 2, top + 0.015), (ta, top)]
                return [Vector((at + bend * (chance(k, salt) - 0.5), tall + (y - tall) * by, mid + (z - mid) * by)) for k, (z, y) in enumerate(corners)]
            house.loft([ring(-0.34, 0.94), ring(-0.2, 1.0), ring(jut - 0.07, 1.0, 0.03), ring(jut, 0.78, 0.05)], STONE[(c * 2 + side + 1) % 5])
    turf(house, [-0.3, -0.05, 0.16, 0.33], 77, [TURF[0]] * 3, True)
    for k in range(3):
        tussock(house, -0.12 + 0.14 * k, 0.12 * (k - 1), HIGH + 0.12 - 0.02 * k, 0.17, TURF[1 + k % 2], 60 + k)
    return put(house, name, (x, 0, 0))


start()
SPOTS = {'one': 0.0, 'two': 2.4, 'three': 4.8, 'end': 7.0}
near = [piece('one', SPOTS['one'], 3.0, [2, 3, 2], (2, 0, 3)), piece('two', SPOTS['two'], 11.0, [3, 2, 3], (0, 2, 3)),
        piece('three', SPOTS['three'], 23.0, [2, 2, 3], (2, 0, 3)), last('end', SPOTS['end'])]
for node in near:
    bake_shade([node], reach=0.45, darkest=0.42)

# From further off: the same outline, dark stone under turf, one stretch of it for all three. Its stones are still told apart, two rows of
# them a side and each its own tone, and the edge of the turf goes up and down.
simple = House()
foot, head = half(0) + 0.02, half(HIGH) + 0.04
GRASS = '#7a7d4a'
WALL = [[STONE[2], STONE[0], '#48444a'], [STONE[0], STONE[1], STONE[2]]]
sections = []
for n, x in enumerate((-PITCH / 2, -0.2, 0.24, PITCH / 2)):
    drop = (0.0, 0.05, -0.04, 0.0)[n]
    middle = half(0.5) + (0.0, 0.05, 0.02, 0.0)[n]
    sections.append([Vector((x, y, z)) for z, y in (
        (-foot, -0.3), (-middle, 0.5 + drop), (-head, HIGH - 0.06 - drop), (-head * 0.4, HIGH + 0.14 + drop), (head * 0.4, HIGH + 0.15 - drop), (head, HIGH - 0.06 + drop),
        (middle, 0.5 - drop), (foot, -0.3))])
faces = [(sections[0], STONE[2]), (sections[-1], STONE[2])]
for n, (one, two) in enumerate(zip(sections, sections[1:])):
    tones = [WALL[0][n], WALL[1][n], GRASS, TURF[0], GRASS, WALL[1][(n + 1) % 3], WALL[0][(n + 1) % 3], STONE[2]]
    for i in range(8):
        j = (i + 1) % 8
        faces.append(([one[i], one[j], two[j], two[i]], tones[i]))
simple.solid(faces)
far = [far_node(simple, 'far.one')]
simple = House()
simple.loft([[Vector((x, y, z)) for z, y in ((-half(0), -0.3), (-half(1), HIGH), (half(1), HIGH), (half(0), -0.3))] for x in (SPOTS['end'] - 0.3, SPOTS['end'] + 0.27)], STONE[2])
far.append(far_node(simple, 'far.end', origin=(SPOTS['end'], 0, 0)))
seen_as([far[0]], [near[0]])
seen_as([far[1]], [near[3]])
export('prop', __file__)
