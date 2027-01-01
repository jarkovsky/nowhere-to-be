# A ferry quay, traced from the one at Sæbø on the Hjørundfjord: a steel ramp hinged on a concrete abutment at the
# shore and hung at its far end between two black steel towers that stand in the water, each with an arm at its top
# and a ram down from it to the ramp's edge, which lifts and lowers the ramp to the ferry's deck. Along the berth
# beyond it a row of timber piles guides the ferry in. Photographs (Wikimedia Commons, kept while it was drawn in
# .probe/refs/ferryquay): "Sæbø I" (from the water, side on), "Sæbø II" (from the land, down the ramp) and
# "Sæbø III" (the left tower and the rail, close by).
#
# What was taken from them, a tower being 0.9 across at the water:
#   the towers      tubes, black: 0.9 across up to a cone a little over half way, 0.7 above it, flat on top, in a
#                   pale jacket where the water rises and falls; they stand a stride outside the ramp's edges and 6.5
#                   over its deck; from each top an arm reaches in over the ramp's edge and a ram hangs from it, its
#                   barrel blue-grey, its rod bright
#   the ramp        a deck of steel plates between two box girders that are deeper at the land end, a fat black
#                   tube along the outside of each to fend the ferry off, and on each a rail of three bars on posts,
#                   dark, that stops short of the towers
#   the abutment    concrete, its face straight down into the water, a raised block either side of the hinge; on the
#                   left one the cabinet of a barrier whose red and white boom stands up, open; on the right a post
#                   with a lifebuoy
#   between the towers, under the ramp's end, a beam it comes down on
# What is not Sæbø's: its ramp is two lanes wide and this one five, as wide as the ferries here are (10.4), and 7.5
# long; the piles along the berth are those of the old timber quays, four stout ones to a side with two timbers along them.
#
# The game sets each node down by itself, for a quay may lie higher over the water than this one, which is the
# fjord's, and take a broader ferry (see ferryQuay in src/world/landmarks/fjord.js):
#   abutment         with the hinge LOW over the water
#   ramp             about its hinge, which is its origin, tipped up to the far end HIGH over the water
#   towers           with the ramp's far end HIGH over the water
#   piles            the row to the right of the berth, its origin in the row; the left row is its mirror image
#   abutment.under, towers.under, piles.under
#                    a metre of each from where it stops under the water (BED) on down, which the game draws out
#                    to the bed, however deep that lies under a quay, so that nothing ends in mid-water
#
# X to the right as you look out over the water, Y up from the water, Z out from the shore (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.coast import lantern  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, Place, toned  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

#: The ramp: how wide, from where to where out from the shore, and how high over the water at each end.
WIDTH, FROM, TO = 10.4, 1.5, 9.0
LOW, HIGH = 0.35, 0.78
#: The towers: how far either side of the middle, how far out, and how high.
TOWER, OUT, TOP = WIDTH / 2 + 1.2, TO - 0.4, 7.3
#: The piles: how far to the side of the middle the row is drawn, and how far out each stands.
ROW, PILES = 7.25, (10.5, 13.3, 16.1, 18.9)
#: How far under the water the abutment, the towers and the piles are made, and how far up into each the metre of
#: it that the game draws out to the bed begins.
BED, LAP = -3.2, 0.05

BLACK, JACKET, ARM, BARREL, ROD = '#34383b', '#b5a880', '#8d9497', '#4c657c', '#b4b9b8'
PLATES = ['#7d817d', '#858984', '#767a77']
GIRDER, RAIL, TUBE = '#a9aeab', '#444a4d', '#2f3335'
CONCRETE = ['#a7a59b', '#b1afa4', '#9c9a90']
CABINET, WHITE, RED, ORANGE = '#9da29f', '#ece8dc', '#c23a2c', '#e0662a'
TIMBER, WET, IRON = ['#5d4a39', '#665240', '#544232'], '#45463a', '#3a3632'

half = WIDTH / 2
rise = math.atan2(HIGH - LOW, TO - FROM)
LENGTH = math.hypot(TO - FROM, HIGH - LOW)
#: The ramp's own place: across it, up out of its deck, and along it from the hinge.
ramp = Place((0, LOW, FROM), (1, 0, 0), (0, math.cos(rise), -math.sin(rise)))

start()
house = House()

