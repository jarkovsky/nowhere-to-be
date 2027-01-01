# What a small sawmill in the woods is made of, each a node that the game sets down by itself: the shed, the saw
# bench in it, sawn planks stacked to dry, and the logs, stumps and chopping block round about.
#
# Traced from three photographs of the 1930s:
# commons.wikimedia.org/wiki/File:Photograph_of_Portable_Sawmill_Cutting_Government_Logs_-_NARA_-_2129331.jpg:
#   the shed        peeled poles in two rows, the back ones shorter by a head, bare rafters on them and a roof of slabs,
#                   the rough outside boards of the logs, laid down the slope with their ends ragged; the logs wait in
#                   rows on two skids
# .../File:"Another view of Curtis Stiner operating a circular saw at the Norris Dam site." - NARA - 532662.jpg and 532661:
#   the bench       a saw a good 1.3 m across, its shaft at knee height in a frame of heavy beams bolted together;
#                   the log lies on a low carriage on rails beside it, held by two iron head blocks, one side of it
#                   sawn flat; outside the frame a belt pulley as broad as the man is from hip to neck, its belt
#                   running off to the engine; the lever the sawyer leans on
# .../File:Photograph_of_Portable_Sawmill_-_NARA_-_2128735.jpg:
#   the planks      stacked with sticks between the layers, their ends uneven, more sticks standing at their sides
# In the game the roof falls to the open side, and there is a wall of slabs at the back.
#
#   shed     the poles, the roof and the back wall, 6.6 m by 3.8 m, open to the front
#   bench    the saw, the carriage with a log half sawn, the engine, and the sawdust under it; the same origin
#   planks   a stack of planks, its length along X
#   stack    fifteen logs on two skids between stakes, along X, and
#   pile     ten
#   log      one, lying on the ground along X
#   stump    what is left of a tree, 0.3 m in radius
#   block    a chopping block with an axe in it, and chips round its foot
#
# X is to the right as one looks at the front, Y up, Z out of the front (see kit/house).
#
# Blender -b --factory-startup -P models/sawyard.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.valley import squared  # noqa: E402
from kit.wayside import mound  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

BARKS = ['#6e5440', '#7c6c5e', '#634c3b', '#80634a']
ENDS = ['#cba467', '#c6a064', '#ceaa6d']
PLANKS = ['#ccaa71', '#c5a268', '#d2b077', '#c2a06a']
POLE, GREY, SLABS = '#8b7459', '#8a7d6c', ['#8d8070', '#7f7364', '#998b78', '#857765']
BEAM, IRON, STEEL, ENGINE, BELT, DUST = '#7c634a', '#46443f', '#bcc0bc', '#50664f', '#5b4634', '#dcc78f'


def log(house, middle, length, radius, k, sides=10, flat=None, patched=False):
    """A round log along X with its bark on and its ends sawn: the bark in strips, grey where the weather had it and
    red-brown where it has come off in scales. With `flat` its front is sawn off that far before its middle, and is as
    pale as its ends. With `patched` the strips of its bark break off on the way along it and go on as others."""
    x, y, z = middle
    turn = chance(k, 1.1)
    ring = []
    for i in range(sides):
        a = 2 * math.pi * (i + turn) / sides
        r = radius * (0.95 + 0.1 * chance(i, k, 2))
        ring.append([r * math.cos(a), r * math.sin(a)])
    end = ENDS[int(chance(k, 4) * 3)]
    # Two or three sides at a time are of one tone.
    tones, first = [], int(chance(k, 3) * 4)
    while len(tones) < sides:
        tones += [BARKS[(first + len(tones)) % 4]] * (2 + int(chance(k, len(tones), 5) * 2))
    tones = tones[:sides]
    if flat is not None:
        # The corners past the cut are brought back to it, and the sides between two of those are sawn.
        past = [dz > flat for dz, _ in ring]
        tones = [end if past[i] and past[(i + 1) % sides] else tones[i] for i in range(sides)]
        ring = [[min(dz, flat), dy] for dz, dy in ring]
    thin = 0.93 if flat is None else 1.0
    at = lambda s, t: [(x + s * length / 2, y + dy * t, z + dz * t) for dz, dy in ring]
    if not patched:
        house.loft([at(-1, 1.0), at(1, thin)], tones, 60 if flat is None else None, ends=end)
        return
    cut = 0.7 * (chance(k, 8) - 0.5)
    rings = [at(-1, 1.0), at(cut, 1.0 + (thin - 1.0) * (cut + 1) / 2), at(1, thin)]
    other = [BARKS[(BARKS.index(tones[(i + 3) % sides]) + 1) % 4] for i in range(sides)]
    faces = [(rings[0], end), (rings[2], end)]
    for one, two, painted in zip(rings, rings[1:], (tones, other)):
        faces += [([one[i], one[(i + 1) % sides], two[(i + 1) % sides], two[i]], painted[i]) for i in range(sides)]
    house.solid(faces, 60)


