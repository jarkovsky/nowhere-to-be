# The windmill on the flat-topped hill: a round tower of whitewashed stone that draws in as it rises, under a
# bell of dark shingles laid in courses. Its shaft comes out of a small gabled housing in the front of
# the roof, tilted up a little, so that the sails, four lattices of laths, lean clear of the tower's foot.
#
# Its places are those of the mill in src/world/landmarks/windmill.js, about the middle of its tower (see
# kit/house). `sails` turns about its own front: the game tilts it as the shaft lies. `far.body` is the tower with its
# roof from far away; the sails turn, so they have none.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector

from kit import export, start
from kit.far import far_node, seen_as
from kit.house import DARK, PANES, House, Opening, Place, rect, toned, window
from kit.works.base import bake_shade, darken_low

WALL, STONE, GREEN = '#ece4d0', '#9d988b', '#5b6f62'
SHINGLE = ['#7c5a44', '#85634b', '#73533f', '#8a6a52']
OAK, LATH = '#5d4a39', '#8a6f55'
#: The tower's outline, and how high the wall is.
TOWER = [(4.4, 0), (4.02, 1.7), (3.5, 4.2), (2.9, 7.5)]
TOP = 7.5
HUB, TILT = Vector((0, 9.25, 3.55)), 0.19
SIDES = 18

start()
house = House()
house.lathe((0, 0, 0), [(4.62, 0, STONE), (4.62, 0.2), (4.44, 0.36)], STONE, SIDES)
house.lathe((0, 0, 0), TOWER[:1] + [(4.25, 0.7)] + TOWER[1:] + [(2.88, 7.56)], WALL, SIDES)


def radius(y):
    for (r0, y0), (r1, y1) in zip(TOWER, TOWER[1:]):
        if y <= y1:
            return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return TOWER[-1][0]


def on(turn, y, lean=True):
    """The place on the wall that faces `turn` round from the sails, `y` up it."""
    r, slope = radius(y), (radius(y - 0.5) - radius(y + 0.5)) if lean else 0.0
    away = Vector((math.sin(turn), 0, math.cos(turn)))
    return Place(away * (r * math.cos(math.pi / SIDES)) + Vector((0, y, 0)), (math.cos(turn), 0, -math.sin(turn)), Vector((0, 1, 0)) - away * slope)


# A window on each floor, each in a block of dressed plaster standing out of the curve of the wall.
for turn, y, w, h, glass in ((0.1, 4.55, 0.62, 0.8, PANES[1]), (0.05, 6.75, 0.52, 0.6, DARK), (math.pi - 0.3, 3.0, 0.62, 0.8, PANES[2]),
                             (math.pi + 0.6, 5.7, 0.52, 0.7, DARK)):
    place = on(turn, y).moved(d=0.2)
    hole, finish = window(place, 0, 0, w, h, glass, GREEN, 0.07, wall=WALL, deep=0.14, bars=(1, 1), plain=True)
    a, b = w / 2 + 0.19, h / 2 + 0.2
    house.slab_wall(place, [(-b, -a, a), (b, -a, a)], [hole], '#f3ecda', 0.5)
    finish(house)
    house.sill(place, -a - 0.04, a + 0.04, -b + 0.13, 0.1, STONE)

# The door, to one side, clear of the sails, in a deep plastered frame with a hood and two steps up to it.
door = on(0.95, 1.3, lean=False).moved(v=-1.3, d=0.6)
leaf = Opening(rect(-0.55, 0.42, 0.55, 2.4), [(0.09, 0, GREEN), (0.09, -0.12, GREEN), (0, -0.12, GREEN), (0, -0.18, GREEN)],
               (toned(GREEN, 0.92), [Opening(rect(-0.4, a, 0.4, b), [(0, 0, toned(GREEN, 0.75)), (0, -0.03, toned(GREEN, 0.75))], toned(GREEN, 1.05))
                                     for a, b in ((0.6, 1.35), (1.5, 2.25))], ()), foot=False)
house.slab_wall(door, [(0.42, -0.9, 0.9), (2.72, -0.9, 0.9)], [leaf], '#f3ecda', 1.4)
house.box((0.36, 1.34, -0.18), (0.44, 1.5, -0.1), '#2e2a26', door, soft=True)
house.box((-1.05, 2.72, -0.9), (1.05, 2.86, 0.16), SHINGLE[2], door, bevel=0.06)
house.box((-0.95, 0, -0.6), (0.95, 0.42, 0.42), STONE, door, bevel=0.03)
house.box((-1.05, 0, -0.6), (1.05, 0.22, 0.86), STONE, door, bevel=0.03)
house.lamp(door, 0.72, 2.2)

# The roof: courses of shingles, each standing out over the one below it, drawn up like a bell.
BELL = [(3.12, 0), (2.62, 0.62), (2.1, 1.3), (1.56, 1.98), (1.08, 2.6), (0.6, 3.16), (0.12, 3.62)]


def bell(h):
    for (r0, h0), (r1, h1) in zip(BELL, BELL[1:]):
        if h <= h1 + 1e-6:
            return r0 + (r1 - r0) * (h - h0) / (h1 - h0)


