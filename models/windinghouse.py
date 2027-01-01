# The winding house of a mine, where the engine stands that draws the cage up: red brick on a stone foot, with
# piers at its corners and between its windows, a toothed course across its front, tall arched windows with
# iron bars and an arched double door in the gable to the yard. Its roof is red sheet with the winter's snow
# lying on it, slipped a little from the eaves. The ropes come out of two slots high in the wall towards the
# headframe.
#
# Its places are those in src/world/landmarks/mtnyard.js, about its middle, its front to the yard and the
# headframe on its left (see kit/house). Everything is one node, `body`, and `far` is how it is drawn from far off.
#
# Blender -b --factory-startup -P models/windinghouse.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import PANES, House, Opening, chance, even_walls, rect, toned, walls, window  # noqa: E402
from kit.mines import snow  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

WIDTH, DEPTH, BASE, EAVE, RIDGE = 8.0, 11.1, 0.75, 4.6, 6.8
BRICK, PIER, ARCH = '#a35d49', '#95503f', '#c98e6e'
STONE, SILL, IRON = '#8f8a80', '#c9c0aa', '#3b4245'
DOOR, SHEET, SNOW = '#47584f', '#8a3f38', '#eef3f8'
#: Where the two ropes come out of the left wall: how far towards the front, and how high.
ROPES, ROPE_UP = (1.65, 2.45), 3.9

start()
house = House()
#: Where the piers between the windows are, along each long wall.
PIERS = {'left': (-1.68, 0.98), 'right': (0.0,)}
on = walls(WIDTH, DEPTH)
W, D = WIDTH / 2, DEPTH / 2
STEEP = (RIDGE - EAVE) / W

LIGHT = dict(frame=IRON, border=0.07, wall=toned(BRICK, 0.8), arch=0.22, bars=(1, 2), deep=0.16, plain=True)
holes, finish, arches = {name: [] for name in on}, [], []


def light(name, u, v, wide, high, turn):
    hole, done = window(on[name], u, v, wide, high, PANES[turn], **LIGHT)
    holes[name].append(hole)
    finish.append(done)
    arches.append((on[name], u, v + high / 2, wide / 2 + LIGHT['border'], LIGHT['arch']))
    house.sill(on[name], u - wide / 2 - 0.16, u + wide / 2 + 0.16, v - high / 2 - 0.06, 0.1, SILL, 0.1)


for u, turn in ((-2.45, 0), (2.45, 1)):
    light('front', u, 2.35, 1.05, 1.7, turn)
for u, turn in ((-3.35, 2), (0.0, 0)):
    light('left', u, 2.35, 1.05, 1.7, turn)
for u, turn in ((-2.8, 3), (2.8, 0)):
    light('right', u, 2.35, 1.05, 1.7, turn)

# The slots of the ropes, dark inside, and a round window in the gable to the yard.
for u in ROPES:
    holes['left'].append(Opening(rect(u - 0.16, ROPE_UP - 0.26, u + 0.16, ROPE_UP + 0.26), [(0.06, 0, IRON), (0.06, 0.05, IRON), (0, 0.05, IRON), (0, -0.2, '#1d1b19')], '#1d1b19'))
eye = [(math.sin(math.pi / 4 * (k + 0.5)) * 0.36, 5.25 - math.cos(math.pi / 4 * (k + 0.5)) * 0.36) for k in range(-1, 7)]
front_eye = lambda u, v: on['front'](u, 5.25 + v, -0.09)  # noqa: E731
holes['front'].append(Opening(eye, [(0.16, 0, ARCH), (0.16, 0.05, ARCH), (0.02, 0.05, ARCH), (0, -0.1, IRON)], PANES[2]))

for a, b in ((front_eye(-0.34, 0), front_eye(0.34, 0)), (front_eye(0, -0.34), front_eye(0, 0.34))):
    finish.append(lambda made, a=a, b=b: made.bar(a, b, on['front'].out, 0.05, 0.03, IRON))

# The door: two leaves of boards under an arch, up a stone step.
door = window(on['front'], 0, 1.35 + 0.35, 1.7, 1.9, DOOR, frame=DOOR, border=0.0, wall=toned(BRICK, 0.8), arch=0.3, deep=0.18, plain=True)[0]
holes['front'].append(door)
arches.append((on['front'], 0, 2.65, 0.85, 0.3))

house.gabled(WIDTH, DEPTH, BASE, EAVE, RIDGE, BRICK, holes, levels=(1.5, EAVE - 0.6))
for done in finish:
    done(house)
