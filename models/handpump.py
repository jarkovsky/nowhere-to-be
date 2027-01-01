# A cast-iron hand pump over a well, as stands on a village green or in a yard: a slender green stand on a round
# concrete slab, its spout out to the front and its handle hanging down one side.
#
# Traced from the pump on the green at Dolany near Mělník in central Bohemia, photographed in May 2015, three
# views of the one pump:
#   commons.wikimedia.org/wiki/File:Vodní_pumpa,_náves_Dolany,_okr._Mělník,_Středočeský_kraj_01.JPG  (side on)
#   ...Středočeský_kraj_02.JPG  (three-quarter, from the spout's side)
#   ...Středočeský_kraj_05.JPG  (three-quarter, from behind)
# Taken from them, with the stand's 1.21 m from the slab to the tip of its cap as the measure:
#   the slab     round, 1.44 m across, a hand and a half out of the ground, its edge worn round
#   the foot     a dished flange 0.28 m across, bolted to the slab
#   the riser    a pipe 0.062 m through for half a metre, its paint worn to the grey of the iron
#   the barrel   0.09 m through from there for 0.3 m, with the spout out of its foot: a pipe 0.045 m through that
#                reaches 0.27 m and turns down at its end, worn to rust by the buckets
#   the head     0.12 m through above a bolted collar, closed by a cap in the shape of an acorn
#   the handle   hung from a web cast on the head's side, a quarter turn round from the spout: a flat bar, then a
#                rod that hangs down beside the stand and kicks out at its end, a hand above the spout's height
#                off the slab
#   the paint    green, gone pale and patchy; the cap and the handle dark
#
# The slab goes a metre into the ground, for a yard that slopes.
#
# The spout is the front: X to the right as one stands before it, Y up, Z out of the front (see kit/house).
#
# Blender -b --factory-startup -P models/handpump.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, toned  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

#: The slab: its radius, its top off the ground, how far down it goes.
SLAB, TOP, SUNK = 0.72, 0.2, 1.0
CONCRETE, GREEN, WORN, RUST, DARK = '#b3aea2', '#4f8d76', '#8b9f95', '#8a6f5c', '#3b3a36'


def flat(u, v, d):
    """A place to draw on that stands upright through the stand, facing the front."""
    return Vector((u, v, d))


start()

house = House()
# The slab, and the lighter patch where the water falls.
house.lathe((0, 0, 0), [(SLAB, -SUNK), (SLAB, TOP - 0.05, toned(CONCRETE, 0.92)), (SLAB - 0.04, TOP, CONCRETE), (0.0, TOP)], toned(CONCRETE, 0.86), sides=10)
y = TOP
# The foot, dished; and out of it, as one turned piece, the riser, the barrel rounded in at its foot, the collar,
# the head and its cap.
house.lathe((0, 0, 0), [(0.14, y - 0.01), (0.14, y + 0.014), (0.045, y + 0.058), (0.0, y + 0.058)], GREEN, sides=8)
WORN_GREEN = toned(GREEN, 0.94)
house.lathe((0, 0, 0), [(0.031, y + 0.04, WORN), (0.031, y + 0.5, GREEN), (0.045, y + 0.535, GREEN), (0.045, y + 0.8, GREEN), (0.071, y + 0.805, WORN_GREEN),
                        (0.071, y + 0.84, WORN_GREEN), (0.059, y + 0.845, WORN_GREEN), (0.059, y + 1.07, WORN_GREEN), (0.066, y + 1.095, WORN_GREEN),
                        (0.05, y + 1.13, DARK), (0.03, y + 1.19, DARK), (0.0, y + 1.21, DARK)], GREEN, sides=7)
# The bolts' ears on the collar.
house.box((-0.098, y + 0.8, -0.02), (0.098, y + 0.845, 0.02), toned(GREEN, 0.85))
# The spout.
house.pipe([(0, y + 0.6, 0.02), (0, y + 0.6, 0.235), (0, y + 0.585, 0.268), (0, y + 0.53, 0.275)], 0.0225, RUST, sides=5)
# The web on the head's side, the bolt through it, and the handle.
house.plate(flat, [(0.045, y + 1.05), (0.045, y + 0.87), (0.14, y + 0.975), (0.165, y + 1.01), (0.15, y + 1.045)], -0.011, 0.011, toned(GREEN, 0.9))
house.box((0.135, y + 0.992, -0.04), (0.165, y + 1.024, 0.04), toned(DARK, 1.2))
house.box((0.141, y + 0.73, 0.016), (0.159, y + 1.015, 0.03), toned(GREEN, 0.8))
house.pipe([(0.152, y + 0.75, 0.023), (0.165, y + 0.52, 0.023), (0.19, y + 0.33, 0.023), (0.215, y + 0.27, 0.023), (0.245, y + 0.245, 0.023)], 0.0115, DARK, sides=5)
body = house.node('body')
bake_shade([body], reach=0.5, darkest=0.6)
darken_low(body, 0.0, TOP + 0.1, 0.1)

# From far off: the slab and the stand as a post.
simple = House()
simple.lathe((0, 0, 0), [(SLAB, -SUNK), (SLAB, TOP), (0.0, TOP)], CONCRETE, sides=8)
simple.box((-0.05, TOP, -0.05), (0.05, TOP + 1.15, 0.05), toned(GREEN, 0.9))
bake_shade([simple.node('far')], reach=0.5, darkest=0.7)
export('prop', __file__)
