# A brown hare sitting up in a field: long straight fore legs, a back that slopes to a round haunch, a long hind foot flat on the ground, a deep face
# with a great amber eye, and ears longer than its head, black at their tips.
#
# Traced from photographs of hares on a field track and on a shingle bank, from the side (iNaturalist, under open licences): of its height
# to the tips of its ears the ears are 0.28, the head another 0.17, and the fore legs a little over a third; it is half as
# long as it is high, from breast to rump. Its back is grizzled brown, its breast and legs rusty, its belly white, and its
# scut white with a black top. The game draws it running with the same parts, its body tipped level (see MANNERS in
# src/world/animals.js). Larger than life, like every animal here: 1.4 m to the tips of its ears.
#
#   Blender -b --factory-startup -P models/hare.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.small.hare import write

COLOURS = ['#987850', '#f0e8d8', '#a87c4c', '#221c18', '#866a49', '#c4a37a', '#a8702a', '#d6b898']

write(__file__, COLOURS)
