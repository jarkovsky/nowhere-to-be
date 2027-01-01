# A pylon of the chair lift: a steel mast with the wheels the cable runs over at both ends of its arm.
#
# Traced from those of the chair lift from Ráztoka up to Pustevny in the Beskids (photographs on Wikimedia Commons: two
# pylons from the chairs, from before and from the side): a galvanised tube in two lengths bolted together, thicker
# below; across its top a beam with a platform and rails for the man who greases the wheels, a frame over it that
# leans out at both ends, to lift the cable from; on each end four wheels in a row, and a ladder up the mast.
#
#   pylon   the mast and its head, the cable 9.6 m over the origin, up the line along Z; it goes 1.1 m into the ground
#   foot    the block of concrete it stands on, the origin on the ground, with a cap of snow
#   far.pylon
#
# The cable runs LIFT.cableY over the ground (src/world/alpine.js), a little more at one pylon than at the next: so the
# mast is set down by its head, and what is too long of it is in its foot.
#
# Blender -b --factory-startup -P models/liftpylon.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh  # noqa: E402
from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House  # noqa: E402
from kit.peaks.far import take_after  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

STEEL, PALE, DARK, TYRE = '#a3aab0', '#b3babf', '#787f85', '#303336'
CONCRETE, SNOW = '#a29e94', '#eef3f8'
R = 2.3  # half of LIFT.gauge
DOWN = -10.7
HIGH = Vector((0, 0, 9.6))  # up, in Blender's own axes


def raised(house, name):
    """The node of what was drawn about the cable, lifted to where that runs."""
    bmesh.ops.translate(house.shape, verts=house.shape.verts[:], vec=HIGH)
    return house.node(name)


start()
house = House()
# The foot, in a place of its own beside the pylon.
ASIDE = 5.0
house.box((ASIDE - 0.75, -1.2, -0.75), (ASIDE + 0.75, 0.3, 0.75), CONCRETE, bevel=0.05)
house.loft([[Vector((ASIDE + sx * s, y, sz * s)) for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1))] for s, y in ((0.72, 0.28), (0.74, 0.36), (0.58, 0.47), (0.3, 0.5))], SNOW, 60)
foot = house.node('foot', (ASIDE, 0, 0))

# The mast: two lengths, a flange where they meet.
house.lathe((0, 0, 0), [(0.38, DOWN), (0.36, -5.6), (0.46, -5.59), (0.46, -5.47), (0.29, -5.46), (0.25, -0.62)], STEEL, 8, 50)
# The arm, the platform on it, and the frame for lifting the cable.
house.box((-R + 0.24, -0.66, -0.13), (R - 0.24, -0.42, 0.13), STEEL, soft=True)
house.box((-1.5, -0.42, -0.42), (1.5, -0.37, 0.42), DARK)
for side in (-1, 1):
    for z in (-0.3, 0.3):
        house.pipe([(side * 1.6, -0.5, z), (side * 1.98, 1.02, z * 0.3)], 0.04, PALE, 4, 180)
    house.pipe([(side * 1.72, -0.1, 0.3 * 0.8), (side * 0.9, 1.0, 0)], 0.028, PALE, 3, 180)
house.box((-R - 0.1, 0.98, -0.06), (R + 0.1, 1.1, 0.06), PALE, soft=True)
for z in (-0.4, 0.4):
    house.pipe([(-1.5, 0.5, z), (1.5, 0.5, z)], 0.025, PALE, 3, 180)
    for x in (-1.46, -0.5, 0.5, 1.46):
        house.bar((x, -0.4, z), (x, 0.5, z), (0, 0, 1 if z > 0 else -1), 0.05, 0.03, PALE)
# The wheels: four in a row under the cable, in a beam on their inner side.
for side in (-1, 1):
    x = side * R
    inner = x - side * 0.1
    house.box((min(inner, inner - side * 0.05), -0.3, -1.3), (max(inner, inner - side * 0.05), -0.12, 1.3), DARK)
    house.box((min(inner - side * 0.02, x - side * 0.36), -0.6, -0.16), (max(inner - side * 0.02, x - side * 0.36), -0.16, 0.16), STEEL)
    for z in (-1.1, -0.38, 0.38, 1.1):
        house.pipe([(x - side * 0.11, -0.2, z), (x + side * 0.05, -0.2, z)], 0.175, TYRE, 8, 180)
# The ladder, clear of the mast.
for x in (-0.17, 0.17):
    house.bar((x, -9.4, 0.5), (x, 0.3, 0.5), (0, 0, 1), 0.05, 0.04, PALE)
for k in range(12):
    y = -9.2 + 0.79 * k
    house.bar((-0.18, y, 0.49), (0.18, y, 0.49), (0, 0, 1), 0.04, 0.03, PALE)
for y in (-9.0, -4.9, -0.9):
    house.box((-0.03, y, 0.2), (0.03, y + 0.06, 0.52), DARK, soft=True)
mast = raised(house, 'pylon')

house.lathe((0, 0, 0), [(0.38, DOWN), (0.36, -5.5), (0.29, -5.46), (0.25, -0.62)], STEEL, 6, 180)
house.box((-R + 0.24, -0.66, -0.13), (R - 0.24, -0.42, 0.13), STEEL, soft=True)
house.box((-1.5, -0.44, -0.42), (1.5, -0.37, 0.42), DARK)
house.box((-R - 0.1, 0.98, -0.06), (R + 0.1, 1.1, 0.06), PALE, soft=True)
for side in (-1, 1):
    x = side * R
    for z in (-0.3, 0.3):
        house.pipe([(side * 1.6, -0.5, z), (side * 1.98, 1.02, z * 0.3)], 0.045, PALE, 3, 180)
    house.box((min(x - side * 0.36, x + side * 0.05), -0.36, -1.25), (max(x - side * 0.36, x + side * 0.05), -0.04, 1.25), TYRE, soft=True)
for z in (-0.4, 0.4):
    house.box((-1.5, 0.47, z - 0.02), (1.5, 0.53, z + 0.02), PALE, soft=True)
    house.box((-0.03, -0.4, z * 0.97 - 0.02), (0.03, 0.5, z * 0.97 + 0.02), PALE, soft=True)
house.box((-0.18, -9.4, 0.48), (0.18, 0.3, 0.53), PALE, soft=True)
far = raised(house, 'far.pylon')

bake_shade([foot], reach=0.5, darkest=0.7)
bake_shade([mast], reach=0.6, darkest=0.65)
bake_shade([far], reach=0.6, darkest=0.7)
take_after(far, [mast], finest=3.0)
export('landmark', __file__)
