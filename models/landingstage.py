# A landing stage of planks out over the water, in pieces that the game lays end to end for as far as one
# runs: a bay of the walk, a pile to stand under it, a stretch of rail, its post, what ends it, a mooring post
# with a line to make fast to it, and the boards up to it from the bank. Stretched across, a bay is the deck of
# a jetty broad enough to drive on, and narrowed, a plank walk.
#
# Traced from the plank walk of a lift-net fisher's platform on the Charente at Tonnay-Charente, photographed
# in September 2018: commons.wikimedia.org/wiki/File:Carrelets_à_Tonnay-Charente_(1).JPG and (3), (5) (CC BY 4.0).
# Taken from it:
#   the planks      laid across the walk, 0.15 m wide with a finger's gap, grey with weather, their ends uneven
#   under them      bearers along the walk and a pair of cross beams at each pair of piles, one either side
#   the piles       sawn square, 0.14 m, dark as far up as the water comes
#   the rail        posts 0.09 m square and three pale boards on their inner side: one on edge at 1.0 m and
#                   two under it. (The posts' feet are painted white there. Here they are bare wood down to
#                   the planks: white in the rail's own shade is lit by the sky and reads as lavender.)
# The walk is 2.0 m wide and a bay of it 2.2 m long, which is what the jetties of the game are laid out in.
#
#   bay     its origin is the middle of its near edge, on top of the planks; it runs out along the front
#   pile    the left one of the pair a bay stands on, where it is under that bay, between its cross beams; the
#           right one is its mirror image
#   rail    the three boards of one bay of rail, for the left edge as one looks out (0.91 m to the side)
#   post    a post of the rail (0.97 m to the side), 0.06 m back from where a stretch of it ends; one stands as
#           far in from where each stretch begins
#   end     what ends the walk, its origin the middle of the far edge of the last bay: the last cross beams
#           and a board across the ends of the bearers
#   bollard the left one of the two mooring posts at the end, with the same origin; the right one is its
#           mirror image
#   line    a line made fast to the right one, with what is over coiled down on the planks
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
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.valley import coil, rope, squared, upright  # noqa: E402
from kit.wayside import post as worn  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

LONG, HALF, THICK = 2.2, 1.0, 0.045
PLANKS = ['#a59476', '#9a896c', '#b09f81', '#93836a']
TIMBER, WET, RAIL, ROPE = '#6f5843', '#43382d', '#c7b48b', '#cdbb8e'
#: Where the bearers lie, and the piles stand, to either side of the middle.
BEARERS, PILE = (-0.8, 0.0, 0.8), 0.8
#: How far out from the middle the mooring posts stand.
MOOR = 1.09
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

# A stretch of rail: the three boards of a bay, which are on the inner side of its posts.
house = House()
for y, high in ((0.97, 0.12), (0.66, 0.1), (0.36, 0.1)):
    tone = toned(RAIL, 0.94 + 0.1 * chance(y, 4.0))
    house.box((-0.925, y - high / 2, 0.004), (-0.895, y + high / 2, LONG - 0.004), tone)
rail = house.node('rail')
# A post of the rail, where a stretch of it ends.
house = House()
rail_post(house, -0.06)
post = house.node('post')

# The end: the last cross beams and a board across the ends of the bearers.
house = House()
cross_beams(house, -0.18)
squared(house, (-HALF, UNDER + 0.09, 0.02), (HALF, UNDER + 0.09, 0.02), 0.035, 0.2, toned(TIMBER, 1.1))
end = house.node('end')

# A mooring post: the left one of the two at the end of a walk, down into the bed, with an iron cap.
house = House()
worn(house, -MOOR, -0.14, -0.62, 1.12, 0.14, toned(TIMBER, 1.05), cut=0.03)
house.box((-MOOR - 0.073, -3.6, -0.213), (-MOOR + 0.073, -0.62, -0.067), WET)
house.lathe((-MOOR, 1.12, -0.14), [(0.085, -0.004, '#3f4245'), (0.075, 0.02), (0.0, 0.035)], '#3f4245', 8, 60)
bollard = house.node('bollard')

# A line made fast to the right one, and what is over of it coiled down on the planks.
house = House()
for y in (0.52, 0.565, 0.61):
    ring = [(MOOR + a * 0.086, y, -0.14 + b * 0.086) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    rope(house, ring + ring[:1], 0.02, ROPE, 4)
rope(house, [(1.0, 0.56, -0.2), (0.86, 0.3, -0.38), (0.66, 0.05, -0.62), (0.5, 0.03, -0.78)], 0.018, ROPE, 5)
coil(house, (0.45, 0.0, -1.0), 0.24, 0.02, ROPE, turns=3, sides=10)
line = house.node('line')

# The boards up from the bank, on two bearers that run down into the ground.
house = House()
DROP = 0.42
planking(house, -1.2, 8, 0.15, 7, slope=DROP / 1.2, base=-DROP)
for x in (-0.7, 0.7):
    squared(house, (x, -DROP - THICK - 0.06, -1.2), (x, -THICK - 0.06, 0.0), 0.07, 0.12, TIMBER)
ramp = house.node('ramp')

# Each piece is shaded as it stands: the pile under a bay, the rest alone.
pieces = ((bay, [bay]), (pile, [pile, bay]), (rail, [rail]), (post, [post]), (end, [end]), (bollard, [bollard, end]), (line, [line]), (ramp, [ramp]))
for node, among in pieces:
    bake_shade([node], among, reach=0.7, darkest=0.55)

# From far off a bay is one slab on its bearers and its cross beams, and the boards up from the bank are one board.
# What is left, the rails, their posts and the piles, is a box or two each and is drawn as it is.
simple = House()
simple.box((-HALF - 0.025, -THICK, 0.0), (HALF + 0.025, 0.003, LONG), PLANKS[0])
simple.box((-BEARERS[-1] - 0.035, UNDER, 0.0), (BEARERS[-1] + 0.035, -THICK, LONG), TIMBER)
simple.box((-HALF - 0.03, LOW, 0.05), (HALF + 0.03, UNDER, 0.31), TIMBER)
far_bay = far_node(simple, 'far.bay')
seen_as([far_bay], [bay])

simple = House()
ring = lambda x: [(x, -DROP - THICK - 0.1, -1.2), (x, -THICK - 0.1, 0.0), (x, 0.003, 0.0), (x, -DROP + 0.003, -1.2)]
simple.loft([ring(-HALF - 0.025), ring(HALF + 0.025)], PLANKS[0])
far_ramp = far_node(simple, 'far.ramp')
seen_as([far_ramp], [ramp])

# The line with its coil: a flat disc, the rope up from it and a block for its turns round the post.
simple = House()
simple.lathe((0.45, 0.0, -1.0), [(0.25, 0.0), (0.25, 0.035)], ROPE, 7)
squared(simple, (1.0, 0.56, -0.2), (0.56, 0.03, -0.72), 0.036, 0.036, ROPE)
simple.box((MOOR - 0.1, 0.5, -0.24), (MOOR + 0.1, 0.63, -0.04), ROPE)
far_line = far_node(simple, 'far.line')
seen_as([far_line], [line])
export('prop', __file__)
