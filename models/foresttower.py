# The tall lookout on the forest's knoll, which stands over the trees: four squared legs leaning in, a cross of timbers on
# every side of every storey, stairs turning up inside from floor to floor, and a broad gallery with a little hut on it.
#
# Traced from the Kernstockwarte on the Hutwisch in the Bucklige Welt, Lower Austria (five photographs on Wikimedia
# Commons: from the clearing before it, from the track through the trees, and from below on two sides). What was measured
# from them, its gallery's rail being 1.1 m high:
#   the legs      squared, 0.3 m, in lengths bolted on beside each other; 4.7 m apart at the ground, 3.2 m at the top
#   the sides     a beam round it at each floor and a cross of planks in each storey, one of them in front of the legs and
#                 one behind them
#   the stairs    a straight flight a storey, in turn to the right and to the left, with a landing at each end and rails
#   the gallery   out past the legs by 0.7 m on struts, its rail of upright boards a hand apart
#   the hut       of upright boards on one corner of it, with a flat roof and a window on its point
# The real one has five storeys and carries the aerials of half the county; this one has four, and a rod on its hut.
#
#   foresttower     all of it
#   far           the same with fewer and broader timbers
#
# Its origin is on the ground in the middle of its legs, the foot of its stairs towards +Z.
#
# It is built lean, for it is seen from where the game starts: every timber is a stick of eight corners.
#
# Blender -b --factory-startup -P models/foresttower.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

LEG, CROSS, FLOOR = '#6f5f4c', ['#7d6c57', '#877661', '#736350'], '#85745e'
RAIL, HUT, ROOF, GLASS = ['#8a7963', '#7f6f5a', '#948470'], '#6b5b49', '#4b4a46', '#2c3742'
STOREYS = [0.0, 3.5, 7.0, 10.4, 13.7]
TOP = STOREYS[-1]
out = lambda y: 2.35 - 0.75 * y / TOP
upright = (0, 0, 1)


def side(k, u, y, more=0.0):
    """The point `u` (-1 to 1, leg to leg) along the side `k` of the tower at a height, `more` out from it."""
    r = out(y)
    a, b = u * r, r + more
    return [(a, y, b), (b, y, -a), (-a, y, -b), (-b, y, a)][k]


def frame(house, near):
    wide = 0.27 if near else 0.3
    for k in range(4):
        x, z = (-1 if k % 2 else 1), (-1 if k > 1 else 1)
        house.beam((x * out(-0.5), -0.5, z * out(-0.5)), (x * out(TOP), TOP - 0.1, z * out(TOP)), wide, wide, toned(LEG, 0.95 + 0.05 * k), up=upright, soft=False)
        for n, (low, high) in enumerate(zip(STOREYS, STOREYS[1:])):
            # The girts stand out of the legs, and the two planks of a cross pass before and behind each other.
            level = high - 0.17 - 0.012 * (k % 2)
            a, b = side(k, -1.06, level, 0.16), side(k, 1.06, level, 0.16)
            house.beam(a, b, 0.1, 0.2, toned(FLOOR, 0.9 + 0.05 * (n % 3)))
            foot = low + (0.25 if n else 0.15)
            for turn in (-1, 1):
                away = 0.19 if turn > 0 else 0.07
                house.beam(side(k, -turn * 1.02, foot, away), side(k, turn * 1.02, high - 0.3, away), 0.06, 0.18, CROSS[(k + n + (turn > 0)) % 3])


def gallery(house, near):
    r = 2.35
    for n, a in enumerate((-1.55, 1.55)):
        house.beam((-r, TOP - 0.06, a), (r, TOP - 0.06, a), 0.14, 0.2, LEG)
    house.box((-r, TOP + 0.04, -r), (r, TOP + 0.12, r), FLOOR)
    for k in range(4):
        for u in (-1, 1):
            (x, _, z), (p, _, q) = side(k, u * 0.9, TOP - 1.2, 0.1), ((u * 0.9 * r, 0, r - 0.1), (r - 0.1, 0, -u * 0.9 * r), (-u * 0.9 * r, 0, 0.1 - r), (0.1 - r, 0, u * 0.9 * r))[k]
            if near:
                house.beam((x, TOP - 1.2, z), (p, TOP + 0.03, q), 0.08, 0.13, CROSS[k % 3])
        # The rail: two levels, and upright boards on the outside of them; none where the hut stands on two of the sides.
        turned = lambda u, d: ((u, d), (d, -u), (-u, -d), (-d, u))[k]
        low = 0.25 if k == 0 else -r
        high = -0.25 if k == 1 else r
        if k == 0:
            low, high = -r, 0.35
        if k == 1:
            low, high = -0.35, r
        for y, h in ((0.3, 0.08), (1.1, 0.1)) if near else ():
            (a, b), (c, d) = turned(low, r - 0.05), turned(high, r - 0.05)
            house.beam((a, TOP + y + 0.012 * (k % 2), b), (c, TOP + y + 0.012 * (k % 2), d), 0.07 + 0.01 * (k % 2), h, RAIL[1])
        count = round((high - low) / 0.31)
        if not near:
            (a, b), (c, d) = turned(low, r), turned(high, r)
            house.beam((a, TOP + 0.68 + 0.012 * (k % 2), b), (c, TOP + 0.68 + 0.012 * (k % 2), d), 0.06, 0.96, RAIL[0], soft=False)
            continue
        for n in range(count):
            u = low + (n + 0.5) * (high - low) / count
            a, b = turned(u, r + 0.005 + 0.003 * (n % 2))
            house.beam((a, TOP + 0.13, b), (a, TOP + 1.17 + 0.02 * chance(n, k), b), 0.17 if k % 2 == 0 else 0.03, 0.03 if k % 2 == 0 else 0.17, toned(RAIL[int(chance(n, k, 2) * 3)], 1.0), up=upright)