def stacked(house, count, salt):
    """Logs on two skids, each row in the dips of the one below, with a stake at each corner."""
    radius = 0.27
    pitch = radius * 2
    for x in (-1.3, 1.25):
        house.loft(
            [[(x + 0.1 * math.cos(a), 0.06 + 0.1 * math.sin(a), z) for a in (math.pi * i / 3 for i in range(6))] for z in (-pitch * count / 2 - 0.25, pitch * count / 2 + 0.25)], BARKS[2], 70, ends=ENDS[1])
    for row in range(count):
        for k in range(count - row):
            mark = salt + row * 11 + k
            length = 4.05 + 0.4 * chance(mark, 5)
            log(house, (0.2 * (chance(mark, 6) - 0.5), 0.15 + radius + row * pitch * 0.87, (k - (count - row - 1) / 2) * pitch), length, radius * (0.93 + 0.12 * chance(mark, 7)), mark, patched=k in (0, count - row - 1))
    for x in (-1.5, 1.48):
        for side in (-1, 1):
            z = side * (pitch * count / 2 + 0.08)
            house.pipe([(x, -0.3, z), (x + 0.02, 1.15 + 0.2 * chance(x, side), z + side * 0.07)], 0.05, POLE, 5)


start()

# --- The shed ---------------------------------------------------------------------------------------
W, D, BACK, FRONT = 3.3, 1.9, 2.98, 2.5
FALL = (BACK - FRONT) / (2 * D)
under = lambda z: FRONT + (D - z) * FALL
house = House()
for x in (-W, 0.0, W):
    for z in (-D, D):
        if x == 0.0 and z > 0:
            continue
        house.pipe([(x, -0.3, z), (x + 0.03 * (chance(x, z) - 0.5), under(z) - 0.02, z)], 0.105, toned(POLE, 0.92 + 0.14 * chance(x, z, 2)), 7)
for z, reach in ((-D, W + 0.3), (D, W + 0.4)):
    house.pipe([(-reach, under(z) + 0.06, z), (reach, under(z) + 0.06, z)], 0.095, POLE, 7)
    for side in (-1, 1):
        house.beam((side * W, under(z) - 0.8, z), (side * (W - 0.72), under(z) + 0.02, z), 0.09, 0.09, toned(POLE, 0.86))
for k in range(6):
    x = -W - 0.1 + k * (2 * W + 0.2) / 5
    house.beam((x, under(-D - 0.3) + 0.2, -D - 0.3), (x, under(D + 0.35) + 0.2, D + 0.35), 0.1, 0.1, toned(POLE, 0.84))
# The slabs of the roof, one over the edge of the next, the bark side up.
count = 17
for k in range(count):
    x0 = -W - 0.38 + k * (2 * W + 0.76) / count
    x1 = x0 + (2 * W + 0.76) / count + 0.05
    a, b = -D - 0.42 - 0.24 * chance(k, 1), D + 0.45 + 0.3 * chance(k, 2)
    lift = 0.255 + 0.03 * (k % 2)
    ring = lambda z: [(x0, under(z) + lift, z), (x1, under(z) + lift, z), (x1 - 0.03, under(z) + lift + 0.035, z), ((x0 + x1) / 2, under(z) + lift + 0.07, z), (x0 + 0.03, under(z) + lift + 0.035, z)]
    house.loft([ring(a), ring(b)], SLABS[int(chance(k, 3) * 4)])
