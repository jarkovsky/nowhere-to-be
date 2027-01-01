# The signpost in the mountains: a tall squared post under a hat of snow, stones and a drift round its foot; and one
# of its arms, a framed board with a pointed end, held to the post by an iron strap.
#
# Two nodes, about the post: `post`, and `arm`, whose middle is at the origin, pointing out of the front. The game sets an
# arm on the post for each way and lays its picture on both sides (see src/world/landmarks/wayside.js).
# `far.post` and `far.arm` are the two from far away.
#
# Blender -b --factory-startup -P models/peakpost.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, Place, toned  # noqa: E402
from kit.wayside import IRON, SNOW, mound, post, rock, squared  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

POST, BOARD, HAT = '#7a5a3a', '#d9c397', '#4e3829'
TOP = 5.05
start()
house = House()
post(house, 0, 0, -0.5, TOP + 0.02, 0.18, POST, HAT, lid=0.06)
mound(house, (0, TOP + 0.075, 0), (0.17, 0.13, 0.17), SNOW, 4, 8)
for k, (x, z, a, b, c) in enumerate(((0.24, 0.1, 0.17, 0.17, 0.15), (-0.2, 0.17, 0.16, 0.13, 0.14), (-0.13, -0.24, 0.18, 0.2, 0.15), (0.16, -0.22, 0.13, 0.12, 0.14))):
    rock(house, (x, 0.02, z), (a, b, c), ['#8e8980', '#9b958a', '#7f7a72', '#8e8980'][k], k + 2)
mound(house, (0.22, 0.0, -0.2), (0.7, 0.26, 0.55), SNOW, 6, 10)
body = house.node('post')
side = Place((0, 0, 0), (0, 0, 1))
house.box((0.24, -0.45, -0.035), (1.68, 0.45, 0.035), BOARD, side)
house.plate(side, [(0.09, -0.47), (0.27, -0.47), (0.27, 0.47), (0.09, 0.47)], -0.045, 0.045, POST)
house.plate(side, [(1.66, -0.47), (1.78, -0.47), (2.13, 0.0), (1.78, 0.47), (1.66, 0.47)], -0.045, 0.045, POST)
for v in (-1, 1):
    a, b = sorted((v * 0.43, v * 0.47))
    house.box((0.26, a, -0.045), (1.67, b, 0.045), toned(POST, 1.0 if v > 0 else 0.92), side)
    house.loft([squared(0, v * 0.3 - 0.03, 0, 0.196, 0.196, 0.024), squared(0, v * 0.3 + 0.03, 0, 0.196, 0.196, 0.024)], IRON)
    house.box((0.09, v * 0.3 - 0.03, -0.055), (0.24, v * 0.3 + 0.03, 0.055), IRON, side)
# Snow lying along its top.
ring = [(-0.06, 0.465), (0.06, 0.465), (0.062, 0.5), (0.0, 0.535), (-0.062, 0.5)]
house.loft([[side(u, v, d) for d, v in (ring if 0 < k < 3 else [(d * 0.6, 0.465 + (v - 0.465) * 0.3) for d, v in ring])] for k, u in enumerate((0.12, 0.2, 1.68, 1.79))], SNOW, 75)
arm = house.node('arm')
bake_shade([body], reach=0.6, darkest=0.6)
bake_shade([arm], floor=False, reach=0.3, darkest=0.75)

# --- From far away (see "The far shape of a building" in the readme): the post, its drift of snow, and the arm as one board.
plain = House()
plain.box((-0.18, -0.5, -0.18), (0.18, TOP + 0.16, 0.18), POST)
plain.lathe((0.15, 0, -0.14), [(0.66, -0.06), (0.3, 0.24)], SNOW, 6)
seen_as([far_node(plain, 'far.post')], [body])
plain.plate(side, [(0.1, -0.46), (1.78, -0.46), (2.13, 0), (1.78, 0.46), (1.68, 0.5), (0.18, 0.5), (0.1, 0.46)], -0.035, 0.035, BOARD)
seen_as([far_node(plain, 'far.arm')], [arm])
export('prop', __file__)
