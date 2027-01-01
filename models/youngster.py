# A child of about six, 1.15 m tall. No chart of a child of that age was found on Wikimedia
# Commons. The nearest is the small child of Delint's atlas ("Proportions; childs body from
# Delint Historical Medical Atlas Wellcome M0000371.jpg"), whose head is about a third of its
# height, whose trunk is longer than its legs and whose limbs are round and short; the adults of
# Avard T. Fairbanks' chart of 1936 (see man.py) have a head an eighth of their height and the
# fork at a half of it. This child stands between the two: a head a little over a fifth of its
# height, the fork at 0.42 of it, the hands reaching only a third of the way down the thigh, and
# a round middle with no waist.
#   Blender -b --factory-startup -P models/youngster.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.people import person
from kit.people.builds import YOUNGSTER

person(__file__, YOUNGSTER)
