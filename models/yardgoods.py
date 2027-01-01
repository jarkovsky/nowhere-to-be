# What stands by the workshops of the shipyard, each a piece of its own that the game sets down. Photographs (Wikimedia Commons,
# kept while it was drawn in .probe/refs/goods): "cable2" (an empty cable drum: two wheels of planks in a rim of iron, a drum of
# staves between them), "pipes" (a stack of steel pipes in the yard of a works in Muerzzuschlag), "skip" (a full yellow skip: its thick
# rim and what sticks out of it), "nose" (a piece of a ship being put together in a hall of the yard at Barrow: bare plates,
# and the ribs and holes inside).
#
# What was taken from them, in metres:
#   reel     a drum as tall as a man, the planks of its wheels grey, an iron rim round each, a square iron plate with the hole for
#            the axle; here with black cable on it
#   pipes    fourteen pipes 0.46 across and 7.2 long in three layers, dark with rust and open at their ends, short timbers between the
#            layers and a stake of timber at either side to hold them
#   skip     a yellow skip with ends that slope and a heavy rim, pockets on its sides for the lift, full of planks, plates and board
#   block    a piece of a ship's bottom on blocks, 6.6 long, 3 high, 4 deep: the skin in red primer, and at its open ends the
#            floors with their round holes, stiffeners and a pipe; eyes welded on top to lift it by
#   plates   six plates of steel on three trestles, none quite over the one below, chalk on the top one
# They stand apart in the file, each about its own origin, its front to +Z.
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

PLANKS, IRON = ['#8b8479', '#978f83', '#7f786e'], '#7a4a34'
CABLE, CABLE_LIT = '#2e3133', '#3b3f41'
PIPE, PIPES, INSIDE, LUMBER = '#70473a', ['#70473a', '#80523f', '#623f36', '#5b4742'], '#211c1b', ['#b39766', '#a58a5c']
YELLOW, RIM, WORN = '#d9a427', '#e0b03a', '#a8812c'
PRIMER, LIT, WELD, HOLE = '#96543f', '#a45f48', '#76493b', '#2c2321'
STEEL, PLATE = '#5b6266', ['#6d7377', '#7d6a60', '#646b70']


def across(house, rings, x0, colours, ends, sides=14, turn=0.0):
    """Something round that lies along X: `rings` are (how far along, radius), a colour for what runs to each."""
    circle = lambda x, r: [Vector((x0 + x, math.cos(a) * r, math.sin(a) * r)) for a in (turn + 2 * math.pi * k / sides for k in range(sides))]  # noqa: E731
    made = [circle(x, r) for x, r in rings]
    faces = [(made[0], ends), (made[-1], ends)]
    for n, (one, two) in enumerate(zip(made, made[1:])):
        faces += [([one[k], one[(k + 1) % sides], two[(k + 1) % sides], two[k]], colours[n] if isinstance(colours[n], str) else colours[n][k % len(colours[n])]) for k in range(sides)]
    return faces


def lifted(faces, by):
    return [([p + by for p in points], colour) for points, colour in faces]


BIG = 1.02


