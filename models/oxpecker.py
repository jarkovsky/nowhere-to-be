# A red-billed oxpecker on the wing: a slim brown starling with pointed wings, a stiff tail that ends in points and a red bill.
#
# From descriptions and measures of the bird: 20 cm long and 33 cm across its wings, so 0.6 of its span from bill to tail, the tail nearly
# two fifths of that; brown above, buff below and over the rump. Here it is a metre across, for the game to make as small as it
# likes. Its wings are the feathers of kit.swamp.
#
#   Blender -b --factory-startup -P models/oxpecker.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.bush.flight import flying, wing  # noqa: E402
from kit.forms import Shape, at  # noqa: E402

COLOURS = ['#7d6a52', '#b9442c', '#6a5a47', '#4f4336', '#b79a6c']
BROWN, RED, WING, DARK, BUFF = range(5)

body = Shape()
body.tube([at(-0.17, 0.004, 0.028, 0.024), at(-0.08, 0.0, 0.058, 0.05, 0.056), at(0.04, 0.004, 0.074, 0.062, 0.074), at(0.14, 0.022, 0.058, 0.052, 0.056), at(0.2, 0.036, 0.05, 0.046, 0.046),
           at(0.238, 0.038, 0.026, 0.024, 0.026)], sides=8, start='cone', end='cone',
          slot=lambda u, angle, p: BUFF if angle > 112 and u < 3 or u < 0.6 else BROWN)
body.tube([at(0.228, 0.038, 0.021, 0.019, 0.017), at(0.292, 0.028, 0.004)], sides=5, start='cone', end='point', slot=RED)
body.tube([at(-0.13, 0.008, 0.026, 0.013), at(-0.25, 0.005, 0.042, 0.009), at(-0.34, 0.0, 0.03, 0.006), at(-0.38, -0.002, 0.004)], sides=6, start='cone', end='point', slot=DARK)

right = wing([(-0.03, 0.06), (0.1, 0.095), (0.2, 0.095), (0.29, 0.05), (0.37, -0.01), (0.45, -0.085)],
             [(-0.03, -0.095), (0.1, -0.11), (0.19, -0.115), (0.28, -0.12), (0.37, -0.115), (0.455, -0.1)],
             lambda strip, k: DARK if strip or k > 3 else WING, 0.013, scallop=0.05, split=0.08)
flying(__file__, COLOURS, body, right)
