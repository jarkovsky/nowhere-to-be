# The rock town's sandstone walls: a face of pillars side by side with the cracks between them running its whole
# height, after the wall of the Prachov rocks on the right of the view down into the Imperial Passage. Its front is
# towards -Y and its back goes into the cliff it stands against.
#   Blender -b --factory-startup -P models/rockwalls.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.rocktown import Pillar, far_rock, rock

DEEP = [(1.9, 0.2, 0.35), (4.3, 0.24, 0.4), (6.6, 0.25, 0.5), (11.0, 0.6, 1.0), (14.2, 0.3, 0.5), (19.0, 0.5, 0.9), (22.4, 0.28, 0.5), (26.6, 0.5, 0.8), (29.6, 0.3, 0.5), (31.8, 0.3, 0.4)]
#: Three clefts part it into four rocks of different breadth, and a low one behind them closes the clefts at the back.
SHORT = [
    Pillar((-6.65, 0.3), (2.0, 2.5), 20.5, turn=7, lean=(0.1, 0.2), slant=0.3, way=200, head=1.5, salt=11, notch=11.0),
    Pillar((-2.75, -0.2), (1.75, 2.8), 29.0, turn=-4, lean=(0.05, 0.35), slant=0.25, way=170, head=1.7, salt=12, notch=19.0),
    Pillar((1.2, -0.3), (2.35, 2.9), 34.0, turn=4, lean=(0.1, 0.5), slant=0.22, way=-40, head=1.5, salt=13, notch=26.6),
    Pillar((4.85, 0.2), (1.0, 2.3), 23.6, turn=-5, lean=(-0.1, 0.3), slant=0.5, way=10, head=2.0, salt=15),
    Pillar((7.4, 0.0), (1.2, 2.4), 27.0, turn=6, lean=(-0.15, 0.4), slant=0.35, way=-20, head=2.0, salt=16, notch=19.0),
    Pillar((-1.95, -2.7), (1.35, 1.0), 12.8, turn=10, lean=(0.0, 0.5), slant=0.5, way=-100, head=1.5, salt=18),
    Pillar((2.9, -2.6), (1.0, 1.0), 18.6, turn=-12, lean=(-0.1, 0.5), slant=0.5, way=-60, salt=19),
    Pillar((-7.5, -2.2), (1.0, 1.0), 7.2, turn=18, lean=(0.1, 0.3), slant=0.6, way=-120, head=1.5, salt=20),
    Pillar((0.2, 2.1), (7.6, 1.5), 21.5, turn=0, slant=0.1, way=0, head=0.8, salt=21),
]
BLOCKS = [((-3.6, -2.9), (0.9, 0.7, 0.8), 15), ((-0.5, -3.3), (0.5, 0.42, 0.42), 80), ((4.3, -2.7), (0.75, 0.6, 0.62), 140), ((7.0, -2.9), (0.8, 0.6, 0.7), 200), ((3.3, -3.4), (0.4, 0.34, 0.32), 250), ((-8.1, -2.3), (0.6, 0.55, 0.5), 300)]

#: The long one: two broad rocks and three slight ones, with a shoulder half way up that a stand of trees has taken.
LONG_DEEP = [(2.1, 0.22, 0.35), (4.7, 0.26, 0.4), (7.4, 0.3, 0.5), (10.2, 0.55, 0.9), (15.8, 0.6, 1.0), (19.4, 0.3, 0.5), (23.6, 0.5, 0.8), (28.0, 0.35, 0.6), (31.4, 0.5, 0.7), (34.0, 0.3, 0.4)]
LONG = [
    Pillar((-9.3, 0.2), (1.75, 2.4), 24.6, turn=-6, lean=(0.15, 0.3), slant=0.35, way=190, head=1.8, salt=81, notch=15.8),
    Pillar((-5.0, -0.2), (2.35, 2.7), 31.0, turn=5, lean=(0.0, 0.4), slant=0.25, way=200, head=1.5, salt=82, notch=23.6),
    Pillar((-1.3, 0.3), (1.05, 2.3), 17.8, turn=-4, lean=(0.0, 0.3), slant=0.4, way=-90, head=1.9, salt=83),
    Pillar((2.3, -0.2), (2.15, 2.75), 36.0, turn=-5, lean=(0.05, 0.5), slant=0.25, way=-30, head=1.6, salt=84, notch=28.0),
    Pillar((6.0, 0.1), (1.35, 2.4), 28.6, turn=7, lean=(-0.05, 0.4), slant=0.4, way=20, head=1.9, salt=85, notch=15.8),
    Pillar((9.45, 0.3), (1.65, 2.3), 20.2, turn=-8, lean=(-0.15, 0.3), slant=0.35, way=-10, head=1.7, salt=86, notch=10.2),
    Pillar((-7.2, -2.5), (1.25, 1.0), 14.6, turn=10, lean=(0.0, 0.5), slant=0.5, way=-110, head=1.6, salt=87),
    Pillar((4.3, -2.5), (1.15, 1.0), 10.6, turn=-9, lean=(0.0, 0.4), slant=0.5, way=-70, head=1.6, salt=88),
    Pillar((0.0, 2.1), (10.0, 1.5), 19.0, turn=0, slant=0.1, way=0, head=0.8, salt=89),
]
LONG_BLOCKS = [((-3.0, -2.9), (0.95, 0.75, 0.85), 20), ((-1.4, -2.9), (0.6, 0.5, 0.5), 95), ((1.0, -3.1), (0.7, 0.55, 0.6), 150), ((7.6, -2.6), (0.9, 0.7, 0.8), 215), ((6.3, -3.1), (0.45, 0.4, 0.38), 260), ((-10.4, -2.0), (0.6, 0.5, 0.5), 310)]

start()
short = rock('wall.short', SHORT, DEEP, 2850, voxel=0.18, rough=0.26, salt=4.0, blocks=BLOCKS)
# The lowest pillar, before the foot of the others, is left out from far off.
far_rock('far.wall.short', short, [p for p in SHORT if p.top > 10])
long = rock('wall.long', LONG, LONG_DEEP, 2950, voxel=0.18, rough=0.26, salt=8.0, blocks=LONG_BLOCKS)
far_rock('far.wall.long', long, LONG)
export('landmark', __file__)
