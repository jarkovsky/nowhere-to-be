# A slatted wooden packing crate, weathered grey-brown, with its lid nailed down.
#
# Built as such boxes are, for want of one good photograph to trace: 0.8 m long, 0.54 wide and 0.46 high; sides of three sawn boards
# 20 mm thick with a finger's gap between, on battens at either end that stand proud of them; a lid of five boards across the ends' battens.
#
#   Blender -b --factory-startup -P models/packingcrate.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.bush.things import board, chance, together  # noqa: E402

COLOURS = ['#8f7350', '#9c8160', '#816749', '#a38c6c', '#3b3026']
DARK = 4
LONG, WIDE, HIGH = 0.8, 0.54, 0.46
THICK = 0.02

body = board((LONG - 0.07, WIDE - 0.07, HIGH - 0.052), (0, 0, HIGH / 2 + 0.005), DARK)
salt = 0


def plank(size, at, turn=(0, 0, 0), worn=0.0):
    global salt
    salt += 1
    body.add(board(size, at, int(chance(salt, 7) * 4), turn, worn=worn, salt=salt))


# The long sides, and the ends between them. Each board is a little askew, as it was nailed.
tall = (HIGH - 0.05) / 3
for level in range(3):
    z = 0.025 + tall * (level + 0.5)
    for side in (-1, 1):
        lean = 0.8 * (chance(level, side) - 0.5)
        plank((LONG - 0.012 * chance(level, side, 2), THICK, tall - 0.014), (0, side * (WIDE / 2 - THICK * 1.5), z), (0, lean, 0))
        plank((THICK, WIDE - THICK * 4 - 0.012, tall - 0.014), (side * (LONG / 2 - THICK * 1.5), 0, z), (lean, 0, 0))
# The battens on the long sides, at either end.
for side in (-1, 1):
    for end in (-1, 1):
        x, y = end * (LONG / 2 - 0.055), side * (WIDE / 2 - THICK * 0.5 + 0.003)
        plank((0.07, THICK + 0.006, HIGH - 0.028), (x, y, (HIGH - 0.028) / 2), worn=0.004)
# The lid: boards along it, on two cross battens under them and one that was added later on top.
across = (WIDE + 0.02) / 5
for k in range(5):
    y = -(WIDE + 0.02) / 2 + across * (k + 0.5)
    plank((LONG + 0.02 - 0.03 * chance(k, 5), across - 0.01, THICK), (0.006 * (chance(k, 6) - 0.5), y, HIGH - THICK / 2), (0, 0, 0.7 * (chance(k, 8) - 0.5)), worn=0.004)
for x in (-0.27, 0.27):
    plank((0.07, WIDE - 0.03, THICK), (x, 0, HIGH + THICK / 2 + 0.001), (0, 0, 2 * chance(x, 4) - 1))

together(__file__, 'prop', COLOURS, {'body': body}, shade=dict(reach=0.3, darkest=0.5, under=0.2))
