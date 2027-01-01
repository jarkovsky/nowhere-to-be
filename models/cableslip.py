# A landing of the gorge's chain ferry: a way of concrete road slabs laid down the bank and on out over the
# water on a concrete pier, to where the pontoon lets its flap down on the end of it. A kerb and a rail of
# galvanised tube run down each side, and a timber baulk across the pier's head takes the pontoon's knocks.
# With it, as a node of its own, the post on the bank that the ferry's cable is made fast to.
#
# Traced from the landing of the cable ferry at Nadryby, on the Berounka, which takes one car at a time:
#   https://commons.wikimedia.org/wiki/File:Přívoz_Nadryby_(01).jpg  (the slabs of the landing, from the bank)
#   https://commons.wikimedia.org/wiki/File:Přívoz_Nadryby,_naviják_a_lano.jpg  (its cable, from the pontoon)
# and, for a landing with deep water off it, the slipway of the chain ferry over the Fal at King Harry Passage:
#   https://commons.wikimedia.org/wiki/File:King_Harry_Ferry_slipway_-_western_side_-_geograph.org.uk_-_2561605.jpg
# What they give:
#   - the slabs are precast road slabs laid across the way, about 3 m by 1.5 m, pale grey, worn at the edges,
#     none quite level with the next, grit and grass in the joints
#   - at Nadryby they lie on the bank and go under the river; at King Harry the slip is one broad apron of
#     concrete with a wall down its deep side, dark and green as far up as the water comes
#   - neither has a rail: this one has, because its pier stands in three metres of water (see below)
# The game's landing is 6.2 m wide and runs from 1.7 m up the bank to 9 m out, nearly level, to end 0.48 m over
# the water (see ferryQuay in src/world/layout.js): two slabs wide, on a pier that goes down into the bed.
#
#   ramp    its origin is the shore point of the quay, at the level of the water: X to the right looking out
#           over the water, Y up, Z out from the shore (see kit/house)
#   post    the cable's post, about the middle of its foot
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.far import far_node, seen_as
from kit.house import House, chance, toned
from kit.works.base import bake_shade, darken_low
from mathutils import Vector

#: The outline alone, in one colour, to set beside the photograph before anything else is made.
PLAIN = os.environ.get('PLAIN') == '1'

#: The quay as the game lays it out: where its ramp begins (up the bank) and ends, how wide it is, how high its two
#: ends are.
BACK, TO, WIDE, LOW, HIGH = -1.7, 9.0, 6.2, 0.45, 0.48
#: How far out the abutment on the bank goes, and how far the pier goes down.
BANK, BED = 2.6, -4.6
#: Where the kerbs and rails begin: half a metre out from where the slabs do, clear of the way as it turns off up the bank.
KERBS = -1.2
W = WIDE / 2
SLABS = ['#b6b2a6', '#afab9f', '#bab6aa', '#b2aea3']
PIER, WET, KERB, BAULK = '#a29e93', '#6c7064', '#bfbbaf', '#4b4137'
TUBE, TIMBER, ROPE = '#8d9598', '#6b5a48', '#2b2d2d'
if PLAIN:
    SLABS = [SLABS[0]]


def top(z):
    """How high the wheels run `z` out from the shore."""
    return LOW + (HIGH - LOW) * (z - BACK) / (TO - BACK)


def run(x0, x1, z0, z1, low, high, colour, drop=0.0):
    """A length of something that follows the way's slope from `z0` to `z1`: `low` and `high` are from the way's top."""
    house.loft([[Vector((x, top(z) + y - drop, z)) for x, y in ((x0, low), (x1, low), (x1, high), (x0, high))] for z in (z0, z1)], colour)


start()
house = House()

# --- The slabs, two abreast, a finger under where the wheels run ------------------------------------------------
LONG = (TO - BACK) / 7
for row in range(7):
    z0 = BACK + row * LONG
    for side in (-1, 1):
        n = row * 2 + (side > 0)
        x0, x1 = sorted((side * 0.012, side * (W - 0.01)))
        gap = 0.0 if PLAIN else 0.012 + 0.01 * chance(n, 3.3)
        sunk = 0.02 + (0.0 if PLAIN else 0.016 * chance(n, 7.1))
        run(x0, x1, z0 + gap, z0 + LONG - gap, -0.2, 0.0, toned(SLABS[n % len(SLABS)], 0.97 + 0.06 * chance(n, 5.7)), sunk)
