# The natural bridge over the wash: a flat-topped span of sandstone, thin in its middle, between two shoulders of rock
# that stand in the banks. The wash runs through it along Y. It is 44 m from end to end, its opening 26 m wide and
# 11 m high, and the track underneath has more than 4.5 m of clear ground to either side. Its foot goes 3 m into the
# ground, which should lie 2 m below the basin's floor.
#   Blender -b --factory-startup -P models/naturalbridge.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.canyonlands import far_rock, rock
from kit.forms import Shape, at

BASE = -2.0


def shapes():
    # The span and its two legs in one run, its upper side nearly level: middle line, half its depth, out and in.
    span = Shape()
    span.tube([
        at(0.6, -3.2, 5.0, 5.0, 4.4, x=-17.6, n=3), at(0.5, 1.5, 4.7, 4.8, 3.9, x=-17.6, n=3), at(0.4, 6.0, 4.3, 4.4, 3.6, x=-17.2, n=3),
        at(0.2, 10.2, 3.6, 3.6, 3.2, x=-14.8, n=3), at(0.0, 12.3, 3.0, 1.9, 1.9, x=-9.5, n=3), at(-0.2, 13.1, 2.7, 1.35, 1.35, x=-2.5, n=3),
        at(-0.3, 13.2, 2.8, 1.5, 1.45, x=4.0, n=3), at(-0.2, 12.4, 3.2, 2.2, 2.0, x=10.4, n=3), at(0.0, 9.6, 3.9, 3.8, 3.2, x=15.0, n=3),
        at(0.2, 5.4, 4.6, 4.6, 3.3, x=16.8, n=3), at(0.3, 1.0, 5.0, 4.9, 3.6, x=17.2, n=3), at(0.3, -3.2, 5.2, 5.0, 3.9, x=17.3, n=3),
    ], sides=12, sub=2, start='flat', end='flat', side=(0, 1, 0))
    ends = Shape()
    ends.tube([at(0.5, -3.2, 3.6, 5.4, x=-21.6, n=3), at(0.5, 6.5, 3.2, 5.0, x=-21.2, n=3), at(0.4, 11.4, 2.6, 4.0, x=-20.4, n=3)], sides=10, sub=2, start='flat', end=('dome', 0.8))
    ends.tube([at(0.2, -3.2, 3.8, 5.6, x=21.4, n=3), at(0.2, 5.5, 3.4, 5.2, x=21.0, n=3), at(0.2, 10.2, 2.8, 4.2, x=20.2, n=3)], sides=10, sub=2, start='flat', end=('dome', 0.8))
    return [span, ends]


start()
rock('trim', shapes(), voxel=0.55, triangles=1060, base=BASE, rough=0.8, grain=4.6, stretch=0.8, groove=0.5, tall=0.4, foot=-3.0, salt=3.0, streaks=0.8, reach=6)
far_rock(shapes(), 'far', voxel=1.1, triangles=260, base=BASE, foot=-3.0)
export('prop', __file__)
