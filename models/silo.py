# The farm's silo: a round one of pale concrete staves drawn together with iron hoops, closer to each other low
# down, where the load presses hardest. A covered ladder runs up its side to a hatch in the dome.
#
# Its places are about its own middle, its ladder at the front (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector

from kit import export, start
from kit.far import far_node, seen_as
from kit.house import House
from kit.works.base import bake_shade, darken_low

RADIUS, TOP = 2.0, 9.0
CONCRETE, HOOP, METAL, CHUTE = '#cfc8b6', '#a39b8a', '#8b9893', '#b9bdb6'
SIDES = 20

start()
house = House()
house.lathe((0, 0, 0), [(RADIUS + 0.16, 0, '#9a968b'), (RADIUS + 0.16, 0.3), (RADIUS + 0.06, 0.38)], CONCRETE, SIDES)

# The staves, and the hoops round them.
profile = [(RADIUS, 0.3, CONCRETE)]
for y in (0.9, 1.8, 2.8, 4.0, 5.4, 6.9, 8.4):
    profile += [(RADIUS, y, HOOP), (RADIUS + 0.045, y + 0.05), (RADIUS, y + 0.1, CONCRETE)]
house.lathe((0, 0, 0), profile + [(RADIUS, TOP)], CONCRETE, SIDES, crease=30)

# The dome, standing out over the staves on a rim, with a rib where every two of its sheets meet.
house.lathe((0, TOP, 0), [(RADIUS + 0.12, -0.08), (RADIUS + 0.12, 0.05), (1.86, 0.66), (1.42, 1.2), (0.78, 1.58), (0.2, 1.72)], METAL, SIDES, crease=50)
house.lathe((0, TOP + 1.68, 0), [(0.24, 0), (0.24, 0.16), (0.32, 0.18), (0, 0.4)], '#7d8a85', 10)
curve = [(RADIUS + 0.1, 0.06), (1.86, 0.66), (1.42, 1.2), (0.78, 1.58)]
for k in range(10):
    a = 2 * math.pi * (k + 0.5) / 10
    away = Vector((math.sin(a), 0, math.cos(a)))
    for (r0, h0), (r1, h1) in zip(curve, curve[1:]):
        middle = Vector((0, 0.6, 0)) + away
        house.bar(away * r0 + Vector((0, TOP + h0, 0)), away * r1 + Vector((0, TOP + h1, 0)), middle, 0.08, 0.05, '#7d8a85')

# The covered ladder, and the hatch it leads to.
ring = [(math.cos(t) * 0.42, math.sin(t) * 0.42) for t in (math.pi * q / 5 for q in range(6))]
back = RADIUS - 0.12
house.loft([[(x, y, back + z) for x, z in ring] for y in (0.75, 3.4)], CHUTE, crease=70)
house.loft([[(x * 1.06, y, back + z * 1.06) for x, z in ring] for y in (3.4, 6.2)], CHUTE, crease=70)
house.loft([[(x, y, back + z) for x, z in ring] for y in (6.2, 9.2)], CHUTE, crease=70)
house.box((-0.42, 9.0, 1.2), (0.42, 9.95, 2.42), CHUTE)
house.box((-0.29, 9.22, 2.4), (0.29, 9.8, 2.44), '#5d655f')
for side in (-1, 1):
    house.loft([[(0, 10.24 + t, z), (side * 0.56, 9.86 + t, z), (side * 0.56, 9.8 + t, z), (0, 10.18 + t, z)] for z, t in ((1.0, 0.0), (2.54, 0.0))], '#7d8a85')

body = house.node('body')
bake_shade([body], reach=1.2, darkest=0.55)
darken_low(body, 0.3, 4.5, 0.1)

# From far off: the tank and its dome of ten sides, the ladder's cover and the hatch.
simple = House()
simple.lathe((0, 0, 0), [(RADIUS + 0.15, 0), (RADIUS + 0.15, 0.34), (RADIUS + 0.02, 0.35, CONCRETE), (RADIUS + 0.02, 2.4), (RADIUS + 0.02, 5.0), (RADIUS + 0.02, TOP - 0.02, METAL),
                         (RADIUS + 0.08, TOP + 0.04), (1.86, TOP + 0.66), (1.42, TOP + 1.2), (0.3, TOP + 1.74), (0.28, TOP + 1.96), (0.0, TOP + 2.02)], '#9a968b', 10, phase=math.pi / 10)
simple.box((-0.4, 0.75, 1.7), (0.4, 9.2, back + 0.38), CHUTE)
simple.loft([[(x, y, z) for x, y in ((-0.44, 9.0), (0.44, 9.0), (0.44, 9.8), (0.56, 9.84), (0, 10.24), (-0.56, 9.84), (-0.44, 9.8))] for z in (1.0, 2.5)],
            [CHUTE, CHUTE, CHUTE, '#7d8a85', '#7d8a85', CHUTE, CHUTE])
simple.box((-0.3, 9.2, 2.3), (0.3, 9.8, 2.53), '#5d655f')
seen_as([far_node(simple, 'far')], [body])
export('prop', __file__)
