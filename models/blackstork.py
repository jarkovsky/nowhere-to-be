# A black stork of the forest: a white stork's shape (see stork.py), glossy black with green and bronze in it, white only on its belly,
# and a red bill, red legs and red skin round its eye. It wades in the river's pools and flies on with its neck held out.
#
# Traced from photographs of one wading, one on a beam and two in flight (iNaturalist, under open licences), which have the white
# stork's proportions. 1.7 m high.
#
#   Blender -b --factory-startup -P models/blackstork.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.small.stork import STORK_JOINTS, STORK_PARENTS, STORK_SHADE, stork
from kit.swamp.birds import COPIES

COLOURS = ['#26292a', '#f0ece0', '#1b1c1d', '#d03a28', '#c83c2c', '#2f4438', '#43382e']
BLACK, WHITE, QUILL, BILL, LEG, GREEN, BRONZE = range(7)


def build(coarse):
    return stork(coarse, neck=GREEN, bill=BILL, eye=QUILL, ring=BILL, back=BLACK, belly=WHITE, tail=BLACK, leg=LEG, thigh=WHITE,
                 fold=BRONZE, far=QUILL, coverts=[BLACK, BRONZE], quills=QUILL, hands=[QUILL, QUILL])


assemble(__file__, COLOURS, build, STORK_JOINTS, COPIES, parents=STORK_PARENTS, kind='alone', shade=STORK_SHADE)
