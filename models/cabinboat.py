# A little white cabin boat, such as lies at anchor on the reservoirs: a hull of glass fibre with a hard chine, a low
# cabin with two small windows a side and a hatch in its roof, and behind it an open well with an outboard motor,
# under an awning of blue sheet on a frame of thin tubes.
#
# Traced from the one at the landing of Petrov, on the Baťa canal in Moravia:
#   https://commons.wikimedia.org/wiki/File:Petrov_(HO),_přístaviště.jpg
# What the photograph gives, taking the bollard beside it as 0.45 m tall:
#   - the hull is 5.2 m long and 1.95 m broad, 0.55 m out of the water amidships and 0.75 m at the bow, whose stem
#     leans forward and comes straight down to the water; a dark rubbing strake runs along the sheer
#   - the cabin begins a third of the length from the bow and ends just aft of the middle; its front leans back, its
#     sides a little in; it stands 0.5 m over the deck, and the hatch a hand over that; its windows are dark, 0.35
#     by 0.16 m, their corners round, one near each end of the side
#   - the awning is a ridged sheet 2.2 m long over the whole well, as high as a standing man's shoulder, drawn down
#     over its edges; six tubes carry it, and it is stayed to the deck before and behind
#   - a black outboard tilted up on the transom, a white box for a seat, two white fenders over the side
#
# One node, `boat`. Z is out of its bow, X to the right as one looks at that from ahead, Y up (see kit/house). The
# bottom of its keel is at 0; afloat, the water comes 0.2 m up from there.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.far import far_node, seen_as
from kit.house import LAMP, PANES, House, Place
from kit.lakeland import along_sheer, hull
from kit.works.base import bake_shade
from mathutils import Vector

WHITE, DECK, INSIDE, BOTTOM, FLOOR = '#eef0ee', '#e3e6e3', '#d3d6d2', '#4d6a7a', '#a9aba6'
STRAKE, BLUE, TUBE, BLACK, GREY, ROPE = '#3c3f42', '#2f5fae', '#b9bdbf', '#26282a', '#6d7174', '#d8d2bd'

#: (z, half the breadth, keel, chine, sheer, the chine's share of the breadth, the floor of the well)
STATIONS = [(-2.5, 0.86, 0.03, 0.2, 0.72, 0.86, None), (-2.44, 0.865, 0.03, 0.2, 0.72, 0.86, 0.3), (-1.4, 0.95, 0.0, 0.17, 0.73, 0.86, 0.3), (-0.3, 0.975, 0.0, 0.17, 0.76, 0.84, 0.3),
            (-0.28, 0.975, 0.0, 0.17, 0.76, 0.84, None), (0.7, 0.9, 0.0, 0.2, 0.81, 0.78, None), (1.5, 0.68, 0.02, 0.28, 0.87, 0.66, None),
            (2.15, 0.34, 0.08, 0.4, 0.93, 0.5, None), (2.55, 0.05, 0.2, 0.55, 0.97, 0.5, None)]

start()
house = House()
rings = hull(house, STATIONS, (BOTTOM, WHITE, DECK, INSIDE, FLOOR), well=(0.16, 0.03))
along_sheer(house, rings, 2, 0.05, 0.05, STRAKE, out=0.022)


# --- The cabin: its walls lean in, its front leans back, and its roof falls a little forward ---------------------
def level(z0, z1, aft, fore, y0, y1, cut=0.12):
    """A ring of the cabin: from `z0` to `z1`, so wide aft and so wide forward, so high there, its front corners cut."""
    return [Vector(p) for p in ((-aft, y0, z0), (aft, y0, z0), (fore + cut * 0.5, y1, z1 - cut * 1.6), (fore - cut, y1, z1), (-fore + cut, y1, z1), (-fore - cut * 0.5, y1, z1 - cut * 1.6))]


