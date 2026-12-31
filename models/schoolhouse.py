# The old school behind the village's fire station, after the one in Kostelec nad Orlicí: a long plain house of the
# thirties in yellow render, three storeys of broad windows of many panes, a stair tower of tall glass standing out of
# its front and higher than the rest, a flat roof with a rusty edge, chimneys and an aerial. Its front faces the station.
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.firehouse.craft import Craft, light_faces, weather
from kit.house import DARK, PANES, Place, chance, toned, walls
from kit.works.base import bake_shade

WALL, FOOT, FRAME, RUST, CAP, METAL = '#e9dbae', '#99907a', '#8a7a60', '#80553d', '#c9bd98', '#5b5e5f'
WIDTH, DEPTH, TOP, STOREY = 34.0, 11.0, 11.4, 3.5
WIDE, HIGH, DEEP = 1.9, 1.75, 0.2
LEVELS = [2.6 + STOREY * k for k in range(3)]
AT = [-15.2, -12.5, -9.8, -7.1, -4.4, 4.4, 7.1, 9.8, 12.5, 15.2]

start()
house = Craft()
on = walls(WIDTH, DEPTH)
w, d = WIDTH / 2, DEPTH / 2
streaks = []


def light(u, v, wide, high, *salt):
    """A hole for a window, whose glass is lit in one of four turns, or stays dark."""
    pick = chance(u, v, *salt)
    return (u - wide / 2, v - high / 2, u + wide / 2, v + high / 2, DEEP, WALL, DARK if pick < 0.45 else PANES[int(pick * 40) % 4])


def window(place, u, v, wide, high, across, up):
    """What fills it: a frame and the bars between the panes."""
    a, c = u - wide / 2, v - high / 2
    house.frame(place, a - 0.005, c - 0.005, a + wide + 0.005, c + high + 0.005, 0.085, -DEEP - 0.01, -DEEP + 0.085, FRAME)
    for k in range(1, across):
        x = a + wide * k / across
        house.box((x - 0.045, c + 0.04, -DEEP - 0.01), (x + 0.045, c + high - 0.04, -DEEP + 0.07), FRAME, place)
    for k in range(1, up):
        # The bar two thirds of the way up, where the small panes over it begin.
        y = c + high * (0.66 if up == 2 else k / up)
        house.box((a + 0.04, y - 0.035, -DEEP - 0.01), (a + wide - 0.04, y + 0.035, -DEEP + 0.06), FRAME, place)


for name, half, us in (('front', w, AT), ('back', w - 0.3, AT[::3]), ('left', d, (-3.2, 0, 3.2)), ('right', d, (-3.2, 0, 3.2))):
    place = on[name]
    own = half if name in ('front', 'back') else half - 0.3
    ends = (name in ('front', 'back'),) * 2
    house.wall(place, -(w if name == 'back' else own), w if name == 'back' else own, 0.0, TOP, [light(u, v, WIDE, HIGH, len(name)) for u in us for v in LEVELS], WALL, 0.3, 0.05,
               (1.0, 10.4), (-1.5, 1.5) if name == 'front' else (), ends, cap=False)
    for u in us:
        for v in LEVELS:
            if name != 'back':
                window(place, u, v, WIDE, HIGH, 3, 2)
            streaks += [(place(u + s, v - HIGH / 2 - 0.1), 0.35, 1.3, 0.16) for s in (-WIDE / 2, WIDE / 2)]

# The stairs stand out of the front, with a door at their foot and two tall lights up them.
high, wide, deep = 13.6, 6.0, 4.0
tower = walls(wide, deep, 0, d + 1.2 - deep / 2)
z1 = d + 1.2
front = tower['front']
house.wall(front, -wide / 2, wide / 2, 0.0, high, [light(u, 8.0, 1.1, 7.4, 3) for u in (-1.2, 1.2)] + [(-1.0, 0.0, 1.0, 2.9, 0.3, CAP, '#5a3e2b')], WALL, 0.4, 0.05,
           (1.0, 8.0, 12.6), (), cap=False)
house.wall(tower['back'], -wide / 2, wide / 2, TOP - 0.2, high, [], WALL, 0.4, 0.05, (), (), cap=False)
for name in ('left', 'right'):
    half = deep / 2 - 0.4
    house.wall(tower[name], -half, half, 0.0, high, [], WALL, 0.4, 0.05, (1.0, 8.0, 12.6), (), (False, False), cap=False)
for u in (-1.2, 1.2):
    window(front, u, 8.0, 1.1, 7.4, 2, 7)
    streaks += [(front(u + s, 4.2), 0.3, 1.6, 0.18) for s in (-0.55, 0.55)]
