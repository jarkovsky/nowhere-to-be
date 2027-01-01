# The roofed cutting by the rock town: a passage between two walls of sandstone that lean to each other, with great
# blocks fallen across the top and wedged there, after the sandstone gate at Chléviště, "Chléviště, skalní branka
# (01).jpg" on Wikimedia Commons, and the mouth of "Skalní brána 01.jpg". The track runs along Y through it; the
# inside is at least as wide and high as the roof the game keeps the camera under (see
# src/world/landmarks/rocktunnel.js), and the outside reaches back into the sides of the cutting.
#   Blender -b --factory-startup -P models/rockpassage.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.rocktown import Beam, Pillar, Slab, far_rock, rock

DEEP = [(1.7, 0.3, 0.5), (3.7, 0.4, 0.6), (6.2, 0.4, 0.6), (8.3, 0.35, 0.4), (9.7, 0.25, 0.3)]


def side(way, start_at, end_at, up, out, salt):
    """One rock of a wall on the side `way`: upright inside to 4.3 m, then leaning in to the ridge; its back is `up` metres
    higher and `out` metres broader than the others'."""
    section = [(4.75, -1.4), (4.65, 1.5), (4.6, 4.35), (2.7, 6.0), (1.0, 7.45), (0.3, 8.3), (1.4, 9.0 + up * 0.6), (4.4, 9.3 + up), (7.8, 8.2 + up), (10.4, 6.2 + up * 0.5), (11.6 + out, 3.2), (11.9 + out, -1.4)]
    return Beam([(x * way, z) for x, z in section], start_at, end_at, ends=0.89, salt=salt)


def core(way):
    """What closes the cracks between them at the back."""
    return Beam([(x * way, z) for x, z in [(5.5, -1.4), (5.4, 4.7), (3.0, 6.9), (-0.3, 8.2), (-0.3, 8.9), (4.4, 8.5), (8.0, 7.2), (10.8, 3.0), (11.0, -1.4)]], -11.0 + 0.1 * way, 11.0 + 0.1 * way, ends=0.97, salt=40 + way)


ROCKS = [
    side(1, -11.6, -4.1, 0.3, 0.0, 1),
    side(1, -3.9, 2.6, 1.2, 0.3, 2),
    side(1, 2.8, 11.5, -0.4, -0.2, 3),
    side(-1, -11.4, -6.2, -0.5, 0.2, 4),
    side(-1, -6.0, 1.7, 0.6, 0.0, 5),
    side(-1, 1.9, 11.6, 0.1, 0.3, 6),
    core(1),
    core(-1),
    # The blocks across the top, those at the ends hanging out over the mouths.
    Slab((0.5, -9.8), (3.3, 2.5), 7.7, 10.6, turn=7, under=0.86, over=0.66, salt=11),
    Slab((-0.5, -4.9), (2.9, 2.6), 7.7, 10.0, turn=-9, under=0.86, over=0.74, salt=12),
    Slab((0.3, 0.4), (3.5, 2.9), 7.7, 11.1, turn=12, under=0.86, over=0.6, salt=13),
    Slab((-0.3, 5.5), (2.9, 2.5), 7.7, 10.2, turn=-6, under=0.86, over=0.72, salt=14),
    Slab((0.2, 9.9), (3.4, 2.4), 7.7, 10.8, turn=-11, under=0.86, over=0.64, salt=15),
]
#: Beside the mouths, each another height.
POSTS = [
    Pillar((6.5, -11.3), (1.6, 1.3), 11.2, turn=6, lean=(-0.2, 0.2), slant=0.4, way=20, head=1.5, salt=21),
    Pillar((-6.6, -11.2), (1.7, 1.35), 7.8, turn=-8, lean=(0.1, 0.2), slant=0.5, way=170, head=1.3, salt=22),
    Pillar((6.6, 11.2), (1.7, 1.35), 8.2, turn=-5, lean=(-0.1, -0.2), slant=0.5, way=0, head=1.3, salt=23),
    Pillar((-6.5, 11.3), (1.6, 1.3), 10.6, turn=9, lean=(0.2, -0.2), slant=0.4, way=200, head=1.5, salt=24),
]
BLOCKS = [((5.4, -12.5), (0.7, 0.55, 0.6), 25), ((-5.6, -12.4), (0.9, 0.6, 0.7), 100), ((5.7, 12.5), (0.85, 0.6, 0.7), 160), ((-5.3, 12.5), (0.6, 0.5, 0.5), 230), ((-7.6, -12.3), (0.6, 0.5, 0.45), 300)]

start()
near = rock('passage', ROCKS + POSTS, DEEP, 3900, voxel=0.17, rough=0.24, salt=5.0, blocks=BLOCKS)
far_rock('far.passage', near, ROCKS + POSTS)
export('landmark', __file__)
