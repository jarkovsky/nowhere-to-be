# What stands about the yard of the mountain's mine, a kit of three pieces: the round props stacked beside the shed, sawn
# to length, peeled and pale at their ends, held by stakes; the lamp on a pole over the yard, the pole set in
# concrete, its enamelled shade on a bracket with a strut; and what stops the wagons where the rails end.
#
#   props    a stack along Z, its middle on the ground at the origin; far.props
#   lamp     the pole at the origin, the lamp 1.1 m to -X of it; far.lamp
#   buffer   across the rails at the origin, the wagons coming from -Z; far.buffer
#
# Blender -b --factory-startup -P models/mineyard.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import LAMP, House, chance, toned  # noqa: E402
from kit.pit import nut, prop, timber  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

LOGS, CUT = ['#7d5c3e', '#8f6b47', '#86654a', '#74563c'], '#d2b283'
TIMBER, RED, CONCRETE, IRON, STEEL, SNOW = '#7a5a3c', '#b8483a', '#aca89d', '#3a4042', '#6b7174', '#eef3f8'

start()
# --- The props ------------------------------------------------------------------------------------------------------------------------------------
house = House()
for z in (-0.85, 0.85):
    prop(house, (-0.72, 0.05, z), (0.72, 0.05, z), 0.06, LOGS[3], sides=6, thin=1)
for row in range(3):
    count = 6 - row
    for i in range(count):
        x = (i - (count - 1) / 2) * 0.222
        y = 0.21 + row * 0.19
        slip = 0.16 * (chance(i, row, 2) - 0.5)
        turn = 1 if chance(i, row, 5) > 0.5 else -1
        prop(house, (x, y, slip - 1.3 * turn), (x, y, slip + 1.3 * turn), 0.11, LOGS[int(chance(i, row) * 4)], CUT, 7, thin=0.86)
for z in (-0.85, 0.85):
    for side in (-1, 1):
        timber(house, (side * 0.73, -0.15, z), (side * 0.77, 0.86, z), 0.08, 0.08, TIMBER, up=(0, 0, 1), salt=z + side)
# A little snow along the top.
house.loft([[Vector((x, 0.66 + h, z)) for x, h in ((-0.3, 0.0), (0.28, 0.0), (0.22, a), (0.02, a + 0.02), (-0.24, a * 0.8))] for z, a in ((-0.9, 0.03), (-0.5, 0.1), (0.1, 0.12), (0.7, 0.05))], SNOW, 60)
props = house.node('props')

# --- The lamp ---------------------------------------------------------------------------------------------------------------------------------------
house = House()
house.box((-0.24, -0.3, -0.24), (0.24, 0.32, 0.24), CONCRETE, bevel=0.05)
prop(house, (0, 0.2, 0), (0, 4.55, 0), 0.115, TIMBER, sides=8, thin=0.8, steps=3, salt=4)
house.lathe((0, 4.55, 0), [(0.105, -0.02), (0.11, 0.02), (0.0, 0.07)], STEEL, 8)
house.pipe([(0.12, 4.35, 0), (-0.9, 4.5, 0), (-1.07, 4.48, 0), (-1.1, 4.36, 0)], 0.032, IRON, 6)
house.pipe([(-0.08, 3.72, 0), (-0.62, 4.43, 0)], 0.02, IRON, 5)
for y in (4.33, 3.72):
    house.box((-0.13, y - 0.04, -0.13), (0.13, y + 0.04, 0.13), IRON)
house.lathe((-1.1, 4.1, 0), [(0.33, 0.0, '#e9e6da'), (0.36, 0.0, '#39534a'), (0.35, 0.05), (0.19, 0.16), (0.08, 0.22), (0.07, 0.3), (0.0, 0.31)], '#39534a', 12)
house.lathe((-1.1, 4.1, 0), [(0.0, -0.13), (0.09, -0.1), (0.12, -0.01), (0.12, 0.03), (0.0, 0.03)], LAMP, 8)
house.box((-0.07, 1.3, 0.09), (0.07, 1.62, 0.2), STEEL, bevel=0.015)
house.pipe([(0, 1.6, 0.13), (0, 4.28, 0.11)], 0.014, IRON, 4, 180)
lamp = house.node('lamp')