def reel(house, sides=16, fine=True):
    up = Vector((0, BIG, 0))
    for s in (-1, 1):
        x = s * 0.5
        # The iron rim, and the planks a little in from its edge.
        house.solid(lifted(across(house, [(-0.05, BIG - 0.03), (-0.045, BIG), (0.045, BIG), (0.05, BIG - 0.03)], x, [IRON, IRON, IRON], PLANKS[0], sides), up), 40)
        if not fine:
            continue
        for face in (-1, 1) if s else ():
            if face != s:
                continue
            count = 7
            for k in range(count):
                v0, v1 = ((-1 + 2 * k / count) * (BIG - 0.04), (-1 + 2 * (k + 1) / count) * (BIG - 0.04))
                reach = [math.sqrt(max((BIG - 0.045) ** 2 - v * v, 0.0)) for v in (v0, v1)]
                if min(reach) < 0.05:
                    reach = [max(r, 0.12) for r in reach]
                a, b = x + s * 0.03, x + s * (0.066 + 0.004 * (k % 2))
                ring = lambda at: [Vector((at, BIG + v0 + 0.006, -reach[0])), Vector((at, BIG + v0 + 0.006, reach[0])), Vector((at, BIG + v1 - 0.006, reach[1])), Vector((at, BIG + v1 - 0.006, -reach[1]))]  # noqa: E731
                house.loft([ring(a), ring(b)], PLANKS[k % 3])
            # The plate with the hole for the axle, on its corner.
            c, r = x + s * 0.075, 0.2
            points = [(0, r), (r, 0), (0, -r), (-r, 0)]
            house.loft([[Vector((d, BIG + v, w)) for w, v in points] for d in (c - s * 0.03, c + s * 0.012)], IRON)
            house.solid(lifted(across(house, [(0.0, 0.07), (0.006, 0.07)], c + s * 0.012, [INSIDE], INSIDE, 6), up))
            for k in range(4):
                a = math.pi * (0.25 + 0.5 * k)
                p = Vector((x + s * 0.07, BIG + math.cos(a) * 0.62, math.sin(a) * 0.62))
                house.box(p - Vector((0.015, 0.035, 0.035)), p + Vector((0.015, 0.035, 0.035)), IRON, soft=True)
    turns = 7 if fine else 1
    rings, colours = [(-0.46, 0.72)], []
    for k in range(turns):
        x0, x1 = -0.46 + 0.92 * k / turns, -0.46 + 0.92 * (k + 1) / turns
        if fine:
            rings += [((x0 + x1) / 2, 0.755)]
            colours += [CABLE_LIT]
        rings += [(x1, 0.72)]
        colours += [CABLE]
    house.solid(lifted(across(house, rings, 0, colours, CABLE, 12 if fine else 8), up), 30)


LONG, R = 7.2, 0.23


def stack():
    """Where the pipes lie: (z, y) of their middles."""
    return [(z * 0.485 - 1.94 / 2 + (row % 2) * 0.0 + row * 0.2425, 0.1 + R + row * 0.56) for row, count in enumerate((5, 4, 3)) for z in range(count)]


def pipes(house, sides=9, fine=True):
    for k, (z, y) in enumerate(stack()):
        shift = 0.16 * (chance(k, 7) - 0.5)
        x0, x1 = -LONG / 2 + shift, LONG / 2 + shift
        tone = PIPES[k % 4]
        if fine:
            # Open at both ends: the wall's edge, and a way in to the dark.
            circle = lambda x, r: [Vector((x, y + math.cos(a) * r, z + math.sin(a) * r)) for a in (2 * math.pi * (n + 0.5) / sides for n in range(sides))]  # noqa: E731
            rings = [circle(x, r) for x, r in ((x0 + 0.25, R - 0.03), (x0, R - 0.025), (x0, R), (x1, R), (x1, R - 0.025), (x1 - 0.25, R - 0.03))]
            shades = (INSIDE, toned(tone, 1.3), tone, toned(tone, 1.3), INSIDE)
            faces = [(rings[0], INSIDE), (rings[-1], INSIDE)]
            for n, (one, two) in enumerate(zip(rings, rings[1:])):
                faces += [([one[i], one[(i + 1) % sides], two[(i + 1) % sides], two[i]], shades[n]) for i in range(sides)]
            house.solid(faces, 50)
    for x in (-2.5, 0.0, 2.5):
        for row in range(3):
            wide = 1.3 - row * 0.2425
            house.box((x - 0.06, 0.1 + (row - 1) * 0.56 + 2 * R if row else 0.0, -wide), (x + 0.06, 0.1 + row * 0.56, wide), LUMBER[row % 2], soft=True)
    for x in (-2.5, 0.0, 2.5):
        # The timbers between the layers, which carry the next one.
        for row in (1, 2):
            house.box((x - 0.05, row * 0.56, -1.1 + row * 0.24), (x + 0.05, 0.14 + row * 0.56, 1.1 - row * 0.24), LUMBER[0])
    for x in (-2.5, 2.5):
        for s in (-1, 1):
            house.box((x - 0.07, 0.0, s * 1.3 - 0.05), (x + 0.07, 1.3, s * 1.3 + 0.05), LUMBER[0], soft=True)
            house.beam((x, 0.05, s * 1.34), (x, 0.05, s * 1.75), 0.14, 0.1, LUMBER[1])
            house.beam((x, 0.08, s * 1.68), (x, 0.85, s * 1.34), 0.09, 0.09, LUMBER[1])


