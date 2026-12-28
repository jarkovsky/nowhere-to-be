# A beaver swimming: the long wet back and the blunt head above the water, small round ears, and the flat scaled
# tail out behind. It floats with the water 0.18 m up the model. Larger than life, like every animal here.
#   Blender -b --factory-startup -P models/beaver.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#7d5738', '#9a724c', '#43352b', '#241d18', '#b08a62']
FUR, LIGHT, TAIL, BLACK, CHEEK = range(5)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.56, 0.16, 0.06), at(-0.48, 0.17, 0.16, 0.12, 0.13), at(-0.22, 0.18, 0.235, 0.2, 0.17), at(0.1, 0.17, 0.22, 0.17, 0.16), at(0.34, 0.17, 0.16, 0.12, 0.13), at(0.46, 0.18, 0.06),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 3, 5]), slot=lambda u, angle, p: LIGHT if angle < 40 else FUR)
    body.tube([at(-0.44, 0.2, 0.07, 0.05), at(-0.62, 0.205, 0.11, 0.028), at(-0.86, 0.21, 0.165, 0.026), at(-1.06, 0.21, 0.15, 0.024), at(-1.16, 0.205, 0.08, 0.02)],
              sides=6, sub=2, start='cone', end='dome', slot=TAIL, far=(4, [0, 2, 4]))
    head = Shape(coarse)
    head.tube([
        at(0.3, 0.19, 0.15, 0.12, 0.13), at(0.48, 0.25, 0.145, 0.13, 0.14), at(0.62, 0.26, 0.125, 0.105, 0.12), at(0.74, 0.24, 0.092, 0.072, 0.09), at(0.8, 0.23, 0.07, 0.055, 0.07),
    ], sides=9, sub=2, start='cone', end=('dome', 0.03), far=(4, [0, 1, 4]), slot=lambda u, angle, p: CHEEK if u > 2 and angle > 80 else LIGHT if angle < 50 else FUR)
    if not coarse:
        head.ball((0, 0.835, 0.262), (0.042, 0.02, 0.026), sides=6, rings=3, slot=BLACK)
        side = Shape()
        side.ball((0.105, 0.46, 0.37), (0.022, 0.036, 0.04), sides=6, rings=3, slot=TAIL)
        side.ball((0.098, 0.64, 0.315), (0.014, 0.02, 0.019), sides=5, rings=3, slot=BLACK)
        head.add(side.mirror())
    return {'body': body, 'head': head}


assemble(__file__, COLOURS, build, kind='alone', origins={'head': (0, 0.36, 0.2)}, shade={'body': dict(floor=False)})
