# What waits on the quays and on the platforms of the sheds, each a piece of its own that the game sets down. Photographs
# (Wikimedia Commons, kept while it was drawn in .probe/refs/goods): "pallets" (stacks of them on Ellerholzdamm in the port of
# Hamburg), "trondheim" (Outdoor handling in Trondheim Harbour: a white tank in its cage on a pallet), "bollard" (the turns
# of an old rope).
#
# What was taken from them, in metres:
#   pallet   1.2 by 0.8 and 0.15 high: three runners, blocks, boards across with gaps; grey-brown wood, some of it painted red
#   pallets  six of them in a stack, none quite over the one below
#   tank     a white cube of plastic a metre each way, its walls with a ledge half way up, in a cage of thin steel pipe, on a
#            pallet; a black lid on top, a tap at the foot
#   coil     a thick old rope laid down in turns that do not lie quite round, grey-green, its end over the side
# The others are after such things as they are made, for want of a photograph that shows them whole:
#   case     a case of boards 1.3 long with battens round its edges and a slanting one on each side
#   sacks    eight sacks of paper on a pallet, laid in two stacks of four
#   boxes    three fish boxes one in another, 0.8 by 0.45: white, the game paints them; each has a rim and hollow grips
# They stand apart in the file, each about its own origin.
#
# X to the right, Y up, Z out of the front (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import chance, toned  # noqa: E402
from kit.quays import Kit  # noqa: E402

WOOD, RED = ['#8f7b62', '#9a866b', '#857259'], '#9a5440'
DARK = '#5a4a3a'
PLASTIC, CAGE, BLACK = '#e6e8e4', '#9aa3a5', '#2c2f30'
CASE, BATTEN = ['#a98b62', '#b3956c', '#9f825b'], '#8f7249'
PAPER = ['#cdbf9f', '#d8cbad', '#c2b392']
ROPE = ['#8f8a6b', '#7f7b5f', '#9b9676']


def pallet(house, y=0.0, x=0.0, z=0.0, tones=WOOD, boards=5):
    """One pallet: runners, and boards across them (or one slab, where another lies on it)."""
    for dz in (-0.35, 0.0, 0.35):
        house.box((x - 0.6, y, z + dz - 0.05), (x + 0.6, y + 0.1, z + dz + 0.05), toned(tones[0], 0.72))
    if boards:
        wide = 1.2 / boards
        for k in range(boards):
            house.box((x - 0.6 + wide * k + 0.02, y + 0.1, z - 0.4), (x - 0.6 + wide * (k + 1) - 0.02, y + 0.15, z + 0.4), tones[k % len(tones)], soft=True)
    else:
        house.box((x - 0.6, y + 0.1, z - 0.4), (x + 0.6, y + 0.15, z + 0.4), tones[1])


def pallets(house, fine=True):
    for k in range(6):
        x, z = 0.05 * (chance(k, 1) - 0.5), 0.05 * (chance(k, 2) - 0.5)
        tones = [RED, toned(RED, 1.1), toned(RED, 0.9)] if k in (1, 2, 4) else WOOD
        pallet(house, 0.15 * k, x, z, tones, 5 if k == 5 else 0)


def pallets_far(house):
    for low, high, tone in ((0.0, 0.15, WOOD[0]), (0.15, 0.45, RED), (0.45, 0.6, WOOD[0]), (0.6, 0.75, RED), (0.75, 0.9, WOOD[1])):
        house.box((-0.6, low, -0.4), (0.6, high, 0.4), toned(tone, 0.9))


def pallet_far(house):
    house.box((-0.6, 0.0, -0.4), (0.6, 0.15, 0.4), WOOD[1])


