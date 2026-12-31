# The village's volunteer fire station, after the one in Kostelec nad Orlicí: a flat-roofed block of two storeys in warm
# grey render with three bays, white doors in deep red frames under a concrete canopy, a row of ten tall red windows with
# blinds over them. What stands on it is a file of its own, firestationtower: the tower for drying the hoses, what is on
# the roof, and the brigade's name. The middle bay is driven through, in at the front and out at the back: its two
# doorways are open here, and `door` is what shuts them and the other two bays. What is seen inside is a file of its own,
# firestationroom, and so are the wing beside it, firestationwing, and what stands about the yard, firestationyard.
#
# From photographs of its front, from the yard and from the air: three bays of 4.6 m in a front of 20 m, the canopy at half
# its height, windows twice as high as wide with a rail a quarter of the way up, frames a third of a metre wide on feet of
# granite. Its places are those of the station in src/world/landmarks/village.js, and its measures those of
# VILLAGE.fireStation in src/world/layout.js: the front wall stands at Z 0 and the back one at Z -16 (see kit/house).
# `door` is a door of five panels, its origin at the middle of its foot; the game runs the panels up on their rails.
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.firehouse import CANOPY, GLASS, GRANITE, RED, RENDER, STEEL, TRIM
from kit.firehouse.craft import PORTAL, Craft, light_faces, weather
from kit.house import DARK, LAMP, PANES, chance, toned, walls
from kit.works.base import bake_shade

LEFT, RIGHT, DEPTH, TOP = -12.5, 7.5, 16.0, 10.0
WIDTH, X, Z = RIGHT - LEFT, (LEFT + RIGHT) / 2, -DEPTH / 2
#: The middle of each bay, across; a doorway is this wide to each side of that, and this high.
BAYS, DOOR, HEAD = (-8.7, -2.7, 2.8), 2.3, 4.6
THROUGH = BAYS[1]
THICK = 0.32
#: Where the upper storey's walls stand on the lower's: pieces of their own, as its windows stand over the doorways' edges.
HIGH = 5.0
#: Lines across the walls for the shade and the weather to run between.
LOW_ROWS, HIGH_ROWS = (0.55, 1.4, 3.0), (5.4, 6.0, 9.2)
#: A window: how wide and high it is, and how high its middle is up the wall.
WIDE, TALL, MIDDLE = 1.0, 2.0, 7.45

start()
house = Craft()
on = walls(WIDTH, DEPTH, X, Z)
front, rear = on['front'], on['back']
H, D = WIDTH / 2, DEPTH / 2 - THICK
WINDOWS = [-11.35, -9.7, -8.05] + [-5.55 + 1.93 * k for k in range(7)]
LIT = [PANES[0], DARK, PANES[2], DARK, PANES[1], PANES[3], DARK, PANES[0], DARK, PANES[2]]
streaks = []
GRILLES = (('left', (-6.2, 0.2)), ('right', (0.5,)))


def opening(u, glass, v=MIDDLE, wide=WIDE, tall=TALL):
    return (u - wide / 2, v - tall / 2, u + wide / 2, v + tall / 2, 0.2, RENDER, glass)


def glaze(place, us, blinds, v=MIDDLE, wide=WIDE, tall=TALL):
    for k, u in enumerate(us):
        house.tall_window(place, u, v, wide, tall, RED, TRIM, blinds[k % len(blinds)])
        for side in (-1, 1):
            streaks.append((place(u + side * wide * 0.52, v - tall / 2), 0.45, 1.3, 0.13))


def across(half, step):
    return [-half + step * k for k in range(1, int(half * 2 / step))]


# The walls. Those of the front and the back go right across, and the side ones stand between them.
gate = lambda bay: (bay - X - DOOR, 0.0, bay - X + DOOR, HEAD, None, RED, None)
entrance = (6.4 - X - 0.62, 0.0, 6.4 - X + 0.62, 2.95)
house.wall(front, -H, H, 0.0, HIGH, [gate(bay) for bay in BAYS] + [(entrance[0], 0.0, entrance[2], entrance[3], None, RED, None)],
           RENDER, THICK, 0.05, LOW_ROWS, across(H, 1.9), cap=False)
