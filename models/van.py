# The van: a camper of the sixties. A one-box body with a rounded nose and a windscreen in two
# panes, painted below the waist and cream above it, the cream coming down the face to a point;
# round lamps in bright rims, blade bumpers, a sliding door on the right, curtains in the back
# windows and a pop-top with a canvas skirt.
# Blender -b --factory-startup -P models/van.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.emergency import camper  # noqa: E402


def build(m):
    camper(m)


make('garage', build, __file__)
