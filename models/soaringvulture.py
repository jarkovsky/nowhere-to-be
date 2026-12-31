# A white-backed vulture as it soars: long broad wings held flat, their tips spread in fingers, a short wedge of a tail and the head drawn in to a
# pale ruff.
#
# Traced from photographs of the bird in flight, one from above over red sand and one from in front (iNaturalist, under open licences): its
# wing is two and a quarter times as long as it is deep, square-ended, with seven feathers apart at its tip for the outer third;
# from bill to tail it is 0.44 of its span, and the tail reaches a quarter of the wing's depth behind it. The coverts are
# fawn, all the long feathers near black. Here it is a metre across; a real one is 2.2 m. Its wings are the feathers of
# kit.swamp.
#
#   Blender -b --factory-startup -P models/soaringvulture.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.bush.flight import flying, wing  # noqa: E402
from kit.forms import Shape, at  # noqa: E402

COLOURS = ['#5b4a3a', '#3a3029', '#7a6650', '#cdbd9f', '#4c4340', '#1f1b19']
BODY, DARK, FAWN, RUFF, SKIN, BILL = range(6)

body = Shape()
body.tube([at(-0.15, 0.004, 0.024, 0.018), at(-0.08, 0.0, 0.05, 0.036, 0.042), at(0.02, 0.0, 0.066, 0.046, 0.056), at(0.095, 0.006, 0.054, 0.04, 0.046), at(0.125, 0.01, 0.036, 0.03, 0.034)],
          sides=8, start='cone', end='cone', slot=lambda u, angle, p: RUFF if u > 2.9 else FAWN if angle < 70 and u > 0.9 else BODY)
body.tube([at(0.12, 0.012, 0.018), at(0.145, 0.009, 0.018), at(0.17, 0.007, 0.02, 0.018, 0.018), at(0.192, 0.003, 0.012, 0.011, 0.012)], sides=6, start='cone', end='cone', slot=SKIN)
body.tube([at(0.188, 0.004, 0.0095, 0.01, 0.009), at(0.212, 0.0, 0.007, 0.007, 0.008), at(0.22, -0.011, 0.002)], sides=5, start='cone', end='point', slot=BILL)
body.tube([at(-0.12, 0.006, 0.03, 0.012), at(-0.17, 0.004, 0.056, 0.009), at(-0.205, 0.002, 0.05, 0.006), at(-0.22, 0.0, 0.02, 0.004)], sides=8, start='cone', end='cone', slot=DARK)

right = wing([(-0.02, 0.062), (0.06, 0.082), (0.13, 0.1), (0.2, 0.106), (0.27, 0.1), (0.31, 0.092), (0.34, 0.08), (0.365, 0.068), (0.39, 0.052), (0.41, 0.036), (0.43, 0.016), (0.44, 0.0), (0.45, -0.02)],
             [(-0.02, -0.11), (0.06, -0.118), (0.13, -0.116), (0.2, -0.112), (0.27, -0.108), (0.315, -0.112), (0.355, -0.112), (0.385, -0.105), (0.415, -0.098), (0.43, -0.082), (0.45, -0.07), (0.452, -0.05), (0.456, -0.03)],
             lambda strip, k: DARK if strip or k > 5 else FAWN, 0.013, scallop=0.03, split=0.7, folds=(0.0, 0.42, 1.0))
flying(__file__, COLOURS, body, right)
