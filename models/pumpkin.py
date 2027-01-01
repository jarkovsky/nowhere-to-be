# A pumpkin as it lies in a heap by a farm's stall: round and a little flat, ribbed from stalk to flower end, with
# the dry stalk it was cut by.
#
# Traced from the heap before the stall in commons.wikimedia.org/wiki/File:Kuerbis_kasse_20111011.jpg. Taken from
# it, with the stall's boards as the measure:
#   the fruit       0.38 m across and 0.28 m high, widest a little under its middle, with ten ribs; deep orange,
#                   paler in the grooves, a patch of it still yellow where it lay on the ground
#   the stalk       a hand long, ridged and bent, grey brown
#
# Its origin is the middle of its foot, Y up (see kit/house). A heap is made of it turned and in several sizes.
#
# Blender -b --factory-startup -P models/pumpkin.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import House, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

ACROSS, HIGH, RIBS = 0.38, 0.28, 10
SKIN, STALK = '#d9792b', '#8a7a55'
#: Its outline from the foot up: how far out, as a share of half its width, and how high, as a share of its height.
OUTLINE = [(0.3, 0.0), (0.8, 0.14), (1.0, 0.45), (0.86, 0.78), (0.45, 0.97), (0.12, 0.9)]

start()
house = House()
rings = []
for out, up in OUTLINE:
    ring = []
    for k in range(RIBS * 2):
        # A rib stands out and the groove beside it lies in.
        r = ACROSS / 2 * out * (1.0 if k % 2 else 0.9)
        a = math.pi * k / RIBS
        ring.append((math.sin(a) * r, HIGH * up, math.cos(a) * r))
    rings.append(ring)
# Each rib has a lit and a shaded flank, and the side it lay on is paler.
around = [toned(SKIN, (1.04 if k % 2 else 0.92) * (1.12 if k in (5, 6, 7) else 1.0)) for k in range(RIBS * 2)]
house.loft(rings, around, 75, ends=toned(SKIN, 0.8))
house.pipe([(0.0, HIGH * 0.88, 0.0), (0.012, HIGH + 0.04, 0.004), (0.05, HIGH + 0.085, 0.01)], 0.017, STALK, 5, 80)
pumpkin = house.node('pumpkin')
bake_shade([pumpkin], reach=0.25, darkest=0.55)

# From far off: the same outline with six sides.
simple = House()
simple.lathe((0, 0, 0), [(ACROSS / 2 * out, HIGH * up) for out, up in OUTLINE[:-1]] + [(0.0, HIGH * 0.95)], SKIN, 6, 60)
far = simple.node('far')
bake_shade([far], reach=0.3, darkest=0.6)
export('prop', __file__)
