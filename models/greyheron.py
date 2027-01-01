# A grey heron: ash grey, with a white neck streaked black down its front, a white face under a black brow that runs out behind in two
# plumes, black at the bend of its wing, and a yellow dagger of a bill. It stands stock still, strikes, and lifts off on broad slow wings.
#
# Traced from photographs of one walking on a towpath and one standing in reeds, from the side, and the head of a
# third (iNaturalist, under open licences): its neck is as long as its body; its bill as long as its head is from nape to
# forehead and half as much again; its long feathers are slate, its back paler than they are. It is the swamp's
# wading bird with other numbers (see kit/swamp/birds.py). 1.85 m high here; the game draws it smaller.
#
#   Blender -b --factory-startup -P models/greyheron.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape
from kit.swamp.birds import COPIES, JOINTS, PARENTS, SHADE, wader

COLOURS = ['#a3adb4', '#d8dad6', '#eeece4', '#23262c', '#e0a53a', '#8f8256', '#8b969f', '#474e57', '#c9ced0', '#4d5258']
ASH, PALE, WHITE, BLACK, YELLOW, LEG, GREY, SLATE, PLUME, STREAK = range(10)


def build(coarse):
    parts = wader(coarse, back=ASH, belly=PALE, tail=GREY, neck=WHITE, front=WHITE, head=WHITE, crown=BLACK, bill=YELLOW, tip=LEG,
                  leg=LEG, thigh=PALE, fold=ASH, far=SLATE, coverts=[ASH, GREY], quills=SLATE, hands=[SLATE, BLACK], eye=BLACK,
                  thick=0.98, crest=BLACK, plumes=PLUME, patch=BLACK)
    if not coarse:
        # Two broken rows of streaks down the front of its neck, each on the skin and a little into it.
        for name, marks in (('neck', [(0.385, 1.06, 20), (0.452, 1.145, 50), (0.49, 1.24, 78)]), ('crook', [(0.484, 1.36, 100), (0.462, 1.46, 112), (0.406, 1.565, 116)])):
            for y, z, tilt in marks:
                parts[name].add(_streak(y, z, tilt))
    return parts


def _streak(y, z, tilt):
    return Shape().ball((0.014, y, z), (0.009, 0.038, 0.012), sides=4, rings=2, slot=STREAK, tilt=tilt).mirror()


assemble(__file__, COLOURS, build, JOINTS, COPIES, parents=PARENTS, kind='alone', shade=SHADE)
