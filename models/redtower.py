# The tall iron light of the Lofoten shore, traced from the one at Tranøy in Hamarøy: a tower of cast-iron plates, red
# with one broad white band, a gallery on brackets, and a low red lantern under a cone of a roof with a round vent.
# Photographs (Wikimedia Commons, kept while it was drawn in .probe/refs/jernfyr): "hamaroy" (from across the water, level
# with its foot: the measure for everything, "whole" and "top" are cut out of it), "hamaroy-1", "tranoy-2021" and
# "tranoy-3" (at dusk).
#
# What was taken from them, the tower being 16 m from its foot to the top of its vent (the real one is a good deal
# taller; it is told smaller, with every proportion as it is):
#   the tower    4.4 across at the foot, 2.9 at the lower edge of the white band (8.66 up), 2.5 at its upper (10.98), 2.3
#                under the gallery: it draws in a little less the higher it goes
#   the gallery  3.4 across, 13.2 up, a plate with a deep edge on curved brackets, round it a close row of flat bars
#                with a rail on top and one halfway
#   the lantern  1.9 across, red, its glass half a metre high right under the roof; the roof's eaves just past it, its
#                cone 1 m up to a short neck and a round vent
#   the windows  narrow, one over the other up one side, in frames of the tower's red
#   the plates   upright joints, one plate's width apart
# What is not Tranøy's: glass all round the lantern, where theirs is blind to the land, so that its light is seen from
# the village; the door, which no photograph shows, as the ones of its sisters are; the foot of concrete.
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

RED, DEEP, WHITE = '#b5201c', '#8f1a17', '#f0eee8'
IRON, STEEL, CONCRETE = '#3a2624', '#6a7073', '#a39d91'
SIDES = 20
FOOT = 0.25
# How far out the tower's face is, and how high: from the foot to under the gallery.
FACE = [(2.17, FOOT), (1.97, 2.55), (1.7, 5.7), (1.448, 8.66), (1.257, 10.98), (1.17, 12.9)]
DECK, GALLERY = 13.2, 1.68
DRUM, SEAT, HEAD, EAVE = 0.95, 13.99, 14.47, 1.03


def reach(y):
    """How far out the tower's face is at the height `y`."""
    for (r0, y0), (r1, y1) in zip(FACE, FACE[1:]):
        if y <= y1:
            return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return FACE[-1][0]


def outwards(angle):
    return Vector((math.sin(angle), 0, math.cos(angle)))


def face_at(angle, y):
    """The place on the tower's face at `angle` round it and the height `y`, leaning as the face does."""
    flat = math.cos(math.pi / SIDES)
    out = outwards(angle)
    return Place(tuple(out * reach(y) * flat), (math.cos(angle), 0, -math.sin(angle)))


start()
house = House()

# --- The foot and the tower, its white band ------------------------------------------------------------------------------
house.lathe((0, 0, 0), [(2.9, -1.6), (2.75, FOOT - 0.06), (2.66, FOOT)], CONCRETE, sides=14, crease=50)
house.lathe((0, 0, 0), [(2.3, FOOT - 0.03), (2.3, FOOT + 0.1), (reach(FOOT + 0.14), FOOT + 0.14), (1.97, 2.55), (1.7, 5.7), (1.448, 8.66, WHITE), (1.257, 10.98, RED),
                        (1.17, 12.9), (1.17, DECK - 0.1)], RED, sides=SIDES, crease=35)

# The joints of the plates: narrow upright flanges, those of one ring between those of the ring under it.
for ring, (low, high) in enumerate(((0.45, 2.9), (2.95, 5.65), (5.75, 8.6), (11.05, 12.6))):
    for k in range(5):
        angle = 2 * math.pi / 5 * (k + 0.5 * (ring % 2)) + 2 * math.pi / SIDES * 0.5
        one, two = [outwards(angle) * reach(y) * math.cos(math.pi / SIDES) + Vector((0, y, 0)) for y in (low, high)]
        house.beam(one, two, 0.045, 0.03, toned(RED, 0.82), up=tuple(outwards(angle)))

