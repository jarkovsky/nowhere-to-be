# An old African elephant bull, 3.3 m at the shoulder: a domed brow, ears like sails, tusks that reach well past the
# trunk and a sway in the back.
#   Blender -b --factory-startup -P models/elephantbull.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.savanna.elephant import elephant

elephant(__file__, tusk=[(0.27, 2.5, 2.42, 0.075), (0.305, 2.66, 2.16, 0.075), (0.37, 2.88, 1.91, 0.068), (0.42, 3.14, 1.77, 0.056), (0.43, 3.4, 1.76, 0.038),
                         (0.415, 3.55, 1.8, 0.02)])
