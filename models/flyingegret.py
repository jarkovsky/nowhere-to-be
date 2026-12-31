# A white egret on the wing: its neck folded back so that its throat hangs out in front, broad round wings, and its legs trailing out behind.
#
# Traced from photographs of cattle egrets and great egrets flying (Wikimedia Commons and iNaturalist, under open licences): from bill to tail
# it is 0.56 of its span and its feet reach another 0.14 beyond that; its wing is a little over twice as long as it is deep, and rounded
# at its tip. Here it is a metre across; a real one is 0.9 to 1.6 m. Its wings are the feathers of kit.swamp.
#
#   Blender -b --factory-startup -P models/flyingegret.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.bush.flight import flying, wing  # noqa: E402
from kit.forms import Shape, at  # noqa: E402

COLOURS = ['#fbf9f2', '#f3efe4', '#e0a63a', '#3b372f']
WHITE, CREAM, BILL, LEG = range(4)

body = Shape()
body.tube([at(-0.2, 0.006, 0.03, 0.02), at(-0.11, 0.0, 0.052, 0.042, 0.048), at(0.0, 0.0, 0.064, 0.05, 0.062), at(0.08, -0.002, 0.05, 0.042, 0.058), at(0.135, -0.012, 0.032, 0.034, 0.05), at(0.16, -0.016, 0.02, 0.024, 0.034)],
          sides=8, start='cone', end='dome', slot=WHITE)
# The neck, doubled back on itself: out along the breast, and up and forward again to the head.
body.tube([at(0.07, 0.03, 0.026), at(0.12, 0.036, 0.025), at(0.165, 0.036, 0.025), at(0.2, 0.036, 0.027, 0.025), at(0.232, 0.032, 0.015, 0.014)], sides=6, start='cone', end='cone', slot=WHITE)
body.tube([at(0.225, 0.033, 0.013, 0.012), at(0.33, 0.022, 0.003)], sides=5, start='cone', end='point', slot=BILL)
body.tube([at(-0.16, 0.008, 0.03, 0.012), at(-0.23, 0.005, 0.044, 0.007), at(-0.262, 0.002, 0.03, 0.005)], sides=6, start='cone', end='flat', slot=CREAM)
legs = Shape().tube([at(-0.15, -0.024, 0.011, x=0.016), at(-0.27, -0.022, 0.0075, x=0.014), at(-0.35, -0.026, 0.0085, x=0.013), at(-0.41, -0.032, 0.003, x=0.014)], sides=4, start='cone', end='point', slot=LEG)
body.add(legs.mirror())

right = wing([(-0.02, 0.065), (0.08, 0.095), (0.17, 0.115), (0.25, 0.105), (0.32, 0.08), (0.38, 0.045), (0.425, 0.0), (0.45, -0.045)],
             [(-0.02, -0.12), (0.08, -0.13), (0.17, -0.125), (0.25, -0.13), (0.32, -0.135), (0.385, -0.125), (0.43, -0.1), (0.455, -0.065)],
             [WHITE, CREAM], 0.015, scallop=0.05, split=0.14)
flying(__file__, COLOURS, body, right)