# The grit they lie in, which shows in the joints.
run(-W + 0.03, W - 0.03, BACK + 0.03, TO - 0.03, -0.3, -0.045, '#8c877a')

# --- The pier under what stands over the water, its head, and the dark of the wet on it --------------------------
house.loft([[Vector((x, y, z)) for x, y in ((-W + 0.3, BED), (W - 0.3, BED), (W - 0.3, top(z) - 0.25), (-W + 0.3, top(z) - 0.25))] for z in (0.4, TO - 0.05)], PIER)
run(-W - 0.294, W + 0.294, TO - 0.62, TO, -0.62, -0.06, PIER)
# What it all lies on where it comes off the bank, as broad as the kerbs.
run(-W - 0.294, W + 0.294, BACK + 0.04, BANK, -1.9, -0.26, PIER)
if not PLAIN:
    # One skin round it, a finger proud, up to where the water reaches.
    house.box((-W + 0.278, BED + 0.1, 0.6), (W - 0.278, 0.12, TO - 0.028), WET)
    run(-W - 0.2, W + 0.2, TO - 0.02, TO + 0.14, -0.5, -0.12, BAULK)

    # --- A kerb down each side, and the rail on it: posts, and two tubes along them -------------------------------
    for side in (-1, 1):
        x0, x1 = sorted((side * W, side * (W + 0.3)))
        run(x0, x1, KERBS, TO - 0.42, -0.3, 0.2, KERB)
        x = side * (W + 0.15)
        posts = 6
        for k in range(posts + 1):
            z = KERBS + 0.35 + (TO - 0.75 - KERBS - 0.35) * k / posts
            house.box((x - 0.03, top(z) + 0.18, z - 0.03), (x + 0.03, top(z) + 1.2, z + 0.03), TUBE)
        ends = (KERBS + 0.25, TO - 0.65)
        for high in (0.72, 1.2):
            house.pipe([(x, top(z) + high, z) for z in ends], 0.026, TUBE, 5)

ramp = house.node('ramp')
bake_shade([ramp], floor=False, reach=0.8, darkest=0.6)
if not PLAIN:
    darken_low(ramp, -0.4, 0.3, 0.12)

    # --- The cable's post: a baulk set in the bank, a band of iron round its head, and the cable's turns ----------
    house.box((-0.16, -0.9, -0.16), (0.16, 1.12, 0.16), TIMBER, bevel=0.03)
    house.box((-0.175, 0.86, -0.175), (0.175, 0.98, 0.175), '#3b3d3c')
    house.lathe((0, 0.55, 0), [(0.185, 0.0), (0.21, 0.04), (0.21, 0.2), (0.185, 0.24)], ROPE, sides=8)
    post = house.node('post')
    bake_shade([post], reach=0.6, darkest=0.6)

    # Far away: the way as one slab between its kerbs, the abutment, and the pier, dark as far up as it is wet.
    run(-W - 0.3, W + 0.3, BACK, TO, -0.3, 0.0, SLABS[0], 0.02)
    for side in (-1, 1):
        x0, x1 = sorted((side * W, side * (W + 0.3)))
        run(x0, x1, KERBS, TO - 0.42, -0.02, 0.2, KERB)
    run(-W - 0.294, W + 0.294, BACK + 0.04, BANK, -1.9, -0.26, PIER)
    run(-W - 0.294, W + 0.294, TO - 0.5, TO + 0.12, -0.6, -0.1, BAULK)
    house.loft([[Vector((x, y, z)) for x, z in ((-W + 0.28, 0.4), (W - 0.28, 0.4), (W - 0.28, TO - 0.03), (-W + 0.28, TO - 0.03))] for y in (BED, 0.12, 0.3)], WET)
    far = far_node(house, 'far.ramp')
    seen_as([far], [ramp])

export('prop', __file__)