# The back wall, of slabs on end with a gap here and there.
count = 20
for k in range(count):
    x0 = -W + 0.06 + k * (2 * W - 0.12) / count
    x1 = x0 + (2 * W - 0.12) / count - 0.02 - 0.03 * (chance(k, 5) < 0.25)
    top = under(-D) - 0.06 - 0.16 * chance(k, 6)
    ring = [(x0, -D + 0.1), (x1, -D + 0.1), (x1, -D + 0.13), ((x0 + x1) / 2, -D + 0.165), (x0, -D + 0.13)]
    house.loft([[(x, y, z) for x, z in ring] for y in (-0.25, top)], toned(SLABS[int(chance(k, 7) * 4)], 0.94))
for y in (0.7, 2.0):
    house.beam((-W, y, -D + 0.05), (W, y, -D + 0.05), 0.09, 0.1, toned(POLE, 0.85), soft=False)
shed = house.node('shed')

# --- The saw ----------------------------------------------------------------------------------------
SAW = Vector((0.75, 0.86, 0.1))
BLADE = 0.68
house = House()
# The frame the shaft lies in: two long beams and three across, on sleepers.
for z in (0.38, 1.02):
    squared(house, (-0.15, 0.62, z), (1.75, 0.62, z), 0.16, 0.24, BEAM)
for x in (-0.05, 1.65):
    squared(house, (x, 0.24, 0.28), (x, 0.24, 1.12), 0.2, 0.52, toned(BEAM, 0.85))
    for z in (0.38, 1.02):
        house.box((x - 0.035, 0.74, z - 0.035), (x + 0.035, 0.78, z + 0.035), IRON)
# The blade, its collar, the shaft in its two bearings, and the pulley on the end of it.
teeth = 22
outline = []
for i in range(teeth):
    for part, r in ((0, 1.05), (0.25, 0.95)):
        a = -2 * math.pi * (i + part) / teeth
        outline.append((SAW.x + BLADE * r * math.cos(a), SAW.y + BLADE * r * math.sin(a)))
house.loft([[(x, y, SAW.z + d) for x, y in outline] for d in (-0.012, 0.012)], STEEL)


def wheel(centre, radius, thick, tone, sides=14, hub=None):
    """A wheel across Z; with `hub` it is open, on that many spokes."""
    x, y, z = centre
    turned = lambda r, d: [(x + r * math.cos(2 * math.pi * i / sides), y + r * math.sin(2 * math.pi * i / sides), z + d) for i in range(sides)]
    if hub is None:
        house.loft([turned(radius, -thick / 2), turned(radius, thick / 2)], tone, 40)
        return
    inner = radius * 0.84
    loops = [turned(radius, -thick / 2), turned(radius, thick / 2), turned(inner, thick / 2), turned(inner, -thick / 2)]
    faces = []
    for one, two in zip(loops, loops[1:] + loops[:1]):
        faces += [([one[i], one[(i + 1) % sides], two[(i + 1) % sides], two[i]], tone) for i in range(sides)]
    house.solid(faces, 40)
    for k in range(hub):
        a = math.pi * (k + 0.3) / hub
        dx, dy = inner * 1.03 * math.cos(a), inner * 1.03 * math.sin(a)
        house.beam((x - dx, y - dy, z), (x + dx, y + dy, z), 0.05, 0.034 + 0.016 * k, tone, up=(0, 0, 1))


house.loft([[(SAW.x + 0.1 * math.cos(a), SAW.y + 0.1 * math.sin(a), z) for a in (math.pi * i / 4 for i in range(8))] for z in (SAW.z - 0.05, SAW.z + 0.05)], IRON, 50)
house.pipe([(SAW.x, SAW.y, SAW.z), (SAW.x, SAW.y, 1.48)], 0.035, IRON, 6)
for z in (0.38, 1.02):
    house.box((SAW.x - 0.13, 0.74, z - 0.07), (SAW.x + 0.13, SAW.y + 0.07, z + 0.07), IRON, bevel=0.03)
