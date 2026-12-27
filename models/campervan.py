# The camper van of the traffic: the garage's camper of the sixties in teal and cream, its lifting
# roof shut, with plain bumpers and without the small details.
# Blender -b --factory-startup -P models/campervan.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.vans import one_box, raised_roof  # noqa: E402

TEAL, CREAM = '#4f9490', '#efe6cc'


def build(m):
    one_box(m, TEAL, CREAM, fine=False)
    raised_roof(m, CREAM, up=False)


make('traffic', build, __file__, paintable=False)
