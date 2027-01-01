# The small iron light of the Lofoten shore, traced from the harbour light on the mole at Kabelvåg: a white column with
# a black band, a round gallery with a rail, a white drum on that with the lamp's glass all round it, and a red cone of
# a roof with its vent. Photographs (Wikimedia Commons, kept while it was drawn in .probe/refs/fyrlykt): "kabelvag-58"
# (from the land side, level with its middle: the measure for everything), "kabelvag-60".
#
# What was taken from them, in metres, the gallery's rail being 1.2 high:
#   the column 1.2 across and 3.5 tall, its band from 1.65 to 2.7
#   the gallery 3.1 across, a plate with a deep white edge on ribs, eight flat posts, a rail on top and one halfway
#   the drum 1.8 across up to 5.1, then half a metre of glass, dark by day, with thin bars
#   the roof 2.0 across, a yellowed rim under it, its cone up to 6.15, the vent with its own little cap to 6.6
#   a ladder up the left side, one broad grey rail with rungs, in a cage of hoops for its upper part
# What is not Kabelvåg's: the round foot of concrete, where theirs stands on the mole.
#
# X to the right as you stand in front of it, Y up, Z out of the front (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.coast import pane  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import PANES, House, Place, toned  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

WHITE, EDGE, BLACK = '#f0eee8', '#dcdad3', '#26282a'
RED, RIM, STEEL, CONCRETE = '#b3261e', '#cbbf96', '#6a7073', '#a09a8e'
SIDES = 16
FOOT = 0.16                                            # the top of the concrete
DECK, GALLERY = 3.72, 1.54
DRUM, SEAT, HEAD = 0.9, 5.1, 5.6


def round_(r, y, count, phase=0.0):
    return [Vector((math.sin(phase + 2 * math.pi * k / count) * r, y, math.cos(phase + 2 * math.pi * k / count) * r)) for k in range(count)]


start()
house = House()

# --- The foot, the column and its band ------------------------------------------------------------------------------
house.lathe((0, 0, 0), [(1.62, -1.5), (1.5, FOOT - 0.05), (1.42, FOOT)], CONCRETE, sides=12, crease=50)
house.lathe((0, 0, 0), [(0.66, FOOT - 0.05), (0.66, FOOT + 0.06), (0.6, FOOT + 0.06), (0.6, 1.65, BLACK), (0.6, 2.7, WHITE), (0.6, DECK - 0.1)], WHITE,
            sides=SIDES)

# --- The gallery: its plate, the ribs it lies on, its posts and rails -----------------------------------------------------
house.lathe((0, 0, 0), [(GALLERY - 0.04, DECK - 0.2), (GALLERY, DECK - 0.2), (GALLERY, DECK), (GALLERY - 0.05, DECK)], EDGE, sides=SIDES)
for k in range(8):
    a = math.pi / 4 * k + math.pi / 8
    out = Vector((math.sin(a), 0, math.cos(a)))
    rib = Place(tuple(out * 0.55), tuple(out))
    house.plate(rib, [(0, DECK - 0.62), (GALLERY - 0.7, DECK - 0.22), (GALLERY - 0.7, DECK - 0.17), (0, DECK - 0.17)], -0.015, 0.015, EDGE)
POST = GALLERY - 0.03
for k in range(8):
    a = math.pi / 4 * k + math.pi / 8
    out = Vector((math.sin(a), 0, math.cos(a)))
    house.beam(out * POST + Vector((0, DECK - 0.15, 0)), out * POST + Vector((0, DECK + 1.2, 0)), 0.05, 0.03, WHITE, up=tuple(out))
for y in (DECK + 0.62, DECK + 1.2):
    # A rail as one ring of flat iron, closed on itself.
    ring = [round_(r, y + h, SIDES) for r, h in ((POST - 0.018, -0.025), (POST + 0.018, -0.025), (POST + 0.018, 0.025), (POST - 0.018, 0.025))]
    faces = []
    for one, two in zip(ring, ring[1:] + ring[:1]):
        for i in range(SIDES):
            j = (i + 1) % SIDES
            faces.append(([one[i], one[j], two[j], two[i]], WHITE))
    house.solid(faces, 40)