PULLEY = (SAW.x, SAW.y, 1.32)
wheel(PULLEY, 0.36, 0.2, IRON, 14, hub=3)
# The engine, on two skids, its flywheels at either side, and the belt between them.
MOTOR = (-1.95, 0.74, 1.32)
for z in (0.86, 1.14):
    squared(house, (-2.6, 0.08, z), (-1.3, 0.08, z), 0.12, 0.16, toned(BEAM, 0.85))
house.box((-2.35, 0.16, 0.8), (-1.6, 0.58, 1.18), ENGINE, bevel=0.05)
house.box((-2.3, 0.56, 0.84), (-1.95, 0.98, 1.14), toned(ENGINE, 1.1), bevel=0.06)
house.pipe([(-2.12, 0.95, 0.9), (-2.12, 1.5, 0.9)], 0.035, IRON, 6)
house.pipe([(MOTOR[0], MOTOR[1], 0.6), (MOTOR[0], MOTOR[1], 1.5)], 0.03, IRON, 6)
for z in (0.68, 1.22):
    wheel((MOTOR[0], MOTOR[1], z), 0.34, 0.06, toned(ENGINE, 0.8), 14, hub=3)
wheel((MOTOR[0], MOTOR[1], 1.34), 0.2, 0.24, IRON, 10)
for side in (-1, 1):
    a, b = Vector((MOTOR[0], MOTOR[1] + side * 0.205, 1.34)), Vector((PULLEY[0], PULLEY[1] + side * 0.365, 1.32))
    house.beam(a, b, 0.13, 0.014, BELT, soft=False)
# The carriage: rails on sleepers, a low frame on them, two head blocks and the log they hold, its front sawn.
for z in (-0.95, -0.3):
    squared(house, (-3.15, 0.2, z), (3.1, 0.2, z), 0.09, 0.14, BEAM)
    house.box((-3.15, 0.27, z - 0.02), (3.1, 0.3, z + 0.02), IRON)
for k in range(5):
    x = -2.9 + k * 1.43
    squared(house, (x, 0.07, -1.12), (x, 0.07, -0.12), 0.14, 0.13, toned(BEAM, 0.82))
for z in (-0.95, -0.3):
    squared(house, (-2.75, 0.45, z), (0.5, 0.45, z), 0.1, 0.14, toned(BEAM, 1.08))
    for x in (-2.5, -1.1, 0.25):
        house.loft([[(x + 0.09 * math.cos(a), 0.385 + 0.09 * math.sin(a), z + d) for a in (math.pi * i / 4 for i in range(8))] for d in (-0.075, 0.075)], IRON, 50)
for x in (-2.2, 0.0):
    house.box((x - 0.07, 0.5, -1.05), (x + 0.07, 0.58, -0.2), IRON)
    house.box((x - 0.06, 0.58, -1.0), (x + 0.06, 1.12, -0.88), IRON)
    house.beam((x, 1.1, -0.94), (x, 1.14, -0.5), 0.05, 0.05, IRON)
log(house, (-1.05, 0.86, -0.56), 3.5, 0.3, 14, flat=0.2)
# The sawyer's lever, and the dust that has run down under the saw.
house.beam((-0.08, 0.42, 0.75), (-0.5, 1.25, 0.72), 0.05, 0.05, POLE, up=(0, 0, 1))
mound(house, (0.95, 0.0, 0.05), (0.85, 0.34, 0.5), DUST, 3, 9)
mound(house, (2.35, 0.0, 0.5), (0.8, 0.55, 0.85), DUST, 5, 9)
bench = house.node('bench')

# --- The planks -------------------------------------------------------------------------------------
house = House()
LAYERS, LAYER = 9, 0.165
for x in (-1.3, 0.0, 1.3):
    squared(house, (x, -0.02, -0.55), (x, -0.02, 0.55), 0.14, 0.2, toned(BEAM, 0.85))
