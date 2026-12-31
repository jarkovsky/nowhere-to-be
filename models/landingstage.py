# A landing stage of planks out over the water, in pieces that the game lays end to end for as far as one
# runs: a bay of the walk, a pile to stand under it, a stretch of rail, a post, the head with its two mooring
# posts, and the boards up to it from the bank.
#
# Traced from the plank walk of a lift-net fisher's platform on the Charente at Tonnay-Charente, photographed
# in September 2018: commons.wikimedia.org/wiki/File:Carrelets_à_Tonnay-Charente_(1).JPG and (3), (5) (CC BY 4.0).
# Taken from it:
#   the planks      laid across the walk, 0.15 m wide with a finger's gap, grey with weather, their ends uneven
#   under them      bearers along the walk and a pair of cross beams at each pair of piles, one either side
#   the piles       sawn square, 0.14 m, dark as far up as the water comes
#   the rail        posts 0.09 m square with their feet painted white, and three pale boards on their inner
#                   side: one on edge at 1.0 m and two under it
# The walk is 2.0 m wide and a bay of it 2.2 m long, which is what the jetties of the game are laid out in.
#
#   bay     its origin is the middle of its near edge, on top of the planks; it runs out along the front
#   pile    the left one of the pair a bay stands on, where it is under that bay, between its cross beams; the
#           right one is its mirror image
#   rail    a post and the boards of one bay, for the left edge as one looks out (0.97 m to the side)
#   post    the post alone, where a rail ends
#   head    what ends the walk, its origin the middle of the far edge of the last bay: the last cross beams,
#           two mooring posts, and a line made fast to one of them with what is over coiled down on the planks
#   ramp    the boards from the bank up to the near edge of the first bay
#
# X is to the right as one looks out along it, Y up, Z out (see kit/house).
#
# Blender -b --factory-startup -P models/landingstage.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.valley import coil, rope, squared, upright  # noqa: E402
from kit.wayside import post as worn  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

LONG, HALF, THICK = 2.2, 1.0, 0.045
PLANKS = ['#a59476', '#9a896c', '#b09f81', '#93836a']
TIMBER, WET, RAIL, WHITE, ROPE = '#6f5843', '#43382d', '#c7b48b', '#ebe6d6', '#cdbb8e'
#: Where the bearers lie, and the piles stand, to either side of the middle.
BEARERS, PILE = (-0.8, 0.0, 0.8), 0.8
#: The underside of the bearers, and of the cross beams.
UNDER, LOW = -THICK - 0.16, -THICK - 0.16 - 0.18


def planking(house, start_at, count, pitch, salt, slope=0.0, base=0.0):
    """Planks across the walk from `start_at` on, each of its own tone and length. With `slope` they rise from
    `base` as they go."""
    for k in range(count):
        z0, z1 = start_at + k * pitch + 0.007, start_at + (k + 1) * pitch - 0.007
        tone = toned(PLANKS[int(chance(k, salt, 1.7) * len(PLANKS))], 0.95 + 0.1 * chance(k, salt, 5.9))
        left, right = HALF + 0.05 * chance(k, salt, 8.3), HALF + 0.05 * chance(k, salt, 3.1)
        lift = 0.006 * chance(k, salt, 2.2)
        y0, y1 = base + slope * (z0 - start_at), base + slope * (z1 - start_at)
        ring = lambda x: [(x, y0 - THICK, z0), (x, y1 - THICK, z1), (x, y1 + lift, z1), (x, y0 + lift, z0)]
        house.loft([ring(-left), ring(right)], tone)


def cross_beams(house, z):
    """The pair of beams across the walk that the bearers lie on, one either side of the piles."""
    for side in (-1, 1):
        squared(house, (-HALF - 0.03, (UNDER + LOW) / 2, z + side * 0.1), (HALF + 0.03, (UNDER + LOW) / 2, z + side * 0.1), 0.06, UNDER - LOW, TIMBER)


