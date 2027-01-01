# The old mine under the hill, what of it is built of timber: two nodes, each about its own middle (see kit/house)
# and with a far shape of its own,
# with their places those in src/world/landmarks/mine.js.
#
#   hut     a hut of weathered boards under corrugated iron, with its door in its gable, a stovepipe, and one
#           sheet of its roof gone to rust
#   tower   the headframe: four squared legs, tied and braced, a sheave under a little roof of boards, a ladder up
#           one side, and an iron bucket hanging over the shaft, which is boarded up
#
# Blender -b --factory-startup -P models/oldmine.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import DARK, House, Opening, chance, even_walls, rect, toned, walls, window  # noqa: E402
from kit.mines import boards, corrugated, pitched, spun  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

BOARD, POST, LEDGE = '#80664b', '#5f4934', '#93785a'
STONE, IRON, TIN, RUST = '#8f8a80', '#45423f', '#9aa29f', '#96634a'
TIMBER, DARK_TIMBER, PLANK = '#8a7050', '#5d4933', '#8e7753'

start()
house = House()

# --- The hut ----------------------------------------------------------------------------------
WIDTH, DEPTH, BASE, EAVE, RIDGE = 3.0, 4.2, 0.18, 2.2, 3.0
W, D = WIDTH / 2, DEPTH / 2
on = walls(WIDTH, DEPTH)
holes, finish = {name: [] for name in on}, []
FRAMED = dict(frame=POST, border=0.045, casing=(0.075, LEDGE), out=0.04, deep=0.08, bars=(1, 1), plain=True)
for name, u, v, wide, high in (('front', 0.8, 1.38, 0.52, 0.52), ('right', -0.3, 1.38, 0.62, 0.52)):
    hole, done = window(on[name], u, v, wide, high, DARK, **FRAMED)
    holes[name].append(hole)
    finish.append(done)
WEATHERED = '#7d6a52'
house.gabled(WIDTH, DEPTH, BASE, EAVE, RIDGE, WEATHERED, holes, levels=(0.8, EAVE - 0.4))
for done in finish:
    done(house)
DOOR = Opening(rect(-1.05, BASE, -0.1, 2.0), [(0, 0, BOARD)], BOARD)
for name, place in on.items():
    if name in ('front', 'back'):
        boards(house, place, W - 0.1, BASE, lambda u: RIDGE - 0.05 - u * (RIDGE - EAVE) / W, holes[name] + ([DOOR] if name == 'front' else []), 0.5, toned(WEATHERED, 0.86))
    else:
        boards(house, place, D - 0.1, BASE, lambda u: EAVE - 0.02, holes[name], 0.7, toned(WEATHERED, 0.86))
for sx in (-1, 1):
    for sz in (-1, 1):
        xs = sorted((sx * (W + 0.035), sx * (W - 0.12)))
        zs = sorted((sz * (D + 0.035), sz * (D - 0.12)))
        house.box((xs[0], -0.3, zs[0]), (xs[1], EAVE - 0.02, zs[1]), DARK_TIMBER)
house.box((-W - 0.05, -0.3, -D - 0.05), (W + 0.05, BASE + 0.02, D + 0.05), STONE)
front = on['front']
house.box((-1.0, 0.14, 0.015), (-0.16, 1.92, 0.06), DARK_TIMBER, front)
for v in (0.36, 1.52):
    house.box((-0.95, v, 0.055), (-0.21, v + 0.13, 0.095), LEDGE, front, soft=True)
