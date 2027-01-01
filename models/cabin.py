# The cabin by the trailhead: an A-frame, whose two roof slopes are its side walls and come right
# down to a stone footing. The front wall stands well back under them, boarded in honey-coloured
# timber, with a tall window beside the door, the loft's glass up in the peak over a stout tie beam, and
# a boarded deck out in front. Both slopes are laid in long mossy green courses.
#
# Its places are those of the house in src/world/landmarks/camp.js: X to the right as you stand in front of
# it, Y up, Z out of the front (see kit/house).
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.far import far_node, seen_as
from kit.house import DARK, PANES, House, Opening, Place, rect, toned, window
from kit.works.base import bake_shade

EAVE, FOOT, RIDGE = 4.4, 0.4, 7.2
FRONT, BACK = 3.25, -4.0
ROOF = ['#69755f', '#707c66', '#626e5a', '#75806b']
BOARD, PALE, POST = '#b4855b', '#e2d1a9', '#7d5b40'
BATTEN = toned(BOARD, 0.93)
DOOR, IRON, GLAZING = '#4c6659', '#3a3632', '#efe2c0'
STONE = ['#96938a', '#a19d92']

#: The walls stop this far under the ridge, inside the roof.
SLACK = 0.06


def half(y):
    """Half the width of a gable at the height `y`."""
    return (RIDGE - SLACK - y) / (RIDGE - FOOT) * EAVE


start()
house = House()

# The two gable walls: what is between them is all roof.
front, back = Place((0, 0, FRONT), (1, 0, 0)), Place((0, 0, BACK), (-1, 0, 0))
edges = [(FOOT, -half(FOOT), half(FOOT)), (RIDGE - SLACK, 0, 0)]


# The front: the door on the left, a tall window beside it, and the loft's glass in the peak.
CASING = dict(frame=GLAZING, border=0.05, casing=(0.13, PALE), out=0.06, deep=0.1)
light, finish_light = window(front, -1.1, 1.92, 0.6, 0.72, PANES[1], toned(DOOR, 1.3), 0.05, casing=(0.01, toned(DOOR, 1.3)), out=0.03, deep=0.05)
door = Opening(rect(-1.65, FOOT + 0.09, -0.55, 2.5), [
    (0.17, 0, PALE), (0.17, 0.06, PALE), (0.05, 0.06, PALE), (0.05, -0.03, PALE), (0, -0.03, PALE), (0, -0.07, PALE)],
    (DOOR, [light, Opening(rect(-1.42, 0.72, -0.78, 1.3), [(0.05, 0, toned(DOOR, 0.8)), (0, -0.025, toned(DOOR, 0.8))], DOOR)], ()), foot=False)
tall, finish_tall = window(front, 1.02, 1.8, 1.75, 1.5, PANES[0], bars=(2, 0), **CASING)
loft = Opening([(-0.98, 3.8), (0.98, 3.8), (0.98, 4.2), (0, 5.75), (-0.98, 4.2)], tall.rings, PANES[2])
house.slab_wall(front, edges, [door, tall, loft], BOARD, 0.22, (FOOT + 0.7,))
finish_tall(house)
glass = -CASING['deep']
house.bar(front(0, 3.8, glass), front(0, 5.75, glass), front.out, 0.07, 0.05, GLAZING)
house.bar(front(-0.98, 4.2, glass), front(0.98, 4.2, glass), front.out, 0.06, 0.04, GLAZING)
house.box((-0.76, 1.42, -0.07), (-0.67, 1.56, -0.02), IRON, front, soft=True)
house.boarded(front, half(FOOT), FOOT, lambda u: RIDGE - SLACK - u / EAVE * (RIDGE - FOOT), (door, tall, loft), BATTEN, 0.45, 0.1)
house.lamp(front, -0.24, 2.45, IRON)

# The back: one window below and one up in the loft.
low, finish_low = window(back, 0, 1.95, 1.3, 1.1, PANES[2], bars=(1, 1), **CASING)
high, finish_high = window(back, 0, 4.25, 0.95, 0.95, DARK, bars=(1, 1), **CASING)
house.slab_wall(back, edges, [low, high], BOARD, 0.22, (FOOT + 0.7,))
finish_low(house)
finish_high(house)
house.boarded(back, half(FOOT), FOOT, lambda u: RIDGE - SLACK - u / EAVE * (RIDGE - FOOT), (low, high), BATTEN, 0.45, 0.1)
for place, u, v, wide in ((front, 1.02, 1.05, 1.11), (back, 0, 1.4, 0.89), (back, 0, 3.775, 0.71)):
    house.sill(place, u - wide, u + wide, v - 0.18, 0.13, PALE)

# The roof, from the ridge to the footing: out over the deck in front, a little less behind.
roof = house.gable_roof(EAVE * 2, 8.0, 0.35, RIDGE, ROOF, 14, over=0, ends=0.6, front=0.75, pieces=3, thick=0.1, step=0.05,
                        under='#9a7450', edge=toned(ROOF[2], 0.8))
house.barge(roof, PALE, high=0.34, thick=0.07, up=0.07)
house.ridge_cap(roof, '#58634f', wide=0.32, thick=0.06, more=0.1)