for k in range(LAYERS):
    y = 0.085 + k * LAYER
    for m in range(3):
        z = -0.5 + m / 3
        a, b = -1.7 - 0.1 * chance(k, m, 1), 1.7 + 0.1 * chance(k, m, 2)
        house.box((a, y, z + 0.008), (b, y + 0.105, z + 1 / 3 - 0.008), PLANKS[int(chance(k, m, 3) * 4)])
    if k < LAYERS - 1:
        for x in (-1.45, 0.02, 1.42):
            house.box((x - 0.03, y + 0.1, -0.56), (x + 0.03, y + LAYER + 0.004, 0.56), toned(BEAM, 1.1))
top = 0.085 + LAYERS * LAYER - 0.06
house.beam((-1.5, top + 0.015, 0.1), (1.62, top + 0.015, 0.34), 0.3, 0.03, GREY, soft=False)
planks = house.node('planks')

# --- Logs, stumps and the block -----------------------------------------------------------------------
house = House()
stacked(house, 5, 100)
stack = house.node('stack')
house = House()
stacked(house, 4, 300)
pile = house.node('pile')
house = House()
log(house, (0, 0.25, 0), 3.9, 0.27, 7)
single = house.node('log')

house = House()
SIDES = 10
# The roots run out at every other corner; the top is cut in two steps, with the splinter between them where it broke.
rings = []
for r, y, root in ((0.42, -0.25, 0.9), (0.36, 0.03, 0.55), (0.3, 0.2, 0.14), (0.29, 0.44, 0.0)):
    rings.append([(r * (1 + root * (0.45 if i % 2 else -0.05) * (0.5 + chance(i, 2))) * math.cos(2 * math.pi * i / SIDES), y, r * (1 + root * (0.45 if i % 2 else -0.05) * (0.5 + chance(i, 2))) * math.sin(2 * math.pi * i / SIDES)) for i in range(SIDES)])
faces = [(rings[0], BARKS[2])]
for one, two in zip(rings, rings[1:]):
    faces += [([one[i], one[(i + 1) % SIDES], two[(i + 1) % SIDES], two[i]], BARKS[1]) for i in range(SIDES)]
faces.append((rings[-1], ENDS[1]))
house.solid(faces, 50)
house.box((-0.03, 0.42, -0.21), (0.01, 0.5, 0.17), ENDS[0])
stump = house.node('stump')

house = House()
house.lathe((0, 0, 0), [(0.39, -0.1, BARKS[1]), (0.36, 0.1, BARKS[1]), (0.35, 0.52, ENDS[0]), (0.33, 0.54), (0.0, 0.54)], BARKS[1], 10, 50)
# The axe, its edge in the block and its handle up and away.
grip = [(0.02, 0.72, 0.0), (0.3, 0.9, 0.02), (0.62, 1.16, 0.04)]
house.beam(grip[0], grip[1], 0.035, 0.05, POLE)
house.beam(grip[1], grip[2], 0.035, 0.05, POLE)
head = [(-0.035, 0.76), (0.075, 0.82), (0.085, 0.7), (0.14, 0.5), (0.0, 0.47), (-0.01, 0.66)]
house.loft([[(x, y, d) for x, y in head] for d in (-0.02, 0.02)], STEEL)
for k in range(9):
    a, r = 2.4 * k, 0.5 + 0.55 * chance(k, 1)
    x, z = r * math.cos(a), r * math.sin(a)
    along = Vector((math.cos(a * 1.7), 0, math.sin(a * 1.7))) * (0.07 + 0.06 * chance(k, 2))
    house.beam(Vector((x, 0.01, z)) - along, Vector((x, 0.035, z)) + along, 0.07, 0.05, ENDS[k % 3], soft=False)
block = house.node('block')

for node in (bench, planks, stack, pile, single, stump, block):
    bake_shade([node], [node, shed] if node is bench else [node], reach=0.8, darkest=0.5)
bake_shade([shed], [shed, bench], reach=0.8, darkest=0.5)

# --- From far off -------------------------------------------------------------------------------------
simple = House()
for x in (-W, W):
    for z in (-D, D):
        simple.box((x - 0.1, -0.3, z - 0.1), (x + 0.1, under(z), z + 0.1), POLE)
