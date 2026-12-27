# The canoe camper: the same camper of the sixties, sage green and pale, with a plain roof and a red
# canoe carried keel up on two bars across it.
# Blender -b --factory-startup -P models/canoecamper.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.vans import one_box, roof_canoe  # noqa: E402

SAGE, PALE = '#76967c', '#ece7d8'


def build(m):
    one_box(m, SAGE, PALE, fine=False)
    roof_canoe(m)


make('traffic', build, __file__, paintable=False)
