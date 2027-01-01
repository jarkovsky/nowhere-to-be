# The rock of the natural arch over the outer road: two broad legs that upright cracks part, and thick level beds lying
# across them with a flat top, after the great sandstone arch of the Elbe Sandstone Mountains, "Pravčická brána" on
# Wikimedia Commons. It is the face of the plain arch in src/world/landmarks/rockgate.js, which is inside it: X is across
# the road, Y along it, and 0 the level of the road. The top is level where the causeway lies over it.
#   Blender -b --factory-startup -P models/rockarch.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.rocktown import Beam, Slab, rock

DEEP = [(2.6, 0.5, 0.8), (6.2, 0.35, 0.5), (9.4, 0.6, 1.0), (13.2, 0.35, 0.5), (17.0, 0.7, 1.0), (20.4, 0.6, 0.8), (23.4, 0.5, 0.6)]
FOOT = -5.0
#: The opening: half a ring, a little out of true.
OPENING = [(12.5, -7), (12.25, 0), (11.5, 3.8), (9.9, 7.8), (8.3, 10.1), (6.6, 12.0), (3.5, 14.0), (0.2, 14.75), (-3.8, 13.9), (-6.7, 11.9), (-8.6, 9.9), (-10.0, 7.7), (-11.4, 4.1), (-12.2, 0), (-12.5, -7)]
PARTS = [
    # The legs, of three rocks each, and what closes the cracks between them.
    Slab((17.2, -4.6), (5.3, 2.35), FOOT, 15.4, turn=3, under=1.08, over=0.84, salt=1),
    Slab((16.6, 0.3), (5.6, 2.3), FOOT, 18.6, turn=-2, under=1.06, over=0.84, salt=2),
    Slab((17.4, 4.9), (5.2, 2.15), FOOT, 13.0, turn=-4, under=1.1, over=0.8, salt=3),
    Slab((16.8, 0.0), (4.7, 5.5), FOOT, 15.0, turn=0, under=1.02, over=0.86, salt=4),
    Slab((-17.3, -4.9), (5.2, 2.15), FOOT, 12.2, turn=-4, under=1.1, over=0.8, salt=5),
    Slab((-16.7, -0.3), (5.6, 2.4), FOOT, 18.8, turn=2, under=1.06, over=0.84, salt=6),
    Slab((-17.1, 4.6), (5.4, 2.35), FOOT, 16.2, turn=4, under=1.08, over=0.84, salt=7),
    Slab((-16.8, 0.0), (4.7, 5.5), FOOT, 15.0, turn=0, under=1.02, over=0.86, salt=8),
    # The beds across, each a little further out or in than the one under it.
    Beam([(-18.6, 9.5), (-19.2, 14.5), (-17.6, 17.2), (17.8, 17.2), (19.3, 14.0), (18.8, 9.5)], -6.6, 6.5, ends=0.96, salt=9),
    Beam([(-17.4, 16.6), (-18.3, 19.0), (-16.9, 20.7), (-2.0, 20.7), (-2.0, 16.6)], -6.9, 6.4, ends=0.97, salt=10),
    Beam([(-2.4, 16.6), (-2.4, 20.7), (17.3, 20.7), (18.2, 18.6), (17.6, 16.6)], -6.4, 6.9, ends=0.97, salt=11),
    Beam([(-16.8, 20.2), (-17.4, 22.0), (-16.4, 23.7), (5.0, 23.7), (5.0, 20.2)], -6.5, 6.7, ends=0.97, salt=12),
    Beam([(4.6, 20.2), (4.6, 23.7), (16.2, 23.7), (17.4, 21.8), (16.9, 20.2)], -6.8, 6.3, ends=0.97, salt=13),
    Beam([(-15.6, 23.2), (-16.4, 24.9), (-15.4, 26.32), (15.3, 26.32), (16.3, 24.8), (15.8, 23.2)], -6.4, 6.4, ends=0.97, salt=14),
]
BLOCKS = []

start()
rock('arch', PARTS, DEEP, 3900, voxel=0.26, rough=0.3, salt=6.0, blocks=BLOCKS, opening=Beam(OPENING, -12, 12, ends=1, salt=15))
export('landmark', __file__)
