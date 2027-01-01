# The same hedgehog (see hedgehog.py) rolled up: a ball of spines that stand out every way, a little wider than it is high, with
# the tip of its nose and its forehead's hair tucked in at the front.
#
# Traced from photographs of rolled hedgehogs in the grass (iNaturalist, under open licences). Larger than life: 0.56 m across.
#
#   Blender -b --factory-startup -P models/hedgehogball.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape
from kit.small import scattered, spines

COLOURS = ['#6b563f', '#c9ad84', '#8a6c4c', '#ded0ae', '#4b3b2c', '#17130f', '#a68a63']
BACK, SAND, FACE, CREAM, BROWN, BLACK, HAIR = range(7)
MIDDLE = (0, 0, 0.19)
WIDE, LONG, HIGH = 0.215, 0.235, 0.19


def build(coarse):
    body = Shape(coarse).ball(MIDDLE, (WIDE, LONG, HIGH), sides=12, rings=8, slot=BACK)
    if not coarse:
        places = []
        for x, y, z, own in scattered(210):
            # None where it lies, nor where its face is tucked in.
            if z < -0.66 or (y > 0.8 and z < 0.1):
                continue
            places.append(((MIDDLE[0] + x * WIDE, MIDDLE[1] + y * LONG, MIDDLE[2] + z * HIGH), (x + 0.5 * (own - 0.5), y + 0.4 * (own - 0.5), z + 0.12), own))
        spines(body, places, 0.092, 0.036, [CREAM, BROWN, HAIR, CREAM, FACE])
        body.ball((0, 0.205, 0.115), (0.1, 0.05, 0.075), sides=8, rings=4, slot=SAND)
        body.ball((0, 0.25, 0.085), (0.021, 0.02, 0.018), sides=6, rings=3, slot=BLACK)
    return {'body': body}


assemble(__file__, COLOURS, build, origins={}, kind='alone', shade={'body': dict(reach=0.16, darkest=0.5)})
