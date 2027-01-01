# The railing along the crest of the gorge's dam: octagonal posts of concrete under low domed caps, with four round
# rails of concrete between each two, standing on the kerb at the edge of the road; the pillar the railing ends at;
# and the lamps, which stand in its line on piers of their own.
#
# The railing is traced from that along the crest of the dam at Pastviny, on the Divoká Orlice, of 1938:
#   https://commons.wikimedia.org/wiki/File:Přehrada_Pastviny,_hráz.jpg
# What the photographs give, taking a post as 0.2 m across its flats:
#   - a post stands 1.15 m out of the kerb, its edges cut to an octagon, its cap a low dome of the same width
#   - the rails are round, 0.09 m thick, four of them evenly over each other, the lowest a hand over the kerb, the
#     highest a hand under the cap; they go straight into the posts, which are 2.5 m apart
#   - the concrete is pale and gone grey in its pores, darker on top of the rails where the rain stands
# The lamp is the one on the bridge over the Elbe in Hradec Králové, which also stands on a pier between two rails:
#   https://commons.wikimedia.org/wiki/File:Street_lamp_(streetlight)_on_bridge_in_Hradec_Králové.jpg
#   - it is of cast iron, dark green: a square foot that draws in like a bell, a vase, a ring, and a plain round
#     shaft 0.12 m thick; on that a lantern of six panes, half as wide again at its top as at its foot, with a
#     crown of scrolls round its roof (here a plain flared rim) and a knob on top; 3 m from the pier to the knob
#
# Nodes, each about its own foot, the middle of the kerb's top, X along the railing (see kit/house), and side by side
# here: `bay`, a post and the rails from it to the next, 2.5 m on, and the kerb under them; `pillar`, for the two ends; `lamp`, whose pier stands
# over the post where it is set down. The game lays them along the crest (src/world/landmarks/gorgedam.js).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.far import far_node, seen_as
from kit.house import LAMP, TO_MODEL, House, toned
from kit.works.base import bake_shade, darken_low
from mathutils import Vector

BAY, TALL, WIDE, ROUND = 2.5, 1.15, 0.2, 0.045
RAILS = (0.17, 0.43, 0.69, 0.95)
#: How far the feet go into the kerb.
SUNK = 0.12
#: Where the pillar and the lamp stand in this file, beside the bay.
PILLAR, LAMPPOST = (-1.2, 0, 0), (-2.4, 0, 0)
CONCRETE, RAIL, CAP = '#c6c1b3', ['#bdb8aa', '#c3beb0', '#b7b2a4', '#c0bbad'], '#aeaa9d'
PIER, PIER_CAP, KERB = '#bcb6a6', '#cfc9ba', '#d3cec0'
IRON, IRON_LIGHT = '#33443e', '#3d5049'

start()
house = House()


def beside(at):
    """Moves what has been gathered so far, drawn about the middle, to `at`, and returns that."""
    step = TO_MODEL @ Vector(at) - TO_MODEL @ Vector((0, 0, 0))
    for corner in house.shape.verts:
        corner.co += step
    return at


# --- A post and the rails to the next ----------------------------------------------------------------------------
across = WIDE / 2 / math.cos(math.pi / 8)
house.lathe((0, 0, 0), [(across, -SUNK), (across, TALL - 0.06, CAP), (across * 0.62, TALL - 0.012), (0.0, TALL)], CONCRETE, 8, 30, math.pi / 8)
for y, colour in zip(RAILS, RAIL):
    house.pipe([(0.06, y, 0), (BAY - 0.06, y, 0)], ROUND, colour, 6)
# The kerb they stand on, a hair longer than the bay so that no joint shows light: a coping over its foot in the walkway.
house.box((-0.01, -0.13, -0.23), (BAY + 0.01, 0.0, 0.23), KERB, bevel=0.03)
house.box((-0.01, -0.5, -0.18), (BAY + 0.01, -0.12, 0.18), toned(KERB, 0.9))
bay = house.node('bay')
bake_shade([bay], floor=False, reach=0.5, darkest=0.62)
darken_low(bay, 0.0, 0.4, 0.1)

# --- The pillar at an end: square, its edges cut away, under a slab with a low point ------------------------------
p = 0.22
house.box((-p - 0.04, -1.1, -p - 0.04), (p + 0.04, 0.16, p + 0.04), toned(PIER, 0.94), bevel=0.04)
house.loft([[Vector((x, y, z)) for x, z in ((-p, -p + 0.05), (-p + 0.05, -p), (p - 0.05, -p), (p, -p + 0.05), (p, p - 0.05), (p - 0.05, p), (-p + 0.05, p), (-p, p - 0.05))]
            for y in (0.1, 1.32)], PIER)
