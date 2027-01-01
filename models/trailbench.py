# The bench of a resting place on a trail in the Czech hills: a thick slab sawn from a trunk, its edges left as they
# grew, laid on two short logs that lie across under it. Grey from the weather, the sawn ends paler. Traced from one
# above Nový Hrozenkov in the Beskydy: 2.1 m long, 38 cm wide, the seat 44 cm up.
#
# Two nodes, the seat along X about the middle of the bench: `bench`, whose logs go a little into the ground, and `far`.
#
# Blender -b --factory-startup -P models/trailbench.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

SLAB, BARK, SAWN = '#8d877a', '#6f6457', '#b3a58a'
LONG, WIDE, THICK, SEAT = 2.1, 0.38, 0.09, 0.44


def slab(house, stations, tone):
    """The seat: a section at each station along it, flat on top, its edges bulging and wandering as the trunk did."""
    rings = []
    for k, x in enumerate(stations):
        near, back = (WIDE / 2 + 0.025 * (chance(k, side) - 0.5) for side in (1, 2))
        top, low = SEAT - 0.006 * chance(k, 3), SEAT - THICK
        rings.append([Vector(at) for at in (
            (x, top, near - 0.02), (x, top - THICK * 0.45, near + 0.012), (x, low, near - 0.035),
            (x, low, -back + 0.035), (x, top - THICK * 0.45, -back - 0.012), (x, top, -back + 0.02))])
    house.loft(rings, [tone, toned(tone, 0.86), toned(tone, 0.7), toned(tone, 0.86), tone, toned(tone, 1.06)], 40, ends=SAWN)


def log(house, x, radius, long, tone, salt):
    """A short log lying across under the seat, a little of it in the ground."""
    rings = []
    for z in (-long / 2, long / 2):
        rings.append([Vector((x + radius * (0.94 + 0.12 * chance(i, salt)) * math.cos(math.tau * i / 8), SEAT - THICK + 0.012 - radius + radius * math.sin(math.tau * i / 8), z))
                      for i in range(8)])
    house.loft(rings, tone, 50, ends=SAWN)


start()
house = House()
slab(house, [-LONG / 2, -0.62, -0.1, 0.55, LONG / 2], SLAB)
log(house, -0.68, 0.19, 0.52, BARK, 1)
log(house, 0.7, 0.2, 0.5, toned(BARK, 0.92), 2)
body = house.node('bench')
house.box((-LONG / 2, SEAT - THICK, -WIDE / 2), (LONG / 2, SEAT, WIDE / 2), SLAB)
for x in (-0.68, 0.7):
    house.box((x - 0.17, -0.03, -0.25), (x + 0.17, SEAT - THICK - 0.003, 0.25), BARK)
far = house.node('far')
bake_shade([body], reach=0.5, darkest=0.55)
bake_shade([far], reach=0.5, darkest=0.55)
export('prop', __file__)