# --- The door at the foot, its step, and the windows one over the other ---------------------------------------------------
front = Place((0, 0, 2.17 * math.cos(math.pi / SIDES) - 0.03), (1, 0, 0))
house.box((-0.6, FOOT - 0.02, -0.25), (0.6, 2.42, 0.1), DEEP, front, soft=True)
house.box((-0.44, FOOT + 0.14, 0.05), (0.44, 2.26, 0.13), WHITE, front, soft=True)
for y in (0.6, 1.35):
    house.box((-0.3, y, 0.12), (0.3, y + 0.55, 0.145), toned(WHITE, 0.88), front, soft=True)
house.box((0.3, 1.2, 0.12), (0.36, 1.34, 0.18), IRON, front, soft=True)
house.box((-0.75, -0.3, 0.05), (0.75, FOOT + 0.1, 0.75), toned(CONCRETE, 1.06), front, soft=True)
for angle, y in ((0.0, 4.3), (0.0, 7.1), (0.0, 9.55), (0.0, 12.0), (math.pi, 5.7), (math.pi, 9.2), (-math.pi / 2, 7.1), (math.pi / 2, 7.1)):
    place = face_at(angle, y)
    frame = WHITE if 8.66 < y < 10.9 else DEEP
    house.box((-0.19, y - 0.42, -0.15), (0.19, y + 0.42, 0.07), frame, place, soft=True)
    pane(house, place, -0.11, y - 0.33, 0.11, y + 0.33, PANES[0], frame, out=0.085, back=0.06)
    house.box((-0.11, y - 0.02, 0.06), (0.11, y + 0.02, 0.1), frame, place, soft=True)

# --- The gallery: the plate on its brackets, the row of bars ----------------------------------------------------------------
house.lathe((0, 0, 0), [(1.15, DECK - 0.24), (GALLERY - 0.06, DECK - 0.17), (GALLERY, DECK - 0.15), (GALLERY, DECK), (GALLERY - 0.05, DECK)], DEEP, sides=SIDES,
            crease=35)
house.lathe((0, 0, 0), [(GALLERY - 0.05, DECK - 0.002, toned(DEEP, 0.9)), (0.8, DECK + 0.01)], DEEP, sides=SIDES)
for k in range(8):
    out = outwards(math.pi / 4 * k + math.pi / 8)
    rib = Place(tuple(out * 1.12), tuple(out))
    house.plate(rib, [(0, DECK - 0.68), (0.09, DECK - 0.66), (0.2, DECK - 0.4), (GALLERY - 1.2, DECK - 0.27), (GALLERY - 1.2, DECK - 0.17), (0, DECK - 0.17)],
                -0.025, 0.025, DEEP, 180)
RAIL = GALLERY - 0.05
BARS = 30
for k in range(BARS):
    out = outwards(2 * math.pi * k / BARS)
    at = out * RAIL
    wide = 0.07 if k % 4 == 0 else 0.035
    house.beam(at + Vector((0, DECK - 0.01, 0)), at + Vector((0, SEAT - 0.1, 0)), wide, 0.025, RED, up=tuple(out))
for y, thick in ((DECK + 0.1, 0.02), (DECK + 0.42, 0.02), (SEAT - 0.09, 0.035)):
    # A rail as one ring of flat iron, closed on itself.
    corners = [(RAIL - thick, -0.025), (RAIL + thick, -0.025), (RAIL + thick, 0.025), (RAIL - thick, 0.025)]
    ring = [[outwards(2 * math.pi * i / SIDES) * r + Vector((0, y + h, 0)) for i in range(SIDES)] for r, h in corners]
    faces = []
    for one, two in zip(ring, ring[1:] + ring[:1]):
        for i in range(SIDES):
            j = (i + 1) % SIDES
            faces.append(([one[i], one[j], two[j], two[i]], RED))
    house.solid(faces, 180)