house.loft([[Vector((x * s, y, z * s)) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for s, y in ((p + 0.06, 1.3), (p + 0.06, 1.39), (0.05, 1.48))], PIER_CAP)
pillar = house.node('pillar', beside(PILLAR))
bake_shade([pillar], floor=False, reach=0.5, darkest=0.62)
darken_low(pillar, 0.0, 0.5, 0.12)

# --- The lamp: its pier, and on that the iron ----------------------------------------------------------------------
FOOT, GLASS, HEAD = 1.22, 3.42, 3.92
q = 0.21
house.box((-q, -SUNK, -q), (q, FOOT - 0.08, q), PIER)
house.box((-q - 0.04, FOOT - 0.1, -q - 0.04), (q + 0.04, FOOT, q + 0.04), PIER_CAP, bevel=0.03)
house.loft([[Vector((x * s, FOOT + y, z * s)) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            for s, y in ((0.18, -0.01), (0.18, 0.07), (0.16, 0.13), (0.105, 0.32), (0.125, 0.35), (0.12, 0.39), (0.06, 0.45))], IRON, 30)
house.lathe((0, FOOT, 0), [(0.045, 0.44), (0.075, 0.52), (0.1, 0.64), (0.095, 0.72), (0.05, 0.79), (0.08, 0.82), (0.08, 0.86), (0.06, 0.9)], IRON_LIGHT, 6, 50)
house.lathe((0, FOOT, 0), [(0.06, 0.88), (0.052, GLASS - FOOT - 0.1)], IRON, 6, 60)


def six(radius, y):
    return [Vector((math.sin(math.pi * k / 3) * radius, y, math.cos(math.pi * k / 3) * radius)) for k in range(6)]


low, high = 0.13, 0.215
house.loft([six(0.055, GLASS - 0.13), six(low + 0.012, GLASS - 0.05), six(low + 0.012, GLASS)], IRON, 30)
house.loft([six(low - 0.012, GLASS - 0.004), six(high - 0.012, HEAD + 0.004)], LAMP, 20)
for a, b in zip(six(low, GLASS - 0.01), six(high, HEAD + 0.01)):
    way = Vector((a.x, 0, a.z)).normalized()
    house.bar(a - way * 0.012, b - way * 0.012, way, 0.026, 0.02, IRON)
house.loft([six(high - 0.02, HEAD - 0.005), six(high + 0.03, HEAD + 0.005), six(high + 0.045, HEAD + 0.07), six(0.07, HEAD + 0.17), six(0.035, HEAD + 0.19)], IRON, 30)
house.lathe((0, HEAD, 0), [(0.03, 0.18), (0.055, 0.24), (0.04, 0.3), (0.0, 0.37)], IRON_LIGHT, 5, 60)
lamp = house.node('lamp', beside(LAMPPOST))
bake_shade([lamp], floor=False, reach=0.5, darkest=0.6)

# --- From far off: the same with square posts and three-sided rails, the lamp as its pier, foot, shaft and lantern ---
h = WIDE / 2
house.box((-h, -SUNK, -h), (h, TALL - 0.02, h), CONCRETE)
for y in RAILS:
    house.pipe([(0.06, y, 0), (BAY - 0.06, y, 0)], ROUND * 1.25, RAIL[0], 3)
house.box((-0.01, -0.5, -0.22), (BAY + 0.01, 0.0, 0.22), KERB)
far_bay = far_node(house, 'far.bay')
seen_as([far_bay], [bay])
house.loft([[Vector((x * s, y, z * s)) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            for s, y in ((p + 0.04, -1.1), (p + 0.04, 0.15), (p, 0.2), (p, 1.3), (p + 0.05, 1.31), (p + 0.05, 1.42))], PIER)
far_pillar = far_node(house, 'far.pillar', origin=beside(PILLAR))
seen_as([far_pillar], [pillar])


def square(s, y):
    return [Vector((x * s, y, z * s)) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))]


house.loft([square(q + 0.015, -SUNK), square(q + 0.015, FOOT)], PIER)
house.loft([square(0.17, FOOT - 0.01), square(0.15, FOOT + 0.14), square(0.1, FOOT + 0.38)], IRON)
house.loft([square(0.075, FOOT + 0.37), square(0.05, FOOT + 0.9), square(0.045, GLASS - 0.06), square(0.1, GLASS)], IRON)
house.loft([square(0.012, GLASS - 0.01), square(0.012, HEAD + 0.01)], IRON)
house.loft([square(0.19, HEAD), square(0.2, HEAD + 0.07), square(0.03, HEAD + 0.34)], IRON)
far_lamp = far_node(house, 'far.lamp', origin=beside(LAMPPOST))
seen_as([far_lamp], [lamp])

export('prop', __file__)
