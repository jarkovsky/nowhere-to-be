# The charcoal burner's mound in its clearing: the wood stacked in a ring and covered with black earth and charcoal dust,
# a cage of birch logs laid on it so that the cover doesn't slide, and a gangway of planks up one side to the hole in its
# top. A heap of the last mound's charcoal lies by it with the rake and the basket.
#
# Traced from the charcoal pile at Waldmünchen in the Upper Palatinate (a photograph of its lighting in 2014 on Wikimedia
# Commons, up its side with four men on its top). What was measured from it, the men being 1.75 m:
#   the mound     3 m high and 8 m across, steep at first and flat on top, where 2.4 m of it can be walked on
#   the birches   0.16 m thick, one ring of them 1.15 m up and one 2.2 m up, each resting across the end of the next, and
#                 nine uprights from the ground to the first ring and from the first to the second
#   the gangway   planks 0.75 m wide from the ground to the upper ring, one rail 0.95 m over them on three birch posts
# The basket is the one they carry the fire up in.
#
#   mound         the mound with its birches and its gangway, which comes up from -X; the smoke comes out at (0, 3.0, 0)
#   heap          the charcoal with the rake on it and the basket beside it, the origin in the middle of it
#   far.*         each from far off
#
# Blender -b --factory-startup -P models/charcoalmound.py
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

COVER = ['#48423e', '#4d4742', '#443e3b', '#544b44']
ASH, COAL = '#625a52', ['#333232', '#3a3938', '#2c2b2b']
BIRCH, SCAR, CUT = ['#cfc9bb', '#d9d3c5', '#c3bcad'], '#56504a', '#b98a56'
PLANK, RAIL = ['#6b5a49', '#75634f', '#604f40'], '#8a6c50'
IRON, WICKER = '#55524e', ['#9a7748', '#86663c']
AROUND = 18
#: The mound's side: how far out it is at a height.
SIDE = [(4.05, -0.45), (4.0, 0.0), (3.72, 0.45), (3.2, 1.15), (2.68, 1.72), (2.12, 2.2), (1.5, 2.66), (0.95, 2.9), (0.34, 2.98)]
Y = Vector((0, 1, 0))


def out_at(h):
    for (r0, h0), (r1, h1) in zip(SIDE, SIDE[1:]):
        if h0 <= h <= h1:
            return r0 + (r1 - r0) * (h - h0) / (h1 - h0)
    return SIDE[-1][0]


def spot(turn, h, off=0.0):
    """A place on the mound's side at `h`, `off` out from it; `turn` goes round from +Z towards +X."""
    r = out_at(h) + off
    return Vector((math.sin(turn) * r, h + off * 0.55, math.cos(turn) * r))


def birch(house, a, b, radius, salt, cuts=5, sides=7):
    """A birch log with its bark on: pale, with dark scars, its sawn ends orange."""
    a, b = Vector(a), Vector(b)
    along = (b - a).normalized()
    side = along.orthogonal().normalized()
    up = along.cross(side)
    marks = [0.0] + [(k + 0.5 * (chance(k, salt) - 0.5)) / cuts for k in range(1, cuts)] + [1.0]
    bow = (side * (chance(salt, 1) - 0.5) + up * (chance(salt, 2) - 0.5)) * 0.09
    rings = [[a.lerp(b, t) + bow * math.sin(math.pi * t) + (side * math.cos(2 * math.pi * k / sides) + up * math.sin(2 * math.pi * k / sides)) * radius * (1 - 0.16 * t)
              for k in range(sides)] for t in marks]
    faces = [(list(reversed(rings[0])), CUT), (rings[-1], CUT)]
    for m, (one, two) in enumerate(zip(rings, rings[1:])):
        for k in range(sides):
            j = (k + 1) % sides
            tone = SCAR if cuts > 1 and chance(m, k, salt, 5) < 0.13 else BIRCH[int(chance(salt, 7) * 3)]
            faces.append(([one[k], one[j], two[j], two[k]], tone))
    house.solid(faces, 62)


