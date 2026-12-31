# A masked weaver on the wing: a plump yellow finch with a black mask, a stout bill, short round wings and a short tail.
#
# From photographs of the southern masked weaver (iNaturalist, under open licences). It is 15 cm long and 24 cm across its wings, so 0.62 of
# its span from bill to tail; its wing is a little over half as deep as it is long. Here it is a metre across, for the game to
# make as small as it likes. Its wings are the feathers of kit.swamp.
#
#   Blender -b --factory-startup -P models/weaverbird.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.bush.flight import flying, wing  # noqa: E402
from kit.forms import Shape, at  # noqa: E402

COLOURS = ['#e8c23a', '#d9ae2e', '#3c3324', '#a98f2c', '#6a5a2c']
YELLOW, GOLD, DARK, OLIVE, BROWN = range(5)

body = Shape()
body.tube([at(-0.2, 0.005, 0.03, 0.03), at(-0.1, 0.0, 0.07, 0.062, 0.07), at(0.02, 0.0, 0.092, 0.078, 0.092), at(0.12, 0.022, 0.078, 0.068, 0.076), at(0.19, 0.042, 0.064, 0.058, 0.06),
           at(0.238, 0.046, 0.03, 0.028, 0.03)], sides=8, start='cone', end='cone',
          slot=lambda u, angle, p: DARK if u > 3.6 and angle > 50 else GOLD if angle < 60 and u < 2.6 else YELLOW)
body.tube([at(0.225, 0.047, 0.027, 0.026, 0.02), at(0.31, 0.03, 0.004)], sides=5, start='cone', end='point', slot=DARK)
body.tube([at(-0.16, 0.01, 0.03, 0.014), at(-0.27, 0.008, 0.05, 0.01), at(-0.355, 0.0, 0.058, 0.007)], sides=6, start='cone', end='flat', slot=OLIVE)

right = wing([(-0.03, 0.07), (0.1, 0.1), (0.21, 0.1), (0.3, 0.07), (0.38, 0.02), (0.44, -0.05)],
             [(-0.03, -0.1), (0.1, -0.125), (0.2, -0.13), (0.29, -0.135), (0.37, -0.12), (0.45, -0.075)],
             lambda strip, k: DARK if k == 4 else (GOLD, BROWN)[strip], 0.016, scallop=0.06, split=0.12)
flying(__file__, COLOURS, body, right)
