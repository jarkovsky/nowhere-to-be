# A great blue heron: slate grey, with a white face under a black brow that runs out behind in two
# plumes, a black patch at the bend of its wing, rusty thighs and a heavy yellow bill. It stands, and its
# wings are spread out beside those that lie folded: the game draws the one pair or the other (see
# kit/swamp/birds.py). Larger than life.
#   Blender -b --factory-startup -P models/heron.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.swamp.birds import COPIES, JOINTS, PARENTS, SHADE, wader

COLOURS = ['#83919d', '#aab0b2', '#efece2', '#2a2e36', '#a8603c', '#d9a23c', '#7a6a4c', '#64727f', '#4a535e', '#b9a7a0']
SLATE, PALE, WHITE, BLACK, RUST, YELLOW, LEG, BLUE, QUILL, MAUVE = range(10)


def build(coarse):
    return wader(coarse, back=SLATE, belly=PALE, tail=BLUE, neck=MAUVE, front=WHITE, head=WHITE, crown=BLACK, bill=YELLOW, tip=LEG,
                 leg=LEG, thigh=RUST, fold=SLATE, far=BLUE, coverts=[SLATE, SLATE], quills=QUILL, hands=[QUILL, BLACK], eye=BLACK,
                 thick=1.08, crest=BLACK, plumes=PALE, patch=BLACK)


assemble(__file__, COLOURS, build, JOINTS, COPIES, parents=PARENTS, kind='alone', shade=SHADE)
