# A woman, 1.65 m tall. Her proportions are those of the feminine figure in Avard T. Fairbanks'
# chart of 1936 (Wikimedia Commons, "Drawing of proportions of the male and female figure,
# 1936.jpg"), which draws a woman of 5 ft 6 in beside the man of 6 ft: her shoulders 14 in across
# to his 18, her waist 9 to his 10 and her hips 13 to his 14, so narrower than he is at the
# shoulder and the waist and nearly as wide at the hip; the fork at a half of her height and the
# knee at a quarter. Stylised as he is (see man.py): six and a quarter heads tall, not eight,
# with limbs, hands and feet a size too big, so they read from across a square.
#   Blender -b --factory-startup -P models/woman.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.people import person
from kit.people.builds import WOMAN

person(__file__, WOMAN)
