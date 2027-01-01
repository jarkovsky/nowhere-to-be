# A kick sledge as people of the north go to the shop on, stood by the door in winter: two long runners of spring steel, on
# them a seat on uprights, and a bar to hold at its back. Traced from those that stand before the houses in the photographs of
# the Lofoten villages (see models/nordlandshus.py); its measures are those every one of them has: 1.7 m of runner, 0.4
# between the two, the bar at the height of a hand.
#
# Its back is to -Z, where the wall is, its runners run out to +Z. X to the right, Y up (see kit/house).
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

WOOD, STEEL = '#8a6a49', '#3a3632'

start()
house = House()
for side in (-1, 1):
    house.beam((side * 0.2, 0.02, 0.0), (side * 0.2, 0.05, 1.7), 0.03, 0.03, STEEL)
    # The uprights stand inside the runners, no face of one in the plane of another's.
    house.beam((side * 0.15, 0.03, 0.3), (side * 0.15, 0.92, 0.17), 0.035, 0.04, WOOD, up=(1, 0, 0))
    house.beam((side * 0.11, 0.03, 0.55), (side * 0.11, 0.42, 0.51), 0.03, 0.03, WOOD, up=(1, 0, 0))
house.box((-0.22, 0.4, 0.22), (0.22, 0.435, 0.53), WOOD, soft=True)
house.beam((-0.25, 0.9, 0.17), (0.25, 0.9, 0.17), 0.035, 0.035, WOOD)
# Its feet: a cross bar under the uprights, which the runners are fixed to.
house.beam((-0.21, 0.045, 0.31), (0.21, 0.045, 0.31), 0.04, 0.025, STEEL)
sledge = house.node('sledge')
bake_shade([sledge], reach=0.4, darkest=0.6)

simple = House()
for side in (-1, 1):
    simple.beam((side * 0.2, 0.02, 0.0), (side * 0.2, 0.05, 1.7), 0.035, 0.035, STEEL)
    simple.beam((side * 0.15, 0.03, 0.3), (side * 0.15, 0.92, 0.17), 0.04, 0.04, WOOD, up=(1, 0, 0))
simple.box((-0.22, 0.4, 0.22), (0.22, 0.44, 0.53), WOOD)
seen_as([far_node(simple, 'far')], [sledge], reach=0.3, proud=0.05)

export('prop', __file__)