house.loft([level(-0.34, 1.52, 0.77, 0.5, 0.72, 0.84), level(-0.34, 1.3, 0.7, 0.45, 1.27, 1.16), level(-0.3, 1.18, 0.6, 0.36, 1.33, 1.21)], WHITE, 25)
house.loft([[Vector((x * s, y + 0.035 * (0.45 - z), z)) for x, z in ((-0.33, 0.02), (0.33, 0.02), (0.28, 0.72), (-0.28, 0.72))] for s, y in ((1.0, 1.25), (0.97, 1.36), (0.88, 1.385))], DECK)
# The doorway into it from the well, and the windows.
house.box((-0.26, 0.34, -0.37), (0.26, 1.2, -0.3), '#3a4247')
for side in (-1, 1):
    for z, glass in ((0.02, PANES[1]), (0.86, PANES[3])):
        t = (z + 0.34) / 1.7
        low, high = (0.77 - 0.24 * t), (0.7 - 0.22 * t)
        up = Vector((side * (high - low), 0.42, 0)).normalized()
        along = Vector((-side * 0.13, 0, 1)).normalized() * -side
        place = Place((side * (low + high) / 2, 1.015 - 0.02 * t, z), along, up)
        oval = [(-0.17, -0.05), (-0.13, -0.08), (0.13, -0.08), (0.17, -0.05), (0.17, 0.05), (0.13, 0.08), (-0.13, 0.08), (-0.17, 0.05)]
        house.plate(place, [(u * 1.2, v * 1.35) for u, v in oval], -0.05, 0.012, GREY)
        house.plate(place, oval, -0.05, 0.02, glass)

# --- The well: a seat across it, a box, the wheel -----------------------------------------------------------------
house.box((-0.74, 0.28, -1.98), (0.74, 0.58, -1.62), INSIDE, top=WHITE)
house.box((-0.6, 0.28, -1.05), (-0.18, 0.62, -0.72), WHITE, bevel=0.03)
wheel = [Vector((0.38 + 0.15 * math.cos(t), 0.95 + 0.14 * math.sin(t), -0.5 - 0.05 * math.sin(t))) for t in (math.pi * k / 4 for k in range(9))]
house.pipe(wheel, 0.014, BLACK, 4)
house.beam((0.38, 0.95, -0.3), (0.38, 0.95, -0.52), 0.05, 0.05, GREY)

# --- The outboard on the transom, and a cleat and a coil of rope on the foredeck ------------------------------------
house.box((-0.13, 0.5, -2.6), (0.13, 0.82, -2.47), GREY)
house.loft([[Vector((x * w, y, -2.66 + z * d)) for x, z in ((-1, -0.7), (-0.6, -1), (0.6, -1), (1, -0.7), (1, 1), (-1, 1))]
            for y, w, d in ((0.78, 0.12, 0.17), (0.86, 0.15, 0.21), (1.12, 0.14, 0.2), (1.19, 0.09, 0.14))], BLACK, 40)
