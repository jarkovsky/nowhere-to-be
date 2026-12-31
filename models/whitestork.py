# A white stork standing: white, with the long feathers of its wings black, a heavy red bill, a stout neck and long red legs.
#
# Traced from photographs of flocks on savanna roads and in shallows (iNaturalist, under open licences): it stands 1.1 to 1.2 m, its legs a little
# under half of that; the bill is as long as the neck above the shoulders; the black begins half way along the folded
# wing and covers the tail from the side. It is the swamp's wading bird with other numbers (see kit.swamp), in one piece: it never flies here.
#
#   Blender -b --factory-startup -P models/whitestork.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.bush.standing import standing  # noqa: E402

COLOURS = ['#f6f3ea', '#e6e0d2', '#26221f', '#c9482f', '#b03c28', '#c4513a']
WHITE, CREAM, BLACK, BILL, DEEP, LEG = range(6)

standing(__file__, COLOURS, 1.2,
         neck=[(0.2, 1.03, 0.12), (0.32, 1.11, 0.105), (0.415, 1.21, 0.084), (0.445, 1.33, 0.067), (0.42, 1.43, 0.06), (0.365, 1.53, 0.057), (0.34, 1.6, 0.058), (0.35, 1.65, 0.06)],
         drop=0.123, bill=(1.35, 0.12, 1.0), slot=WHITE, bill_slot=BILL,
         back=WHITE, belly=CREAM, tail=WHITE, front=WHITE, head=WHITE, crown=WHITE, tip=BILL, leg=LEG, thigh=WHITE, fold=WHITE, far=BLACK,
         coverts=[WHITE, WHITE], quills=BLACK, hands=[BLACK, BLACK], eye=BLACK)
