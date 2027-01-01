# The rock town's sandstone towers: pale rock that upright cracks have parted into pillars standing close, after the
# towers of the Prachov rocks above the Imperial Passage, three to five pillars each with a broken, rounded head. Four
# slender ones are here; the broad and the low one are in rockstacks.py.
#   Blender -b --factory-startup -P models/rocktowers.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.rocktown import Pillar, far_rock, rock

#: The deep beds of each tower: how high, how far in, how thick. Then its pillars, and what has fallen from it.
TOWERS = {
    'slender': (
        2.45,
        [(2.2, 0.4, 0.7), (5.1, 0.2, 0.4), (8.8, 0.5, 0.8), (11.0, 0.22, 0.4), (14.9, 0.38, 0.6), (18.6, 0.3, 0.5), (20.6, 0.3, 0.45), (21.8, 0.25, 0.3)],
        [
            Pillar((-1.02, 0.5), (1.18, 1.6), 23.0, turn=8, lean=(0.2, 0.0), slant=0.25, way=200, head=1.9, salt=1, notch=14.9),
            Pillar((1.3, -0.45), (0.95, 1.45), 20.2, turn=-7, lean=(0.1, 0.1), slant=0.45, way=-20, head=2.0, salt=2, notch=8.8),
            Pillar((-0.75, -1.75), (1.1, 0.72), 14.4, turn=14, lean=(0.0, 0.25), slant=0.5, way=250, salt=3),
            Pillar((1.25, 1.75), (0.95, 0.72), 9.4, turn=-15, lean=(-0.1, -0.1), slant=0.6, way=70, salt=4),
            Pillar((0.3, 0.1), (0.75, 0.9), 18.2, turn=5, slant=0.3, way=90, salt=5),
        ],
        [((1.35, -2.0), (0.62, 0.5, 0.55), 20), ((-2.0, -1.55), (0.5, 0.42, 0.4), 65), ((0.45, -2.3), (0.32, 0.3, 0.28), 130), ((-1.5, 2.05), (0.6, 0.45, 0.5), 200), ((2.3, 0.9), (0.36, 0.45, 0.36), 280)],
    ),
    # Two rocks that one crack has parted from the head to the foot, the one leaning away from the other.
    'parted': (
        2.45,
        [(3.1, 0.3, 0.6), (6.4, 0.45, 0.8), (10.2, 0.25, 0.4), (12.6, 0.5, 0.8), (16.9, 0.3, 0.5), (19.4, 0.4, 0.6), (21.4, 0.3, 0.4)],
        [
            Pillar((-1.25, -0.1), (1.02, 2.0), 20.6, turn=-6, lean=(-0.15, 0.1), slant=0.4, way=150, head=2.1, salt=31, notch=12.6),
            Pillar((1.18, 0.1), (1.08, 1.95), 23.0, turn=5, lean=(0.1, -0.1), slant=0.25, way=-60, head=1.9, salt=32, notch=6.4),
            Pillar((0.0, -0.5), (0.6, 0.9), 15.5, turn=0, slant=0.4, way=180, salt=33),
            Pillar((0.5, 1.95), (1.2, 0.55), 11.2, turn=9, lean=(0.0, -0.2), slant=0.5, way=110, salt=34),
        ],
        [((0.1, -2.1), (0.7, 0.5, 0.6), 40), ((2.1, -1.3), (0.5, 0.42, 0.45), 100), ((-2.15, 1.0), (0.45, 0.55, 0.45), 190), ((-0.9, 2.2), (0.34, 0.3, 0.3), 240)],
    ),
    # A stair: each pillar a good deal lower than the last, with ledges broad enough for a tree to stand on.
    'stepped': (
        2.8,
        [(2.6, 0.35, 0.6), (5.6, 0.45, 0.8), (8.4, 0.25, 0.4), (11.2, 0.5, 0.8), (14.6, 0.3, 0.5), (17.2, 0.4, 0.5), (18.8, 0.25, 0.3)],
        [
            Pillar((-0.9, 0.7), (1.45, 1.55), 20.0, turn=12, lean=(0.15, -0.1), slant=0.3, way=130, head=1.7, salt=41, notch=11.2),
            Pillar((1.45, 0.75), (1.0, 1.5), 14.8, turn=-8, lean=(0.0, -0.1), slant=0.35, way=20, head=1.9, salt=42, notch=5.6),
            Pillar((0.4, -1.6), (1.35, 0.95), 10.6, turn=6, lean=(0.0, 0.2), slant=0.4, way=-80, head=1.6, salt=43),
            Pillar((-1.65, -1.45), (0.85, 0.95), 6.6, turn=-16, lean=(0.1, 0.1), slant=0.5, way=230, head=1.6, salt=44),
        ],
        [((1.9, -1.7), (0.7, 0.55, 0.6), 30), ((-0.5, -2.5), (0.5, 0.4, 0.42), 110), ((-2.4, -0.3), (0.42, 0.5, 0.4), 170), ((0.6, 2.35), (0.62, 0.45, 0.5), 220), ((2.6, 0.2), (0.3, 0.34, 0.3), 300)],
    ),
    # Four of nearly one size round a middle that has sunk in, after the group left of the passage.
    'clustered': (
        3.15,
        [(2.0, 0.3, 0.6), (4.8, 0.5, 0.9), (8.0, 0.25, 0.4), (10.6, 0.5, 0.8), (13.4, 0.3, 0.4), (15.4, 0.4, 0.5), (16.8, 0.25, 0.3)],
        [
            Pillar((-1.55, 0.85), (1.3, 1.55), 18.0, turn=10, lean=(0.15, -0.1), slant=0.3, way=170, head=1.9, salt=51, notch=10.6),
            Pillar((1.5, 1.0), (1.25, 1.45), 15.4, turn=-12, lean=(-0.05, -0.1), slant=0.4, way=40, head=1.9, salt=52, notch=4.8),
            Pillar((1.25, -1.55), (1.45, 1.05), 16.6, turn=7, lean=(0.0, 0.15), slant=0.3, way=-70, head=2.0, salt=53, notch=10.6),
            Pillar((-1.5, -1.65), (1.0, 1.0), 11.6, turn=-9, lean=(0.1, 0.15), slant=0.45, way=240, head=2.0, salt=54),
            Pillar((0.0, 0.0), (1.0, 1.0), 10.0, turn=0, slant=0.2, way=0, head=0.9, salt=55),
        ],
        [((-0.1, -2.6), (0.75, 0.6, 0.65), 25), ((2.6, -0.6), (0.5, 0.6, 0.5), 95), ((-2.8, -0.6), (0.5, 0.42, 0.42), 150), ((0.1, 2.75), (0.7, 0.5, 0.55), 210), ((2.3, 2.0), (0.36, 0.32, 0.3), 260)],
    ),
}

start()
for name, (radius, deep, pillars, blocks) in TOWERS.items():
    near = rock(f'tower.{name}', pillars, deep, 1220, voxel=0.13, salt=pillars[0].salt, reach=radius * 1.02, blocks=blocks)
    far_rock(f'far.tower.{name}', near, [p for p in pillars if p.top > 10.1 or p is pillars[3]], reach=radius * 1.02)
export('landmark', __file__)
