# A person's head, and what goes on it: hair worn short, long or in a bun, a beard, and eight kinds
# of headgear, from a straw hat to a firefighter's helmet. One head serves every build: a man's,
# 0.27 m from chin to crown, 0.17 m across and 0.2 m from brow to the back of the skull, which
# is the head of Avard T. Fairbanks' chart of 1936 (Wikimedia Commons, "Drawing of proportions of
# the male and female figure, 1936.jpg": a head 9 in long on a face of 8) made a fifth larger, as
# the figures are six and a half heads tall and not eight. It has a brow, a nose of one small
# plane, two dark eyes and no mouth.
#   Blender -b --factory-startup -P models/headwear.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.people import headwear

headwear(__file__)
