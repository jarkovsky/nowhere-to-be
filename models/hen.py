# A hen: a plump body with a short fan of a tail, a small red comb and wattle, folded wings and
# yellow legs. Larger than life, like every animal here.
#   Blender -b --factory-startup -P models/hen.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.fowl import COLOURS, chicken, joints

assemble(__file__, COLOURS, chicken, joints(), kind='alone', shade={'body.coat': dict(reach=0.25)})
