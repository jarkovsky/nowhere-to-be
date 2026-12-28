# The lynx of lynx.py sitting up and watching: upright on its straight front legs, its back sloping down to round
# haunches, with its hind feet flat on either side. Larger than life, like every animal here.
#   Blender -b --factory-startup -P models/lynxsitting.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.north import BACK, CREAM, DARK, LYNX, SPOT, TAWNY, lynx_head


def build(coarse):
    body = Shape(coarse)
    # From the rump up the back to the shoulders: "up" is the back here, and "down" the breast.
    body.tube([
        at(-0.4, 0.14, 0.13, 0.1, 0.14), at(-0.3, 0.27, 0.2, 0.2, 0.22), at(-0.14, 0.46, 0.185, 0.18, 0.23), at(0.02, 0.66, 0.165, 0.16, 0.21),
        at(0.1, 0.84, 0.135, 0.13, 0.15), at(0.15, 0.96, 0.1),
    ], sides=10, sub=2, start='dome', end='dome', far=(5, [0, 2, 5]),
        slot=lambda u, angle, p: CREAM if angle > 140 and u > 1.6 else BACK if angle < 36 else TAWNY)
    haunch = Shape(coarse)
    haunch.ball((0.16, -0.17, 0.23), (0.1, 0.24, 0.2), sides=8, rings=5, tilt=-14, slot=TAWNY)
    if not coarse:
        haunch.tube([at(-0.14, 0.05, 0.05, 0.05, 0.045, x=0.19), at(0.06, 0.05, 0.056, 0.05, 0.045, x=0.2), at(0.16, 0.045, 0.054, 0.042, 0.04, x=0.2)],
                    sides=6, start='dome', end='dome', slot=lambda u, angle, p: CREAM if u > 0.8 else TAWNY)
    if not coarse:
        for y, z, x in ((-0.12, 0.32, 0.248), (-0.24, 0.27, 0.246), (-0.13, 0.19, 0.258), (0.04, 0.6, 0.158)):
            haunch.ball((x, y, z), (0.012, 0.03, 0.024), sides=5, rings=3, slot=SPOT)
    body.add(haunch.mirror())
    leg = Shape(coarse)
    leg.tube([
        at(0.14, 0.66, 0.07, 0.1, 0.1, x=0.1), at(0.2, 0.48, 0.062, 0.076, 0.07, x=0.1), at(0.22, 0.26, 0.05, 0.053, 0.053, x=0.095), at(0.22, 0.09, 0.047, 0.05, 0.048, x=0.09),
        at(0.25, 0.045, 0.062, 0.078, 0.056, x=0.09), at(0.26, 0.0, 0.062, 0.082, 0.054, x=0.09),
    ], sides=7, start=('cone', 0.05), end='flat', far=(3, [0, 5]), slot=lambda u, angle, p: CREAM if u > 2.7 else TAWNY)
    body.add(leg.mirror())
    body.tube([at(-0.42, 0.1, 0.05), at(-0.53, 0.07, 0.05), at(-0.61, 0.07, 0.048), at(-0.68, 0.075, 0.036)], sides=6, start='cone', end='dome',
              slot=lambda u, angle, p: DARK if u > 1.6 else TAWNY, far=(3, [0, 3]))
    return {'body': body, 'head': lynx_head(coarse, 0.28, 1.06)}


assemble(__file__, LYNX, build, kind='alone', origins={'head': (0, 0.12, 0.86)})
