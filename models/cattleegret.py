# A cattle egret standing: a small, stocky white heron with a short thick neck, a short yellow bill, dark legs and a wash of buff on its crown.
#
# Traced from photographs of the bird on grass and road verges (iNaturalist, under open licences): its body is as long as its neck and head
# together, its legs two fifths of its height, the bill no longer than its head. A real one stands half a metre; this one is half as big again, as
# the swamp's birds are larger than life. It is their wading bird with other numbers (see kit.swamp), in one piece.
#
#   Blender -b --factory-startup -P models/cattleegret.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.bush.standing import standing  # noqa: E402

COLOURS = ['#fbf9f2', '#f1eee4', '#e0a63a', '#3b372f', '#ecd7ad']
WHITE, CREAM, BILL, DARK, BUFF = range(5)

standing(__file__, COLOURS, 0.78,
         neck=[(0.2, 1.03, 0.12), (0.31, 1.11, 0.1), (0.39, 1.2, 0.082), (0.41, 1.29, 0.07), (0.385, 1.37, 0.062), (0.35, 1.44, 0.06), (0.35, 1.49, 0.06)],
         drop=0.27, bill=(1.25, 0.1, 0.62), shorter=0.22, slot=WHITE, bill_slot=BILL,
         back=WHITE, belly=WHITE, tail=CREAM, front=WHITE, head=WHITE, crown=BUFF, tip=BILL, leg=DARK, thigh=WHITE, fold=CREAM, far=CREAM,
         coverts=[WHITE, WHITE], quills=CREAM, hands=[WHITE, CREAM], eye=DARK)