# --- The buffer --------------------------------------------------------------------------------------------------------------------------------------
house = House()
for side in (-1, 1):
    timber(house, (side * 0.44, -0.3, 0.16), (side * 0.44, 0.96, 0.16), 0.2, 0.2, TIMBER, up=(0, 0, 1), salt=side, steps=2)
    timber(house, (side * 0.44, -0.12, 0.98), (side * 0.44, 0.72, 0.24), 0.15, 0.15, TIMBER, up=(0, 1, 0), salt=side + 4)
    house.box((side * 0.31 - 0.1, 0.5, -0.17), (side * 0.31 + 0.1, 0.72, -0.13), IRON)
    nut(house, (side * 0.44, 0.61, -0.13), (0, 0, -1), 0.035, STEEL)
timber(house, (-0.68, 0.61, 0), (0.68, 0.61, 0), 0.26, 0.3, RED, salt=8, steps=3)
timber(house, (-0.6, 0.03, 0.96), (0.6, 0.03, 0.96), 0.18, 0.14, TIMBER, salt=10)
house.loft([[Vector((x, 0.755 + h, z)) for z, h in ((-0.12, 0.0), (0.05, 0.0), (0.03, a), (-0.08, a))] for x, a in ((-0.62, 0.03), (-0.2, 0.07), (0.3, 0.06), (0.63, 0.02))], SNOW, 60)
buffer = house.node('buffer')
for node in (props, lamp, buffer):
    bake_shade([node], reach=0.5, darkest=0.5)

# --- From far off -------------------------------------------------------------------------------------------------------------------------------------
plain = House()
plain.loft([[Vector((x, y, z)) for x, y in ((-0.68, 0.0), (0.68, 0.0), (0.68, 0.28), (0.44, 0.69), (-0.44, 0.69), (-0.68, 0.28))] for z in (-1.33, 1.33)], LOGS[1], ends=CUT)
plain.box((-0.26, 0.5, -0.9), (0.26, 0.76, 0.7), SNOW)
for z in (-0.85, 0.85):
    for side in (-1, 1):
        plain.box((side * 0.75 - 0.04, -0.15, z - 0.04), (side * 0.75 + 0.04, 0.86, z + 0.04), TIMBER)
far_props = far_node(plain, 'far.props')
plain = House()
plain.box((-0.24, -0.3, -0.24), (0.24, 0.3, 0.24), CONCRETE)
plain.pipe([(0, 0.2, 0), (0, 4.58, 0)], 0.115, TIMBER, 4)
plain.pipe([(0.1, 4.36, 0), (-1.1, 4.5, 0)], 0.045, IRON, 3)
plain.lathe((-1.1, 4.1, 0), [(0.35, 0.0), (0.1, 0.24), (0.0, 0.3)], '#39534a', 6)
far_lamp = far_node(plain, 'far.lamp')
plain = House()
for side in (-1, 1):
    plain.box((side * 0.44 - 0.1, -0.3, 0.06), (side * 0.44 + 0.1, 0.96, 0.26), TIMBER)
    plain.beam((side * 0.44, -0.12, 0.98), (side * 0.44, 0.72, 0.24), 0.15, 0.15, TIMBER, soft=False)
plain.box((-0.68, 0.46, -0.13), (0.68, 0.79, 0.13), RED, top=SNOW)
plain.box((-0.6, -0.04, 0.87), (0.6, 0.1, 1.05), TIMBER)
far_buffer = far_node(plain, 'far.buffer')
for far, near in ((far_props, props), (far_lamp, lamp), (far_buffer, buffer)):
    seen_as([far], [near])
export('landmark', __file__)
