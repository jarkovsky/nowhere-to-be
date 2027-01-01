# The rock town's broad and low sandstone rocks: a stack as broad as it is high, and a low one with a wide flat back,
# after the two in the front of a view over the Prachov rocks, "Czechia-Prachov-Rocks-961.jpg" on Wikimedia Commons:
# great rounded blocks lying on each other on beds worn in deep, with cracks between them no wider than a hand.
# And two that stand alone on the heath:
#   mushroom   a broad low rock, a thin neck and a wide cap that reaches out further to one side, after the emblem of the
#              Tisá walls, "Wahrzeichen-Tyssaer-Wände.jpg" and "352 PP Tiske steny Skalni hrib.jpg"
#   balanced   a great rounded block that lies on a broad one and touches it in one place only, after the rocking stones
#              in "Viklan10.JPG" and "Viklan 8.JPG"
#   Blender -b --factory-startup -P models/rockstacks.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.rocktown import Pillar, Slab, far_rock, rock

STACKS = {
    'broad': (
        3.9,
        [(1.6, 0.18, 0.3), (3.3, 0.22, 0.4), (4.9, 0.25, 0.4), (7.2, 0.7, 1.1), (9.4, 0.3, 0.4), (11.3, 0.5, 0.6), (12.7, 0.3, 0.3)],
        [
            Pillar((-1.55, 0.4), (2.05, 2.9), 14.0, turn=9, lean=(0.3, 0.0), slant=0.3, way=210, head=1.5, salt=61, notch=7.2),
            Pillar((2.1, 0.5), (1.45, 2.6), 11.9, turn=-8, lean=(0.0, 0.1), slant=0.35, way=-10, head=1.9, salt=62, notch=7.2),
            Pillar((0.7, -2.6), (1.7, 1.1), 8.2, turn=12, lean=(0.0, 0.3), slant=0.4, way=-80, head=1.5, salt=63),
            Pillar((-2.5, -2.1), (1.0, 1.1), 5.2, turn=-14, lean=(0.1, 0.1), slant=0.5, way=230, head=1.5, salt=64),
        ],
        [((2.9, -2.0), (0.9, 0.7, 0.75), 30), ((-0.9, -3.3), (0.6, 0.5, 0.5), 100), ((-3.5, -0.4), (0.5, 0.65, 0.5), 170), ((0.4, 3.4), (0.85, 0.6, 0.65), 230), ((3.3, 1.6), (0.45, 0.4, 0.38), 300)],
        1300,
    ),
    'low': (
        4.3,
        [(1.5, 0.2, 0.3), (2.8, 0.24, 0.4), (4.3, 0.3, 0.4), (6.2, 0.6, 0.7), (7.7, 0.35, 0.35)],
        [
            Pillar((-1.2, 0.3), (2.7, 3.2), 9.0, turn=6, lean=(0.2, 0.1), slant=0.2, way=200, head=1.0, salt=71, notch=4.2),
            Pillar((2.75, 0.2), (1.3, 2.7), 6.9, turn=-7, lean=(0.0, 0.1), slant=0.35, way=0, head=1.7, salt=72),
            Pillar((0.9, -3.0), (1.9, 1.1), 4.6, turn=9, lean=(0.0, 0.2), slant=0.35, way=-90, head=1.3, salt=73),
        ],
        [((3.1, -2.4), (1.0, 0.75, 0.8), 30), ((-2.4, -3.2), (0.8, 0.6, 0.65), 110), ((-3.9, 0.9), (0.5, 0.6, 0.5), 190), ((1.2, 3.7), (0.8, 0.6, 0.6), 250)],
        1100,
    ),
}

start()
for name, (radius, deep, pillars, blocks, triangles) in STACKS.items():
    near = rock(f'tower.{name}', pillars, deep, triangles, voxel=0.15, rough=0.24, salt=pillars[0].salt, reach=radius * 1.02, blocks=blocks)
    far_rock(f'far.tower.{name}', near, pillars, reach=radius * 1.02)
ALONE = {
    'mushroom': (
        [(0.6, 0.3, 0.3), (1.2, 0.26, 0.25), (1.75, 0.24, 0.2), (2.2, 0.2, 0.18), (3.1, 0.42, 0.34), (3.75, 0.32, 0.26), (4.2, 0.2, 0.18)],
        [
            Slab((-0.1, 0.1), (1.85, 1.55), -1.4, 1.35, turn=12, under=1.0, over=0.62, salt=1),
            Slab((0.95, -0.95), (0.95, 0.8), -1.4, 0.75, turn=-20, under=1.0, over=0.7, salt=2),
            Slab((0.1, 0.05), (0.72, 0.66), 0.9, 2.95, turn=5, under=1.2, over=1.25, salt=3),
            Slab((0.22, -0.05), (1.95, 1.5), 2.45, 4.1, turn=-8, under=0.6, over=0.74, salt=4),
            Slab((0.75, 0.1), (1.2, 0.95), 3.3, 4.55, turn=14, under=0.8, over=0.6, salt=5),
        ],
        [((-1.45, -1.2), (0.5, 0.4, 0.38), 20), ((1.7, 0.9), (0.36, 0.4, 0.3), 120)],
        860,
        2.25,
    ),
    'balanced': (
        [(0.8, 0.34, 0.35), (3.3, 0.34, 0.36), (4.5, 0.32, 0.3)],
        [
            Slab((0.0, 0.1), (1.85, 1.65), -1.4, 1.95, turn=-8, under=1.0, over=0.7, salt=11),
            Slab((0.15, 0.0), (0.62, 0.55), 1.6, 2.6, turn=0, under=1.3, over=1.3, salt=12),
            Slab((0.25, -0.05), (1.9, 1.5), 2.2, 5.1, turn=10, under=0.5, over=0.66, salt=13),
            Slab((0.55, 0.1), (1.25, 1.05), 4.2, 5.75, turn=-12, under=0.9, over=0.5, salt=14),
        ],
        [((-1.5, -1.1), (0.45, 0.5, 0.4), 60), ((1.3, 1.45), (0.4, 0.34, 0.32), 200)],
        860,
        2.1,
    ),
}
for name, (deep, slabs, blocks, triangles, reach) in ALONE.items():
    near = rock(f'rock.{name}', slabs, deep, triangles, voxel=0.1, rough=0.2, salt=slabs[0].salt, reach=reach, blocks=blocks)
    far_rock(f'far.rock.{name}', near, slabs if name == 'balanced' else slabs[:1] + slabs[2:], reach=reach)
export('landmark', __file__)
