# The van: a camper of the sixties. One rounded box with a wheel at each corner, a windscreen in two
# flat panes, painted below the waist and cream above it, the cream coming down the face to a
# point between two round lamps; bumpers with uprights and tubes, two doors on the right, louvres
# for the engine in the tail, curtains, and a raised roof on a canvas skirt.
# Blender -b --factory-startup -P models/van.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.vans import one_box, raised_roof  # noqa: E402

CREAM = '#efe8d6'


def build(m):
    one_box(m, '#ffffff', CREAM)
    raised_roof(m, CREAM)


make('garage', build, __file__)
