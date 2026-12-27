# The post van: the panel van of today in its short length, yellow, with two blue bands
# raked across its sides.
# Blender -b --factory-startup -P models/postvan.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.vans import LoadVan  # noqa: E402

YELLOW, POST_BLUE = '#f3cf1c', '#2d4c9e'


def bands(body):
    """A broad band and a narrow one behind the cab, leaning back as they climb."""
    for low, wide in ((0.02, 0.74), (-0.86, 0.17)):
        high = low - 0.72
        body.print([(low, 0.75), (high, 2.40), (high - wide, 2.40), (low - wide, 0.75)], 'side', POST_BLUE)


def build(m):
    LoadVan(m, YELLOW, short=0.4, livery=bands)


make('traffic', build, __file__, paintable=False)
