# A log to sit on by a fire: a length of trunk laid in notches across two short logs, its bark half gone.
#
# Traced from the bench beside the fire ring of a backpackers' camping area in Nepaug State Forest, Connecticut:
# commons.wikimedia.org/wiki/File:Nepaug_State_Forest_Backpack_Camping_Area_--_--_rock_campfire_ring_and_very_rustic_log_bench.jpg
# Taken from it, with the stones of the ring (a foot and a half) as the measure:
#   the seat        a trunk 2.6 m long and a hand and a half thick, a little bent, thinner at one end; the bark is
#                   on its upper side and gone from its flank, where the wood is pale
#   under it        two logs 0.9 m long and 0.3 m thick lying across, grey with weather, each notched for the trunk
#
#   trunk   the seat; a camp that wants it longer or shorter stretches this along Z
#   back    the log under it towards -Z
#   front   the one towards +Z; with the seat stretched these two are moved, not stretched
#
# Its origin is on the ground under the middle of the seat, which runs along Z: X to the right as one looks along
# it, Y up (see kit/house). The seat's top is 0.47 m up.
#
# Blender -b --factory-startup -P models/logseat.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import House, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

LONG, THICK, UNDER = 2.6, 0.13, 0.15
BARK, BARE, GREY, END = '#6a5746', '#b79a72', '#9b958a', '#c9b48e'
#: Where the two logs lie under the seat, and how high the seat's middle line is over the ground.
RESTS, HIGH = (-0.92, 0.95), 0.34


def round_log(house, points, radii, around, ends, sides=8, turn=0.0, crease=70):
    """A log through `points` (x, y, z), so thick at each, in the colours `around` round it."""
    rings = [[(x + math.cos(turn + 2 * math.pi * k / sides) * r, y + math.sin(turn + 2 * math.pi * k / sides) * r * 0.94, z) for k in range(sides)]
             for (x, y, z), r in zip(points, radii)]
    return house.loft(rings, around, crease, ends=ends)


start()
house = House()
# The seat: bark on top and on the far flank, bare wood on the near flank and underneath.
around = [toned(BARE, 0.96), BARK, toned(BARK, 0.92), toned(BARK, 1.06), BARK, toned(BARE, 0.9), toned(BARE, 1.04), BARE]
round_log(house, [(0.02, HIGH, -LONG / 2), (-0.03, HIGH + 0.01, -0.3), (0.02, HIGH, 0.5), (0.0, HIGH - 0.005, LONG / 2)], [THICK * 1.08, THICK, THICK * 0.96, THICK * 0.9],
          around, toned(END, 0.95))
trunk = house.node('trunk')
# The two it lies on, across.
rests = []
for k, (z, name) in enumerate(zip(RESTS, ('back', 'front'))):
    house = House()
    rings = [[(x, UNDER * 0.93 + math.sin(0.4 + k + 2 * math.pi * i / 8) * UNDER * 0.95, z + math.cos(0.4 + k + 2 * math.pi * i / 8) * UNDER) for i in range(8)]
             for x in (-0.46 + 0.05 * k, 0.44 + 0.04 * k)]
    house.loft(rings, [toned(GREY, 0.94 + 0.03 * (i % 3)) for i in range(8)], 70, ends=toned(GREY, 1.08))
    rests.append(house.node(name))
bake_shade([trunk, *rests], reach=0.5, darkest=0.5)

# From far off: the trunk as a bar on its two blocks.
simple = House()
simple.box((-THICK, HIGH - THICK, -LONG / 2), (THICK, HIGH + THICK, LONG / 2), BARK)
for z in RESTS:
    simple.box((-0.45, 0.0, z - UNDER), (0.45, 2 * UNDER - 0.03, z + UNDER), GREY)
far = simple.node('far')
bake_shade([far], reach=0.5, darkest=0.6)
export('prop', __file__)