# --- The abutment: concrete down into the water, a block either side of the hinge, and what stands on them ----------
house.box((-half - 0.8, BED, FROM - 2.5), (half + 0.8, LOW - 0.12, FROM + 0.45), CONCRETE[0], top=CONCRETE[1])
for side in (-1, 1):
    block = sorted((side * (half + 0.28), side * (half + 1.1)))
    house.box((block[0], BED, FROM - 1.3), (block[1], LOW + 0.3, FROM + 0.62), CONCRETE[2], top=CONCRETE[1], bevel=0.03)
# The barrier: its cabinet, and the boom standing open, red where it is banded.
post = Vector((-half - 0.7, LOW + 1.2, FROM - 0.5))
house.box((post.x - 0.26, LOW + 0.28, post.z - 0.24), (post.x + 0.26, LOW + 1.42, post.z + 0.24), CABINET, top=toned(CABINET, 1.08))
lean = Vector((0.09, 0.996, 0)).normalized()
house.beam(tuple(post + Vector((0.3, 0, 0))), tuple(post + Vector((0.3, 0, 0)) + lean * 5.0), 0.09, 0.09, WHITE, up=(0, 0, 1))
for at in (0.9, 2.3, 3.7):
    foot = post + Vector((0.3, 0, 0)) + lean * at
    house.beam(tuple(foot), tuple(foot + lean * 0.55), 0.102, 0.102, RED, up=(0, 0, 1))
house.box((post.x + 0.2, post.y - 0.12, post.z - 0.1), (post.x + 0.42, post.y + 0.12, post.z + 0.1), toned(CABINET, 0.7), soft=True)
# The lifebuoy on its post, facing the land.
buoy = Place((half + 0.7, 0, FROM - 0.45), (-1, 0, 0))
house.box((-0.045, LOW + 0.28, -0.045), (0.045, LOW + 1.95, 0.045), RAIL, buoy, soft=True)
house.box((-0.4, LOW + 1.1, 0.04), (0.4, LOW + 1.9, 0.075), WHITE, buoy)
ring = [buoy(math.sin(a) * 0.27, LOW + 1.5 + math.cos(a) * 0.27, 0.125) for a in (2 * math.pi * k / 8 for k in range(9))]
house.pipe(ring, 0.055, ORANGE, sides=6)
abutment = house.node('abutment')
# Its footing, a little broader than the blocks: a metre of it, to be drawn out down to the bed.
house.box((-half - 1.09, BED + LAP - 1, FROM - 2.49), (half + 1.09, BED + LAP, FROM + 0.61), CONCRETE[0], soft=True)
footing = house.node('abutment.under', origin=(0, BED + LAP, 0))

# --- The ramp: plates between two girders, a tube and a rail along each, lying as the fjord's lies -------------------
ring, around = [(0, -0.12)], [PLATES[0]]
count, gap = 5, 0.02
for k in range(count):
    a, b = LENGTH * k / count, LENGTH * (k + 1) / count
    ring += [(a + (gap / 2 if k else 0), 0), (b - (gap / 2 if k + 1 < count else 0), 0)]
    around += [PLATES[k % 3], PLATES[k % 3]]
    if k + 1 < count:
        ring.append((b, -gap))
        around.append(PLATES[k % 3])
ring.append((LENGTH, -0.12))
around.append(PLATES[0])
house.loft([[ramp(x, v, d) for d, v in ring] for x in (-half, half)], around)
for side in (-1, 1):
    inner, outer = sorted((side * half, side * (half + 0.3)))
    # A girder, deeper at the hinge than at the far end.
    house.loft([[ramp(inner, low, d), ramp(outer, low, d), ramp(outer, 0.28, d), ramp(inner, 0.28, d)] for d, low in ((0, -0.5), (LENGTH, -0.3))], GIRDER)
    house.pipe([ramp(side * (half + 0.47), -0.13, 0.35), ramp(side * (half + 0.47), -0.13, LENGTH - 0.25)], 0.2, TUBE, sides=6)
    # The rail: five posts and three bars through them.
    x = side * (half + 0.15)
    for k in range(5):
        d = 0.35 + (LENGTH - 1.75) * k / 4
        house.box((x - 0.035, 0.2, d - 0.035), (x + 0.035, 1.28, d + 0.035), RAIL, ramp, soft=True)
    for v, thick in ((1.22, 0.06), (0.9, 0.04), (0.58, 0.04)):
        house.beam(tuple(ramp(x, v, 0.2)), tuple(ramp(x, v, LENGTH - 1.25)), thick, thick, RAIL, up=tuple(ramp.up))
