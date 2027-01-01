# An elephant cow, 2.65 m at the shoulder: lighter than the bull, with a square brow, slim tusks and a deep belly.
#   Blender -b --factory-startup -P models/elephantcow.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.savanna.elephant import elephant

elephant(__file__, size=0.8, girth=0.98, belly=0.06, leg_stout=0.95, crown=-0.05, brow=0.07, ear_size=1.06, sheath=0.72, hide='#7e766c', triangles=4000,
         tusk=[(0.25, 2.5, 2.4, 0.052), (0.275, 2.64, 2.17, 0.052), (0.3, 2.82, 1.98, 0.046), (0.31, 3.02, 1.88, 0.034), (0.3, 3.14, 1.87, 0.016)])
