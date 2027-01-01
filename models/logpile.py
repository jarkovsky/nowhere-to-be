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
from kit.house import House, chance, toned  # noqa: E402
from kit.valley import logs  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

LONG, DEEP, THICK = 1.7, 0.5, 0.14
ROWS = [6, 6, 5, 5, 4]
BARKS = ['#7a6248', '#6b5640', '#8a7052', '#b99468', '#a98658']
END, STAKE = '#d0ae7c', '#8a7860'
#: What the logs' tones and sizes are drawn with (see logs in kit/valley).
SALT = 3

start()
house = House()
logs(house, (-ROWS[0] * THICK, 0.0, 0.0), (0, 0, 1), (1, 0, 0), ROWS, DEEP, THICK, BARKS, END, salt=SALT, sides=5, swell=1.16)
pile = house.node('pile')
# The stakes at each end, and the pole leaned against the front.
house = House()
for x in (-LONG / 2 - 0.04, LONG / 2 + 0.04):
    for z in (-0.16, 0.16):
        house.pipe([(x, -0.1, z), (x + 0.015 * (1 if x > 0 else -1), 1.25 + 0.1 * (z > 0), z)], 0.032, toned(STAKE, 0.95 + 0.1 * (z > 0)), 4, 80)
house.pipe([(0.35, 0.0, DEEP / 2 + 0.8), (0.25, 1.02, DEEP / 2 + 0.04)], 0.03, STAKE, 4, 80)
stakes = house.node('stakes')
bake_shade([pile, stakes], reach=0.35, darkest=0.5)

# From far off: the layers two by two as slabs as broad as they are and the top one by itself, their fronts and
# backs in the pale of the logs' ends and their ends in the bark of the logs at them. The top one has the bark
# of each log that lies there: four broad logs side by side are seen from above.
simple = House()
step = THICK * 1.74
bark = lambda row, k: BARKS[int(chance(k, row, SALT, 3.0) * len(BARKS))]
for rows in ((0, 1), (2, 3), (4,)):
    count = ROWS[rows[0]]
    low = 0.0 if rows[0] == 0 else THICK * 0.95 + (rows[0] - 0.5) * step - 0.004
    high = THICK * 0.95 + (rows[-1] + 0.5) * step
    top = [bark(rows[-1], k) for k in range(ROWS[rows[-1]])]
    if len(rows) > 1:
        # Only the ends of its top show, past the slab over it.
        ring = [(-count * THICK, low), (count * THICK, low), (count * THICK, high), (-count * THICK, high)]
        around = [toned(top[0], 0.7), bark(rows[0], count - 1), top[-1], bark(rows[0], 0)]
    else:
        ring = [(-count * THICK, low), (count * THICK, low)] + [(count * THICK - k * 2 * THICK, high) for k in range(count + 1)]
        around = [toned(top[0], 0.7), top[-1]] + top[::-1] + [top[0]]
    simple.loft([[(x, y, z) for x, y in ring] for z in (DEEP / 2, -DEEP / 2)], around, ends=END)
far = simple.node('far')
bake_shade([far], reach=0.35, darkest=0.5)
export('prop', __file__)