def pipes_far(house):
    for row, count in enumerate((5, 4, 3)):
        half = (count - 1) * 0.2425 + R
        y = 0.1 + row * 0.56
        ring = [(-half, y + R), (-half + R * 0.8, y + 0.02), (half - R * 0.8, y + 0.02), (half, y + R), (half - R * 0.8, y + 2 * R), (-half + R * 0.8, y + 2 * R)]
        house.loft([[Vector((x, v, u)) for u, v in ring] for x in (-LONG / 2, LONG / 2)], PIPES[row])
    for x in (-2.5, 0.0, 2.5):
        # The timbers between the layers, which carry the next one.
        for row in (1, 2):
            house.box((x - 0.05, row * 0.56, -1.1 + row * 0.24), (x + 0.05, 0.14 + row * 0.56, 1.1 - row * 0.24), LUMBER[0])
    for x in (-2.5, 2.5):
        for s in (-1, 1):
            house.box((x - 0.07, 0.0, s * 1.3 - 0.05), (x + 0.07, 1.3, s * 1.3 + 0.05), LUMBER[0])
            house.beam((x, 0.08, s * 1.7), (x, 0.85, s * 1.34), 0.12, 0.12, LUMBER[1], soft=False)
    for x in (-2.5, 0.0, 2.5):
        house.box((x - 0.06, 0.0, -1.3), (x + 0.06, 0.1, 1.3), LUMBER[0])


def tub(house, fine=True):
    """The skip: a boat of steel plate, long above and short below, with its rim."""
    top, foot, high, deep = 1.95, 1.2, 1.25, 0.86
    low = [(-foot, 0.06, -deep + 0.12), (foot, 0.06, -deep + 0.12), (foot, 0.06, deep - 0.12), (-foot, 0.06, deep - 0.12)]
    ring = lambda by, y: [Vector((a * (top - by), y, b * (deep - by))) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]  # noqa: E731
    bottom = [Vector(p) for p in low]
    rings = [bottom, ring(0.0, high - 0.14), ring(-0.05, high - 0.13), ring(-0.05, high), ring(0.06, high), ring(0.14, high - 0.35)]
    colours = (YELLOW, RIM, RIM, toned(RIM, 1.1), WORN)
    faces = [(rings[0], WORN), (rings[-1], '#5d5348')]
    for n, (one, two) in enumerate(zip(rings, rings[1:])):
        faces += [([one[i], one[(i + 1) % 4], two[(i + 1) % 4], two[i]], colours[n]) for i in range(4)]
    house.solid(faces)
    # The two runners it is set down and dragged on.
    for z in (-0.45, 0.45):
        house.box((-foot - 0.1, 0.0, z - 0.06), (foot + 0.1, 0.08, z + 0.06), WORN)
    if fine:
        for s in (-1, 1):
            # Ribs up the side, and the ears the lorry's chains take hold of.
            for x in (-0.85, 0.0, 0.85):
                house.beam((x, 0.1, s * (deep - 0.08)), (x, high - 0.14, s * (deep + 0.02)), 0.12, 0.09, toned(YELLOW, 0.9), up=(1, 0, 0))
            for x in (-1.25, 1.25):
                house.lathe((x, high - 0.42, s * deep - (0.02 if s > 0 else -0.02)), [(0.06, 0.0), (0.06, 0.02)], WORN, sides=6)
                house.box((x - 0.05, high - 0.48, min(s * (deep - 0.05), s * (deep + 0.16))), (x + 0.05, high - 0.38, max(s * (deep - 0.05), s * (deep + 0.16))), STEEL, soft=True)
    # What is in it.
    heap = [((-1.2, 0.98, 0.1), (0.35, 1.5, -0.3), 0.22, 0.05, '#a58a5c'), ((-0.9, 0.95, -0.4), (1.0, 1.42, 0.25), 0.26, 0.04, '#8f7b62'), ((-0.2, 0.96, 0.45), (1.75, 1.36, 0.2), 0.2, 0.06, '#b39766'),
            ((0.2, 0.9, -0.55), (1.3, 1.3, -0.35), 0.5, 0.03, '#6d7377'), ((-1.6, 1.05, -0.3), (-0.6, 1.25, -0.5), 0.6, 0.03, '#a98b62'), ((-1.5, 1.02, 0.45), (-0.5, 1.2, 0.35), 0.5, 0.03, '#7d6a60')]
    for a, b, wide, thick, tone in heap:
        house.beam(a, b, wide, thick, tone, soft=fine)
    if fine:
        house.loft([[Vector((-0.1 + a * w, y, 0.15 + b * w * 0.7)) for a, b in ((-1, -0.8), (0.9, -1), (1, 0.9), (-0.8, 1))] for y, w in ((0.9, 0.4), (1.38, 0.36))], '#b59468')
        house.pipe([(-1.7, 1.0, 0.1), (-1.2, 1.3, 0.2), (-0.4, 1.34, 0.5), (0.3, 1.22, 0.62)], 0.035, '#33373a', sides=4)
    else:
        house.box((-0.45, 0.92, -0.12), (0.25, 1.38, 0.4), '#b59468')


