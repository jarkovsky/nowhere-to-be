# A lioness lying on her elbows, a lighter build than the male.
#   Blender -b --factory-startup -P models/lioness.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.savanna.lion import lion

lion(__file__, mane=False, size=0.9, girth=0.92)
