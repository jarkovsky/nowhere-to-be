# The arch that the loop drives through: a fin of rock that runs out from the canyon's wall across the road, 24 m
# high and 7 thick, with a hole worn through it 12 m wide and 10 high. The white ledge steps out of both its
# piers at the height one looks at, and its top is cut into blocks. The road goes through along Y. Traced from
# photographs of a sandstone arch and a road tunnelled through a fin. Its foot goes 3 m into the ground, which should
# lie 3 m above the basin's floor. The inner end, at +X, is meant to run into the wall.
#   Blender -b --factory-startup -P models/finarch.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.canyonlands import far_rock, rock
from kit.forms import Shape, at

BASE = 3.0


def shapes():
    # The two piers, each broad at its foot, where it lies back, and drawn in under the white ledge.
    outer = Shape()
    outer.tube([
        at(0, -3.4, 5.4, 6.0, x=-11.6, n=3.4), at(0, 1.0, 4.4, 5.0, x=-11.3, n=3.4), at(0, 4.6, 3.7, 3.6, x=-10.9, n=3.6), at(0, 6.0, 3.8, 3.7, x=-10.9, n=3.8, hard=True),
        at(0, 6.7, 4.5, 4.4, x=-10.9, n=3.8, hard=True), at(0, 7.9, 4.4, 4.3, x=-10.9, n=3.8, hard=True), at(0, 8.6, 3.8, 3.7, x=-11.0, n=3.8), at(0, 13.5, 4.1, 3.5, x=-10.9, n=4), at(0, 17.5, 3.9, 3.1, x=-10.7, n=4),
    ], sides=14, start='flat', end='flat')
    inner = Shape()
    inner.tube([
        at(0, -3.4, 7.8, 6.6, x=13.4, n=3.6), at(0, 1.0, 6.8, 5.4, x=13.3, n=3.6), at(0, 4.6, 6.1, 4.0, x=13.0, n=3.8), at(0, 6.0, 6.2, 4.1, x=13.0, n=4, hard=True),
        at(0, 6.7, 6.9, 4.8, x=13.0, n=4, hard=True), at(0, 7.9, 6.8, 4.7, x=13.0, n=4, hard=True), at(0, 8.6, 6.2, 4.0, x=13.1, n=4), at(0, 14.0, 6.7, 3.8, x=12.8, n=4), at(0, 20.0, 6.2, 3.4, x=13.2, n=4.5),
    ], sides=16, start='flat', end='flat')
    # The span over the road, thick, its under side a low round vault.
    span = Shape()
    span.tube([
        at(0, 12.4, 3.5, 6.2, 6.0, x=-10.2, n=4), at(0, 14.2, 3.4, 4.6, 5.6, x=-6.6, n=4), at(0, 15.2, 3.2, 4.1, 5.0, x=-3.2, n=3.6), at(0, 15.6, 3.1, 4.4, 4.7, x=0.2, n=3.6),
        at(0, 15.4, 3.2, 5.0, 5.0, x=3.6, n=3.6), at(0, 14.6, 3.5, 6.2, 5.9, x=6.8, n=4), at(0, 12.4, 3.7, 8.2, 6.6, x=10.4, n=4),
    ], sides=14, sub=2, start='flat', end='flat', side=(0, 1, 0))
    # The blocks its top is cut into.
    top = Shape()
    for x, wide, deep, low, high in ((-10.4, 2.9, 2.9, 15.5, 19.2), (-4.6, 2.2, 2.6, 17.4, 19.9), (0.6, 2.5, 2.6, 18.2, 20.8), (6.0, 2.4, 2.8, 18.6, 21.6), (11.4, 2.9, 3.1, 18.5, 22.6), (17.0, 2.5, 3.2, 17.5, 21.4)):
        top.tube([at(0.2, low, wide, deep, x=x, n=5), at(0, high, wide * 0.9, deep * 0.88, x=x, n=4.5)], sides=10, start='flat', end='flat')
    # What has fallen from it, heaped against its feet.
    heap = Shape()
    for x, y, r, high in ((-15.5, 3.5, 2.6, 1.9), (-14.8, -4.2, 2.2, 1.4), (18.5, 5.0, 3.4, 2.6), (17.6, -5.4, 3.0, 2.2), (-7.9, 5.6, 1.3, 0.8)):
        heap.ball((x, y, -0.6), (r, r * 0.9, high + 0.6), sides=8, rings=5)
    return [outer, inner, span, top, heap]


start()
rock('trim', shapes(), voxel=0.5, triangles=505, base=BASE, rough=0.7, grain=4.2, stretch=1.7, groove=0.42, tall=0.4, foot=-3.0, salt=6.0, streaks=0.85, reach=5)
far_rock(shapes(), 'far', voxel=1.0, triangles=150, base=BASE, foot=-3.0)
export('prop', __file__)
