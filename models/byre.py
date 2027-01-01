# The byre of a small farm of the foothills: a low house of hewn logs, whitewashed, on a footing of field stone,
# under a steep roof of grey shingles whose ends are boarded upright. Its doorways have frames of dark plank; the
# beams of its ceiling come out under the eaves and carry the roof's feet.
#
# Traced from the byre in the open-air museum at Krňovice (Hradec Králové District), four photographs of May 2011
# on Wikimedia Commons, one from each corner: "Krňovice-skanzen2011w.jpg", "…2011x.jpg", "…2011y.jpg" and
# "…2011z.jpg". Taken from them, with a doorway's 1.85 m as the measure:
#   - 6.2 m long by 4.2 m over the logs; eight courses of 0.28 m, every one whitewashed and the seams showing
#     through, on a footing of stone a foot out of the ground
#   - one long side has two doorways 0.85 m wide in its left half, the other one; no window anywhere
#   - the roof space is boarded upright, wider than the walls by the beam ends that carry it, and rises 2.75 m:
#     48 degrees; a small diamond is cut in each end of it to let the air through
#   - five beam ends under each eave; the roof hangs out half a metre over each end, eleven courses of shingles
#
# The side with two doorways is the front: X to the right as one stands before it, Y up, Z out of the front (see
# kit/house). Its footing goes a metre into the ground, for a yard that slopes.
#
# Blender -b --factory-startup -P models/byre.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.farmyard import (DARKNESS, EDGE, SHINGLES, UNDER, boarded_attic, doorway, far_shape, footing, log_walls, plain_doorway, roof_slab,  # noqa: E402
                          said)
from kit.house import toned  # noqa: E402
from kit.house import House  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

LENGTH, DEPTH = 6.2, 4.2
SILL, PITCH, LOG, COURSES = 0.3, 0.28, 0.25, 8
#: The beam ends carry the roof this far out past the logs; the roof hangs out over the ends by GABLE.
BEAMS, GABLE, SLOPE = 0.32, 0.5, math.radians(48)
HALF = DEPTH / 2 + BEAMS
RUN = HALF + 0.04
#: Whitewash, a step apart from log to log, and the seam between two.
LIME, SEAM = ['#f1ede2', '#e8e3d5', '#f5f2e9', '#ece7da'], '#cfc8b8'
STONE, STONE_TOP = '#a89a86', '#b5a894'
BOARDS = ['#8a6e52', '#7d654c', '#94775a', '#74634f']
FRAME, LEAF, BEAM = '#4b3a2d', '#6a5541', '#6b5643'
#: From far away: the wall, the boards and the shingles each in one colour.
FAR_LIME, FAR_BOARDS, FAR_SHINGLES = toned(LIME[1], 0.93), BOARDS[0], toned(SHINGLES[0], 0.8)
#: A doorway: how wide, and from where to where up the wall.
WIDE, FOOT_OF, HEAD = 0.85, SILL + 0.02, SILL + 1.87

start()
house = House()

# --- The walls, with their doorways ----------------------------------------------------------------------------
openings = {
    'front': [doorway(-2.5, -2.5 + WIDE, FOOT_OF, HEAD, FRAME, DARKNESS), doorway(-0.95, -0.95 + WIDE, FOOT_OF, HEAD, FRAME, LEAF)],
    'back': [doorway(0.4, 0.4 + WIDE, FOOT_OF, HEAD, FRAME, LEAF)],
}
# The logs are cut flush at the corners, dovetailed, and the lime hides their ends.
on, TOP = log_walls(house, LENGTH, DEPTH, SILL, PITCH, LOG, COURSES, LIME, SEAM, None, openings, past=-0.012, salt=2)
footing(house, LENGTH, DEPTH, SILL, STONE, STONE_TOP)
# The ledges of the two doors that are shut.
for name, u in (('front', -0.95), ('back', 0.4)):
    for v in (FOOT_OF + 0.28, HEAD - 0.4):
        house.box((u + 0.04, v, -0.13), (u + WIDE - 0.04, v + 0.13, -0.065), FRAME, on[name], soft=True)

# --- The roof space and the beams that carry it ------------------------------------------------------------------
RIDGE = TOP + RUN * math.tan(SLOPE)
APEX = RIDGE - 0.05
ends = boarded_attic(house, LENGTH + 0.08, HALF, TOP, APEX, BOARDS, UNDER, width=0.22)
for place in ends.values():
    house.plate(place, [(0, TOP + 1.42), (0.085, TOP + 1.55), (0, TOP + 1.68), (-0.085, TOP + 1.55)], -0.02, 0.04, DARKNESS)
for side in (-1, 1):
    z0, z1 = sorted((side * (DEPTH / 2 - 0.12), side * (HALF - 0.03)))
    for k in range(5):
        x = (k - 2) * (LENGTH - 0.5) / 4
        house.box((x - 0.085, TOP - 0.19, z0), (x + 0.085, TOP + 0.03, z1), BEAM, soft=True)
body = house.node('body')

roof = house.gable_roof(2 * RUN, LENGTH + 0.08, TOP, RIDGE, SHINGLES, 11, over=0.14, ends=GABLE, axis='x', pieces=3, thick=0.06, step=0.04,
                        under=UNDER, edge=EDGE, salt=3)
house.ridge_cap(roof, SHINGLES[1], wide=0.22, thick=0.04)
tiles = house.node('roof')

bake_shade([body, tiles], reach=1.0, darkest=0.55)
darken_low(body, 0.0, 1.0, 0.1)

# Far away the whitewash is one colour, as dark as the seams and the logs' own shade make it, and the shingles another.
DROP = 0.14 * math.tan(SLOPE)
plain = {
    'front': [plain_doorway(-2.5, -2.5 + WIDE, FOOT_OF, HEAD, FRAME, DARKNESS), plain_doorway(-0.95, -0.95 + WIDE, FOOT_OF, HEAD, FRAME, LEAF)],
    'back': [plain_doorway(0.4, 0.4 + WIDE, FOOT_OF, HEAD, FRAME, LEAF)],
}
far = far_shape(LENGTH, DEPTH, SILL, TOP, HALF, APEX, FAR_LIME, STONE, FAR_BOARDS, UNDER,
                lambda made: roof_slab(made, -LENGTH / 2 - GABLE, LENGTH / 2 + GABLE, RUN + 0.14, TOP - DROP, RIDGE + 0.02, FAR_SHINGLES),
                plain)
said([body, tiles, far])
export('prop', __file__)