for place, u, v, half, rise in arches:
    # A ring of bricks on end over each opening, standing a little out of the wall.
    radius = (half * half + rise * rise) / (2 * rise)
    turn = math.asin(half / radius)
    steps = 4
    rings = []
    for k in range(steps + 1):
        a = turn * 1.12 * (2 * k / steps - 1)
        middle = v + rise - radius
        rings.append([place(u + math.sin(a) * r, middle + math.cos(a) * r, d) for r, d in ((radius, -0.02), (radius, 0.05), (radius + 0.27, 0.05), (radius + 0.27, -0.02))])
    house.loft(rings, ARCH, 30)

front = on['front']
leaf = front.moved(d=-0.18)
house.bar(leaf(0, BASE, 0), leaf(0, 2.93, 0), front.out, 0.07, 0.03, toned(DOOR, 0.6))
for side in (-1, 1):
    for u in (0.29, 0.57):
        house.bar(leaf(side * u, BASE, 0), leaf(side * u, 2.72, 0), front.out, 0.03, 0.012, toned(DOOR, 0.7))
    for v in (1.05, 2.3):
        house.box((min(side * 0.12, side * 0.82), v, -0.01), (max(side * 0.12, side * 0.82), v + 0.09, 0.03), IRON, leaf, soft=True)
    house.box((side * 0.1 - 0.025, 1.65, 0), (side * 0.1 + 0.025, 1.95, 0.06), IRON, leaf, soft=True)
house.box((-1.25, -0.2, D - 0.05), (1.25, 0.36, D + 0.85), '#a5a196')
house.box((-1.05, 0.3, D - 0.05), (1.05, BASE, D + 0.42), '#a5a196', bevel=0.04)

