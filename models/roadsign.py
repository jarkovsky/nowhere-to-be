# A road sign: a square plate with rounded corners and a rim, clamped to a round steel pole that stands in a
# collar of concrete. The picture on it is painted in the game, on a sheet a little proud of the plate.
#
# Its places are those of pictureSign in src/world/landmarks/signs.js, the pole at the origin.
#
# Blender -b --factory-startup -P models/roadsign.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import House, Place, toned  # noqa: E402
from kit.wayside import MOSS, mound, rock, rounded  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

PLATE, STEEL, CLAMP, CONCRETE = '#d9d6cc', '#99a09c', '#7d8481', '#a8a498'
SIZE, MIDDLE = 1.3, 2.2
LOW = MIDDLE - SIZE / 2
start()
house = House()
face = Place((0, 0, 0), (1, 0, 0))
house.plate(face, rounded(-SIZE / 2, LOW, SIZE / 2, MIDDLE + SIZE / 2, 0.055), -0.03, 0.03, PLATE)
# The pole ends under the plate, in a socket with a bracket spread along its bottom edge.
house.lathe((0, 0, 0), [(0.052, -0.5), (0.052, LOW - 0.03)], STEEL, 9)
house.lathe((0, 0, 0), [(0.07, LOW - 0.2), (0.07, LOW - 0.012)], CLAMP, 9)
house.box((-0.34, LOW - 0.045, -0.06), (0.34, LOW - 0.003, 0.06), CLAMP)
for side in (-1, 1):
    house.loft([[face(side * u, v, d) for u, v in ((0.05, LOW - 0.17), (0.3, LOW - 0.04), (0.05, LOW - 0.04))] for d in (-0.012, 0.012)], CLAMP)
    house.lathe((side * 0.24, LOW - 0.065, 0), [(0.02, 0), (0.02, 0.025)], toned(CLAMP, 0.7), 5)
# Two bands round the pole, where the frost has not got at the paint.
house.lathe((0, 0, 0), [(0.056, 0.5), (0.056, 0.62)], toned(STEEL, 0.75), 9)
house.lathe((0, 0, 0), [(0.2, -0.3), (0.19, 0.05), (0.15, 0.1)], CONCRETE, 9)
rock(house, (0.24, 0, 0.1), (0.08, 0.07, 0.09), '#8f8b80', 4, 5)
mound(house, (-0.14, 0.05, 0.08), (0.09, 0.035, 0.08), MOSS, 2, 5, rings=2)
body = house.node('body')
bake_shade([body], reach=0.6, darkest=0.65)
darken_low(body, 0.0, 0.5, 0.15)
export('prop', __file__)
