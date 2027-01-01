# A pig sty of a farm of the highlands: a small house of dark hewn logs, five courses high on a few stones, with
# two low plank doors side by side in its long wall, under a steep roof of grey shingles that hangs far out over
# one end; the ends of the roof space are boarded upright.
#
# Traced from the pig sty of the farm from the Hlinsko country in the open-air museum at Veselý Kopec (Chrudim
# District), one photograph on Wikimedia Commons, three-quarter from its overhung end and the side of the doors:
# "Overview of Prasečí chlívek of Usedlost z Hlinecka in Muzeum v přírodě Vysočina in Veselý Kopec, Vysočina,
# Chrudim District.jpg". One photograph: the back and the far end are taken to be as the near ones, without doors.
# Taken from it, with the slatted bin beside it, 0.75 m high, as the measure:
#   - 3.3 m long by 2.5 m over the logs; the log wall 1.4 m, five courses of 0.25 m and half a one
#   - two doors of upright planks in the long wall, 0.6 m wide and a metre high, hung on its face
#   - the roof rises 1.9 m over the walls at 50 degrees, nine courses of shingles; it hangs 0.55 m out over
#     the end one comes to, 0.3 m over the other, 0.3 m over the eaves
#
# The doors are the front, and the end with the deep overhang is on the right: X to the right as one stands before
# it, Y up, Z out of the front (see kit/house). Its footing goes a metre into the ground, for a pen that slopes.
#
# Blender -b --factory-startup -P models/pigsty.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.farmyard import EDGE, SHINGLES, UNDER, boarded_attic, doorway, far_shape, footing, log_walls, plain_doorway, roof_slab, said  # noqa: E402
from kit.house import House, toned  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

LENGTH, DEPTH = 3.3, 2.5
SILL, PITCH, LOG, COURSES = 0.15, 0.25, 0.22, 5
EAVES, SLOPE = 0.3, math.radians(50)
#: How far the roof hangs out over the left end, and over the right.
LEFT, RIGHT = 0.3, 0.55
HALF = DEPTH / 2 + EAVES
RUN = HALF + 0.04
LOGS, SEAM, SAWN = ['#5a4a3c', '#4f4135', '#63523f', '#564639'], '#3b3029', '#8a6f55'
STONE, STONE_TOP = '#8f877a', '#9c9486'
BOARDS = ['#7a5a40', '#6e5038', '#85644a', '#735642']
FRAME, LEAF, IRON = '#3f3229', '#5d4937', '#2e2a27'
FAR_LOGS, FAR_SHINGLES = toned(LOGS[0], 0.7), toned(SHINGLES[0], 0.8)
#: The doors: where each begins along the wall, how wide, and from where to where up it.
DOORS, WIDE, FOOT_OF, HEAD = (-1.25, 0.2), 0.6, SILL + 0.04, SILL + 1.04

start()
house = House()

openings = {'front': [doorway(u, u + WIDE, FOOT_OF, HEAD, FRAME, LEAF, wide=0.07, out=0.07, deep=0.03) for u in DOORS]}
on, TOP = log_walls(house, LENGTH, DEPTH, SILL, PITCH, LOG, COURSES, LOGS, SEAM, SAWN, openings, past=0.11, salt=5)
footing(house, LENGTH, DEPTH, SILL, STONE, STONE_TOP, out=0.05)
# The two ledges and the hinges of each door.
for u in DOORS:
    for v in (FOOT_OF + 0.16, HEAD - 0.27):
        house.box((u + 0.03, v, -0.05), (u + WIDE - 0.03, v + 0.1, 0.012), FRAME, on['front'], soft=True)
        house.box((u - 0.09, v + 0.03, -0.01), (u + 0.18, v + 0.07, 0.085), IRON, on['front'], soft=True)

RIDGE = TOP + RUN * math.tan(SLOPE)
APEX = RIDGE - 0.05
boarded_attic(house, LENGTH + 0.08, HALF, TOP, APEX, BOARDS, UNDER, width=0.17)
body = house.node('body')

roof = house.gable_roof(2 * RUN, LENGTH + 0.08, TOP, RIDGE, SHINGLES, 9, over=0.1, ends=LEFT, front=RIGHT, axis='x', pieces=2, thick=0.05,
                        step=0.035, under=UNDER, edge=EDGE, salt=8)
house.ridge_cap(roof, SHINGLES[1], wide=0.18, thick=0.035)
tiles = house.node('roof')

bake_shade([body, tiles], reach=0.8, darkest=0.55)
darken_low(body, 0.0, 0.6, 0.1)

# Far away the logs are one colour and the shingles another.
DROP = 0.1 * math.tan(SLOPE)
plain = {'front': [plain_doorway(u, u + WIDE, FOOT_OF, HEAD, FRAME, LEAF, wide=0.07) for u in DOORS]}
far = far_shape(LENGTH, DEPTH, SILL, TOP, HALF, APEX, FAR_LOGS, STONE, BOARDS[0], UNDER,
                lambda made: roof_slab(made, -LENGTH / 2 - LEFT, LENGTH / 2 + RIGHT, RUN + 0.1, TOP - DROP, RIDGE + 0.02, FAR_SHINGLES, thick=0.12),
                plain, out=0.05, reach=0.8, low=0.6)
said([body, tiles, far])
export('prop', __file__)
