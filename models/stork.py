# A white stork of the villages: white, the long feathers of its wings black, a heavy red bill, a stout neck and long red legs. It stands on its nest,
# looks about, throws its head back and clatters, and flies with its neck stretched out before it.
#
# Traced from photographs of one on a lamp post and one in a mown meadow, both from the side, and of pairs on their nests
# (iNaturalist, under open licences): its legs are 0.38 of its height; the bill is as long as the head and neck from the
# crown to the breast; folded, the black begins half way along the back and covers the tail. It has the nodes of the
# swamp's wading birds (see kit/swamp/birds.py), and a `jaw`. 1.7 m high here; the game draws it smaller.
#
#   Blender -b --factory-startup -P models/stork.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.small.stork import STORK_JOINTS, STORK_PARENTS, STORK_SHADE, stork
from kit.swamp.birds import COPIES

COLOURS = ['#f6f3ea', '#e6e0d2', '#26221f', '#cf3f26', '#c93f2a', '#38332f']
WHITE, CREAM, BLACK, BILL, LEG, QUILL = range(6)


def build(coarse):
    return stork(coarse, neck=WHITE, bill=BILL, eye=BLACK, ring=QUILL, back=WHITE, belly=CREAM, tail=WHITE, leg=LEG, thigh=WHITE,
                 fold=WHITE, far=BLACK, coverts=[WHITE, WHITE], quills=BLACK, hands=[QUILL, BLACK])


assemble(__file__, COLOURS, build, STORK_JOINTS, COPIES, parents=STORK_PARENTS, kind='alone', shade=STORK_SHADE)
