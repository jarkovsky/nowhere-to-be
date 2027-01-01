# A fishing rod held out over the water: a nine-foot fly rod with a cork grip and a reel under it, the line
# down from its tip to a float.
#
# Traced from the rods laid out on a landing stage in commons.wikimedia.org/wiki/File:Fly_fishing_rods.JPG (the
# one with the red-brown blank and the bronze reel, in the middle). Taken from it, with the planks they lie on
# as the measure:
#   the grip        cork, 0.18 m long and 0.026 m thick, swelling a little in the middle
#   the reel        under the grip on a metal seat that ends in a cap: a narrow drum 0.09 m across, bronze brown
#   the blank       red-brown, 2.7 m from the cap to the tip
# The blank and the line are drawn thicker than life (0.016 m at the grip, 0.007 m at the tip), or nothing of
# them would show from the shore. The float is the game's.
#
# Its origin is where the hand holds the grip. The rod points to the front and upwards: X to the right as one
# looks at it from ahead, Y up, Z out along it (see kit/house). The water is 0.77 m below the hand.
#
# Blender -b --factory-startup -P models/fishingrod.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import House  # noqa: E402

LONG, RISE = 2.7, math.radians(30)
#: How far below the hand the water is.
WATER = -0.77
CORK, BLANK, SEAT, REEL = '#c7a878', '#6a3526', '#8f8d86', '#6e4530'
FLOAT, TOP = '#ece7da', '#c8402e'

UP = (0.0, math.cos(RISE), -math.sin(RISE))
ALONG = (0.0, math.sin(RISE), math.cos(RISE))


def at(s, off=0.0):
    """The point `s` along the rod from the hand, `off` to the side of it that is uppermost."""
    return tuple(s * a + off * u for a, u in zip(ALONG, UP))


def square(s, half, off=0.0):
    """A square about the rod at `s`, standing on its corner."""
    x, y, z = at(s, off)
    return [(x + a * half, y + b * half * UP[1], z + b * half * UP[2]) for a, b in ((0, 1), (1, 0), (0, -1), (-1, 0))]


def rod(house):
    # The cap and the seat the reel is on, the grip, and the blank in three lengths to its tip.
    house.loft([square(-0.2, 0.015), square(-0.09, 0.015)], SEAT)
    house.loft([square(-0.092, 0.016), square(-0.04, 0.021), square(0.04, 0.021), square(0.092, 0.015)], CORK)
    house.loft([square(0.09, 0.0115), square(0.9, 0.009), square(1.8, 0.0065), square(LONG - 0.2, 0.005)], BLANK)


start()
house = House()
rod(house)
# The reel, hanging under the seat: a narrow drum with the line on it.
_, cy, cz = at(-0.14, -0.057)
drum = [[(x, cy + 0.045 * math.cos(k * math.pi / 4), cz + 0.045 * math.sin(k * math.pi / 4)) for k in range(8)] for x in (-0.017, 0.017)]
house.loft(drum, REEL)
# The line from the tip to the float, and the float standing in the water.
tip = at(LONG - 0.2)
out = (0.0, WATER, tip[2] + 0.25)
house.pipe([tip, (0.0, tip[1] - 0.5, tip[2] + 0.2), (out[0], out[1] + 0.12, out[2])], 0.0035, FLOAT, 3, 80)
house.lathe((out[0], out[1] - 0.05, out[2]), [(0.0, 0.0), (0.03, 0.06, FLOAT), (0.022, 0.1, TOP), (0.006, 0.13), (0.0, 0.2)], FLOAT, 5, 50)
house.node('rod')

# From far off: the rod as one length, and the line.
simple = House()
simple.loft([square(-0.2, 0.016), square(0.9, 0.011), square(LONG - 0.2, 0.006)], BLANK)
simple.pipe([tip, (out[0], out[1], out[2])], 0.004, FLOAT, 3, 80)
simple.node('far')
export('prop', __file__)
