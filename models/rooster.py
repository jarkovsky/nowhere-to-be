# A rooster: the hen's shape a fifth larger, with a tall comb, long wattles and a tail of dark,
# arching feathers.
#   Blender -b --factory-startup -P models/rooster.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.fowl import COLOURS, chicken, joints

assemble(__file__, COLOURS, lambda coarse: chicken(coarse, cock=True), joints(cock=True), kind='alone',
         shade={'body.coat': dict(reach=0.3)})
