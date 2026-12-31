# The flats behind the village's fire station, after those in Kostelec nad Orlicí: a square house of three floors over a
# cellar, in apricot render on a brown foot, with white windows two by two, a stack of balconies with brown rails up the
# middle of its front, and a flat roof with the chimneys, the way out on to it and an aerial.
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.firehouse.craft import Craft, light_faces, weather
from kit.house import DARK, PANES, Place, chance, toned, walls
from kit.works.base import bake_shade

WALL, FOOT, FRAME, RAIL, SLAB, METAL = '#ecb78a', '#836150', '#edeae1', '#6f4a3a', '#cfcabe', '#6b6e70'
WIDTH, DEPTH, TOP, DEEP = 17.0, 11.0, 10.6, 0.16
FLOORS = [2.95 + 2.95 * k for k in range(3)]

start()
house = Craft()
on = walls(WIDTH, DEPTH)
w, d = WIDTH / 2, DEPTH / 2
streaks = []


def glass(*salt):
    pick = chance(*salt)
    return DARK if pick < 0.4 else PANES[int(pick * 40) % 4]


for name, half, us in (('front', w, (-6.5, -3.4, 3.4, 6.5)), ('back', w, (-6.5, -2.2, 2.2, 6.5)), ('left', d - 0.3, (-3, 3)), ('right', d - 0.3, (-3, 3))):
    place, wide, high = on[name], 1.3 if name == 'left' else 1.7, 1.45
    holes = [(u - wide / 2, v - high / 2, u + wide / 2, v + high / 2, DEEP, WALL, glass(u, v, len(name))) for u in us for v in FLOORS]
    if name == 'front':
        holes += [(-0.95, v - 1.1, 0.95, v + 0.72, DEEP, WALL, glass(v, 7.0)) for v in FLOORS]
    house.wall(place, -half, half, 0.0, TOP, holes, WALL, 0.3, 0.05, (1.5, 9.8), (0.0,) if name == 'back' else (), (len(name) > 3 and half == w,) * 2, cap=False)
    for u0, v0, u1, v1, *_ in holes:
        house.frame(place, u0 - 0.005, v0 - 0.005, u1 + 0.005, v1 + 0.005, 0.1, -DEEP - 0.01, -DEEP + 0.08, FRAME)
        m = u0 + (u1 - u0) * 0.62
        house.box((m - 0.05, v0 + 0.05, -DEEP - 0.01), (m + 0.05, v1 - 0.05, -DEEP + 0.07), FRAME, place)
        if v1 - v0 < 1.6:
            house.plaque(place, u0 - 0.06, v0 - 0.05, u1 + 0.06, v0 + 0.012, -DEEP + 0.03, 0.09, SLAB, 0.015)
            streaks += [(place(u, v0), 0.3, 1.2, 0.16) for u in (u0, u1)]

front, back = on['front'], on['back']
for k, v in enumerate(FLOORS):
    # A balcony: its slab, the rail round it with its boards, a gap here and there, and what people keep on them.
    low = v - 1.2
    house.block((-2.3, low - 0.17, -0.1), (2.3, low, 1.35), SLAB, 0.025, front)
    for n in range(4):
        a = -2.25 + 1.125 * n
        for r in range(2):
            house.plaque(front, a + 0.01, low + 0.12 + 0.44 * r, a + 1.115, low + 0.53 + 0.44 * r, 1.26, 1.3, toned(RAIL, 0.9 + 0.2 * chance(n, r, k)), 0.008)
    for side in (-1, 1):
        for r in range(2):
            house.box((side * 2.262 - 0.017, low + 0.125 + 0.44 * r, 0.04), (side * 2.262 + 0.017, low + 0.525 + 0.44 * r, 1.25), toned(RAIL, 0.95), front)
        house.box((side * 2.22 - 0.03, low - 0.02, 1.2), (side * 2.22 + 0.03, low + 1.05, 1.262), METAL, front)
        streaks.append((front(side * 2.35, low - 0.1), 0.25, 1.6, 0.16))
    house.block((-2.29, low + 1.04, 1.22), (2.29, low + 1.09, 1.33), METAL, 0.012, front)
    if k != 1:
        for n in range(3):
            # Boxes of geraniums on the rail.
            u = -1.5 + 0.75 * n if k else 0.3 + 0.75 * n
            house.box((u - 0.32, low + 0.86, 1.31), (u + 0.32, low + 1.02, 1.48), '#a5603f', front)
            house.block((u - 0.33, low + 1.0, 1.29), (u + 0.33, low + 1.2 + 0.06 * chance(n, k), 1.52), ('#c23c33', '#55713a', '#cf5a48')[(n + k) % 3], 0.06, front)
