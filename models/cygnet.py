# A cygnet afloat: the grown swan (see swan.py) in brownish grey, with a shorter neck and a dark bill, as large
# as it is by autumn. It floats with the water 0.12 m up the model.
#   Blender -b --factory-startup -P models/cygnet.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.north import CYGNET, swan


def build(coarse):
    return swan(coarse, young=True)


assemble(__file__, CYGNET, build, kind='alone', origins={'head': (0, 0.55, 0.55)}, shade={'body': dict(floor=False)})