def case(house):
    w, h, d = 0.65, 1.0, 0.5
    rows = 5
    for k in range(rows):
        v0, v1 = h * k / rows + 0.006, h * (k + 1) / rows - 0.006
        house.box((-w + 0.03, v0, -d + 0.03), (w - 0.03, v1, d - 0.03), CASE[k % 3], soft=True)
    for sx in (-1, 1):
        for sz in (-1, 1):
            a, b = sorted((sx * w, sx * (w - 0.11)))
            c, e = sorted((sz * d, sz * (d - 0.11)))
            house.box((a, 0.0, c), (b, h + 0.02, e), BATTEN, soft=True)
    for sz in (-1, 1):
        out = Vector((0, 0, sz))
        for v in (0.06, h - 0.05):
            house.bar((-w + 0.1, v, sz * (d - 0.03)), (w - 0.1, v, sz * (d - 0.03)), out, 0.1, 0.035, BATTEN)
        house.bar((-w + 0.12, 0.12, sz * (d - 0.03)), (w - 0.12, h - 0.12, sz * (d - 0.03)), out, 0.1, 0.03, BATTEN)
    for sx in (-1, 1):
        for v in (0.06, h - 0.05):
            house.bar((sx * (w - 0.03), v, -d + 0.1), (sx * (w - 0.03), v, d - 0.1), (sx, 0, 0), 0.1, 0.035, BATTEN)
    for z in (-0.3, 0.0, 0.3):
        house.box((-w + 0.02, h - 0.02, z - 0.14), (w - 0.02, h + 0.025, z + 0.14), CASE[int(z * 10) % 3], soft=True)


def case_far(house):
    house.box((-0.65, 0.0, -0.5), (0.65, 1.02, 0.5), CASE[0])


def sacks(house):
    pallet(house)
    for k in range(4):
        for s in (-1, 1):
            y, x = 0.15 + 0.165 * k, s * 0.3 + 0.02 * (chance(k, s, 1) - 0.5)
            z = 0.03 * (chance(k, s, 2) - 0.5)
            rings = []
            for u, w, h in ((-0.39, 0.2, 0.05), (-0.31, 0.275, 0.15), (0.31, 0.275, 0.15), (0.39, 0.2, 0.05)):
                m = y + 0.085
                rings.append([Vector((x + a * w, m + b * h / 2, z + u)) for a, b in ((-1, 0.4), (-0.75, 1), (0.75, 1), (1, 0.4), (1, -0.4), (0.75, -1), (-0.75, -1), (-1, -0.4))])
            house.loft(rings, PAPER[(k + (s > 0)) % 3], 50)


def sacks_far(house):
    pallet_far(house)
    house.box((-0.57, 0.15, -0.37), (0.57, 0.81, 0.37), PAPER[0])


def tank(house):
    pallet(house, boards=0)
    w, d, y = 0.55, 0.45, 0.16
    ring = lambda by, h: [Vector((x, h, z)) for x, z in ((-w + by, d - by - 0.05), (-w + by + 0.05, d - by), (w - by - 0.05, d - by), (w - by, d - by - 0.05),  # noqa: E731
                                                          (w - by, -d + by + 0.05), (w - by - 0.05, -d + by), (-w + by + 0.05, -d + by), (-w + by, -d + by + 0.05))]
    house.loft([ring(0.05, y), ring(0.02, y + 0.06), ring(0.02, y + 0.46), ring(0.05, y + 0.5), ring(0.05, y + 0.54), ring(0.02, y + 0.58), ring(0.02, y + 0.94), ring(0.1, y + 1.0)], PLASTIC, 40)
    house.lathe((0, y + 0.99, 0), [(0.13, 0.0), (0.13, 0.05), (0.0, 0.06)], BLACK, sides=8)
    house.box((-0.07, y + 0.02, d - 0.03), (0.07, y + 0.14, d + 0.05), BLACK)
    for sz in (-1, 1):
        for k in range(5):
            x = -w + 0.03 + (2 * w - 0.06) * k / 4
            house.bar((x, y, sz * d), (x, y + 1.0, sz * d), (0, 0, sz), 0.028, 0.02, CAGE)
        for v in (0.3, 0.68, 1.0):
            house.box((-w - 0.01, y + v - 0.014, sz * d - 0.017), (w + 0.01, y + v + 0.014, sz * d + 0.017), CAGE, soft=True)
    for sx in (-1, 1):
        for k in range(1, 4):
            z = -d + 2 * d * k / 4
            house.bar((sx * w, y, z), (sx * w, y + 1.0, z), (sx, 0, 0), 0.028, 0.02, CAGE)
        for v in (0.3, 0.68, 1.0):
            house.box((sx * w - 0.017, y + v - 0.014, -d), (sx * w + 0.017, y + v + 0.014, d), CAGE, soft=True)


