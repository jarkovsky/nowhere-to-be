# A great egret: a white heron with a long neck in an S, a yellow bill and thin black legs, long loose
# plumes over its back. It stands, and its wings are spread out beside those that lie folded: the game
# draws the one pair or the other (see kit/swamp/birds.py). Larger than life.
#   Blender -b --factory-startup -P models/egret.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.swamp.birds import COPIES, JOINTS, PARENTS, SHADE, wader

COLOURS = ['#f7f4ea', '#e6e3d8', '#eab23a', '#c9862a', '#35312d', '#1f1b18']
WHITE, CREAM, YELLOW, OCHRE, LEG, DARK = range(6)


def build(coarse):
    return wader(coarse, back=WHITE, belly=WHITE, tail=CREAM, neck=WHITE, front=WHITE, head=WHITE, crown=WHITE, bill=YELLOW, tip=OCHRE,
                 leg=LEG, thigh=WHITE, fold=WHITE, far=CREAM, coverts=[WHITE, WHITE], quills=CREAM, hands=[WHITE, CREAM], eye=DARK,
                 thick=0.88, plumes=CREAM)


assemble(__file__, COLOURS, build, JOINTS, COPIES, parents=PARENTS, kind='alone', shade=SHADE)