house.wall(front, -H, H, HIGH, TOP, [opening(x - X, glass) for x, glass in zip(WINDOWS, LIT)], RENDER, THICK, 0.05, HIGH_ROWS, across(H, 1.9), cap=False)
back = -(THROUGH - X)
house.wall(rear, -H, H, 0.0, HIGH, [(back - DOOR, 0.0, back + DOOR, HEAD, None, RED, None)] + [opening(u, DARK, 3.3, 1.5, 0.8) for u in (-7.6, -5.2, 7.6)],
           RENDER, THICK, 0.05, LOW_ROWS, across(H, 3.2), cap=False)
BEHIND = (-7.6, -5.2, -2.5, -0.2, 2.1, 5.4, 7.7)
house.wall(rear, -H, H, HIGH, TOP, [opening(u, PANES[k % 4] if k % 2 else DARK) for k, u in enumerate(BEHIND)], RENDER, THICK, 0.05, HIGH_ROWS, across(H, 3.2), cap=False)
SIDES = (('left', (-5.4, -1.8, 1.8, 5.4)), ('right', (1.6, 5.4)))
for name, us in SIDES:
    house.wall(on[name], -D, D, 0.0, HIGH, [], RENDER, THICK, 0.05, LOW_ROWS, across(D, 3.4), (False, False), cap=False)
    house.wall(on[name], -D, D, HIGH, TOP, [opening(u, PANES[(k + 1) % 4] if k != 1 else DARK) for k, u in enumerate(us)],
               RENDER, THICK, 0.05, HIGH_ROWS, across(D, 3.4), (False, False), cap=False)
glaze(front, [x - X for x in WINDOWS], (7, 7, 7, 4, 7, 5, 6, 7, 4, 7))
glaze(rear, BEHIND, (0,))
for name, us in SIDES:
    glaze(on[name], us, (0,))
for u in (-7.6, -5.2, 7.6):
    house.frame(rear, u - 0.76, 2.89, u + 0.76, 3.71, 0.08, -0.21, -0.11, RED)
    house.plaque(rear, u - 0.03, 2.95, u + 0.03, 3.65, -0.21, -0.12, RED, 0.01)
    house.sill(rear, u - 0.82, u + 0.82, 2.91, 0.07, TRIM, 0.035, -0.18)
    streaks.append((rear(u, 2.9), 0.9, 1.2, 0.12))
# The joint down the front where the new part meets the old.
house.plaque(front, -6.92 - X - 0.018, HIGH + 0.4, -6.92 - X + 0.018, TOP - 0.02, -0.02, 0.006, toned(RENDER, 0.62), 0.003)

# The plinth: blocks of granite, no two quite alike, with a joint between them.
C = DOOR + PORTAL + 0.02
edges = [-H - 0.06] + [u for bay in BAYS for u in (bay - X - C, bay - X + C)] + [entrance[0] - 0.14, entrance[2] + 0.14, H + 0.06]
for k, (a, b) in enumerate(zip(edges[::2], edges[1::2])):
    if b - a > 0.1:
        house.plinth(front, a, b, k + 1.5)
house.plinth(rear, -H - 0.06, back - C, 11.5, long=1.7)
house.plinth(rear, back + C, H + 0.06, 13.5, long=1.7)
house.plinth(on['left'], -D - 0.2, D + 0.2, 17.5, long=1.7)
house.plinth(on['right'], -D - 0.2, D + 0.2, 19.5, long=1.7)


for k, bay in enumerate(BAYS):
    house.portal(front, bay - X, DOOR, HEAD, THICK, k + 0.7)
house.portal(rear, back, DOOR, HEAD, THICK, 5.7)

# The canopy over the bays: concrete, cut under its front edge so that the rain drips off, folded metal over it.
def canopy(place, u0, u1, v, deep):
    section = [(-0.05, v), (deep - 0.12, v), (deep - 0.1, v + 0.025), (deep - 0.05, v + 0.025), (deep - 0.02, v), (deep, v + 0.02), (deep, v + 0.24), (-0.05, v + 0.27)]
    stops = [u0 + (u1 - u0) * k / 5 for k in range(6)]
    house.loft([[place(u, y, d) for d, y in section] for u in stops], CANOPY, 40)
    cover = [(-0.03, v + 0.26), (deep + 0.05, v + 0.225), (deep + 0.065, v + 0.13), (deep + 0.085, v + 0.13), (deep + 0.085, v + 0.25), (deep + 0.07, v + 0.27), (-0.03, v + 0.34)]
    house.loft([[place(u, y, d) for d, y in cover] for u in (u0 - 0.05, u1 + 0.05)], TRIM, 40)
    for k in range(1, int((u1 - u0) / 2.4) + 1):
        u = u0 + 2.4 * k
        if u < u1 - 0.3:
            house.plaque(place, u - 0.02, v + 0.22, u + 0.02, v + 0.36, 0.0, deep + 0.09, toned(TRIM, 0.93), 0.008)


