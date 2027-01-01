# The little battery locomotive that draws the wagons through the mountain's mine.
#
# Traced from one kept with its train at a copper mine in Arizona (commons.wikimedia.org/wiki/File:Mining_Train.jpg), its rails
# as the measure: a low cast frame in yellow, worn at its edges, with a drawbar through its end and a wooden
# fender across it; behind that the driver's place, with a brake wheel, a tank and the controller, under a hoop of bent
# pipe; and before the driver the battery in an orange box as high as the frame is long, its lid of two sheets sloping to
# either side. Its lamp is the round one on the end of another in the same trade (WR8_Locomotive_entering_Lea_Bailey_gold_mine.jpg).
#
#   loco        on the rails' tops at y 0, its middle over the origin, the battery's end to +Z
#   loco.glow   the glass of its lamp
#
# Blender -b --factory-startup -P models/pitloco.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, toned  # noqa: E402
from kit.pit import nut, wheel  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

YELLOW, WORN, ORANGE, LID = '#dba53a', '#b98a35', '#d2502a', '#a8422a'
IRON, STEEL, BLACK, WOOD, PIPE = '#4a423c', '#7c7f80', '#27292b', '#8a6a48', '#b5622f'

start()
house, glow = House(), House()


def side_on(profile, x0, x1, tone, ends=None):
    house.loft([[Vector((x, y, z)) for z, y in profile] for x in (x0, x1)], tone, None, ends)


# The frame: two cheeks with the axle boxes in them, joined by the cast ends, which are cut off below at a slant.
for side in (-1, 1):
    a, b = sorted((side * 0.4, side * 0.47))
    side_on([(-0.92, 0.2), (-0.92, 0.56), (0.92, 0.56), (0.92, 0.2), (0.74, 0.12), (0.2, 0.12), (0.12, 0.24), (-0.12, 0.24), (-0.2, 0.12), (-0.74, 0.12)], a, b, YELLOW)
    for z in (-0.46, 0.46):
        house.box((min(side * 0.46, side * 0.53), 0.12, z - 0.12), (max(side * 0.46, side * 0.53), 0.34, z + 0.12), WORN, bevel=0.02)
        nut(house, (side * 0.53, 0.21, z), (side, 0, 0), 0.05, IRON)
        wheel(house, (side * 0.3, 0.2, z), 0.2, 0.09, STEEL, IRON, 12, out=side)
        house.pipe([(0, 0.2, z), (side * 0.27, 0.2, z)], 0.035, IRON, 6)
for end in (-1, 1):
    side_on([(end * 0.9, 0.14), (end * 1.0, 0.24), (end * 1.0, 0.6), (end * 0.9, 0.6)], -0.5, 0.5, YELLOW)
    house.box((-0.12, 0.3, min(end * 0.99, end * 1.015)), (0.12, 0.42, max(end * 0.99, end * 1.015)), BLACK)
    house.box((-0.045, 0.32, min(end * 0.88, end * 1.17)), (0.045, 0.37, max(end * 0.88, end * 1.17)), IRON)
    for x in (-0.38, 0.38):
        for y in (0.3, 0.5):
            nut(house, (x, y, end * 1.0), (0, 0, end), 0.025, IRON)