def rail_post(house, z, top=1.03):
    upright(house, -0.97, z, UNDER, top, 0.09, toned(RAIL, 0.82))
    upright(house, -0.97, z, 0.0, 0.17, 0.098, WHITE)


start()

# A bay of the walk.
house = House()
planking(house, 0.0, 14, LONG / 14, 1)
for x in BEARERS:
    squared(house, (x, (UNDER - THICK) / 2, 0.0), (x, (UNDER - THICK) / 2, LONG), 0.07, -THICK - UNDER, TIMBER)
cross_beams(house, 0.18)
bay = house.node('bay')

# A pile: down into the bed from between the cross beams, where the left one of a bay stands.
house = House()
house.box((-PILE - 0.07, -0.62, 0.18 - 0.07), (-PILE + 0.07, UNDER, 0.18 + 0.07), TIMBER)
house.box((-PILE - 0.073, -3.6, 0.18 - 0.073), (-PILE + 0.073, -0.62, 0.18 + 0.073), WET)
pile = house.node('pile')

# A stretch of rail: its post and three boards on the inner side of it.
house = House()
rail_post(house, 0.06)
for y, high in ((0.97, 0.12), (0.66, 0.1), (0.36, 0.1)):
    tone = toned(RAIL, 0.94 + 0.1 * chance(y, 4.0))
    house.box((-0.925, y - high / 2, 0.004), (-0.895, y + high / 2, LONG - 0.004), tone)
rail = house.node('rail')
house = House()
rail_post(house, -0.06)
post = house.node('post')

# The head: the last cross beams, a board across the ends of the bearers, the two mooring posts, and the line.
house = House()
cross_beams(house, -0.18)
squared(house, (-HALF, UNDER + 0.09, 0.02), (HALF, UNDER + 0.09, 0.02), 0.035, 0.2, toned(TIMBER, 1.1))
for x in (-1.09, 1.09):
    worn(house, x, -0.14, -0.62, 1.12, 0.14, toned(TIMBER, 1.05), cut=0.03)
    house.box((x - 0.073, -3.6, -0.213), (x + 0.073, -0.62, -0.067), WET)
    house.lathe((x, 1.12, -0.14), [(0.085, -0.004, '#3f4245'), (0.075, 0.02), (0.0, 0.035)], '#3f4245', 8, 60)
for y in (0.52, 0.565, 0.61):
    ring = [(1.09 + a * 0.086, y, -0.14 + b * 0.086) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    rope(house, ring + ring[:1], 0.02, ROPE, 4)
rope(house, [(1.0, 0.56, -0.2), (0.86, 0.3, -0.38), (0.66, 0.05, -0.62), (0.5, 0.03, -0.78)], 0.018, ROPE, 5)
coil(house, (0.45, 0.0, -1.0), 0.24, 0.02, ROPE, turns=3, sides=10)
head = house.node('head')

# The boards up from the bank, on two bearers that run down into the ground.
house = House()
DROP = 0.42
planking(house, -1.2, 8, 0.15, 7, slope=DROP / 1.2, base=-DROP)
for x in (-0.7, 0.7):
    squared(house, (x, -DROP - THICK - 0.06, -1.2), (x, -THICK - 0.06, 0.0), 0.07, 0.12, TIMBER)
ramp = house.node('ramp')

# Each piece is shaded as it stands: the pile under a bay, the rest alone.
for node, among in ((bay, [bay]), (pile, [pile, bay]), (rail, [rail]), (post, [post]), (head, [head]), (ramp, [ramp])):
    bake_shade([node], among, reach=0.7, darkest=0.55)

# From far off: a bay as one slab on its beams.
simple = House()
simple.box((-HALF - 0.02, -THICK, 0.0), (HALF + 0.02, 0.0, LONG), PLANKS[0])
simple.box((-HALF, LOW, 0.05), (HALF, UNDER, 0.31), TIMBER)
far = simple.node('far')
bake_shade([far], reach=0.7, darkest=0.6)
export('prop', __file__)
