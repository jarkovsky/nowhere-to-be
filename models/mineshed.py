# The shed in the yard of the mine in the mountains, where the pit props are kept: weathered boards on a stone
# foot, braced double doors in its gable, and a roof of corrugated iron under the winter's snow.
#
# Its places are those in src/world/landmarks/mtnyard.js, about its middle, its doors in front (see kit/house).
# Everything is one node, `body`, and `far` is how it is drawn from far off.
#
# Blender -b --factory-startup -P models/mineshed.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import PANES, House, Opening, even_walls, rect, toned, walls, window  # noqa: E402
from kit.mines import boards, pitched, snow  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

BOARD, POST, LEAF, LEDGE = '#80664b', '#5f4934', '#6b5139', '#93785a'
STONE, IRON, TIN, SNOW = '#8f8a80', '#45423f', '#77807f', '#eef3f8'
WIDTH, DEPTH, BASE, EAVE, RIDGE = 8.0, 6.5, 0.4, 2.8, 4.3
W, D = WIDTH / 2, DEPTH / 2
start()
house = House()
on = walls(WIDTH, DEPTH)
holes, finish = {name: [] for name in on}, []
FRAMED = dict(frame=POST, border=0.06, casing=(0.1, LEDGE), out=0.04, deep=0.08, bars=(1, 1), plain=True)
for name, u, v, wide, high, turn in (('front', 0, 3.42, 0.6, 0.5, 2), ('left', 0.7, 1.7, 0.95, 0.85, 0), ('left', -1.4, 1.7, 0.95, 0.85, 1), ('front', 2.65, 1.65, 0.8, 0.8, 0)):
    hole, done = window(on[name], u, v, wide, high, PANES[turn], **FRAMED)
    holes[name].append(hole)
    finish.append(done)
house.gabled(WIDTH, DEPTH, BASE, EAVE, RIDGE, BOARD, holes, levels=(1.1, EAVE - 0.5))
for done in finish:
    done(house)
DOORS = Opening(rect(-1.4, BASE, 1.4, 2.75), [(0, 0, BOARD)], BOARD)
for name, place in on.items():
    if name in ('front', 'back'):
        boards(house, place, W - 0.15, BASE, lambda u: RIDGE - 0.05 - u * (RIDGE - EAVE) / W, holes[name] + ([DOORS] if name == 'front' else []), 0.62, toned(BOARD, 0.88))
    else:
        boards(house, place, D - 0.15, BASE, lambda u: EAVE - 0.02, holes[name], 0.62, toned(BOARD, 0.88))
house.box((-W - 0.1, -0.2, -D - 0.1), (W + 0.1, BASE + 0.03, D + 0.1), STONE, top='#a09b90')
for sx in (-1, 1):
    for sz in (-1, 1):
        xs = sorted((sx * (W + 0.06), sx * (W - 0.16)))
        zs = sorted((sz * (D + 0.06), sz * (D - 0.16)))
        house.box((xs[0], BASE + 0.02, zs[0]), (xs[1], EAVE - 0.02, zs[1]), POST)
# The double doors, ledged and braced, hung on iron straps under a beam.
front = on['front']
for side in (-1, 1):
    u0, u1 = sorted((side * 0.015, side * 1.28))
    house.box((u0, 0.16, 0.02), (u1, 2.5, 0.085), LEAF, front)
    for v in (0.42, 1.3, 2.18):
        house.box((u0 + 0.05, v, 0.08), (u1 - 0.05, v + 0.15, 0.125), LEDGE, front, soft=True)
    for a, b in ((0.57, 1.3), (1.45, 2.18)):
        house.bar(front(side * 1.2, a, 0.085), front(side * 0.1, b, 0.085), front.out, 0.15, 0.036, LEDGE)
    house.box((side * 1.36 - 0.1, BASE, -0.03), (side * 1.36 + 0.1, 2.6, 0.13), POST, front)
house.box((-1.75, 2.56, -0.03), (1.75, 2.78, 0.17), POST, front)
house.box((-1.3, -0.2, D), (1.3, 0.13, D + 0.75), '#a5a196')
house.box((0.03, 1.33, 0.1), (0.3, 1.39, 0.15), IRON, front, soft=True)
house.lamp(front, -1.95, 2.35)
slopes = pitched(house, WIDTH, DEPTH, EAVE + 0.03, RIDGE + 0.03, 0.4, 0.4, 0.44, TIN)
snow(house, slopes, 0.06, 0.28)
steep = (RIDGE - EAVE) / W
# Boards up the gables.
for z in (-D - 0.4, D + 0.4):
    for side in (-1, 1):
        ends = [Vector((0, RIDGE + 0.0, z)), Vector((side * (W + 0.4), EAVE - 0.4 * steep, z))]
        house.beam(ends[0], ends[1], 0.05, 0.22, POST, soft=False)
# The stovepipe, through the slope away from the yard's props.
house.pipe([(-2.2, 3.2, -1.7), (-2.2, 4.75, -1.7)], 0.11, IRON, 6)
house.lathe((-2.2, 4.75, -1.7), [(0.05, -0.02), (0.2, 0.0), (0.03, 0.15)], IRON, 6)
body = house.node('body')
bake_shade([body], reach=1.0, darkest=0.55)
even_walls(body, BOARD, [(BASE, 0.8), (1.1, 1), (EAVE - 0.5, 0.98), (EAVE, 0.66)])

# --- From far off ---------------------------------------------------------------------------------------------------
plain = House()
plain.loft([[Vector((x, y, z)) for x, y in ((-W, BASE), (W, BASE), (W, EAVE), (0, RIDGE), (-W, EAVE))] for z in (-D - 0.03, D + 0.03)], BOARD)
plain.box((-W - 0.1, -0.2, -D - 0.1), (W + 0.1, BASE + 0.03, D + 0.1), STONE)
plain.box((-1.46, 0.14, D), (1.46, 2.56, D + 0.12), LEAF)
for v in (0.42, 1.3, 2.18):
    plain.box((-1.25, v, D + 0.1), (1.25, v + 0.15, D + 0.14), LEDGE)
for sx in (-1, 1):
    for sz in (-1, 1):
        xs, zs = sorted((sx * (W + 0.06), sx * (W - 0.16))), sorted((sz * (D + 0.06), sz * (D - 0.16)))
        plain.box((xs[0], BASE, zs[0]), (xs[1], EAVE - 0.02, zs[1]), POST)
plain.box((-1.75, 2.56, D), (1.75, 2.78, D + 0.17), POST)
plain.box((-1.3, -0.2, D), (1.3, 0.13, D + 0.75), '#a5a196')
reach, over = W + 0.4, D + 0.42
for side in (-1, 1):
    # A slope's sheet, and the snow that lies on it from a little above its eaves.
    out = Vector((side * steep, 1, 0)).normalized()
    for low, high, thick, tone in ((1.0, 0.0, 0.05, TIN), (0.93, 0.0, 0.2, SNOW)):
        a, b = Vector((side * reach * low, RIDGE - steep * reach * low + 0.02, 0)), Vector((0, RIDGE + 0.02, 0))
        ends = over if tone == TIN else over - 0.06
        plain.loft([[a + Vector((0, 0, z)), a + out * thick + Vector((0, 0, z)), b + Vector((0, thick * 1.05, z)), b + Vector((0, 0, z))] for z in (-ends, ends)], tone)
plain.box((-2.31, 3.4, -1.81), (-2.09, 4.85, -1.59), IRON)
far = far_node(plain, 'far')
seen_as([far], [body])
export('prop', __file__)