courses = 9
profile = [(2.6, TOP - 0.06), (3.16, TOP - 0.06)]
for k in range(courses):
    low, high = 3.6 * k / courses, 3.6 * (k + 1) / courses
    profile += [(bell(low) + 0.07, TOP + low), (bell(high), TOP + high)]
house.lathe((0, 0, 0), profile[:1] + profile[2:], SHINGLE[0], 16, crease=30, tones=SHINGLE)
house.lathe((0, TOP + 3.5, 0), [(0.2, 0), (0.15, 0.2), (0.0, 0.42)], OAK, 8)
house.pipe([(0, TOP + 3.7, 0), (0, TOP + 4.85, 0)], 0.025, '#3a3632', 4)
house.box((0.0, TOP + 4.42, -0.012), (0.62, TOP + 4.8, 0.012), '#3a3632')

# The housing of the shaft: boarded sides and a gabled hood of shingles.
Z0, Z1 = 0.6, 2.62
house.box((-0.62, 8.35, Z0), (0.62, 9.75, Z1), OAK)
house.plate(Place((0, 0, Z1), (1, 0, 0)), [(-0.62, 9.74), (0.62, 9.74), (0, 10.3)], -2.0, 0.0, OAK)
for side in (-1, 1):
    house.slope((0, 10.32, Z0 - 0.6), (0, 0, 1), (side * 0.62, -0.56, 0), Z1 - Z0 + 0.85, 1.05, SHINGLE, 3, pieces=2, thick=0.05, step=0.04,
                under=OAK, salt=side + 3)
    house.box((side * 0.62 - 0.07, 8.3, Z1 - 0.06), (side * 0.62 + 0.07, 9.72, Z1 + 0.06), LATH)
house.box((-0.72, 8.28, Z1 - 0.1), (0.72, 8.44, Z1 + 0.16), LATH)
shaft = Vector((0, math.sin(TILT), math.cos(TILT)))
house.pipe([HUB - shaft * 1.7, HUB + shaft * 0.1], 0.3, LATH, 10)
body = house.node('body')

# The sails, upright here, their hub at the origin of the node.
house = House()
house.pipe([HUB + Vector((0, 0, -0.24)), HUB + Vector((0, 0, 0.26))], 0.42, OAK, 10)
house.pipe([HUB + Vector((0, 0, 0.2)), HUB + Vector((0, 0, 0.36))], 0.2, '#3a3632', 8)
LONG, INNER, HALF = 7.3, 2.5, 0.82
for k in range(4):
    a = math.pi / 2 * k + math.pi / 4
    out, across = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
    front = Vector((0, 0, 1))
    z = front * (0.1 if k % 2 else -0.06)
    corners = [[HUB + z + out * r + across * s * w + front * t * w for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for r, w in ((0.0, 0.15), (LONG, 0.07))]
    house.loft(corners, OAK)
    laths = 10
    for j in range(laths + 1):
        r = INNER + (LONG - 0.15 - INNER) * j / laths
        at = HUB + z + out * r + front * 0.07
        house.bar(at - across * HALF, at + across * HALF, front, 0.1, 0.06, LATH)
    for side in (-1, 1):
        at = HUB + z + across * side * HALF + front * 0.05
        house.bar(at + out * (INNER - 0.06), at + out * (LONG - 0.09), front, 0.08, 0.07, LATH)
sails = house.node('sails', HUB)
bake_shade([body], reach=1.2, darkest=0.55)
bake_shade([sails], reach=0.5, darkest=0.7, floor=False)
darken_low(body, 0.2, 2.6, 0.08)

# --- From far away: the tower, the door's block with its step, the bell of the roof and the housing of the shaft (see
# "The far shape of a building" in the readme). The panes are the game's to set. -----------------------------------
plain = House()
plain.lathe((0, 0, 0), [(4.6, 0, STONE), (4.42, 0.36, WALL), (4.28, 0.85), (3.56, 4.2), (2.94, TOP + 0.05)], WALL, 10)
plain.box((-0.9, 0.3, -1.4), (0.9, 2.86, 0.03), WALL, door, top=SHINGLE[2])
plain.box((-0.6, 0.4, -0.05), (0.6, 2.42, 0.06), GREEN, door)
plain.box((-1.0, 0, -0.6), (1.0, 0.36, 0.6), STONE, door)
plain.lathe((0, 0, 0), [(3.18, TOP - 0.06), (2.16, TOP + 1.3), (1.12, TOP + 2.6), (0.12, TOP + 3.9)], SHINGLE[0], 10, 30)
hood = [(-0.68, 8.28), (0.68, 8.28), (0.76, 9.72), (0, 10.4), (-0.76, 9.72)]
plain.loft([[Vector((x, y, z)) for x, y in hood] for z in (Z0, Z1 + 0.16)], [OAK, OAK, SHINGLE[0], SHINGLE[0], OAK], ends=OAK)
plain.pipe([HUB - shaft * 1.5, HUB + shaft * 0.1], 0.3, LATH, 5)
seen_as([far_node(plain, 'far.body')], [body])
export('prop', __file__)