# The way in: its surround of stone, two leaves with glass in them, the slab over it and three steps.
house.frame(front, -1.18, -0.2, 1.18, 3.08, 0.2, -0.05, 0.09, CAP, 0.02)
for u in (-0.49, 0.49):
    house.frame(front, u - 0.49, 0.3, u + 0.49, 2.88, 0.13, -0.31, -0.2, '#6b4a33')
    house.plaque(front, u - 0.36, 1.25, u + 0.36, 2.72, -0.31, -0.27, DARK, 0.01)
    house.plaque(front, u - 0.36, 0.43, u + 0.36, 1.15, -0.31, -0.24, '#74523a', 0.03)
house.block((-1.75, 3.2, z1 - 0.05), (1.75, 3.38, z1 + 1.1), CAP, 0.03)
for k in range(3):
    house.plaque(front, -1.5 - 0.3 * (2 - k), -0.4, 1.5 + 0.3 * (2 - k), 0.1 * (k + 1), -0.29, 1.1 + 0.3 * (2 - k), toned(FOOT, 1.05 - 0.04 * k), 0.02)

# Its foot of stone blocks, a ledge under each row of windows, and the edge of the roof in folded metal.
for name, spans in (('front', ((-w - 0.06, -wide / 2), (wide / 2, w + 0.06))), ('back', ((-w - 0.06, w + 0.06),)), ('left', ((-d, d),)), ('right', ((-d, d),))):
    for a, b in spans:
        count = round((b - a) / 2.8)
        for k in range(count):
            u0, u1 = a + (b - a) * k / count, a + (b - a) * (k + 1) / count
            house.plaque(on[name], u0 + 0.008, -0.1, u1 - 0.008, 0.8, -0.1, 0.07 - 0.012 * chance(k, a), toned(FOOT, 0.92 + 0.14 * chance(k, a, 5.0)), 0.03)
        for v in LEVELS if name != 'back' else ():
            house.plaque(on[name], a + 0.4, v - HIGH / 2 - 0.09, b - 0.4, v - HIGH / 2 + 0.01, -0.05, 0.1, CAP, 0.03)
for a, b in ((-wide / 2 - 0.05, -1.95), (1.95, wide / 2 + 0.05)):
    house.plaque(front, a, -0.1, b, 0.8, -0.1, 0.07, FOOT, 0.03)
UP = lambda y, x=0, z=0: Place((x, y, z), (1, 0, 0), (0, 0, -1))
house.plaque(UP(TOP), -w - 0.3, -d - 0.3, w + 0.3, d + 0.3, -0.03, 0.14, RUST, 0.03)
house.plaque(UP(TOP), -w - 0.1, -d - 0.1, w + 0.1, d + 0.1, 0.1, 0.22, '#8d8c86', 0.05)
house.plaque(UP(high, 0, z1 - deep / 2), -wide / 2 - 0.25, -deep / 2 - 0.25, wide / 2 + 0.25, deep / 2 + 0.25, -0.03, 0.17, CAP, 0.04)
# What stands on it: chimneys under their slabs, the way out, an aerial, and the pipes that bring the rain down.
for x, z in ((-11.5, -2), (-3.8, -3), (8.5, -2), (14.0, -3)):
    house.plaque(UP(TOP, x, z), -0.5, -0.4, 0.5, 0.4, 0.1, 1.5, '#b98a63', 0.03)
    house.block((x - 0.62, TOP + 1.5, z - 0.52), (x + 0.62, TOP + 1.64, z + 0.52), FOOT, 0.03)
    for dx in (-0.25, 0.25):
        house.lathe((x + dx, TOP + 1.6, z), [(0.13, 0.0), (0.11, 0.35), (0.0, 0.35)], '#a5603f', 6)
house.pipe([(5.4, TOP + 0.1, 0.5), (5.4, TOP + 5.0, 0.5)], 0.045, METAL, 5)
for y, reach in ((4.7, 0.6), (4.2, 0.8), (3.5, 1.0)):
    house.pipe([(5.4 - reach, TOP + y, 0.5), (5.4 + reach, TOP + y, 0.5)], 0.02, METAL, 4)
for x in (-w + 0.35, -3.6, 3.6, w - 0.35):
    house.pipe([(x, 0.2, d + 0.1), (x, TOP - 0.35, d + 0.1), (x, TOP - 0.05, d + 0.25)], 0.065, RUST, 5)
    streaks.append((on['front'](x, TOP), 0.6, 4.0, 0.1))
body = house.node('body')

light_faces(body)
bake_shade([body], reach=1.0, darkest=0.5)
streaks += [(on[name](-12 + 5 * k, TOP), 0.9, 1.5 + 1.5 * chance(k, 2.0), 0.14) for name in ('front', 'back') for k in range(6)]
weather(body, WALL, [(0.8, 0.82), (2.0, 0.96), (10.4, 1.0), (TOP, 0.9), (high, 0.98)], streaks, 0.09, 6.2)
export('landmark', __file__)