house.bar(front(-0.9, 0.49, 0.06), front(-0.26, 1.52, 0.06), front.out, 0.13, 0.03, LEDGE)
house.box((-0.3, 0.98, 0.06), (-0.24, 1.16, 0.12), IRON, front, soft=True)
house.box((-1.1, -0.25, D), (-0.05, 0.12, D + 0.4), '#a5a196')
pitched(house, WIDTH, DEPTH, EAVE + 0.02, RIDGE + 0.02, 0.33, 0.3, 0.3, TIN)
# A sheet that has rusted, laid over the others where they leaked.
fall = (RIDGE - EAVE) / W
slant = math.hypot(1, fall)
down = Vector((1, -fall, 0)) / slant
out = Vector((fall, 1, 0)) / slant
corrugated(house, Vector((0, RIDGE + 0.02, 0.6)) + down * 0.5 + out * 0.05, Vector((0, 0, 1)), down, 0.9, 1.35, 0.3, RUST, 0.055)
house.pipe([(0.62, 2.3, -0.9), (0.62, 3.45, -0.9)], 0.09, IRON, 6)
house.lathe((0.62, 3.45, -0.9), [(0.05, -0.02), (0.17, 0.0), (0.03, 0.12)], IRON, 6)
hut = house.node('hut')

# --- The old headframe -----------------------------------------------------------------------------
FEET, HEADS, HIGH = (1.3, 1.1), (0.62, 0.5), 6.4


def leg(sx, sz, y):
    t = (y + 0.3) / (HIGH + 0.3)
    return Vector((sx * (FEET[0] + (HEADS[0] - FEET[0]) * t), y, sz * (FEET[1] + (HEADS[1] - FEET[1]) * t)))


CORNERS = [(-1, -1), (-1, 1), (1, 1), (1, -1)]
LEVELS = [0.35, 2.4, 4.35, HIGH - 0.25]
for sx, sz in CORNERS:
    house.beam(leg(sx, sz, -0.3), leg(sx, sz, HIGH), 0.25, 0.25, TIMBER, up=(0, 0, 1), soft=False)
for k, (sx, sz) in enumerate(CORNERS):
    tx, tz = CORNERS[(k + 1) % 4]
    side = Vector((sx + tx, 0, sz + tz)).normalized()
    for i, y in enumerate(LEVELS[1:3]):
        a, b = leg(sx, sz, y), leg(tx, tz, y)
        reach = (b - a).normalized() * 0.24
        house.beam(a - reach + side * 0.13, b + reach + side * 0.13, 0.09, 0.2, DARK_TIMBER)
    for i in range(3):
        # One brace to a panel, turning about from one to the next.
        a, b = (leg(sx, sz, LEVELS[i] + 0.12), leg(tx, tz, LEVELS[i + 1] - 0.12))
        if (i + k) % 2:
            a, b = (leg(tx, tz, LEVELS[i] + 0.12), leg(sx, sz, LEVELS[i + 1] - 0.12))
        house.beam(a + side * 0.02, b + side * 0.02, 0.07, 0.14, DARK_TIMBER)
# The head: two beams across the legs, boards on them, and the timbers the sheave turns between.
for z in (-0.5, 0.5):
    house.box((-0.95, HIGH - 0.06, z - 0.11), (0.95, HIGH + 0.16, z + 0.11), TIMBER)
for k in range(4):
    x = -0.75 + k * 0.5
    if abs(x) < 0.3:
        continue
    house.box((x - 0.22, HIGH + 0.15, -0.78), (x + 0.22, HIGH + 0.21, 0.66), PLANK, soft=True)
house.box((-0.47, HIGH + 0.15, -0.78), (-0.09, HIGH + 0.2, 0.66), PLANK, soft=True)
house.box((0.17, HIGH + 0.15, -0.78), (0.47, HIGH + 0.2, 0.66), PLANK, soft=True)
HUB = Vector((0.04, HIGH + 1.0, 0.0))
for x in (-0.38, 0.46):
    house.box((x - 0.07, HIGH + 0.18, -0.13), (x + 0.07, HIGH + 2.15, 0.13), TIMBER)
    for z in (-1, 1):
        house.beam((x, HIGH + 0.2, z * 0.68), (x, HIGH + 0.95, z * 0.1), 0.09, 0.12, DARK_TIMBER)
    house.box((x - 0.1, HUB.y - 0.11, -0.16), (x + 0.1, HUB.y + 0.11, 0.16), IRON, soft=True)