def cover(house, around, near=True):
    rows = SIDE if near else [SIDE[k] for k in (0, 1, 3, 5, 6, 7, 8)]
    rings = []
    for m, (r, h) in enumerate(rows):
        rough = 0.05 if near and 0 < m < len(rows) - 1 else 0
        rings.append([Vector((math.sin(t) * (r + rough * (chance(k, m, 3) - 0.5) * 2), h + rough * (chance(k, m, 4) - 0.5), math.cos(t) * (r + rough * (chance(k, m, 3) - 0.5) * 2)))
                      for k, t in enumerate(2 * math.pi * i / around for i in range(around))])
    faces = [(list(reversed(rings[0])), COVER[0]), (rings[-1], ASH)]
    for m, (one, two) in enumerate(zip(rings, rings[1:])):
        for k in range(around):
            j = (k + 1) % around
            tone = ASH if m == len(rings) - 2 else COVER[int(chance(k, m, 8) * 3.3)] if near else COVER[1]
            faces.append(([one[k], one[j], two[j], two[k]], tone))
    house.solid(faces, 75)


COUNT = 9
LOW, HIGH = 1.15, 2.2
GANG = -math.pi / 2          # where the gangway comes up


def cage(house, near):
    """The birches: two rings of logs, each lying on the end of the last, and the uprights between."""
    more = {} if near else {'cuts': 1, 'sides': 4}
    for ring, (h, count, off) in enumerate(((LOW, COUNT, 0.11), (HIGH, 7, 0.11))):
        for k in range(count):
            a, b = (2 * math.pi * (k + t) / count + GANG + math.pi / count for t in (-0.07, 1.07))
            if ring == 1 and k == count - 1:
                continue            # open where the gangway comes up
            # Straight logs round a round heap: their middles lie on it and their ends stand off.
            reach = out_at(h) / math.cos(math.pi / count) * 0.99
            p, q = (Vector((math.sin(t) * (reach + off), h + up, math.cos(t) * (reach + off))) for t, up in ((a, -0.03), (b, 0.12)))
            birch(house, p, q, 0.085, k + 20 * ring, **more)
    for k in range(COUNT):
        turn = 2 * math.pi * (k + 0.5 + 0.2 * (chance(k, 9) - 0.5)) / COUNT + GANG + math.pi / COUNT
        if abs((turn - GANG + math.pi) % (2 * math.pi) - math.pi) < 0.2:
            continue
        birch(house, spot(turn, -0.15, 0.06), spot(turn + 0.05, LOW - 0.02, 0.05), 0.08, k + 50, **more)
        birch(house, spot(turn + 0.06, LOW + 0.06, 0.06), spot(turn - 0.03, HIGH - 0.02, 0.05), 0.075, k + 70, **more)


def gangway(house, near):
    """Planks up the side from the ground to the upper ring, a rail along them on birch posts."""
    foot, head = Vector((-5.5, 0.02, 0)), Vector((-out_at(HIGH) - 0.02, HIGH + 0.2, 0))
    run = head - foot
    across = Vector((0, 0, 1))
    for k in range(3 if near else 1):
        z = (k - 1) * 0.25 if near else 0
        wide = 0.24 if near else 0.74
        a, b = foot + across * z - run.normalized() * 0.12 * chance(k, 2), head + across * z + run.normalized() * 0.2 * chance(k, 3)
        house.beam(a, b, wide, 0.05, PLANK[k], soft=False)
    if near:
        for k in range(8):
            at = foot + run * ((k + 0.6) / 8) + Vector((-run.y, run.x, 0)).normalized() * 0.042
            house.beam(at - across * 0.36, at + across * 0.36, 0.05, 0.035, RAIL, soft=False)
    for t in (0.3, 0.72):
        at = foot + run * t - Y * 0.1
        for s in (-1, 1):
            house.box((at.x - 0.05, -0.25, s * 0.3 - 0.05), (at.x + 0.05, at.y + 0.02, s * 0.3 + 0.05), PLANK[2])
        house.box((at.x - 0.045, at.y - 0.05, -0.42), (at.x + 0.045, at.y + 0.05, 0.42), PLANK[1])
    posts = []
    for k, t in enumerate((0.03, 0.5, 0.94)):
        at = foot + run * t
        top = at + Vector((0, 0.95, 0.44))
        birch(house, (at.x, at.y - (0.3 if k == 0 else 0.16), 0.42), top, 0.045, k + 90, cuts=3 if near else 1, sides=5 if near else 4)
        posts.append(top)
    house.beam(posts[0] - run * 0.05, posts[2] + run * 0.08, 0.07, 0.07, RAIL)