# What carries it out in front: the ridge beam, a purlin under each slope and a tie across between them.
house.beam((0, 6.72, FRONT - 0.1), (0, 6.72, 4.85), 0.16, 0.26, POST)
for side in (-1, 1):
    u = side * (half(3.35) - 0.2)
    house.beam((u, 3.35, FRONT - 0.1), (u, 3.35, 4.85), 0.16, 0.22, POST)
house.beam((-half(3.3), 3.2, 4.5), (half(3.3), 3.2, 4.5), 0.14, 0.24, POST)

# The footing, and the deck with a step up to it and a rail round it.
house.box((-4.62, 0, -4.5), (4.62, 0.36, 4.5), STONE[0], bevel=0.05, top=STONE[1])
house.deck((-3.6, 0.49, 3.2), (3.6, 0.49, 6.8), ['#bca57d', '#b39b72', '#c4ae88'], 9, thick=0.12)
house.box((-3.5, 0, 6.55), (3.5, 0.38, 6.72), '#8d7550')
house.deck((-2.1, 0.24, 6.82), (-0.1, 0.24, 7.45), ['#bca57d', '#b39b72'], 2, thick=0.24)
RAIL = '#c9b38a'
posts = [(-3.5, 5.0), (-3.5, 6.7), (-2.25, 6.7), (0.05, 6.7), (1.8, 6.7), (3.5, 6.7), (3.5, 5.0)]
for x, z in posts:
    house.box((x - 0.05, 0.45, z - 0.05), (x + 0.05, 1.32, z + 0.05), RAIL, soft=True)
for y, high_, wide in ((1.34, 0.07, 0.15), (0.92, 0.1, 0.04)):
    # Those at the sides stop against the one in front.
    inner = 6.7 - wide / 2 + 0.005
    for a, b in (((-3.5, 4.55), (-3.5, inner)), ((-3.56, 6.7), (-2.17, 6.7)), ((-0.03, 6.7), (3.56, 6.7)), ((3.5, inner), (3.5, 4.55))):
        house.beam((a[0], y, a[1]), (b[0], y, b[1]), wide, high_, RAIL)

# The chimney, through the right-hand slope towards the back.
house.chimney(1.7, -1.6, 3.4, 7.05, 0.78, 0.78, '#8e8b7f', '#77746a')

body = house.node('body')
bake_shade([body], reach=1.1, darkest=0.55)

# --- From far off: the two slopes, the gables with the tall window, the loft's glass and the door, the footing, the
# deck with its rail, and the chimney.
simple = House()
OUT = EAVE + 0.12
slope = [(-OUT, 0.34), (-OUT + 0.16, 0.34), (0, RIDGE - 0.12), (OUT - 0.16, 0.34), (OUT, 0.34), (0, RIDGE + 0.12)]
simple.loft([[(x, y, z) for x, y in slope] for z in (4.77, -4.62)], [ROOF[0], ROOF[0], ROOF[0], ROOF[0], ROOF[1], ROOF[1]], ends=PALE)
# The pale boards up the gables hang lower than the roof is thick.
for z0, z1 in ((4.7, 4.8), (-4.65, -4.55)):
    for s in (-1, 1):
        ring = [(s * OUT, 0.2), (s * (OUT - 0.2), 0.2), (0, RIDGE - 0.28), (0, RIDGE + 0.12)]
        simple.loft([[(x, y, z) for x, y in (ring if s > 0 else ring[::-1])] for z in (z1, z0)], PALE)
patch = lambda outline, tone: Opening(outline, [(0, 0, tone)], tone)
simple.slab_wall(front, edges, [patch(rect(-1.7, FOOT + 0.05, -0.5, 2.55), DOOR), patch(rect(0.0, 0.9, 2.04, 2.7), PALE),
                                patch([(-1.12, 3.66), (1.12, 3.66), (1.12, 4.25), (0, 6.0), (-1.12, 4.25)], PALE)], BOARD, 0.22)
simple.slab_wall(back, edges, [patch(rect(-0.8, 1.25, 0.8, 2.65), PALE), patch(rect(-0.62, 3.62, 0.62, 4.88), PALE)], BOARD, 0.22)
simple.box((-half(3.3), 3.06, 4.4), (half(3.3), 3.34, 4.6), POST)
simple.box((-4.62, 0, -4.5), (4.62, 0.36, 4.5), STONE[0], top=STONE[1])
simple.box((-3.6, 0, 3.2), (3.6, 0.49, 6.8), '#8d7550', top='#b39b72')
simple.box((-2.1, 0, 6.8), (-0.1, 0.24, 7.45), '#8d7550', top='#b39b72')
for x0, z0, x1, z1 in ((-3.57, 6.66, -2.17, 6.74), (-0.03, 6.66, 3.57, 6.74), (-3.54, 4.55, -3.46, 6.66), (3.46, 4.55, 3.54, 6.66)):
    simple.box((x0, 1.27, z0), (x1, 1.38, z1), RAIL)
for x, z in posts:
    simple.box((x - 0.05, 0.45, z - 0.05), (x + 0.05, 1.3, z + 0.05), RAIL)
simple.box((1.31, 3.4, -1.99), (2.09, 7.1, -1.21), '#8e8b7f')
far = far_node(simple, 'far')
seen_as([far], [body])
export('prop', __file__)