# The floor, and behind it the driver's: a fender of wood bound in iron, the hoop over it.
house.box((-0.44, 0.52, -0.9), (0.44, 0.58, 0.9), WORN)
side_on([(-1.09, 0.6), (-1.09, 0.68), (-0.82, 0.68), (-0.82, 0.6)], -0.53, 0.53, WOOD, ends=IRON)
house.box((-0.53, 0.605, -1.11), (0.53, 0.675, -1.085), IRON)
hoop = [(0.44, 0.66), (0.44, 1.2)] + [(0.44 * math.cos(math.pi * k / 6), 1.2 + 0.36 * math.sin(math.pi * k / 6)) for k in range(1, 6)] + [(-0.44, 1.2), (-0.44, 0.66)]
house.pipe([(x, y, -0.98) for x, y in hoop], 0.028, PIPE, 6, 180)
house.pipe([(-0.43, 1.13, -0.98), (0.43, 1.13, -0.98)], 0.024, PIPE, 6)
# The seat, the brake's wheel on its pillar, the tank of sand with its filler, the controller with its handle.
house.box((-0.42, 0.58, -0.8), (-0.02, 0.8, -0.5), IRON)
house.box((-0.43, 0.8, -0.82), (0.0, 0.87, -0.48), BLACK, bevel=0.02)
house.box((0.18, 0.58, -0.52), (0.42, 1.02, -0.28), toned(ORANGE, 1.15), bevel=0.03)
house.lathe((0.3, 1.0, -0.4), [(0.04, 0.0), (0.04, 0.07), (0.055, 0.07), (0.055, 0.1), (0.0, 0.11)], STEEL, 8)
house.pipe([(0.06, 0.58, -0.36), (0.06, 0.98, -0.4)], 0.02, STEEL, 5)
ring = [(0.06 + 0.13 * math.cos(2 * math.pi * k / 10), 0.99 + 0.02 * math.sin(2 * math.pi * k / 10), -0.41 + 0.13 * math.sin(2 * math.pi * k / 10)) for k in range(11)]
house.pipe(ring, 0.014, STEEL, 4, 180)
for k in range(2):
    a = math.pi * k / 2
    house.beam((0.06 - 0.125 * math.cos(a), 0.985 + 0.004 * a, -0.41 - 0.125 * math.sin(a)), (0.06 + 0.125 * math.cos(a), 0.985 + 0.004 * a, -0.41 + 0.125 * math.sin(a)), 0.025, 0.012, STEEL, soft=False)
house.box((-0.34, 0.78, -0.34), (-0.1, 1.06, -0.2), BLACK, bevel=0.03)
house.pipe([(-0.22, 1.05, -0.27), (-0.22, 1.1, -0.27), (-0.14, 1.12, -0.36)], 0.014, STEEL, 4)
# The battery's box: straps down its sides, a row of air holes under the lid, lifting eyes at its corners.
house.box((-0.45, 0.58, -0.2), (0.45, 1.16, 0.88), ORANGE)
for side in (-1, 1):
    for z in (-0.02, 0.34, 0.7):
        house.box((min(side * 0.44, side * 0.47), 0.58, z - 0.03), (max(side * 0.44, side * 0.47), 1.16, z + 0.03), LID)
    for z in (0.08, 0.16, 0.24, 0.44, 0.52, 0.6):
        house.loft([[Vector((side * 0.447 + side * d, 1.05 + 0.025 * math.cos(math.pi * k / 3), z + 0.025 * math.sin(math.pi * k / 3))) for k in range(6)] for d in (0, 0.008)], BLACK)
    nut(house, (side * 0.4, 1.17, 0.8), (0, 1, 0), 0.03, STEEL)
    nut(house, (side * 0.4, 1.17, -0.12), (0, 1, 0), 0.03, STEEL)
house.loft([[Vector((x, y, z)) for x, y in ((-0.5, 1.15), (0.5, 1.15), (0.5, 1.18), (0.03, 1.27), (-0.03, 1.27), (-0.5, 1.18))] for z in (-0.24, 0.93)], LID)
house.box((-0.05, 1.25, 0.1), (0.05, 1.31, 0.5), IRON, bevel=0.015)
house.pipe([(-0.22, 1.02, -0.27), (-0.3, 1.2, -0.26), (-0.28, 1.26, -0.1), (-0.2, 1.23, 0.02)], 0.022, BLACK, 5, 180)
# The lamp, in its ring on the battery's end.
at = lambda r, z: [Vector((-0.2 + r * math.cos(2 * math.pi * k / 12), 0.94 + r * math.sin(2 * math.pi * k / 12), z)) for k in range(12)]
house.loft([at(0.13, 0.87), at(0.13, 0.96), at(0.11, 0.98), at(0.105, 0.95)], BLACK)
glow.loft([at(0.1, 0.94), at(0.1, 0.965), at(0.05, 0.98)], '#ffffff')

loco = house.node('loco')
glow.node('loco.glow')
bake_shade([loco], reach=0.4, darkest=0.5)
export('prop', __file__)