start()
house = House()
cover(house, AROUND)
cage(house, True)
gangway(house, True)
# Clods of the cover that have rolled down, and billets left over at its foot.
for k in range(9):
    turn = 0.5 + 2 * math.pi * k / 9 + 0.3 * chance(k, 1)
    if abs(math.sin(turn) + 1) < 0.1:
        continue
    r, size = 4.1 + 0.25 * chance(k, 2), 0.1 + 0.1 * chance(k, 3)
    x, z = math.sin(turn) * r, math.cos(turn) * r
    rings = [[Vector((x + size * s * (0.8 + 0.4 * chance(k, i)) * math.cos(i * 1.257), h * size, z + size * s * (0.8 + 0.4 * chance(k, i)) * math.sin(-i * 1.257))) for i in range(5)] for s, h in ((1.2, -0.55 / size), (0.7, 0.7))]
    house.loft(rings, COVER[k % 3])
mound = house.node('mound')

# --- The charcoal drawn from the last one, the rake lying on it and the basket.
house = House()


def heap(house, sides, near):
    rings = [[Vector((r * 1.15 * math.sin(2 * math.pi * k / sides) * (0.9 + 0.2 * chance(k, r)), h + (0.07 * chance(k, r, 2) if h > 0 else 0), r * math.cos(2 * math.pi * k / sides) * (0.9 + 0.2 * chance(k, r)))) for k in range(sides)]
             for r, h in ((1.15, -0.3), (1.05, 0.04), (0.72, 0.3), (0.3, 0.47))]
    faces = [(list(reversed(rings[0])), COAL[0]), (rings[-1], COAL[1])]
    for m, (one, two) in enumerate(zip(rings, rings[1:])):
        for k in range(sides):
            j = (k + 1) % sides
            faces.append(([one[k], one[j], two[j], two[k]], COAL[int(chance(k, m, 6) * 3)] if near else COAL[0]))
    house.solid(faces)


heap(house, 11, True)
for k in range(14):
    # Pieces of it, still in the shape of the wood they were.
    turn, r = k * 2.4, 0.35 + 0.95 * chance(k, 1)
    at = Vector((1.15 * r * math.sin(turn), max(0.03, 0.44 - 0.42 * r), r * math.cos(turn)))
    way = Vector((math.cos(turn + k), 0.25 * (chance(k, 3) - 0.5), math.sin(turn + k))) * (0.1 + 0.08 * chance(k, 2))
    house.beam(at - way, at + way, 0.08, 0.07, COAL[k % 3], soft=False)
a, b = Vector((-0.5, 0.53, 0.3)), Vector((1.55, 0.03, 1.35))
house.pipe([a, b], 0.02, RAIL, sides=5)
across = (b - a).cross(Y).normalized()
house.beam(a - across * 0.26, a + across * 0.26, 0.035, 0.05, IRON, soft=False)
for k in range(6):
    tooth = a + across * (k - 2.5) * 0.095
    house.beam(tooth, tooth + Vector((-0.02, -0.15, -0.01)), 0.018, 0.018, IRON, up=(0, 0, 1), soft=False)
house.lathe((1.55, 0, -0.45), [(0.0, -0.1), (0.2, -0.1), (0.27, 0.17), (0.3, 0.33), (0.27, 0.33), (0.24, 0.24), (0.0, 0.24)], WICKER[0], sides=10, crease=50)
for k in range(5):
    turn = k * 1.3
    at = Vector((1.55 + 0.12 * math.sin(turn), 0.26, -0.45 + 0.12 * math.cos(turn)))
    house.beam(at - Vector((0.07, 0, 0.03)), at + Vector((0.07, 0.03, 0.05)), 0.07, 0.07, COAL[k % 3], soft=False)
pile = house.node('heap')

simple = House()
cover(simple, 12, False)
cage(simple, False)
gangway(simple, False)
far = far_node(simple, 'far.mound')
small = House()
heap(small, 7, False)
small.beam(a, b, 0.04, 0.04, RAIL, soft=False)
small.box((1.3, 0.0, -0.7), (1.8, 0.33, -0.2), WICKER[0])
low = far_node(small, 'far.heap')
bake_shade([mound, pile], reach=0.8, darkest=0.55)
seen_as([far], [mound])
seen_as([low], [pile])
export('landmark', __file__)