# A beam under each end of the deck and two between, and the bar of the hinge.
for d, deep in ((0.02, 0.4), (2.5, 0.34), (5.0, 0.3)):
    house.box((-half + 0.02, -deep, d), (half - 0.02, -0.06, d + 0.26), toned(GIRDER, 0.8), ramp, soft=True)
# The one under the far end takes the deck's edge into it: it is what hangs from the rams and comes down on the towers' beam.
house.box((-half - 0.02, -0.28, LENGTH - 0.3), (half + 0.02, -0.06, LENGTH + 0.02), toned(GIRDER, 0.8), ramp, soft=True)
house.pipe([ramp(-half - 0.42, -0.25, 0.0), ramp(half + 0.42, -0.25, 0.0)], 0.1, RAIL, sides=6)
deck = house.node('ramp', origin=(0, LOW, FROM))

# --- The towers: a tube in the water either side of the ramp's end, an arm from the top of each and a ram down --------
for side in (-1, 1):
    x = side * TOWER
    house.lathe((x, 0, OUT), [(0.5, BED, JACKET), (0.5, 0.8), (0.45, 0.8, BLACK), (0.45, 4.2), (0.35, 4.65), (0.35, TOP - 0.1), (0.4, TOP - 0.1),
                              (0.4, TOP)], BLACK, 10, 40)
    # The arm in over the ramp's edge, the block the ram hangs from, and the ram: barrel, then rod.
    reach = side * (half + 0.15)
    arm = sorted((x + side * 0.1, reach - side * 0.2))
    house.box((arm[0], TOP - 0.62, OUT - 0.2), (arm[1], TOP - 0.22, OUT + 0.2), ARM, top=toned(ARM, 1.08))
    house.box((reach - 0.17, TOP - 0.86, OUT - 0.15), (reach + 0.17, TOP - 0.6, OUT + 0.15), toned(ARM, 0.8), soft=True)
    house.pipe([Vector((reach, TOP - 0.8, OUT)), Vector((reach, 3.9, OUT))], 0.095, BARREL, sides=6)
    house.pipe([Vector((reach, 4.0, OUT)), Vector((reach, HIGH + 0.1, OUT))], 0.045, ROD, sides=6)
    # A lamp on it, over the ramp's end.
    lantern(house, Place((x - side * 0.34, 0, OUT), (0, 0, side)), 0, 5.4, IRON)
# The beam the ramp's end comes down on.
house.box((-TOWER, HIGH - 0.66, TO - 0.36), (TOWER, HIGH - 0.325, TO + 0.08), BLACK, top=toned(BLACK, 1.15))
towers = house.node('towers')
for side in (-1, 1):
    house.lathe((side * TOWER, 0, OUT), [(0.47, BED + LAP - 1), (0.47, BED + LAP)], JACKET, 8, 60)
legs = house.node('towers.under', origin=(0, BED + LAP, 0))

# --- The piles along the right of the berth: four, wet and green where the water rises, two timbers along them -------
for k, z in enumerate(PILES):
    top = 2.4 + 0.07 * ((k * 5) % 3)
    house.lathe((ROW + 0.02 * ((k * 3) % 3 - 1), 0, z), [(0.27, BED, WET), (0.27, 0.5), (0.262, 0.5, TIMBER[k % 3]), (0.25, top - 0.12), (0.17, top)],
                TIMBER[0], 7, 55, phase=k)
for y, tone in ((1.85, TIMBER[1]), (0.95, TIMBER[2])):
    house.beam((ROW - 0.36, y, PILES[0] - 0.5), (ROW - 0.36, y, PILES[-1] + 0.5), 0.26, 0.3, tone)
piles = house.node('piles', origin=(ROW, 0, 0))
for k, z in enumerate(PILES):
    house.lathe((ROW + 0.02 * ((k * 3) % 3 - 1), 0, z), [(0.25, BED + LAP - 1), (0.25, BED + LAP)], WET, 6, 60, phase=k)
driven = house.node('piles.under', origin=(ROW, BED + LAP, 0))

nodes = [abutment, deck, towers, piles, footing, legs, driven]
bake_shade(nodes, reach=1.2, darkest=0.5)
# Darker where the water has been.
for node in (abutment, towers, piles, footing, legs, driven):
    darken_low(node, -0.2, 0.9, 0.14)

