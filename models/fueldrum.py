# A 200 litre steel drum of aviation fuel, as they stand in the shade at every bush airstrip.
#
# Its measures are those all such drums are made to (the tight-head drum of ISO 15750-2): 0.585 m across its two rolling hoops, 0.572
# across its shell, 0.88 high, the hoops a third of the way from either end; the head sunk 20 mm below the rim, with a 2 inch bung and
# a ¾ inch vent opposite each other close to the edge.
#
#   shell    what is painted: the game gives some of them another colour
#   worn     the rims, rubbed down to rust, and the bungs
#
#   Blender -b --factory-startup -P models/fueldrum.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.bush.things import board, lathe, together  # noqa: E402

COLOURS = ['#7d3b2b', '#6f3426', '#5b4335', '#3a3733', '#8b8579']
PAINT, SHADED, RUST, DARK, METAL = range(5)

R, HIGH, SIDES = 0.286, 0.88, 16


def dented(radius, angle, height):
    """Rolled off the back of a lorry more than once."""
    dent = 0.016 * math.exp(-((angle - 4.1) / 0.32) ** 2 - ((height - 0.44) / 0.09) ** 2)
    dent += 0.01 * math.exp(-((angle - 1.2) / 0.3) ** 2 - ((height - 0.2) / 0.07) ** 2)
    return radius - dent, angle, height


def hoop(at):
    return [(R, at - 0.024), (R + 0.011, at - 0.009), (R + 0.011, at + 0.009), (R, at + 0.024)]


shell = lathe([(R - 0.004, 0.012), (R, 0.03), *hoop(0.297), (R - 0.002, 0.44), *hoop(0.583), (R, 0.85), (R - 0.016, 0.862)], SIDES,
              [SHADED] + [PAINT] * 12, place=dented)
# The rims: a seam rolled over, standing up all round the sunken head.
worn = lathe([(R + 0.002, 0.0), (R + 0.007, 0.006), (R + 0.007, 0.018), (R - 0.001, 0.024), (R - 0.012, 0.012)], SIDES, RUST, closed=True)
worn.add(lathe([(R - 0.001, 0.852), (R + 0.007, 0.86), (R + 0.007, 0.874), (R + 0.001, HIGH), (R - 0.008, HIGH), (R - 0.013, 0.868), (R - 0.013, 0.855)], SIDES, RUST, closed=True))
for (x, y), wide in (((0.0, 0.205), 0.036), ((0.0, -0.215), 0.019)):
    plug = lathe([(wide + 0.009, 0.856), (wide + 0.009, 0.868), (wide, 0.871), (wide * 0.92, 0.879)], 10, [DARK, DARK, METAL])
    worn.add(plug.moved((x, y, 0)))
    worn.add(board((wide * 1.5, 0.008, 0.008), (x, y, 0.882), DARK, (0, 0, 35)))

together(__file__, 'prop', COLOURS, {'shell': shell, 'worn': worn}, shade=dict(reach=0.35, darkest=0.5, under=0.2), crease=30)
