# A mooring line, in two pieces for whoever ties a boat up: as the boats at the wooden quays of Lofoten lie to theirs
# (Wikimedia Commons, kept while it was drawn in .probe/refs/rorbu), a three-strand line of grey-white rope, thicker
# than a thumb, a few turns round a post and a slack length to the boat.
#
#   span     1 m of it from the origin out along the front, slack by an eighth of a metre in the middle: stretched along
#            its length to as far as the boat is (see `moor` in src/world/landmarks/lofoten.js)
#   turns    three turns round a square post 0.146 across (the bollard of models/landingstage.py), the middle one at the
#            origin's height, and the end hanging
#
# X to the right, Y up, Z out of the front (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import House, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

ROPE = '#cfc6ae'
THICK, SLACK, POST = 0.022, 0.125, 0.073

start()
house = House()
house.pipe([(0, -SLACK * 4 * t * (1 - t), t) for t in (0, 0.14, 0.32, 0.5, 0.68, 0.86, 1)], THICK, ROPE, 5, 80)
span = house.node('span')

house = House()
for k, y in enumerate((-0.046, 0.0, 0.046)):
    r = POST + THICK * 0.8
    ring = [(a * r, y + lift, b * r) for a, b, lift in ((-1, -1, 0), (1, -1, 0.01), (1, 1, 0.02), (-1, 1, 0.01), (-1, -1, 0))]
    house.pipe(ring, THICK, toned(ROPE, 0.95 + 0.05 * k), 4, 80)
house.pipe([(-POST - 0.02, -0.03, -POST), (-POST - 0.05, -0.2, -POST - 0.02), (-POST - 0.03, -0.36, -POST + 0.02)], THICK, toned(ROPE, 0.93), 4, 80)
turns = house.node('turns')
bake_shade([turns], reach=0.15, darkest=0.6)

export('prop', __file__)
