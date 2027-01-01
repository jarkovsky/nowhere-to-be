# A stack of firewood: split logs laid one way between two stakes at each end, with a prop leaned against it.
#
# Traced from the stack in commons.wikimedia.org/wiki/File:Firewood_stack.jpg. Taken from it, with the split logs
# at a third of a metre as the measure:
#   the logs        split, pale in their ends and where they were split and brown where the bark is,
#                   0.5 m long and laid across the stack, their ends to the front
#   the stack       chest high, between a pair of stakes driven in at each end; here it is 1.7 m long, as much
#                   as a camp or a cabin burns in a month
#   against it      a pole leaned on the front, to keep it from falling forward
#
#   pile    the logs alone, for where a wall or a porch holds them up
#   stakes  the four stakes and the pole
#
# Its origin is the middle of its foot: X along the stack, Y up, Z to the front, where the logs' ends show (see
# kit/house). It is 1.7 m long, 0.5 m deep and 1.2 m high.
#
# Blender -b --factory-startup -P models/logpile.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import House, toned  # noqa: E402
from kit.valley import logs  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

LONG, DEEP, THICK = 1.7, 0.5, 0.14
ROWS = [6, 6, 5, 5, 4]
BARKS = ['#7a6248', '#6b5640', '#8a7052', '#b99468', '#a98658']
END, STAKE = '#d0ae7c', '#8a7860'

start()
house = House()
logs(house, (-ROWS[0] * THICK, 0.0, 0.0), (0, 0, 1), (1, 0, 0), ROWS, DEEP, THICK, BARKS, END, salt=3, sides=5, swell=1.16)
pile = house.node('pile')
# The stakes at each end, and the pole leaned against the front.
house = House()
for x in (-LONG / 2 - 0.04, LONG / 2 + 0.04):
    for z in (-0.16, 0.16):
        house.pipe([(x, -0.1, z), (x + 0.015 * (1 if x > 0 else -1), 1.25 + 0.1 * (z > 0), z)], 0.032, toned(STAKE, 0.95 + 0.1 * (z > 0)), 4, 80)
house.pipe([(0.35, 0.0, DEEP / 2 + 0.8), (0.25, 1.02, DEEP / 2 + 0.04)], 0.03, STAKE, 4, 80)
stakes = house.node('stakes')
bake_shade([pile, stakes], reach=0.35, darkest=0.5)

# From far off: the stack as a block with its end stakes.
simple = House()
simple.box((-LONG / 2, 0.0, -DEEP / 2), (LONG / 2, 1.15, DEEP / 2), toned(END, 0.86))
far = simple.node('far')
bake_shade([far], reach=0.5, darkest=0.6)
export('prop', __file__)