spun(house, HUB, [(0.52, -0.05), (0.66, -0.06), (0.61, 0.0), (0.66, 0.06), (0.52, 0.05)], 14, IRON)
spun(house, HUB, [(0.02, -0.4), (0.05, -0.4), (0.05, 0.4), (0.02, 0.4)], 6, '#77736c')
spun(house, HUB, [(0.04, -0.09), (0.12, -0.09), (0.12, 0.09), (0.04, 0.09)], 8, IRON)
for k in range(3):
    way = Vector((0, math.cos(math.pi * k / 3 + 0.3), math.sin(math.pi * k / 3 + 0.3)))
    house.beam(HUB - way * 0.55, HUB + way * 0.55, 0.035, 0.07, IRON, up=(1, 0, 0))
# A little roof of boards over it.
for side in (-1, 1):
    ridge, eaves = Vector((0.04, HIGH + 2.2, 0)), Vector((0.04, HIGH + 1.72, side * 0.95))
    down = (eaves - ridge).normalized()
    out = Vector((0, -down.z * side, down.y * side))
    out = out if out.y > 0 else -out
    for k in range(3):
        a, b = ridge + down * (0.36 * k - 0.03), ridge + down * (0.36 * k + 0.38)
        rings = [[p + Vector((x + side * 0.008, 0, 0)) + out * t for p, t in ((a, 0.0), (b, 0.03), (b, 0.07), (a, 0.035))] for x in (-0.68, 0.68)]
        house.loft(rings, (PLANK, toned(PLANK, 0.88), toned(PLANK, 1.1))[(k + (side > 0)) % 3])
# The ladder up one side.
def beside(y):
    """How far out the ladder is at the height `y`: it lies against the ties."""
    return leg(0, 1, y).z + 0.215


for x in (-0.2, 0.2):
    house.beam((x, -0.2, beside(-0.2)), (x, HIGH + 0.75, beside(HIGH + 0.75)), 0.06, 0.09, PLANK, up=(0, 0, 1))
for k in range(1, 12):
    y = k * 0.58
    house.bar((-0.24, y, beside(y)), (0.24, y, beside(y)), (0, 0, 1), 0.05, 0.05, PLANK)
# The shaft's crib, boarded over, and the rope with an old iron bucket on its end.
for side in (-1, 1):
    house.box((side * 0.6 - 0.12, -0.3, -0.72), (side * 0.6 + 0.12, 0.5, 0.72), DARK_TIMBER)
    house.box((-0.485, -0.3, side * 0.58 - 0.12), (0.485, 0.42, side * 0.58 + 0.12), DARK_TIMBER)
for k in range(4):
    x = -0.45 + k * 0.3
    house.box((x - 0.14, 0.48, -0.66 + 0.05 * chance(k, 1.1)), (x + 0.14, 0.545, 0.66 - 0.06 * chance(k, 2.2)), toned(PLANK, 0.86 + 0.24 * chance(k, 3.3)))
rope = HUB.z - 0.6
house.pipe([(0.04, HUB.y, rope), (0.04, 2.1, rope)], 0.022, IRON, 4)
house.lathe((0.04, 0.95, rope), [(0.2, 0.0), (0.29, 0.3), (0.26, 0.62), (0.29, 0.66), (0.22, 0.66), (0.18, 0.5)], RUST, 10)
for side in (-1, 1):
    house.beam((0.04 + side * 0.25, 1.55, rope), (0.04, 2.12, rope), 0.035, 0.035, IRON)
tower = house.node('tower')

bake_shade([hut], reach=1.0, darkest=0.55)
even_walls(hut, WEATHERED, [(BASE, 0.8), (0.8, 1), (EAVE - 0.4, 0.98), (EAVE, 0.66)])
bake_shade([tower], reach=1.0, darkest=0.55)

# --- From far off -----------------------------------------------------------------------------
# The hut: its walls as one block on its footing, the two slopes of its roof, its door and its stovepipe.
simple = House()
gable = [(-W - 0.02, BASE), (W + 0.02, BASE), (W + 0.02, EAVE), (0, RIDGE), (-W - 0.02, EAVE)]
simple.loft([[(x, y, z) for x, y in gable] for z in (-D - 0.02, D + 0.02)], WEATHERED)
simple.box((-W - 0.05, -0.3, -D - 0.05), (W + 0.05, BASE, D + 0.05), STONE)
for side in (-1, 1):
    edge, low = W + 0.33, RIDGE + 0.05 - (W + 0.33) * fall
    ring = [(0, RIDGE - 0.01), (side * edge, low - 0.06), (side * edge, low), (0, RIDGE + 0.06)]
    simple.loft([[(x, y, z) for x, y in ring] for z in (-D - 0.3, D + 0.3)], TIN)
