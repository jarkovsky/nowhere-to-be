# A low camping chair: a sling of canvas hung from the ends of four poles that cross under it, with a hem of
# webbing round it and a pocket at the side. The game draws it in as a bundle when it is put away.
#
# Blender -b --factory-startup -P models/campchair.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))


from kit import export, start  # noqa: E402
from kit.house import House  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

CANVAS, SHADED, HEM, POLE, HUB = '#c9793f', '#b56a36', '#3f3a36', '#8f9a9c', '#2f2f30'
# The sling from its front edge back and up: how far forward, how high, how wide, and how far its middle hangs.
RIBS = [(0.36, 0.44, 0.30, 0.03), (0.22, 0.36, 0.30, 0.07), (0.05, 0.31, 0.29, 0.09), (-0.1, 0.34, 0.29, 0.09),
        (-0.2, 0.5, 0.285, 0.08), (-0.29, 0.72, 0.275, 0.06), (-0.36, 0.93, 0.26, 0.03)]
ACROSS = 6

start()
house = House()


def sling(u, rib):
    z, y, half, sag = rib
    hang = sag * (1 - (2 * u - 1) ** 2)
    # The seat sags down, the back sags backwards.
    lean = min(1, max(0, (y - 0.3) / 0.35)) if z < 0 else 0
    return (half * (2 * u - 1), y - hang * (1 - lean), z - hang * lean)


top = [[sling(k / ACROSS, rib) for k in range(ACROSS + 1)] for rib in RIBS]
faces = []
for low, thick in ((0, 0.0), (1, 0.014)):
    for i in range(len(RIBS) - 1):
        for k in range(ACROSS):
            ring = [(x, y - thick, z - thick * 0.6) for x, y, z in (top[i][k], top[i][k + 1], top[i + 1][k + 1], top[i + 1][k])]
            tone = SHADED if low else CANVAS
            faces += [([ring[0], ring[1], ring[2]], tone), ([ring[0], ring[2], ring[3]], tone)]


def under(p):
    return (p[0], p[1] - 0.014, p[2] - 0.0084)


rim = [top[0][k] for k in range(ACROSS + 1)] + [row[-1] for row in top[1:]] + top[-1][-2::-1] + [row[0] for row in top[-2:0:-1]]
for a, b in zip(rim, rim[1:] + rim[:1]):
    faces.append(([a, b, under(b), under(a)], HEM))
house.solid(faces, 60)
for side in (-1, 1):
    house.pipe([row[0 if side < 0 else -1] for row in top], 0.014, HEM, 5)
# Four poles: from the hubs near the ground up to the corners, and the feet out from the hubs.
for side in (-1, 1):
    front, back = (side * 0.27, 0.12, 0.12), (side * 0.27, 0.12, -0.14)
    house.pipe([front, back], 0.012, POLE, 6)
    house.pipe([front, (side * 0.30, 0.44, 0.37)], 0.012, POLE, 6)
    house.pipe([back, (side * 0.262, 0.94, -0.37)], 0.012, POLE, 6)
    house.pipe([front, (side * 0.33, 0.0, 0.27)], 0.012, POLE, 6)
    house.pipe([back, (side * 0.33, 0.0, -0.36)], 0.012, POLE, 6)
    for at in (front, back):
        house.lathe((at[0], at[1] - 0.022, at[2]), [(0.026, 0), (0.026, 0.044)], HUB, 8)
house.pipe([(-0.27, 0.12, -0.01), (0.27, 0.12, -0.01)], 0.012, POLE, 6)
chair = house.node('chair')
bake_shade([chair], reach=0.5, darkest=0.55)
export('prop', __file__)
