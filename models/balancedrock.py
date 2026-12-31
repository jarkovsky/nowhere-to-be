# A balanced rock: a boulder the shape of an egg, 6.5 m high, on a pedestal of thin crumbling beds that has worn away
# from under it until it stands on a neck, with a skirt of rubble trailing off to one side. 15 m in all. Its foot
# goes 1.4 m into the ground, which should lie 2 m above the basin's floor.
#   Blender -b --factory-startup -P models/balancedrock.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.canyonlands import far_rock, rock
from kit.forms import Shape, at

BASE = 2.0


def shapes():
    stem = Shape()
    stem.tube([
        at(0, -1.6, 4.0, 3.6, x=0.9), at(0, 0.4, 3.4, 3.1, x=0.7), at(0, 2.6, 2.6, 2.5, x=0.25), at(0, 5.2, 1.95, 1.85, x=-0.3),
        at(0, 6.9, 1.6, 1.55, x=-0.6), at(0, 8.0, 1.2, 1.15, x=-0.7), at(0, 8.9, 0.85, 0.85, x=-0.75), at(0, 9.6, 1.0, 1.0, x=-0.75),
    ], sides=12, sub=2, start='flat', end='flat')
    # The boulder: broad below its middle, drawn to a blunt top, and leaning a little.
    egg = Shape()
    egg.tube([at(0, 9.25, 1.55, 1.4, x=-0.72, n=2.7), at(0, 9.8, 2.15, 1.9, x=-0.75, n=2.8), at(0, 11.2, 2.3, 2.05, x=-0.75, n=2.7),
              at(0, 13.2, 1.8, 1.7, x=-0.55, n=2.6), at(0, 14.6, 1.0, 1.0, x=-0.35, n=2.4)], sides=12, sub=2, start=('dome', 0.25))
    skirt = Shape()
    skirt.tube([at(0.3, 2.6, 1.0, x=1.6), at(0.4, 0.9, 1.7, x=4.0), at(0.5, -0.4, 1.8, x=6.6), at(0.4, -1.4, 1.2, x=8.4)], sides=8, sub=2)
    skirt.ball((-3.0, -0.5, -0.6), (2.4, 3.0, 1.7), sides=9, rings=6)
    skirt.ball((1.0, 2.6, -0.8), (3.0, 2.4, 1.8), sides=9, rings=6)
    return [stem, egg, skirt]


start()
rock('trim', shapes(), voxel=0.28, triangles=1500, base=BASE, rough=0.42, grain=2.3, stretch=1.0, groove=0.3, tall=0.26, foot=-1.4, salt=5.0, streaks=0.4)
far_rock(shapes(), 'far', voxel=0.6, triangles=200, base=BASE, foot=-1.4)
export('prop', __file__)
