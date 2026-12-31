# The lockers of the village's fire station, along the right-hand wall of the bay that is driven through (see
# firestationroom, whose frame they are drawn in), after those of the one in Kostelec nad Orlicí: grey, edged in lime,
# in each of them a navy coat with yellow and silver bands and a pair of boots, and a yellow helmet on top.
#
#   lockers  the row of them, empty
#   gear     what is in the first of them, its origin at the foot of the wall there
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.firehouse.craft import Craft, light_faces
from kit.house import Place, chance, toned
from kit.works.base import bake_shade

#: The inside of the wall they stand at, and of the hall's front and back.
WALL, FRONT, BACK = 0.5, -0.3, -15.7
LINING = 0.03
LIME, LOCKER, DARK = '#a8cf3a', '#5d6469', '#30353a'
COAT, STRIPE, SILVER, HELMET = '#252c3d', '#dbe23a', '#d5d8d6', '#dfe33a'

start()
room = Craft()
RIGHT = Place((WALL, 0, (FRONT + BACK) / 2), (0, 0, 1))

# So many of them, how wide and deep each is, how high they stand, and where the shelf over the coats is.
COUNT, EACH, DEEP, HIGH, SHELF = 8, 1.2, 0.52, 2.05, 1.66
FIRST = -COUNT * EACH / 2 + 0.4
LAST = FIRST + COUNT * EACH
room.box((FIRST, 0.056, 0.0), (LAST, HIGH - 0.01, LINING + 0.03), toned(LOCKER, 0.85), RIGHT)
for v in (0.2, SHELF, HIGH):
    room.box((FIRST + 0.01, v - 0.04, 0.01), (LAST - 0.01, v, DEEP - 0.02), LOCKER, RIGHT)
    room.plaque(RIGHT, FIRST + 0.01, v - 0.046, LAST - 0.01, v + 0.006, DEEP - 0.03, DEEP, LIME, 0.008)
for k in range(COUNT + 1):
    # Between them a side that rises to the wall over the top shelf, edged in lime all the way up.
    u = FIRST + EACH * k
    side = [(0.05, 0.02), (0.05, DEEP - 0.01), (HIGH, DEEP - 0.01), (HIGH + 0.24, 0.2), (HIGH + 0.24, 0.02)]
    room.loft([[RIGHT(x, v, d) for v, d in side] for x in (u - 0.018, u + 0.018)], LOCKER)
    edge = [(0.05, DEEP - 0.02), (0.05, DEEP + 0.012), (HIGH + 0.008, DEEP + 0.012), (HIGH + 0.262, 0.205), (HIGH + 0.262, 0.03), (HIGH + 0.232, 0.03), (HIGH + 0.232, 0.19), (HIGH - 0.008, DEEP - 0.02)]
    room.loft([[RIGHT(x, v, d) for v, d in edge] for x in (u - 0.026, u + 0.026)], LIME)
for k in range(COUNT):
    # A name on the edge of the shelf, two hooks under it, and what is folded on it.
    u = FIRST + EACH * (k + 0.5)
    room.plaque(RIGHT, u - 0.13, SHELF - 0.035, u + 0.13, SHELF - 0.005, DEEP - 0.01, DEEP + 0.006, '#eeece4', 0.003)
    for x in (u - 0.3, u + 0.3):
        room.pipe([RIGHT(x, SHELF - 0.09, 0.05), RIGHT(x, SHELF - 0.13, 0.14), RIGHT(x, SHELF - 0.07, 0.17)], 0.01, '#9da5a6', 4)
    pile = [('#2f4a80', 0.3), ('#262e40', 0.27), ('#9a3a30', 0.2)]
    high = SHELF
    for n in range(1 + int(chance(k, 4.0) * 3)):
        tone, half = pile[(n + k) % 3]
        x = u - 0.2 + 0.4 * chance(k, 9.0)
        room.block((x - half, high - 0.005, 0.12), (x + half, high + 0.08, 0.44), tone, 0.03, RIGHT)
        high += 0.08
row = room.node('lockers')

# What is in the first locker, which the game hangs in the others too, EACH further along the wall towards the back.
room = Craft()
u, d = LAST - EACH / 2, 0.29


def cloth(v, wide, deep, folds=0.0, lift=0.0, x=0.0, sides=28):
    """A ring round a coat that hangs: broad and flat, with folds in it."""
    ring = []
    for k in range(sides):
        t = 2 * math.pi * k / sides
        a, b = math.copysign(abs(math.cos(t)) ** 0.7, math.cos(t)), math.copysign(abs(math.sin(t)) ** 0.7, math.sin(t))
        r = 1 + folds * math.sin(6 * t + 1)
        ring.append(RIGHT(u + x + a * wide * r, v + lift * a * a, d + b * deep * r))
    return ring


def reflecting(rows, v, tall, add):
    """A band round it between two heights: yellow with silver along its middle, a little proud of the cloth."""
    def at(high):
        for (v0, *one), (v1, *two) in zip(rows, rows[1:]):
            if v0 <= high <= v1:
                return [a + (b - a) * (high - v0) / (v1 - v0) for a, b in zip(one, two)]
    for low, top, tone, more in ((v, v + tall, STRIPE, add), (v + tall * 0.3, v + tall * 0.7, SILVER, add + 0.004)):
        rings = []
        for high in (low, top):
            wide, deep, folds = at(high)
            rings.append(cloth(high, wide + more, deep + more, folds))
        room.loft(rings, tone, 60)