house.block((-2.4, TOP - 0.76, -0.1), (2.4, TOP - 0.6, 1.4), SLAB, 0.025, front)
for u in (-1.9, 5.0):
    house.plaque(front, u - 0.2, 5.9, u + 0.2, 6.3, 0.0, 0.05, METAL, 0.01)
for name, a in (('front', w + 0.06), ('back', w + 0.06), ('left', d - 0.02), ('right', d - 0.02)):
    for k in range(4):
        house.plaque(on[name], -a + 2 * a * k / 4 + 0.006, -0.1, -a + 2 * a * (k + 1) / 4 - 0.006, 1.25, -0.1, 0.06 - 0.01 * chance(k, a), FOOT, 0.03)
# The door at the back, up a step and under a slab.
house.frame(back, -0.68, -0.05, 0.68, 2.4, 0.13, -0.02, 0.12, FRAME)
house.box((-0.56, 0.0, 0.0), (0.56, 2.28, 0.08), '#6d4a36', back)
house.plaque(back, -0.4, 1.2, 0.4, 2.1, 0.05, 0.1, DARK, 0.01)
house.block((-1.1, 2.55, -0.05), (1.1, 2.68, 1.1), SLAB, 0.025, back)
house.plaque(back, -1.0, -0.2, 1.0, 0.12, 0.0, 1.0, SLAB, 0.03)

# The roof: its edge, what covers it, the way out, the chimneys, an aerial and two dishes.
UP = lambda x, z: Place((x, TOP, z), (1, 0, 0), (0, 0, -1))
house.plaque(UP(0, 0), -w - 0.22, -d - 0.22, w + 0.22, d + 0.22, -0.03, 0.22, SLAB, 0.035)
house.plaque(UP(0, 0), -w, -d, w, d, 0.18, 0.28, '#7f8488', 0.05)
house.plaque(UP(0, -1), -1.5, -1.6, 1.5, 1.6, 0.2, 2.1, WALL, 0.05)
house.block((-1.65, TOP + 2.1, -2.75), (1.65, TOP + 2.26, 0.75), SLAB, 0.03)
for x, z in ((-5.2, 1.0), (5.2, 1.0)):
    house.plaque(UP(x, z), -0.8, -0.3, 0.8, 0.3, 0.2, 1.4, '#b4805c', 0.03)
    house.block((x - 0.9, TOP + 1.4, z - 0.4), (x + 0.9, TOP + 1.52, z + 0.4), METAL, 0.025)
    for dx in (-0.5, 0.0, 0.5):
        house.lathe((x + dx, TOP + 1.48, z), [(0.11, 0.0), (0.09, 0.3), (0.0, 0.3)], '#a5603f', 7)
house.pipe([(3.0, TOP + 0.2, -1.5), (3.0, TOP + 4.6, -1.5)], 0.04, METAL, 6)
for y, reach in ((4.3, 0.55), (3.8, 0.75), (3.1, 1.0)):
    house.pipe([(3.0 - reach, TOP + y, -1.5), (3.0 + reach, TOP + y, -1.5)], 0.02, METAL, 4)
for x, z in ((-2.6, 0.6), (2.3, 0.9)):
    house.pipe([(x, TOP + 0.2, z), (x, TOP + 1.0, z)], 0.03, METAL, 5)
    house.lathe((x, TOP + 0.95, z), [(0.0, 0.0), (0.2, 0.05), (0.36, 0.16), (0.34, 0.17), (0.0, 0.08)], '#dcdad2', 10, 60)
for u in (-w + 0.3, w - 0.3):
    house.pipe([front(u, 0.2, 0.1), front(u, TOP - 0.3, 0.1), front(u, TOP - 0.05, 0.2)], 0.06, SLAB, 7)
body = house.node('body')

light_faces(body)
bake_shade([body], reach=1.0, darkest=0.5)
streaks += [(on[name](-7 + 3.5 * k, TOP), 0.8, 1.0 + 1.2 * chance(k, 2.0), 0.14) for name in ('front', 'back') for k in range(5)]
weather(body, WALL, [(1.25, 0.85), (2.2, 0.97), (9.8, 1.0), (TOP, 0.92)], streaks, 0.09, 9.4)
export('landmark', __file__)
