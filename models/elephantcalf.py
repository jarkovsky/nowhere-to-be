# An elephant calf of its first year, 1.2 m at the shoulder: a big round rump, thick legs, a small head with a high brow and
# a short thin trunk it has not quite learned to use.
#   Blender -b --factory-startup -P models/elephantcalf.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.savanna.elephant import elephant

elephant(__file__, size=0.37, girth=0.94, belly=-0.1, rump=0.05, withers=-0.13, back=0.03, carry=-0.1, leg_stout=1.18, crown=0.02, brow=0.05, head_size=0.92, ear_size=1.0, sheath=0.4, eye_size=1.25, tuft=0.7,
         hide='#83786e', dust='#a88c70', wrinkles=14, triangles=3000, far=500,
         trunk=[(2.32, 2.98, 0.32, 0.24), (2.5, 2.68, 0.27, 0.235), (2.62, 2.38, 0.205, 0.195), (2.67, 2.08, 0.165, 0.16), (2.68, 1.78, 0.142, 0.136),
                (2.65, 1.48, 0.12, 0.115), (2.6, 1.2, 0.1, 0.096), (2.6, 0.96, 0.084, 0.08), (2.69, 0.78, 0.072, 0.066)])