# --- The drum, the lamp's glass and its bars, the roof ------------------------------------------------------------------
house.lathe((0, 0, 0), [(DRUM, DECK - 0.03), (DRUM, SEAT - 0.03), (DRUM + 0.025, SEAT - 0.03), (DRUM + 0.025, SEAT + 0.02), (DRUM - 0.05, SEAT + 0.02),
                        (DRUM - 0.05, HEAD + 0.05)], WHITE, sides=12, crease=35)
FLAT = (DRUM - 0.05) * math.cos(math.pi / 12)
half = (DRUM - 0.05) * math.sin(math.pi / 12)
for k in range(12):
    a = math.pi / 6 * (k + 0.5)
    out = Vector((math.sin(a), 0, math.cos(a)))
    place = Place(tuple(out * FLAT), (math.cos(a), 0, -math.sin(a)))
    pane(house, place, -half + 0.012, SEAT + 0.03, half - 0.012, HEAD + 0.01, PANES[0], BLACK, out=0.03, back=-0.01)
    if k % 2:
        house.bar(place(-half, SEAT + 0.01, 0.02), place(-half, HEAD + 0.02, 0.02), place.out, 0.04, 0.035, EDGE)
house.lathe((0, 0, 0), [(0.94, HEAD - 0.01, RIM), (1.0, HEAD + 0.0, RIM), (1.0, HEAD + 0.05, RED), (0.17, 6.12, RED), (0.15, 6.38, RED), (0.21, 6.4, RED),
                        (0.2, 6.47, RED), (0.0, 6.62)], RIM, sides=SIDES, crease=35)

# --- The door into the drum, and the ladder in its cage -------------------------------------------------------------------
back = Place((0, 0, -DRUM * math.cos(math.pi / 12) - 0.005), (-1, 0, 0))
house.box((-0.2, DECK + 0.02, -0.03), (0.2, DECK + 1.15, 0.03), EDGE, back, soft=True)
LX = -1.06
house.box((LX - 0.06, FOOT - 0.05, 0.0), (LX + 0.06, DECK - 0.12, 0.08), STEEL, soft=True)
for k in range(11):
    y = 0.5 + k * 0.3
    house.beam((LX - 0.22, y, 0.04), (LX + 0.22, y, 0.04), 0.03, 0.03, toned(STEEL, 1.15))
for y in (2.35, 3.0):
    hoop = [(LX + math.cos(t) * 0.3, y, 0.06 + math.sin(t) * 0.55) for t in (math.pi * q / 5 for q in range(6))]
    house.pipe(hoop, 0.018, STEEL, sides=4)
for q in (1, 2.5, 4):
    t = math.pi * q / 5
    x, z = LX + math.cos(t) * 0.29, 0.06 + math.sin(t) * 0.53
    house.beam((x, 2.33, z), (x, DECK - 0.15, z), 0.025, 0.02, STEEL, up=(0, 0, 1))

light = house.node('light')
bake_shade([light], reach=0.8, darkest=0.5)
darken_low(light, FOOT, 0.9, 0.06)

# --- From far away ------------------------------------------------------------------------------------------------------
simple = House()
simple.lathe((0, 0, 0), [(1.62, -1.5), (1.46, FOOT)], CONCRETE, sides=8)
simple.lathe((0, 0, 0), [(0.61, FOOT - 0.05), (0.61, 1.65, BLACK), (0.61, 2.7, WHITE), (0.61, 3.3), (0.61, DECK - 0.1)], WHITE, sides=10)
simple.lathe((0, 0, 0), [(GALLERY, DECK - 0.2), (GALLERY, DECK)], EDGE, sides=12)
simple.lathe((0, 0, 0), [(DRUM + 0.005, DECK - 0.03), (DRUM + 0.005, SEAT, WHITE), (DRUM - 0.03, HEAD + 0.03)], WHITE, sides=12)
simple.lathe((0, 0, 0), [(1.0, HEAD), (1.0, HEAD + 0.05, RED), (0.17, 6.12), (0.17, 6.45), (0, 6.62)], RIM, sides=10)
simple.box((LX - 0.07, FOOT - 0.05, 0.0), (LX + 0.07, DECK - 0.12, 0.08), STEEL)
seen_as([far_node(simple, 'far')], [light], reach=0.6, proud=0.15)

export('prop', __file__)
