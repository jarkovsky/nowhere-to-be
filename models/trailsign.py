# A trail sign by the way: a board on two posts with caps, held to them by iron straps, a weatherboard along its top
# and stones packed round its feet. The lettering on it is painted in the game, on a sheet a little proud of the board.
#
# Its places are those of addSign in src/world/landmarks/signs.js, its middle over the ground at the origin.
#
# Blender -b --factory-startup -P models/trailsign.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import House, Place, toned  # noqa: E402
from kit.wayside import IRON, MOSS, mound, packed, post, rounded  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

BOARD, POST, CAP = '#7a5436', '#6a4b34', '#59402d'
STONES = ['#8f8b80', '#9d978a', '#827e74']
WIDTH, LOW, TOP = 3.6, 1.15, 2.1
start()
house = House()
face = Place((0, 0, 0), (1, 0, 0))
house.plate(face, rounded(-WIDTH / 2, LOW, WIDTH / 2, TOP, 0.05, 1), -0.06, 0.06, BOARD)
# The weatherboard, falling to both sides.
ring = [(-0.12, TOP - 0.004), (0.12, TOP - 0.004), (0.125, TOP + 0.018), (0, TOP + 0.05), (-0.125, TOP + 0.018)]
house.loft([[face(u, v, d) for d, v in ring] for u in (-WIDTH / 2 - 0.005, WIDTH / 2 + 0.005)], CAP)
for side in (-1, 1):
    x = side * (WIDTH / 2 + 0.1)
    post(house, x, 0, -0.8, 2.24, 0.2, toned(POST, 1.0 if side < 0 else 0.93), CAP)
    for v in (LOW + 0.16, TOP - 0.16):
        # An iron strap round it, whose ears are bolted through the edge of the board.
        house.box((x - 0.107, v - 0.0275, -0.107), (x + 0.107, v + 0.0275, 0.107), IRON)
        inner = sorted((x - side * 0.1, x - side * 0.135))
        for d in (-1, 1):
            z = sorted((d * 0.05, d * 0.108))
            house.box((inner[0], v - 0.0275, z[0]), (inner[1], v + 0.0275, z[1]), IRON)
    packed(house, x, 0, 0.17, STONES, 3, salt=side + 3)
mound(house, (-WIDTH / 2 - 0.1, 2.31, 0.0), (0.07, 0.03, 0.08), MOSS, 2, 5, rings=2)
body = house.node('body')
bake_shade([body], reach=0.7, darkest=0.6)
export('prop', __file__)