# --- From far away: each of the pieces that stand out of the water by itself, without its rails and hinges ------------
simple = House()
simple.box((-half - 0.8, BED, FROM - 2.5), (half + 0.8, LOW - 0.12, FROM + 0.45), CONCRETE[0], top=CONCRETE[1])
for side in (-1, 1):
    block = sorted((side * (half + 0.28), side * (half + 1.1)))
    simple.box((block[0], BED, FROM - 1.3), (block[1], LOW + 0.3, FROM + 0.62), CONCRETE[2], top=CONCRETE[1])
simple.box((post.x - 0.26, LOW + 0.28, post.z - 0.24), (post.x + 0.26, LOW + 1.42, post.z + 0.24), CABINET)
simple.beam(tuple(post + Vector((0.3, 0, 0))), tuple(post + Vector((0.3, 0, 0)) + lean * 5.0), 0.1, 0.1, WHITE, up=(0, 0, 1))
simple.box((-0.4, LOW + 1.1, 0.04), (0.4, LOW + 1.9, 0.15), ORANGE, buoy)
simple.box((-0.045, LOW + 0.28, -0.045), (0.045, LOW + 1.2, 0.06), RAIL, buoy)
seen_as([far_node(simple, 'far.abutment')], [abutment], reach=0.6, proud=0.15)

simple.box((-half, -0.12, 0), (half, 0.0, LENGTH), PLATES[0], ramp)
for side in (-1, 1):
    inner, outer = sorted((side * half, side * (half + 0.3)))
    simple.loft([[ramp(inner, low, d), ramp(outer, low, d), ramp(outer, 0.28, d), ramp(inner, 0.28, d)] for d, low in ((0, -0.5), (LENGTH, -0.3))], GIRDER)
    simple.pipe([ramp(side * (half + 0.47), -0.13, 0.35), ramp(side * (half + 0.47), -0.13, LENGTH - 0.25)], 0.19, TUBE, sides=4)
    x = side * (half + 0.15)
    simple.beam(tuple(ramp(x, 1.22, 0.2)), tuple(ramp(x, 1.22, LENGTH - 1.25)), 0.06, 0.06, RAIL, up=tuple(ramp.up))
    for d in (0.35, LENGTH - 1.4):
        simple.box((x - 0.035, 0.2, d - 0.035), (x + 0.035, 1.24, d + 0.035), RAIL, ramp)
for d, deep in ((0.02, 0.4), (2.5, 0.34), (5.0, 0.3), (LENGTH - 0.3, 0.28)):
    simple.box((-half + 0.02, -deep, d), (half - 0.02, -0.06, d + 0.28), toned(GIRDER, 0.8), ramp)
seen_as([far_node(simple, 'far.ramp', origin=(0, LOW, FROM))], [deck], reach=0.6, proud=0.15)

for side in (-1, 1):
    x, reach = side * TOWER, side * (half + 0.15)
    simple.lathe((x, 0, OUT), [(0.5, BED, JACKET), (0.5, 0.8), (0.45, 0.8, BLACK), (0.45, 4.2), (0.36, 4.65), (0.36, TOP)], BLACK, 7, 40)
    arm = sorted((x + side * 0.1, reach - side * 0.2))
    simple.box((arm[0], TOP - 0.62, OUT - 0.2), (arm[1], TOP - 0.22, OUT + 0.2), ARM)
    simple.pipe([Vector((reach, TOP - 0.7, OUT)), Vector((reach, 3.9, OUT))], 0.1, BARREL, sides=4)
    simple.pipe([Vector((reach, 4.0, OUT)), Vector((reach, HIGH + 0.1, OUT))], 0.045, ROD, sides=3)
simple.box((-TOWER, HIGH - 0.66, TO - 0.36), (TOWER, HIGH - 0.325, TO + 0.08), BLACK)
seen_as([far_node(simple, 'far.towers')], [towers], reach=0.6, proud=0.15)

for k, z in enumerate(PILES):
    simple.lathe((ROW + 0.02 * ((k * 3) % 3 - 1), 0, z), [(0.26, BED, WET), (0.26, 0.5, TIMBER[k % 3]), (0.24, 2.4 + 0.07 * ((k * 5) % 3))], TIMBER[0], 5, 55, phase=k)
for y, tone in ((1.85, TIMBER[1]), (0.95, TIMBER[2])):
    simple.beam((ROW - 0.36, y, PILES[0] - 0.5), (ROW - 0.36, y, PILES[-1] + 0.5), 0.26, 0.3, tone)
seen_as([far_node(simple, 'far.piles', origin=(ROW, 0, 0))], [piles], reach=0.6, proud=0.15)

export('prop', __file__)
