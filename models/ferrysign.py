# What a road sign shows where the road comes down to a ferry: the sheet that goes on the plate of the road sign made in
# roadsign.py, blue in a white edge, with a car ferry in white over two waves, as on the signs that show the way to a
# ferry quay in Norway. It is cut out and laid on in sheet, as those are, each colour a little proud of the one under
# it; the sign's back stays bare. Photograph (Wikimedia Commons, kept while it was drawn in .probe/refs/ferryquay):
# "Sæbø II", where such a sign stands by the quay's waiting lane, too small on it to take more than this from:
#   a square with rounded corners, blue to a narrow white edge
#   the ferry seen side on: a long low hull cut away under at both ends, a cabin on it and a funnel behind that
#   two waves under it
# Its measures are the road sign's own: the plate 1.3 square with its middle 2.2 up, the pole at the origin.
#
# X to the right as you read it, Y up, Z out of its face (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.coast import far_node, seen_as  # noqa: E402
from kit.house import House, Place  # noqa: E402
from kit.wayside import rounded  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

#: The road sign's plate: how big, how high its middle is, and how far out its face.
SIZE, MIDDLE, FACE = 1.3, 2.2, 0.03
BLUE, WHITE = '#2b5fa8', '#f5f1e6'


def wave(v, high=0.035, thick=0.045, half=0.45, bends=4, steps=2):
    """The outline of a wavy band across the sheet at the height `v`."""
    top = []
    for k in range(bends * steps + 1):
        u = -half + 2 * half * k / (bends * steps)
        top.append((u, v + high * math.sin(math.pi * k / steps)))
    return [(u, y - thick) for u, y in top] + [(u, y) for u, y in top[::-1]]


start()
house = House()
face = Place((0, MIDDLE, 0), (1, 0, 0))
h = SIZE / 2 - 0.02
# The white sheet, and the blue one on it that leaves an edge of it showing.
house.plate(face, rounded(-h, -h, h, h, 0.05), FACE - 0.004, FACE + 0.004, WHITE, crease=50)
house.plate(face, rounded(-h + 0.05, -h + 0.05, h - 0.05, h - 0.05, 0.03, steps=1), FACE, FACE + 0.009, BLUE, crease=50)
# The ferry: hull, cabin and funnel in one piece.
ferry = [(-0.45, 0.02), (-0.34, -0.17), (0.34, -0.17), (0.45, 0.02), (0.27, 0.02), (0.27, 0.23), (0.19, 0.23), (0.19, 0.02), (0.14, 0.02), (0.14, 0.18),
         (-0.22, 0.18), (-0.22, 0.02)]
house.plate(face, ferry, FACE + 0.003, FACE + 0.014, WHITE)
for v in (-0.29, -0.42):
    house.plate(face, wave(v), FACE + 0.003, FACE + 0.014, WHITE, crease=50)
body = house.node('body')
bake_shade([body], reach=0.3, darkest=0.8)

# --- From far away: the two sheets square and the ferry on them, each surface in the colour the sign shows there ------
simple = House()
simple.plate(face, [(-h, -h), (h, -h), (h, h), (-h, h)], FACE - 0.004, FACE + 0.004, WHITE)
simple.plate(face, [(-h + 0.05, -h + 0.05), (h - 0.05, -h + 0.05), (h - 0.05, h - 0.05), (-h + 0.05, h - 0.05)], FACE, FACE + 0.009, BLUE)
simple.plate(face, ferry, FACE + 0.003, FACE + 0.014, WHITE)
seen_as([far_node(simple, 'far')], [body], reach=0.3, proud=0.15)

export('prop', __file__)
