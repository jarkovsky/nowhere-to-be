# A mountain hare in its winter coat: a brown hare's shape (see hare.py), white all over with a breath of grey along its back, black only
# at the tips of its ears, which are shorter than a brown hare's.
#
# Traced from photographs of one on a boulder in the heather and another under a bush (iNaturalist, under open licences). Larger than
# life, like every animal here. The game draws it running with the same parts.
#
#   Blender -b --factory-startup -P models/snowhare.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.small.hare import WHITE, write

COLOURS = ['#f1f2f3', '#fbfbfb', '#e9ebee', '#28282b', '#dde0e5', '#f6f5f3', '#6a4a2c', '#e6d6cf']

write(__file__, COLOURS, ears=0.8, scut=WHITE)
