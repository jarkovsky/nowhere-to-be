# The line of buoys across the water before the gorge's dam, which keeps boats away from it: balls on a rope, and the float
# that holds it up at either end.
#
# Traced from the line across the reservoir at Brno, by the dam that the gorge's own is traced from:
#   https://commons.wikimedia.org/wiki/File:Bójky,_brněnská_přehrada.JPG
# What the photograph gives:
#   - the balls are red and ride half out of the water, in twos and threes with a wide gap after each
#   - the rope between them lies in the water
#   - the last is a dark blue block of plastic, twice as high out of the water as a ball and four times as wide, a white
#     ball lashed to its side
#
#   length      9 m of it, from its left end, along X
#   float       one end, about its middle
#   far.<each>
#
# X along the line, Y up from the water (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.far import far_node
from kit.house import House

RED, WHITE, BLUE, BLUE_TOP, ROPE = '#c04330', '#e8e4d8', '#2c3e5c', '#3a4f70', '#b9ad8a'
LENGTH, BALL = 9.0, 0.2


def ball(house, x, y, z, radius, colour, distant):
    """A ball, with its seam level, in a few sides."""
    if distant:
        house.lathe((x, y, z), [(0.0, -radius), (radius * 1.08, 0.0), (0.0, radius)], colour, 4, 180)
        return
    turns = [math.radians(a) for a in (-90, -38, 0, 38, 90)]
    house.lathe((x, y, z), [(abs(math.cos(t)) * radius if abs(t) < 1.5 else 0.0, math.sin(t) * radius) for t in turns], colour, 7, 180)


start()
for name, aside in (('length', 0.0), ('float', 14.0)):
    for distant in (False, True):
        house = House()
        if name == 'length':
            for k, x in enumerate((0.5, 1.15, 2.9, 3.5, 4.1, 5.9, 6.5, 8.1)):
                ball(house, aside + x, 0.03 + 0.012 * (k % 3), 0.04 * (k % 2) - 0.02, BALL, WHITE if k == 5 else RED, distant)
            house.pipe([(aside + LENGTH * k / 4, -0.01 + 0.02 * (k % 2), 0.0) for k in range(5)] if not distant else [(aside, 0, 0), (aside + LENGTH, 0, 0)], 0.022, ROPE, 3)
        else:
            house.lathe((aside, 0, 0), [(0.0, -0.3), (0.36, -0.3), (0.42, -0.22), (0.42, 0.34), (0.36, 0.42), (0.0, 0.42)] if not distant else [(0.0, -0.3), (0.42, -0.3), (0.42, 0.42), (0.0, 0.42)], BLUE, 10 if not distant else 6, 40)
            if not distant:
                for y in (-0.02, 0.26):
                    house.lathe((aside, y, 0), [(0.3, 0.0), (0.445, 0.0), (0.445, 0.05), (0.3, 0.05)], BLUE_TOP, 10, 40)
                house.pipe([(aside - 0.12, 0.4, 0.0), (aside - 0.12, 0.52, 0.0), (aside + 0.12, 0.52, 0.0), (aside + 0.12, 0.4, 0.0)], 0.02, ROPE, 4)
            ball(house, aside - 0.55, 0.05, 0.12, 0.2, WHITE, distant)
        if distant:
            far_node(house, 'far.' + name, origin=(aside, 0, 0))
        else:
            house.node(name, origin=(aside, 0, 0))

export('landmark', __file__)