W, H, D, LOW = 6.6, 3.0, 4.0, 0.5


def block(house, fine=True):
    """A piece of the double bottom, its skin round at one side of the ship and flat on top; the floors show at both ends."""
    half, deep, t = W / 2, D / 2, 0.09
    for x in (-2.3, 2.3):
        for z in (-1.1, 1.1):
            house.box((x - 0.3, 0.0, z - 0.45), (x + 0.3, LOW, z + 0.45), toned(LUMBER[1], 0.8), soft=fine)
    # The skin: bottom, the turn of the bilge at the front, the side and the top, drawn as one bent plate along X.
    outer = [(-deep, LOW), (deep - 0.9, LOW), (deep - 0.35, LOW + 0.16), (deep - 0.08, LOW + 0.55), (deep, LOW + 1.1), (deep, LOW + H)]
    if not fine:
        outer = [(-deep, LOW), (deep - 0.8, LOW), (deep - 0.15, LOW + 0.4), (deep, LOW + 1.0), (deep, LOW + H)]
    outline = outer + [(-deep, LOW + H)]
    at = lambda points, x: [Vector((x, v, u)) for u, v in points]  # noqa: E731
    middle = (0.0, LOW + H / 2)
    inner = [(u + (t if u < 0 else -t), min(max(v, LOW + t), LOW + H - t)) for u, v in outline]
    n = len(outline)
    tones = [toned(PRIMER, 0.8)] * (n - 3) + [PRIMER, LIT, toned(PRIMER, 0.92)]
    rings = [at(inner, -half + 0.3), at(inner, -half), at(outline, -half), at(outline, half), at(inner, half), at(inner, half - 0.3)]
    faces = [(rings[0], HOLE if fine else WELD), (rings[-1], HOLE if fine else WELD)]
    for k, (one, two) in enumerate(zip(rings, rings[1:])):
        faces += [([one[i], one[(i + 1) % n], two[(i + 1) % n], two[i]], (WELD, LIT, tones[i], LIT, WELD)[k]) for i in range(n)]
    house.solid(faces, 30)
    for s in (-1, 1):
        x = s * (half - 0.3)
        if fine:
            # The floor set in at the open end: a plate with two manholes, and flat bars welded up it.
            out = Vector((s, 0, 0))
            a, b = sorted((x, x + s * 0.06))
            for z0, z1, y0, y1 in ((-deep + 0.05, -1.35, LOW + 0.06, LOW + H - 0.06), (-0.55, 0.3, LOW + 0.06, LOW + H - 0.06), (1.1, deep - 0.1, LOW + 0.5, LOW + H - 0.06),
                                   (-1.4, -0.5, LOW + 0.06, LOW + 0.95), (-1.4, -0.5, LOW + 2.0, LOW + H - 0.06), (0.25, 1.15, LOW + 0.06, LOW + 0.95), (0.25, 1.15, LOW + 2.0, LOW + H - 0.06)):
                house.box((a, y0, z0), (b + (0.004 if z1 - z0 > 0.87 else 0.0), y1, z1), PRIMER if z1 - z0 > 0.87 else WELD)
            for z in (-1.62, -0.12, 1.3):
                house.bar((x + s * 0.06, LOW + 0.5, z), (x + s * 0.06, LOW + H - 0.12, z), out, 0.05, 0.2, LIT)
            house.pipe([(s * (half - 0.5), LOW + 2.3, -0.9), (s * (half + 0.28), LOW + 2.3, -0.9)], 0.1, STEEL, sides=7)
        else:
            # The dark of the two manholes, each in its own plate.
            a, b = sorted((s * (half - 0.35), s * (half - 0.22)))
            c, d = sorted((s * (half - 0.35), s * (half - 0.25)))
            for z in (-0.95, 0.7):
                house.box((c, LOW + 0.1, z - 0.45), (d, LOW + H - 0.1, z + 0.45), PRIMER)
                house.box((a, LOW + 0.95, z - 0.42), (b, LOW + 2.0, z + 0.42), HOLE)
    if fine:
        # Seams where the plates of the skin meet, a number in chalk, and eyes to lift it by.
        for x in (-1.1, 1.1):
            house.bar((x, LOW + 1.1, deep), (x, LOW + H, deep), (0, 0, 1), 0.05, 0.02, WELD)
        house.bar((-half + 0.05, LOW + 2.1, deep), (half - 0.05, LOW + 2.1, deep), (0, 0, 1), 0.05, 0.022, WELD)
        for x in (-2.6, -2.3, -2.15):
            house.bar((x, LOW + 2.3, deep), (x + (0.12 if x == -2.3 else 0.0), LOW + 2.72, deep), (0, 0, 1), 0.05, 0.012, '#e6e2d6')
        for x in (-0.55, 0.55):
            house.bar((x, LOW + 1.1, deep), (x, LOW + 2.0, deep), (0, 0, 1), 0.12, 0.05, toned(PRIMER, 0.9))
        # A scaffold board across the floor of it, and someone's ladder on the back.
    for x in (-2.2, 2.2):
        for z in (-1.2, 1.2):
            house.loft([[Vector((x + a * 0.05, v, z + w)) for w, v in ((-0.24, LOW + H - 0.02), (0.24, LOW + H - 0.02), (0.14, LOW + H + 0.34), (-0.14, LOW + H + 0.34))] for a in (-1, 1)], STEEL)


