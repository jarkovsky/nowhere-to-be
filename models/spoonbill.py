# A roseate spoonbill: pink, with a white neck, a bare grey-green head, a long bill that ends in a
# spoon, a stripe of red along its wing, an orange tail and red legs. It stands, and its wings are spread
# out beside those that lie folded: the game draws the one pair or the other (see kit/swamp/birds.py).
# Larger than life.
#   Blender -b --factory-startup -P models/spoonbill.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.swamp.birds import COPIES, JOINTS, PARENTS, SHADE, wader

COLOURS = ['#f0a9b2', '#f6cfcd', '#f8f1e6', '#d64a5c', '#e2924a', '#a8b09a', '#c9c5ae', '#8f9688', '#b84a50', '#231c1a', '#ea8f9f']
PINK, BLUSH, WHITE, RED, ORANGE, SAGE, BILL, SPOON, LEG, DARK, ROSE = range(11)


def build(coarse):
    return wader(coarse, back=WHITE, belly=BLUSH, tail=ORANGE, neck=WHITE, front=WHITE, head=SAGE, crown=SAGE, bill=BILL, tip=SPOON,
                 leg=LEG, thigh=PINK, fold=PINK, far=ROSE, coverts=[RED, PINK], quills=ROSE, hands=[PINK, ROSE], eye=DARK,
                 thick=1.05, spoon=True, stripe=RED)


assemble(__file__, COLOURS, build, JOINTS, COPIES, parents=PARENTS, kind='alone', shade=SHADE)