house.loft([[Vector((x * 0.05, y, z + s * 0.09)) for x, s in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for y, z in ((0.8, -2.68), (0.0, -2.74), (-0.14, -2.76))], GREY)
house.beam((0, 0.98, -2.5), (0.14, 1.02, -2.02), 0.04, 0.04, BLACK)
house.lathe((0, 0.99, 1.98), [(0.11, -0.03), (0.12, 0.02), (0.06, 0.05), (0.0, 0.05)], ROPE, 7, 60)
house.beam((-0.1, 1.03, 2.25), (0.1, 1.03, 2.25), 0.03, 0.03, TUBE)
house.beam((0, 0.94, 2.25), (0, 1.03, 2.25), 0.04, 0.04, TUBE)
# The fenders over one side, on their lanyards.
for z in (-1.9, -0.75):
    x = 0.95 + 0.03 * (z > -1) + 0.07
    house.lathe((x, 0.34, z), [(0.0, 0.0), (0.06, 0.05), (0.06, 0.26), (0.02, 0.32), (0.0, 0.33)], WHITE, 6, 60)
    house.pipe([(x, 0.65, z), (x - 0.05, 0.79, z), (x - 0.16, 0.77, z)], 0.008, ROPE, 3)

# --- The awning ---------------------------------------------------------------------------------------------------------
Z0, Z1, HALF, EAVE, TOP = -2.42, -0.1, 0.8, 1.86, 2.12
section = [(-HALF - 0.05, EAVE - 0.14), (-HALF, EAVE), (-0.1, TOP), (0.1, TOP), (HALF, EAVE), (HALF + 0.05, EAVE - 0.14)]
sheet = section + [(x * 0.975, y - 0.025) for x, y in reversed(section)]
house.loft([[Vector((x * w, y + lift, z)) for x, y in sheet] for z, w, lift in ((Z0 - 0.1, 0.96, -0.08), (Z0, 1.0, 0.0), ((Z0 + Z1) / 2, 0.99, -0.03), (Z1, 1.0, 0.0), (Z1 + 0.12, 0.96, -0.1))], BLUE, 30)
for side in (-1, 1):
    for z in (Z0 + 0.06, (Z0 + Z1) / 2, Z1 - 0.06):
        foot = 0.84 if z < -1 else 0.9
        house.pipe([(side * (foot if z < -0.5 else 0.66), 0.7 if z < -0.5 else 1.2, z), (side * (HALF - 0.04), EAVE - 0.02, z)], 0.014, TUBE, 4)
    house.pipe([(side * (HALF - 0.05), EAVE - 0.02, Z1), (side * 0.72, 0.85, 1.0)], 0.007, ROPE, 3)
# The lantern that hangs under it, over the well.
house.beam((0, TOP - 0.03, -1.1), (0, TOP - 0.22, -1.1), 0.014, 0.014, TUBE, up=(0, 0, 1))
house.lathe((0, TOP - 0.4, -1.1), [(0.0, 0.0), (0.055, 0.01), (0.055, 0.04), (0.045, 0.045)], GREY, 6)
house.lathe((0, TOP - 0.36, -1.1), [(0.045, 0.0), (0.05, 0.05), (0.04, 0.11)], LAMP, 6)
house.lathe((0, TOP - 0.25, -1.1), [(0.06, 0.0), (0.045, 0.03), (0.0, 0.06)], GREY, 6)
boat = house.node('boat')
bake_shade([boat], floor=False, reach=0.7, darkest=0.55)

# --- From far off: the hull, the cabin, the awning on two posts a side, the motor -----------------------------------------
hull(house, STATIONS[:2] + STATIONS[3:6] + STATIONS[7:], (BOTTOM, WHITE, DECK, INSIDE, FLOOR), well=(0.16, 0.03))
house.loft([level(-0.34, 1.52, 0.77, 0.5, 0.72, 0.84), level(-0.32, 1.24, 0.66, 0.41, 1.33, 1.21)], WHITE)
house.box((-0.28, 1.25, 0.05), (0.28, 1.37, 0.7), DECK)
house.box((-0.74, 0.28, -1.98), (0.74, 0.58, -1.62), WHITE)
house.box((-0.26, 0.34, -0.37), (0.26, 1.2, -0.3), '#3a4247')
house.box((-0.13, 0.0, -2.84), (0.13, 1.16, -2.49), BLACK)
house.loft([[Vector((x, y, z)) for x, y in ((-HALF - 0.04, EAVE - 0.13), (-HALF, EAVE), (0, TOP + 0.01), (HALF, EAVE), (HALF + 0.04, EAVE - 0.13), (0, TOP - 0.06))] for z in (Z0 - 0.07, Z1 + 0.08)], BLUE)
for side in (-1, 1):
    for z in (Z0 + 0.06, (Z0 + Z1) / 2):
        x = side * 0.8
        house.box((x - 0.015, 0.68, z - 0.015), (x + 0.015, EAVE, z + 0.015), TUBE)
far = far_node(house, 'far')
seen_as([far], [boat])

export('prop', __file__)
