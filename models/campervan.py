# The camper van of the traffic: the sixties camper in teal and cream with its pop-top down,
# without the small details of the one in the garage.
# Blender -b --factory-startup -P models/campervan.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.emergency import camper  # noqa: E402


def build(m):
    camper(m, colour='#5c9a96', cream='#efe6cc', lid='#e2d7b8', axles=(1.525, -1.525), radius=0.46, rim=0.265, nose=2.28, tail=-2.26, top=2.75, fine=False)


make('traffic', build, __file__, paintable=False)