# The stone foot, and piers of brick at the corners and between the windows, up to the course under the eaves.
house.box((-W - 0.16, -0.25, -D - 0.16), (W + 0.16, BASE + 0.03, D + 0.16), STONE, bevel=0.07, top='#a09b90')
for k in range(12):
    # A few of its stones stand out a little, lighter or darker than the rest.
    name = ('front', 'left', 'right')[k % 3]
    half = (W if name == 'front' else D) - 0.5
    u = half * (2 * chance(k, 1.7) - 1)
    if name == 'front' and abs(u) < 1.7:
        continue
    v, wide = (0.06, 0.38)[k // 3 % 2], 0.5 + 0.3 * chance(k, 4.1)
    house.box((u - wide / 2, v, 0.1), (u + wide / 2, v + 0.25 + 0.007 * (k % 4), 0.19 + 0.007 * (k % 4)), toned(STONE, 0.86 + 0.3 * chance(k, 9.2)), on[name], soft=True)
TOP = EAVE - 0.42
for sx in (-1, 1):
    for sz in (-1, 1):
        xs = sorted((sx * (W + 0.09), sx * (W - 0.55)))
        zs = sorted((sz * (D + 0.09), sz * (D - 0.55)))
        house.box((xs[0], BASE - 0.03, zs[0]), (xs[1], TOP, zs[1]), PIER)
for name in ('left', 'right'):
    for u in PIERS[name]:
        house.box((u - 0.21, BASE - 0.03, -0.05), (u + 0.21, TOP, 0.08), PIER, on[name])
    place = on[name]
    house.box((-D - 0.1, TOP, -0.05), (D + 0.1, TOP + 0.14, 0.13), PIER, place)
    house.box((-D - 0.1, TOP + 0.3, -0.05), (D + 0.1, EAVE - 0.03, 0.2), PIER, place)
place = on['front']
house.box((-W - 0.1, TOP, -0.05), (W + 0.1, TOP + 0.14, 0.13), PIER, place)
for k in range(13):
    u = (k - 6) * 0.6
    house.box((u - 0.13, TOP - 0.17, -0.02), (u + 0.13, TOP + 0.02, 0.1), PIER, place, soft=True)
# The course climbs the gable under the roof.
for side in (-1, 1):
    low, high = (side * (W + 0.1), EAVE - 0.12), (0, RIDGE - 0.07)
    outline = [low, (low[0], low[1] - 0.3), (0, high[1] - 0.33), high]
    house.plate(place, outline if side < 0 else outline[::-1], -0.05, 0.11, PIER)
# A few bricks burnt darker or paler than the rest, a hair out of the wall.
for k in range(15):
    name = ('front', 'left', 'right')[k % 3]
    half = (W if name == 'front' else D) - 0.75
    u, v = half * (2 * chance(k, 2.9) - 1), BASE + 0.3 + (TOP - BASE - 0.7) * chance(k, 6.3)
    taken = [hole.outer for hole in holes[name]]
    if any(min(p[0] for p in ring) - 0.5 < u < max(p[0] for p in ring) + 0.5 and min(p[1] for p in ring) - 0.3 < v < max(p[1] for p in ring) + 0.55 for ring in taken):
        continue
    if name != 'front' and any(abs(u - p) < 0.45 for p in PIERS[name]):
        continue
    house.box((u - 0.17, v - 0.055, -0.01), (u + 0.17, v + 0.055, 0.016), toned(BRICK, 0.8 if k % 2 else 1.22), on[name], soft=True)

# The roof, of sheets with a seam standing up between each two, its boards, gutters and pipes.
roof = house.gable_roof(WIDTH, DEPTH, EAVE, RIDGE, [SHEET], 1, over=0.42, ends=0.4, pieces=1, thick=0.09, step=0.0, under='#5d4a3c', edge=toned(SHEET, 0.8))
seams = 10
for down in roof['down']:
    out = roof['along'].cross(down)
    out = out if out.y > 0 else -out
    for k in range(1, seams):
        at = roof['start'] + roof['along'] * (roof['length'] * k / seams) + out * 0.088
        house.bar(at + down * (roof['reach'] - 1.6), at + down * (roof['reach'] - 0.01), out, 0.07, 0.05, SHEET)
snow(house, [(roof['start'], roof['along'], down, roof['length'], roof['reach']) for down in roof['down']], 0.05, 0.26, slipped=0.42, count=13)
house.barge(roof, '#5d3a30', high=0.24, thick=0.05, up=0.03)
for side in (-1, 1):
    x, y = side * (W + 0.46), EAVE - 0.42 * STEEP + 0.03
    house.gutter((x, y, -D - 0.36), (x, y, D + 0.36), (side, 0, 0), IRON, 0.09)
    z = D - 0.3
    house.pipe([(x, y - 0.05, z), (x, y - 0.2, z), (side * (W + 0.17), y - 0.55, z), (side * (W + 0.17), 0.1, z)], 0.055, IRON, 5)

# The chimney, with a collar of snow, and the lantern over the door.
house.chimney(1.6, -3.4, 5.0, 8.7, 0.85, 0.85, PIER, '#b0aca1')
house.lamp(front, 0, 3.45)

body = house.node('body')
bake_shade([body], reach=1.2, darkest=0.55)
even_walls(body, BRICK, [(BASE, 0.8), (1.5, 1), (EAVE - 0.6, 0.97), (EAVE, 0.7)])

# --- From far off ---------------------------------------------------------------------------------------------------
plain = House()
plain.loft([[Vector((x, y, z)) for x, y in ((-W, BASE), (W, BASE), (W, TOP), (W, EAVE), (0, RIDGE), (-W, EAVE), (-W, TOP))] for z in (-D, D)], BRICK)
plain.box((-W - 0.16, -0.25, -D - 0.16), (W + 0.16, BASE + 0.03, D + 0.16), STONE)
plain.box((-1.25, -0.2, D), (1.25, 0.36, D + 0.85), '#a5a196')
plain.box((-1.05, 0.3, D), (1.05, BASE, D + 0.42), '#a5a196')
plain.box((-0.86, BASE, D - 0.1), (0.86, 2.9, D + 0.02), DOOR)
for sx in (-1, 1):
    for sz in (-1, 1):
        plain.box((min(sx * (W + 0.09), sx * (W - 0.55)), BASE, min(sz * (D + 0.09), sz * (D - 0.55))), (max(sx * (W + 0.09), sx * (W - 0.55)), TOP, max(sz * (D + 0.09), sz * (D - 0.55))), PIER)
for name in ('left', 'right'):
    for u in PIERS[name]:
        plain.box((u - 0.21, BASE, -0.05), (u + 0.21, TOP, 0.08), PIER, on[name])
    plain.box((-D - 0.1, TOP, -0.05), (D + 0.1, EAVE - 0.03, 0.16), PIER, on[name])
plain.box((-W - 0.1, TOP - 0.15, -0.05), (W + 0.1, TOP + 0.14, 0.12), PIER, on['front'])
reach, over = W + 0.44, D + 0.41
for side in (-1, 1):
    # A slope's sheet, and the snow that lies on it from above its eaves.
    out = Vector((side * STEEP, 1, 0)).normalized()
    for low, thick, tone in ((1.0, 0.1, SHEET), (0.9, 0.24, SNOW)):
        a, b = Vector((side * reach * low, RIDGE - STEEP * reach * low + 0.02, 0)), Vector((0, RIDGE + 0.02, 0))
        ends = over if tone == SHEET else over - 0.06
        plain.loft([[a + Vector((0, 0, z)), a + out * thick + Vector((0, 0, z)), b + Vector((0, thick * 1.1, z)), b + Vector((0, 0, z))] for z in (-ends, ends)], tone)
plain.box((1.6 - 0.43, 5.0, -3.4 - 0.43), (1.6 + 0.43, 8.7, -3.4 + 0.43), PIER, top='#b0aca1')
far = far_node(plain, 'far')
seen_as([far], [body])
export('prop', __file__)
