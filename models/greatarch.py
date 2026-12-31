# The canyonlands' great arch: a free-standing hoop of apricot sandstone on the rim, 17 m high and 21 m across, one
# leg broad and leaning, the other worn to a narrow waist, with a flat slab of redder rock across its top. Traced
# from photographs of the best known one of them all. It is seen from its front, along Y, and one can stand under
# it: its opening is 7.5 m wide and 11 m high. Its foot goes 1.4 m into the ground, which should lie 38 m above the
# basin's floor for its beds to meet those of the rest of the land.
#   Blender -b --factory-startup -P models/greatarch.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.canyonlands import far_rock, rock
from kit.forms import Shape, at

BASE = 38.0


def shapes():
    hoop = Shape()
    # Round the hoop from the foot of the narrow leg, over the top and down the broad one: its middle line, how
    # far it goes each way across the opening (out, in), and half its depth.
    hoop.tube([
        at(0, -1.6, 2.4, 3.0, 2.7, x=-7.9, n=2.7), at(0, 1.6, 2.1, 2.45, 2.15, x=-7.9, n=2.7), at(0.05, 4.1, 1.75, 1.65, 1.5, x=-7.95, n=2.7),
        at(0.1, 5.7, 1.3, 1.12, 1.12, x=-7.85, n=2.7), at(0.1, 7.3, 1.75, 1.6, 1.45, x=-7.55, n=2.7), at(0.1, 9.6, 1.95, 2.0, 1.7, x=-6.75, n=2.7),
        at(0.05, 12.0, 1.95, 2.2, 1.6, x=-5.0, n=2.7), at(0, 13.55, 1.95, 1.6, 1.95, x=-2.6, n=2.7), at(0, 13.7, 1.95, 1.6, 2.4, x=0.1, n=2.7),
        at(0, 12.4, 2.05, 1.9, 2.0, x=2.35, n=2.7), at(0, 9.7, 2.3, 2.5, 1.75, x=4.25, n=2.7), at(-0.05, 6.4, 2.6, 3.2, 2.15, x=5.75, n=2.7),
        at(-0.1, 3.0, 2.95, 3.75, 2.9, x=6.9, n=2.7), at(-0.1, 0.2, 3.2, 4.4, 3.5, x=7.4, n=2.7), at(-0.1, -1.6, 3.3, 4.6, 3.7, x=7.5, n=2.7),
    ], sides=14, sub=2, start='flat', end='flat', side=(0, 1, 0))
    slab = Shape()
    slab.tube([at(0, 14.75, 1.9, 0.85, 1.0, x=-5.3, n=4), at(0, 15.0, 2.3, 1.2, 1.2, x=-3.4, n=4), at(0, 15.1, 2.35, 1.3, 1.3, x=-0.6, n=4), at(0, 14.9, 2.1, 1.15, 1.2, x=2.6, n=4)],
              sides=8, start='flat', end='flat', side=(0, 1, 0))
    # Low swells of rock about its feet.
    foot = Shape()
    foot.ball((-9.6, 0.4, -0.5), (2.6, 3.0, 1.35), sides=10, rings=6)
    foot.ball((9.2, 0.3, -0.7), (4.4, 4.2, 1.6), sides=10, rings=6)
    foot.ball((-7.6, 0, -0.6), (3.5, 3.4, 1.35), sides=10, rings=6)
    return [hoop, slab, foot]


start()
rock('trim', shapes(), voxel=0.32, triangles=780, base=BASE, rough=0.55, grain=2.9, stretch=1.5, groove=0.34, tall=0.28, foot=-1.4, salt=2.0, streaks=0.5)
far_rock(shapes(), 'far', voxel=0.7, triangles=260, base=BASE, foot=-1.4)
export('prop', __file__)
