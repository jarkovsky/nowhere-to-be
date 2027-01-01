# A lantern on a post: a hurricane lantern hung by its bail from a hook on the arm of a wooden post, as one
# lights a camp or a yard that has no mains.
#
# The lantern is traced from the red one in commons.wikimedia.org/wiki/File:A_red_kerosene_lamp.jpg. Taken from it:
#   the tank        a low round tin 0.13 m across with a filler cap, the burner on a neck over it
#   the globe       glass, pear-shaped, 0.1 m across, in a guard of two crossed wires
#   the tubes       one up each side from the tank to the hood, which is what makes it burn in a wind
#   the hood        a round chimney with a cap on it and a ring to lift it by
#   the bail        a wire hoop from the hood's sides, by which it hangs: 0.27 m from the tank's foot to the cap
# The post, its arm and its brace are the game's: sawn timber, 2.3 m out of the ground.
#
#   post      the post with its arm, and the lantern: its glass is a lamp, which the game lights at night
#   lamp      where the flame is, for the light the game puts there
#
# Its origin is the foot of the post: the arm reaches out along X, Y is up (see kit/house).
#
# Blender -b --factory-startup -P models/lamppost.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import LAMP, House, toned  # noqa: E402
from kit.valley import brace, squared  # noqa: E402
from kit.wayside import post as worn  # noqa: E402
from kit.works.base import add_point, bake_shade  # noqa: E402

TALL, ARM = 2.3, 0.62
WOOD, IRON, RED, WIRE = '#7b6248', '#3c3a37', '#b6402f', '#8d8f8c'
#: Where the lantern hangs: under the end of the arm, the foot of its tank this high.
OUT, FOOT = ARM - 0.1, 1.66


def lantern(house, x, y):
    # The tank with its cap, the burner's neck, the glass, the hood and its cap. They are turned so that none of
    # the six sides of the glass looks straight at the post: from far off the game sets the glass round the far
    # shape's lantern, and nothing of that may stand before a pane (see farOf in src/world/landmarks/homes.js).
    turn = math.pi / 6
    house.lathe((x, y, 0), [(0.0, 0.0), (0.07, 0.0, RED), (0.07, 0.035), (0.03, 0.06), (0.03, 0.085), (0.0, 0.085)], RED, 6, 50, turn)
    house.lathe((x, y + 0.08, 0), [(0.0, 0.0), (0.034, 0.0, LAMP), (0.052, 0.055), (0.03, 0.125), (0.0, 0.125)], LAMP, 6, 50, turn)
    house.lathe((x, y + 0.2, 0), [(0.0, 0.0), (0.043, 0.0, RED), (0.043, 0.035), (0.028, 0.06), (0.05, 0.066), (0.0, 0.08)], RED, 6, 50, turn)
    # A tube up each side, from the tank out and up to the hood.
    for side in (-1, 1):
        house.pipe([(x, y + 0.03, side * 0.05), (x, y + 0.05, side * 0.078), (x, y + 0.2, side * 0.078), (x, y + 0.225, side * 0.04)], 0.011, toned(RED, 0.9), 3, 80)
    # The bail, up from the hood's sides to the hook.
    house.pipe([(x, y + 0.22, -0.06), (x, y + 0.33, -0.075), (x, y + 0.42, 0.0), (x, y + 0.33, 0.075), (x, y + 0.22, 0.06)], 0.004, WIRE, 3, 80)


start()
house = House()
worn(house, 0.0, 0.0, -0.3, TALL, 0.11, WOOD, cut=0.02)
squared(house, (-0.05, TALL - 0.14, 0.0), (ARM, TALL - 0.14, 0.0), 0.07, 0.08, toned(WOOD, 1.06))
brace(house, (0.05, TALL - 0.62, 0.0), (ARM - 0.2, TALL - 0.18, 0.0), 0.06, 0.05, toned(WOOD, 0.94))
# The hook under the arm.
house.pipe([(OUT, TALL - 0.17, 0.0), (OUT, FOOT + 0.44, 0.0), (OUT + 0.02, FOOT + 0.415, 0.0)], 0.006, IRON, 3, 80)
lantern(house, OUT, FOOT)
post = house.node('post')
add_point('lamp', (OUT, FOOT + 0.14, 0.0))
bake_shade([post], reach=0.4, darkest=0.55)

# From far off: the post, its arm and brace as blocks, and the lantern as its tank and its hood with a slender
# core between them. It has no glass of its own: the game sets the lantern's own round that core, and lights it.
simple = House()
simple.box((-0.055, -0.3, -0.055), (0.055, TALL, 0.055), WOOD)
simple.box((0.051, TALL - 0.18, -0.035), (ARM, TALL - 0.1, 0.035), toned(WOOD, 1.06))
simple.box((OUT - 0.06, FOOT, -0.06), (OUT + 0.06, FOOT + 0.082, 0.06), RED)
simple.box((OUT - 0.008, FOOT + 0.078, -0.008), (OUT + 0.008, FOOT + 0.204, 0.008), toned(RED, 0.7))
simple.box((OUT - 0.045, FOOT + 0.2, -0.045), (OUT + 0.045, FOOT + 0.28, 0.045), RED)
# What it hangs by, so that it hangs from the arm far off too.
simple.box((OUT - 0.012, FOOT + 0.276, -0.012), (OUT + 0.012, TALL - 0.176, 0.012), WIRE)
far = simple.node('far')
bake_shade([far], reach=0.4, darkest=0.55)
export('prop', __file__)