# The sheet that has rusted.
ring = [(x, RIDGE + 0.06 - x * fall + lift) for x, lift in ((0.46, 0.0), (1.6, 0.0), (1.6, 0.03), (0.46, 0.03))]
simple.loft([[(x, y, z) for x, y in ring] for z in (0.6, 1.5)], RUST)
simple.box((-1.05, BASE, D + 0.02), (-0.1, 2.0, D + 0.07), BOARD)
simple.box((-1.1, -0.25, D + 0.05), (-0.05, 0.12, D + 0.4), STONE)
simple.box((0.53, 2.6, -0.99), (0.71, 3.55, -0.81), IRON)
far_hut = far_node(simple, 'far.hut')
seen_as([far_hut], [hut])

# The headframe: its legs, a tie across each side at two heights and a brace to each panel, the head with its
# sheave as a disc under its roof, the ladder as one board, and the crib over the shaft.
simple = House()
for sx, sz in CORNERS:
    simple.beam(leg(sx, sz, -0.3), leg(sx, sz, HIGH), 0.25, 0.25, TIMBER, up=(0, 0, 1), soft=False)
for k, (sx, sz) in enumerate(CORNERS):
    tx, tz = CORNERS[(k + 1) % 4]
    side = Vector((sx + tx, 0, sz + tz)).normalized()
    for y in LEVELS[1:3]:
        a, b = leg(sx, sz, y), leg(tx, tz, y)
        reach = (b - a).normalized() * 0.24
        simple.beam(a - reach + side * 0.13, b + reach + side * 0.13, 0.09, 0.2, DARK_TIMBER, soft=False)
    for i in range(3):
        one, two = ((sx, sz), (tx, tz)) if (i + k) % 2 == 0 else ((tx, tz), (sx, sz))
        simple.beam(leg(*one, LEVELS[i] + 0.12) + side * 0.02, leg(*two, LEVELS[i + 1] - 0.12) + side * 0.02, 0.07, 0.14, DARK_TIMBER, soft=False)
simple.box((-0.95, HIGH - 0.06, -0.7), (0.95, HIGH + 0.2, 0.64), TIMBER)
for x in (-0.38, 0.46):
    simple.box((x - 0.07, HIGH + 0.18, -0.13), (x + 0.07, HIGH + 2.15, 0.13), TIMBER)
    for z in (-1, 1):
        simple.beam((x, HIGH + 0.2, z * 0.68), (x, HIGH + 0.95, z * 0.1), 0.09, 0.12, DARK_TIMBER, soft=False)
spun(simple, HUB, [(0.3, -0.05), (0.64, -0.06), (0.64, 0.06), (0.3, 0.05)], 8, IRON)
for side in (-1, 1):
    ring = [(HIGH + 2.2, 0.0), (HIGH + 1.72, side * 0.97), (HIGH + 1.79, side * 1.0), (HIGH + 2.27, 0.0)]
    simple.loft([[(x, y, z) for y, z in ring] for x in (-0.64, 0.72)], PLANK)
for side in (-1, 1):
    simple.beam((side * 0.2, -0.2, beside(-0.2)), (side * 0.2, HIGH + 0.75, beside(HIGH + 0.75)), 0.07, 0.09, PLANK, up=(0, 0, 1), soft=False)
simple.box((-0.72, -0.3, -0.72), (0.72, 0.5, 0.72), DARK_TIMBER)
simple.box((-0.25, 0.95, rope - 0.25), (0.33, 1.6, rope + 0.25), RUST)
far_tower = far_node(simple, 'far.tower')
seen_as([far_tower], [tower])
export('prop', __file__)
