# A man, 1.75 m tall. His proportions are those of the masculine figure in Avard T. Fairbanks'
# chart of 1936 (Wikimedia Commons, "Drawing of proportions of the male and female figure,
# 1936.jpg"), which gives a man of 6 ft as fractions of his height: shoulders a quarter of it
# across, the chest 0.18, the waist 0.14, the hips 0.19; the fork at a half and the knee at a
# quarter; the arm 0.17 from shoulder to elbow and 0.14 from there to the wrist, the hand 0.11;
# the foot 0.145 long. Stylised: the chart's man is eight heads tall and this one six and a
# quarter, with a head as round as it is long, and his limbs, hands and feet are a size too
# big, so they read from across a square.
#   Blender -b --factory-startup -P models/man.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.people import person
from kit.people.builds import MAN

person(__file__, MAN)
