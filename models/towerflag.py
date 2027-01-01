# The flag on the fire lookout's roof (models/firetower.py): a red cloth of 1.3 m by 0.8 m with a wave in it, standing
# out from the mast. It is a model of its own because the game turns it in the wind, while the tower is set down whole.
#
# Its frame is the tower's, the flag where it flies, so that the game finds the place from the model: the origin of
# `flag` is on the mast, halfway up the cloth. `far` is the same cloth flat.
#
# Blender -b --factory-startup -P models/towerflag.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House  # noqa: E402
from kit.peaks.far import take_after  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

FLAG = '#c8432f'
MAST = 17.5  # the head of the tower's mast, as in models/firetower.py
LOW, HIGH = MAST - 0.9, MAST - 0.08

start()
house = House()
wave = [(0.03 + 1.3 * k / 6, 0.07 * math.sin(k * 1.15) * k / 6) for k in range(7)]
rings = [[Vector((x, y, z + t)) for y, t in ((LOW, -0.012), (HIGH, -0.012), (HIGH, 0.012), (LOW, 0.012))] for x, z in wave]
house.loft(rings, FLAG, 60)
flag = house.node('flag', origin=(0, MAST - 0.49, 0))
house.box((0.03, LOW, -0.012), (1.33, HIGH, 0.012), FLAG)
far = house.node('far')
bake_shade([flag], floor=False, reach=0.5, darkest=0.8)
bake_shade([far], floor=False, reach=0.5, darkest=0.8)
take_after(far, [flag])
export('prop', __file__)
