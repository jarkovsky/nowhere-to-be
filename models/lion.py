# A male lion lying on its elbows, 1.1 m to the top of its mane, gold about the face and dark behind.
#   Blender -b --factory-startup -P models/lion.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.savanna.lion import lion

lion(__file__, mane=True, size=1.0)
