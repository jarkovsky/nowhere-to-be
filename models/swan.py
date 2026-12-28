# A mute swan afloat: white, its wings folded high over its back, its neck in an S and its bill orange with
# black at the root. It floats with the water 0.12 m up the model. Larger than life, like every animal here.
#   Blender -b --factory-startup -P models/swan.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.north import SWAN, swan

assemble(__file__, SWAN, swan, kind='alone', origins={'head': (0, 0.55, 0.55)}, shade={'body': dict(floor=False)})