def tank_far(house):
    pallet_far(house)
    house.box((-0.55, 0.16, -0.45), (0.55, 1.15, 0.45), PLASTIC)


def boxes(house, fine=True):
    """Boxes one in another: their walls lean out to a rim, and the top one is open, with ice in it."""
    w, d = 0.4, 0.235
    for k in range(3):
        y = 0.215 * k
        ring = lambda by, h: [Vector((a * (w - by), y + h, b * (d - by))) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]  # noqa: E731
        rings = [ring(0.05, 0.0), ring(0.02, 0.2), ring(0.0, 0.2), ring(0.0, 0.245)]
        faces = ['#ededed', '#d9d9d9', '#ffffff']
        # The top one goes down inside again, to the ice.
        rings += [ring(0.025, 0.245), ring(0.035, 0.17 if k == 2 else 0.22)]
        solid = [(rings[0], faces[0]), (rings[-1], '#f7f7f7' if k == 2 else '#9a9a9a')]
        for n, (one, two) in enumerate(zip(rings, rings[1:])):
            solid += [([one[i], one[(i + 1) % 4], two[(i + 1) % 4], two[i]], faces[min(n, 2)] if n < 4 else '#c9c9c9') for i in range(4)]
        house.solid(solid)
        for s in (-1, 1):
            a, b = sorted((s * (w - 0.045), s * (w - 0.022)))
            house.box((a, y + 0.13, -0.07), (b, y + 0.175, 0.07), '#6a6a6a')


def boxes_far(house):
    house.box((-0.39, 0.0, -0.225), (0.39, 0.66, 0.225), '#f0f0f0')


def coil(house):
    sides = 12
    for turn in range(4):
        y, r, c = 0.07 + 0.1 * turn, 0.46 - 0.025 * turn, 0.058
        cx, cz = 0.035 * math.cos(turn * 2.1), 0.035 * math.sin(turn * 2.1)
        rings = [[Vector((cx + math.cos(t) * (r + math.cos(p) * c), y + math.sin(p) * c + 0.02 * math.sin(2 * t + turn), cz + math.sin(t) * (r + math.cos(p) * c) * 0.95)) for p in (0.5, 2.0, 3.6, 5.2)]
                 for t in (2 * math.pi * k / sides for k in range(sides))]
        faces = []
        for k in range(sides):
            one, two = rings[k], rings[(k + 1) % sides]
            faces += [([one[i], one[(i + 1) % 4], two[(i + 1) % 4], two[i]], ROPE[(turn + k) % 3 if i < 2 else 1]) for i in range(4)]
        house.solid(faces, 60)
    house.pipe([(0.1, 0.42, 0.42), (0.34, 0.47, 0.42), (0.6, 0.06, 0.38), (0.95, 0.05, 0.5)], 0.05, ROPE[0], sides=5)


def coil_far(house):
    """A ring, open in the middle as the turns are."""
    sides = 8
    ring = lambda k: [Vector((math.cos(a) * r, y, math.sin(a) * r * 0.95)) for a in (2 * math.pi * k / sides,) for r, y in ((0.5, 0.0), (0.49, 0.42), (0.34, 0.43), (0.38, 0.0))]  # noqa: E731
    faces = []
    for k in range(sides):
        one, two = ring(k), ring((k + 1) % sides)
        faces += [([one[i], one[(i + 1) % 4], two[(i + 1) % 4], two[i]], ROPE[1 if i else 0]) for i in range(4)]
    house.solid(faces, 180)
    house.pipe([(0.1, 0.42, 0.42), (0.34, 0.47, 0.42), (0.6, 0.06, 0.38), (0.95, 0.05, 0.5)], 0.05, ROPE[0], sides=3)


start()
kit = Kit()
kit.piece('pallet', pallet, pallet_far, -6.0)
kit.piece('pallets', pallets, pallets_far, -4.0)
kit.piece('case', case, case_far, -2.0, low=(0.0, 0.5, 0.12))
kit.piece('sacks', sacks, sacks_far, 0.0)
kit.piece('tank', tank, tank_far, 2.0)
kit.piece('boxes', boxes, boxes_far, 4.0, True)
kit.piece('coil', coil, coil_far, 6.0)
kit.shaded()
export('prop', __file__)
