# Three hoodoos that look like people sitting together once the light is low: a stout one with a wide hat, one bent
# forward as if it were listening, and a small one leaning on its neighbour. Each is a node of its own, standing on
# the origin, 3.5 to 5.5 m high, and goes a metre into the ground.
#   Blender -b --factory-startup -P models/hoodoos.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.canyonlands import far_rock, rock
from kit.forms import Shape, at

BASE = 3.0


def stout():
    s = Shape()
    s.tube([at(0, -1.2, 1.9, 1.7), at(0, 0.5, 1.75, 1.6), at(0.05, 1.7, 1.45, 1.35), at(0.1, 2.9, 1.2, 1.1), at(0.1, 3.5, 0.72, 0.7), at(0.12, 4.0, 0.62), at(0.12, 4.4, 0.8)], sides=10, sub=2, start='flat')
    # Its lap, and the hat.
    s.ball((0, 1.35, 0.35), (1.5, 1.15, 0.95), sides=10, rings=6)
    s.ball((0.05, 0.2, 4.75), (1.35, 1.2, 0.72), sides=10, rings=6)
    return [s]


def bent():
    s = Shape()
    s.tube([at(-0.3, -1.2, 1.5, 1.6), at(-0.3, 0.4, 1.35, 1.45), at(-0.35, 1.7, 1.15, 1.1), at(-0.1, 2.9, 0.95, 0.9), at(0.35, 3.6, 0.55), at(0.62, 4.0, 0.52)], sides=10, sub=2, start='flat')
    s.ball((0, 1.0, 0.2), (1.2, 1.2, 0.8), sides=10, rings=6)
    s.ball((0, 0.85, 4.45), (0.95, 1.15, 0.68), sides=10, rings=6, tilt=-14)
    return [s]


def small():
    s = Shape()
    s.tube([at(0, -1.2, 1.15, 1.1), at(0, 0.3, 1.05, 1.0), at(0, 1.4, 0.85, 0.8, x=0.15), at(0, 2.15, 0.5, 0.5, x=0.36), at(0, 2.5, 0.5, x=0.45)], sides=9, sub=2, start='flat')
    s.ball((0.08, 0.75, 0.1), (0.9, 0.85, 0.6), sides=9, rings=6)
    s.ball((0.55, 0.08, 2.95), (0.82, 0.78, 0.56), sides=9, rings=6)
    return [s]


start()
for name, make, count, salt in (('stout', stout, 480, 1.0), ('bent', bent, 440, 4.0), ('small', small, 330, 9.0)):
    rock(name, make(), voxel=0.17, triangles=count, base=BASE, rough=0.2, grain=1.2, groove=0.14, tall=0.16, foot=-1.0, salt=salt, streaks=0.25, reach=1.8)
    far_rock(make(), 'far.' + name, voxel=0.3, triangles=80, base=BASE, foot=-1.0)
export('prop', __file__)