for z in (-D, D):
    simple.box((-W - 0.35, under(z) - 0.03, z - 0.09), (W + 0.35, under(z) + 0.15, z + 0.09), POLE)
ring = lambda x: [(x, under(-D - 0.52) + 0.16, -D - 0.52), (x, under(D + 0.6) + 0.16, D + 0.6), (x, under(D + 0.6) + 0.33, D + 0.6), (x, under(-D - 0.52) + 0.33, -D - 0.52)]
simple.loft([ring(-W - 0.38), ring(W + 0.42)], SLABS[0])
simple.box((-W, -0.25, -D + 0.02), (W, under(-D) - 0.1, -D + 0.15), SLABS[1])
far_shed = far_node(simple, 'far.shed')
seen_as([far_shed], [shed])

simple = House()
for z, high in ((-0.95, 0.52), (-0.3, 0.52)):
    simple.box((-3.1, 0.13, z - 0.045), (3.1, 0.3, z + 0.045), BEAM)
    simple.box((-2.75, 0.34, z - 0.05), (0.5, high, z + 0.05), BEAM)
simple.box((-2.8, 0.58, -0.84), (0.7, 1.14, -0.36), BARKS[0])
for z in (0.38, 1.02):
    simple.box((-0.15, 0.5, z - 0.08), (1.75, 0.74, z + 0.08), BEAM)
for x in (-0.05, 1.65):
    simple.box((x - 0.1, 0.0, 0.28), (x + 0.1, 0.5, 1.12), BEAM)
simple.loft([[(SAW.x + BLADE * math.cos(a), SAW.y + BLADE * math.sin(a), SAW.z + d) for a in (math.pi * i / 7 for i in range(14))] for d in (-0.012, 0.012)], STEEL)
simple.loft([[(SAW.x + 0.36 * math.cos(a), SAW.y + 0.36 * math.sin(a), 1.32 + d) for a in (math.pi * i / 4 for i in range(8))] for d in (-0.1, 0.1)], IRON)
simple.box((-2.35, 0.0, 0.66), (-1.6, 1.0, 1.24), ENGINE)
for side in (-1, 1):
    simple.beam((MOTOR[0], MOTOR[1] + side * 0.205, 1.34), (PULLEY[0], PULLEY[1] + side * 0.365, 1.32), 0.13, 0.02, BELT, soft=False)
mound(simple, (0.95, 0.0, 0.05), (0.85, 0.34, 0.5), DUST, 3, 9)
mound(simple, (2.35, 0.0, 0.5), (0.8, 0.55, 0.85), DUST, 5, 9)
far_bench = far_node(simple, 'far.bench')
seen_as([far_bench], [bench])

simple = House()
simple.box((-1.74, 0.06, -0.5), (1.74, 0.085 + LAYERS * LAYER - 0.05, 0.5), PLANKS[0])
far_planks = far_node(simple, 'far.planks')
seen_as([far_planks], [planks])

for count, name, near in ((5, 'far.stack', stack), (4, 'far.pile', pile)):
    simple = House()
    half, step = 0.27 * count, 0.54 * 0.87
    for row in range(count):
        # A row of logs to a block, its corners cut as the logs are round; each row stands a little in the one below,
        # and is a little shorter. The pile is a finger off the stack all over, as both lie at the origin here.
        wide, low = half - row * 0.27, 0.15 + row * step + 0.01 * (count - 4)
        foot, long = low - 0.03 * (row > 0), 2.07 + 0.01 * count - 0.02 * row
        ring = [(foot, -wide + 0.12), (foot, wide - 0.12), (low + 0.27, wide), (low + step, wide - 0.12), (low + step, -wide + 0.12), (low + 0.27, -wide)]
        simple.loft([[(x, y, z) for y, z in ring] for x in (-long, long)], BARKS[1], ends=ENDS[0])
    for x in (-1.3, 1.25):
        simple.box((x - 0.09, -0.02, -half - 0.25), (x + 0.09, 0.15, half + 0.25), BARKS[2])
    made = far_node(simple, name)
    seen_as([made], [near])
export('landmark', __file__)