canopy(front, -H - 0.3, H + 0.35, 4.96, 1.05)
canopy(rear, back - 2.95, back + 2.95, 4.96, 0.85)
for bay in BAYS:
    house.lathe((bay, 4.965, 0.6), [(0.0, -0.13), (0.09, -0.115), (0.15, -0.07), (0.17, -0.015, TRIM), (0.19, -0.012), (0.19, 0.01)], LAMP, 12, 50)

# The way in: a panelled door with two tall lights and one over it, on two steps of granite.
u = 6.4 - X
house.frame(front, entrance[0] - 0.12, -0.12, entrance[2] + 0.12, entrance[3] + 0.12, 0.14, -0.04, 0.07, RED, 0.02)
house.plaque(front, entrance[0] - 0.01, 0.0, entrance[2] + 0.01, entrance[3] + 0.01, -0.24, -0.14, RED, 0.01)
house.frame(front, entrance[0] + 0.02, 2.32, entrance[2] - 0.02, 2.93, 0.07, -0.15, -0.08, RED)
house.plaque(front, entrance[0] + 0.08, 2.38, entrance[2] - 0.08, 2.87, -0.15, -0.12, DARK, 0.005)
house.frame(front, entrance[0] + 0.03, 0.17, entrance[2] - 0.03, 2.29, 0.09, -0.15, -0.075, toned(RED, 1.06))
for a, b in ((-0.44, -0.05), (0.05, 0.44)):
    house.frame(front, u + a, 0.95, u + b, 2.14, 0.05, -0.15, -0.095, toned(RED, 1.06))
    house.plaque(front, u + a + 0.045, 0.99, u + b - 0.045, 2.1, -0.15, -0.125, GLASS, 0.004)
    for v in (1.24, 1.53, 1.82):
        house.bar(front(u + a + 0.04, v, -0.125), front(u + b - 0.04, v, -0.125), front.out, 0.03, 0.014, '#d8d7d0')
    house.plaque(front, u + a, 0.32, u + b, 0.84, -0.15, -0.105, toned(RED, 0.94), 0.03)
house.plaque(front, u - 0.53, 1.02, u - 0.48, 1.32, -0.1, -0.02, STEEL, 0.015)
house.plaque(front, u - 0.85, -0.05, u + 0.85, 0.16, -0.1, 0.42, GRANITE[1], 0.03)
house.plaque(front, u - 1.1, -0.05, u + 1.1, 0.105, 0.0, 0.8, GRANITE[2], 0.03)
# Where the rain has run down it: under the canopy's ends, the grilles in the sides, and the joints of the parapet's cap.
for name, us in GRILLES:
    streaks += [(on[name](u, 3.3), 0.5, 1.4, 0.14) for u in us]
for bay in BAYS:
    for side in (-1, 1):
        streaks.append((front(bay - X + side * 2.75, 4.95), 0.5, 2.2, 0.1))
for k in range(9):
    streaks.append((front(-H + 1.4 + 2.2 * k, TOP - 0.1), 0.6, 1.0 + 1.1 * chance(k, 4.4), 0.12))
    streaks.append((rear(-H + 1.1 + 2.2 * k, TOP - 0.1), 0.7, 1.6 + 1.8 * chance(k, 8.8), 0.16))
body = house.node('body')


# The door that runs up on its rails, just behind the wall, the same at the front and at the back.
house = Craft()
house.sectional(walls(WIDTH, DEPTH, 0, Z)['front'].moved(d=-0.4), 0.0, DOOR + 0.08, HEAD, 4)
door = house.node('door', (0, 0, -0.4))

for node in (body, door):
    light_faces(node)
bake_shade([body], reach=1.3, darkest=0.5)
weather(body, RENDER, [(0.0, 0.7), (0.55, 0.8), (1.1, 0.93), (2.1, 1.0), (TOP, 1.0)], streaks, 0.09, 3.1)
bake_shade([door], reach=0.3, darkest=0.65, floor=False)
export('landmark', __file__)