COAT_ROWS = [(0.5, 0.33, 0.125, 0.09), (0.7, 0.315, 0.12, 0.08), (0.95, 0.29, 0.12, 0.06), (1.22, 0.27, 0.12, 0.03), (1.4, 0.23, 0.1, 0.0)]
room.loft([cloth(v, wide, deep, folds) for v, wide, deep, folds in COAT_ROWS] + [cloth(1.5, 0.13, 0.075), cloth(1.555, 0.085, 0.06)], COAT, 180)
reflecting(COAT_ROWS, 0.6, 0.085, 0.006)
reflecting(COAT_ROWS, 0.98, 0.085, 0.006)
# The flap over its zip, the collar, and a red loop from the hook.
room.plaque(RIGHT, u - 0.035, 0.52, u + 0.035, 1.42, d + 0.05, d + 0.142, toned(COAT, 1.35), 0.012)
for side in (-1, 1):
    room.block((u + side * 0.16 - 0.075, 0.78, d + 0.05), (u + side * 0.16 + 0.075, 0.92, d + 0.142), toned(COAT, 1.25), 0.012, RIGHT)
room.loft([cloth(1.5, 0.12, 0.09), cloth(1.6, 0.1, 0.085), cloth(1.61, 0.075, 0.06)], toned(COAT, 1.3), 60)
for side in (-1, 1):
    # A sleeve, bent a little at the elbow, a band round it and the cuff.
    path = [(0.165, 1.44, 0.0, 0.07), (0.25, 1.36, 0.0, 0.085), (0.325, 1.2, 0.0, 0.08), (0.37, 0.96, 0.02, 0.07), (0.385, 0.72, 0.07, 0.062)]
    def sleeve(a, v, c, r):
        return [RIGHT(u + side * (a + math.cos(t) * r), v + math.cos(t) * r * 0.25, d + c + math.sin(t) * r * 1.1) for t in (2 * math.pi * k / 12 for k in range(12))]
    room.loft([sleeve(*at) for at in path], toned(COAT, 1.12), 180)
    room.loft([sleeve(0.371, 0.95, 0.022, 0.077), sleeve(0.377, 0.87, 0.04, 0.074)], STRIPE, 60)
    room.loft([sleeve(0.385, 0.725, 0.068, 0.067), sleeve(0.385, 0.69, 0.074, 0.066)], '#8f979a', 60)
    # And a boot under it: the shaft, the foot, a thick sole and a loop to pull it on by.
    x = u + side * 0.13
    room.loft([[RIGHT(x + math.sin(t) * a, v, d + c + math.cos(t) * b) for t in (2 * math.pi * k / 12 for k in range(12))]
               for v, a, b, c in ((0.215, 0.062, 0.14, 0.05), (0.27, 0.062, 0.135, 0.045), (0.33, 0.058, 0.085, -0.01), (0.47, 0.066, 0.08, -0.03), (0.475, 0.054, 0.066, -0.03))], DARK, 50)
    room.loft([[RIGHT(x + math.sin(t) * 0.068, v, d + 0.05 + math.cos(t) * 0.148) for t in (2 * math.pi * k / 12 for k in range(12))] for v in (0.2, 0.232)], '#17191b')
    room.box((x - 0.012, 0.45, d + 0.04), (x + 0.012, 0.52, d + 0.052), STRIPE, RIGHT)
# The helmet on top: a deep shell with a ridge over it, the dark visor under its gold edge, a guard at the neck.
at = RIGHT(u, HIGH, d - 0.03)
place = Place(tuple(at), (0, 0, 1))
rings = []
for k in range(7):
    t = math.pi / 2 * k / 6
    r, v = math.cos(t), math.sin(t)
    rings.append([place(math.cos(a) * 0.135 * max(r, 0.02), 0.09 + v * 0.16, math.sin(a) * 0.175 * max(r, 0.02)) for a in (2 * math.pi * n / 18 for n in range(18))])
room.loft([[place(math.cos(a) * 0.128, 0.03, math.sin(a) * 0.15 - 0.015) for a in (2 * math.pi * n / 18 for n in range(18))]] + rings, HELMET, 180)
ridge = [(math.cos(t) * 0.186, 0.09 + math.sin(t) * 0.172) for t in (math.pi * (0.12 + 0.76 * k / 9) for k in range(10))]
inner = [(a * 0.9, 0.09 + (v - 0.09) * 0.9) for a, v in ridge]
room.loft([[place(x, v, a) for a, v in ridge + inner[::-1]] for x in (-0.022, 0.022)], toned(HELMET, 0.86), 50)
visor = [math.pi * (0.16 + 0.68 * k / 8) for k in range(9)]
room.loft([[place(math.cos(t) * a, v, math.sin(t) * b) for t in visor] + [place(math.cos(t) * a * 0.9, v, math.sin(t) * b * 0.9) for t in visor[::-1]] for v, a, b in ((0.0, 0.135, 0.19), (0.085, 0.147, 0.19), (0.13, 0.139, 0.172))], '#20262b', 60)
room.loft([[place(math.cos(t) * a, v, math.sin(t) * b) for t in visor] + [place(math.cos(t) * a * 0.9, v, math.sin(t) * b * 0.9) for t in visor[::-1]] for v, a, b in ((0.122, 0.145, 0.182), (0.142, 0.141, 0.176))], '#c9973a', 60)
for side in (-1, 1):
    room.block((side * 0.135 - 0.012, 0.04, -0.045), (side * 0.135 + 0.012, 0.12, 0.045), DARK, 0.01, place)
gear = room.node('gear', tuple(RIGHT(u, 0, 0)))

for node, reach in ((row, 0.6), (gear, 0.3)):
    light_faces(node)
    bake_shade([node], reach=reach, darkest=0.42, floor=False)
export('landmark', __file__)