def plates(house, fine=True):
    for x in (-2.5, 0.0, 2.5):
        if fine:
            house.box((x - 0.12, 0.42, -1.35), (x + 0.12, 0.6, 1.35), toned(LUMBER[1], 0.85), soft=True)
            for s in (-1, 1):
                for t in (-1, 1):
                    house.beam((x + t * 0.24, 0.0, s * 1.1), (x + t * 0.04, 0.45, s * 1.0), 0.1, 0.1, toned(LUMBER[1], 0.75), up=(0, 0, 1))
        else:
            house.box((x - 0.12, 0.42, -1.35), (x + 0.12, 0.6, 1.35), toned(LUMBER[1], 0.85))
            for s in (-1, 1):
                house.box((x - 0.2, 0.0, s * 1.05 - 0.06), (x + 0.2, 0.42, s * 1.05 + 0.06), toned(LUMBER[1], 0.75))
    if not fine:
        house.box((-3.25, 0.6, -1.3), (3.25, 0.9, 1.3), PLATE[0])
        return
    for k in range(6):
        dx, dz, y = 0.22 * (chance(k, 1) - 0.5), 0.18 * (chance(k, 2) - 0.5), 0.6 + 0.05 * k
        house.box((-3.2 + dx, y, -1.25 + dz), (3.2 + dx, y + 0.044, 1.25 + dz), PLATE[k % 3])
    for a, b in (((-2.7, -0.3), (-2.3, 0.3)), ((-2.3, -0.3), (-2.7, 0.3)), ((1.0, 0.7), (2.6, 0.7))):
        house.bar((a[0], 0.893, a[1]), (b[0], 0.893, b[1]), (0, 1, 0), 0.05, 0.012, '#e6e2d6')


start()
kit = Kit()
kit.piece('reel', reel, lambda h: reel(h, 8, False), -12)
kit.piece('pipes', pipes, pipes_far, -6, low=(0.0, 0.6, 0.15))
kit.piece('skip', tub, lambda h: tub(h, False), 1, low=(0.0, 0.8, 0.12))
kit.piece('block', block, lambda h: block(h, False), 8, low=(0.0, 1.2, 0.15))
kit.piece('plates', plates, lambda h: plates(h, False), 16)
kit.shaded()
export('landmark', __file__)