def hut(house, near):
    """The hut on the corner to the right and the front, of boards, with a flat roof; its window stands on its point."""
    a, b = 0.35, 2.42
    house.box((a, TOP + 0.1, a), (b, TOP + 2.55, b), HUT)
    house.loft([[(x, TOP + y, z) for x, z in ((a - 0.16, a - 0.16), (b + 0.16, a - 0.16), (b + 0.16, b + 0.16), (a - 0.16, b + 0.16))] for y in (2.53, 2.68)], ROOF)
    if near:
        for n in range(6):
            u = a + (n + 0.5) * (b - a) / 6
            house.beam((u, TOP + 0.12, b + 0.012), (u, TOP + 2.5, b + 0.012), 0.05, 0.05, toned(HUT, 0.86), up=upright)
            house.beam((b + 0.012, TOP + 0.12, u), (b + 0.012, TOP + 2.5, u), 0.05, 0.05, toned(HUT, 0.86), up=upright)
        for at in (lambda u, v, d: ((a + b) / 2 + u, TOP + 1.5 + v, b + d), lambda u, v, d: (b + d, TOP + 1.5 + v, (a + b) / 2 - u)):
            for size, tone, d in ((0.5, RAIL[2], 0.045), (0.38, GLASS, 0.058)):
                ring = [(size, 0), (0, size), (-size, 0), (0, -size)]
                house.loft([[at(u, v, e) for u, v in ring] for e in (0.0, d)], tone)
        house.pipe([(0.6, TOP + 2.6, 0.6), (0.6, TOP + 4.1, 0.6)], 0.025, ROOF, 4)


def stairs(house, near):
    """A flight a storey, in turn to the right and to the left, with a landing where each ends."""
    for n, (low, high) in enumerate(zip(STOREYS, STOREYS[1:])):
        way = 1 if n % 2 == 0 else -1
        z = 0.75 * way
        reach = out(high) - 0.35
        a, b = (-way * reach, low + 0.1, z), (way * (reach - 0.75), high - 0.06, z)
        # The floor at its head lies on the girts and takes half the tower.
        if n < 3:
            r = out(high) + 0.02
            edge = way * (reach - 0.8)
            x0, x1 = sorted((edge, way * r))
            house.box((x0, high - 0.06, -r), (x1, high + 0.01, r), toned(FLOOR, 0.96 + 0.04 * n))
        if not near:
            for s in (-0.38, 0.38):
                house.beam((a[0], a[1], z + s), (b[0], b[1], z + s), 0.12, 0.24, FLOOR)
            continue
        for s in (-0.42, 0.42):
            house.beam((a[0], a[1] - 0.05, z + s), (b[0], b[1] - 0.05, z + s), 0.06, 0.24, CROSS[n % 3])
            house.beam((a[0], a[1] + 0.95, z + s * 1.08), (b[0], b[1] + 0.95, z + s * 1.08), 0.05, 0.09, RAIL[n % 3])
            for t in (0.08, 0.92):
                x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
                house.beam((x, y - 0.1, z + s * 1.17), (x, y + 0.98, z + s * 1.17), 0.07, 0.05, LEG, up=upright)
        steps = 9
        for k in range(steps):
            t = (k + 0.5) / steps
            x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            house.beam((x, y + 0.02, z - 0.4), (x, y + 0.02, z + 0.4), 0.27, 0.05, FLOOR)


start()
house, simple = House(), House()
for made, near in ((house, True), (simple, False)):
    frame(made, near)
    stairs(made, near)
    gallery(made, near)
    hut(made, near)
    for k in range(4):
        x, z = (-1 if k % 2 else 1), (-1 if k > 1 else 1)
        made.box((x * 2.37 - 0.32, -0.7, z * 2.37 - 0.32), (x * 2.37 + 0.32, 0.14, z * 2.37 + 0.32), '#a19c90', soft=not near)
body = house.node('foresttower')
far = simple.node('far')
bake_shade([body], reach=1.2, darkest=0.55)
bake_shade([far], reach=1.2, darkest=0.55)
export('landmark', __file__)