# --- The lantern, its glass and its bars, the roof with its vent ------------------------------------------------------------
house.lathe((0, 0, 0), [(DRUM, DECK - 0.02), (DRUM, SEAT - 0.04), (DRUM + 0.03, SEAT - 0.04), (DRUM + 0.03, SEAT + 0.01), (DRUM - 0.05, SEAT + 0.01),
                        (DRUM - 0.05, HEAD + 0.05)], RED, sides=12, crease=35)
FLAT = (DRUM - 0.05) * math.cos(math.pi / 12)
half = (DRUM - 0.05) * math.sin(math.pi / 12)
for k in range(12):
    angle = math.pi / 6 * (k + 0.5)
    out = outwards(angle)
    place = Place(tuple(out * FLAT), (math.cos(angle), 0, -math.sin(angle)))
    pane(house, place, -half + 0.01, SEAT + 0.02, half - 0.01, HEAD + 0.01, PANES[0], DEEP, out=0.03, back=-0.01)
    house.bar(place(-half, SEAT, 0.02), place(-half, HEAD + 0.02, 0.02), place.out, 0.05, 0.04, RED)
house.lathe((0, 0, 0), [(EAVE - 0.07, HEAD - 0.02), (EAVE, HEAD - 0.01), (EAVE, HEAD + 0.05), (0.13, 15.38), (0.12, 15.6), (0.23, 15.62), (0.25, 15.72), (0.23, 15.9),
                        (0.1, 15.99), (0.0, 16.0)], RED, sides=12, crease=35)
house.beam((0, 15.95, 0), (0, 16.55, 0), 0.03, 0.03, STEEL, up=(0, 0, 1))

tower = house.node('tower')
bake_shade([tower], reach=0.9, darkest=0.5)
darken_low(tower, FOOT, 1.2, 0.08)

# --- From far away ------------------------------------------------------------------------------------------------------
simple = House()
simple.lathe((0, 0, 0), [(2.9, -1.6), (2.7, FOOT)], CONCRETE, sides=10)
simple.lathe((0, 0, 0), [(2.2, FOOT - 0.02), (1.97, 2.55), (1.7, 5.7), (1.448, 8.66, WHITE), (1.257, 10.98, RED), (1.18, 12.5), (1.18, DECK - 0.1)], RED, sides=12)
simple.lathe((0, 0, 0), [(1.3, DECK - 0.5), (GALLERY, DECK - 0.17), (GALLERY, DECK), (GALLERY - 0.02, DECK + 0.14)], DEEP, sides=12)
for k in range(6):
    out = outwards(math.pi / 3 * k + math.pi / 6)
    simple.beam(out * (GALLERY - 0.07) + Vector((0, DECK - 0.1, 0)), out * (GALLERY - 0.07) + Vector((0, SEAT - 0.09, 0)), 0.07, 0.05, RED, up=tuple(out))
ring = [[outwards(math.pi / 6 * i) * r + Vector((0, SEAT - 0.09 + h, 0)) for i in range(12)] for r, h in
        ((RAIL - 0.05, -0.03), (RAIL + 0.03, -0.03), (RAIL + 0.03, 0.03), (RAIL - 0.05, 0.03))]
simple.solid([([one[i], one[(i + 1) % 12], two[(i + 1) % 12], two[i]], RED) for one, two in zip(ring, ring[1:] + ring[:1]) for i in range(12)], 180)
simple.lathe((0, 0, 0), [(DRUM - 0.01, DECK), (DRUM - 0.01, SEAT), (DRUM - 0.02, HEAD + 0.03)], RED, sides=12)
simple.lathe((0, 0, 0), [(EAVE, HEAD - 0.01), (EAVE, HEAD + 0.05), (0.13, 15.38), (0.23, 15.64), (0.23, 15.9), (0, 16.0)], RED, sides=8)
simple.box((-0.58, FOOT - 0.02, -0.25), (0.58, 2.4, 0.11), WHITE, front)
simple.box((-0.75, -0.3, 0.0), (0.75, FOOT + 0.1, 0.75), CONCRETE, front)
seen_as([far_node(simple, 'far')], [tower], reach=0.6, proud=0.15)

export('prop', __file__)
