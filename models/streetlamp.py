# The lamp of a small town's street: a slender post of cast iron with a bar across its neck, for the ladder of whoever
# lit it, and a six-sided lantern on a fork.
#
# Traced from the lamp on Nordnes in Bergen in "Nordnes, Bergen, Norway - panoramio (4).jpg" on Wikimedia Commons, seen
# straight on. Taken from it, the rail of iron beside it being 1.1 m high:
#   - the post 0.13 m thick at the ground and 0.095 under its collar at 2.1 m, as good as black, with a breath of green
#   - the bar at 2.27 m, 0.26 to each side, a knob on each end and a scroll under each half
#   - the neck in three rings up to 2.56 m, and from there a fork of two arms to the lantern's foot at 2.72
#   - the lantern 0.33 m across at its foot and 0.5 at its top, 0.52 high, six panes in thin iron
# Its roof is behind leaves on the photograph: a low six-sided one with a vent and a knob, as such lanterns have.
#
#   post   all of it, its foot on the ground at the origin, the bar along X
#   lamp   where the light is
#   far    the same, plain
#
# Blender -b --factory-startup -P models/streetlamp.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import LAMP, House, toned  # noqa: E402
from kit.surface import SHADE  # noqa: E402
from kit.works.base import add_point, bake_shade  # noqa: E402

IRON = '#3a4541'
FOOT, HEAD = 2.72, 3.24
#: How far the lantern's corners are from its middle at its foot and at its head.
LOW, HIGH = 0.165, 0.25


def spot(k, r, y):
    """A corner of the lantern, `r` out at the height `y`; two of its panes look straight along the bar."""
    turn = math.pi / 6 + math.tau * k / 6
    return Vector((math.sin(turn) * r, y, math.cos(turn) * r))


start()
house = House()
house.lathe((0, 0, 0), [(0.095, -0.25), (0.095, 0.16), (0.066, 0.24), (0.047, 2.04), (0.064, 2.08), (0.05, 2.14), (0.062, 2.22), (0.062, 2.33), (0.036, 2.42), (0.05, 2.48), (0.036, 2.56)], IRON, 6, 50)
house.box((-0.25, 2.25, -0.016), (0.25, 2.29, 0.016), IRON)
for side in (-1, 1):
    house.box((side * 0.265 - 0.025, 2.245, -0.026), (side * 0.265 + 0.025, 2.297, 0.026), IRON)
    house.pipe([(side * 0.05, 2.16, 0), (side * 0.13, 2.19, 0), (side * 0.17, 2.26, 0)], 0.012, IRON, 3, 80)
    house.pipe([(side * 0.02, 2.53, 0), (side * 0.085, 2.6, 0), (side * 0.1, 2.74, 0)], 0.016, IRON, 4, 80)
turn = math.pi / 6
house.lathe((0, 0, 0), [(0.0, FOOT - 0.02), (LOW + 0.015, FOOT - 0.02), (LOW + 0.015, FOOT + 0.02), (0.0, FOOT + 0.02)], IRON, 6, 50, turn)
house.lathe((0, 0, 0), [(0.0, FOOT + 0.01, LAMP), (LOW - 0.008, FOOT + 0.01), (HIGH - 0.008, HEAD + 0.01), (0.0, HEAD + 0.01)], LAMP, 6, 50, turn)
for k in range(6):
    house.bar(spot(k, LOW, FOOT), spot(k, HIGH, HEAD), spot(k, 1, 0), 0.026, 0.022, IRON)
house.lathe((0, 0, 0), [(0.0, HEAD - 0.01), (HIGH + 0.03, HEAD - 0.01), (HIGH + 0.03, HEAD + 0.03), (0.09, HEAD + 0.19), (0.09, HEAD + 0.25), (0.11, HEAD + 0.26), (0.0, HEAD + 0.34)], toned(IRON, 1.1), 6, 50, turn)
post = house.node('post')
add_point('lamp', (0.0, 2.98, 0.0))
bake_shade([post], reach=0.3, darkest=0.6)

# From far off. The game sets the lantern's own glass round the slender core and lights it.
simple = House()
simple.lathe((0, 0, 0), [(0.085, -0.25), (0.06, 0.25), (0.05, 2.56), (0.05, FOOT - 0.02), (LOW, FOOT - 0.02), (LOW, FOOT + 0.02), (0.012, FOOT + 0.02), (0.012, HEAD - 0.01), (HIGH + 0.03, HEAD - 0.01), (HIGH + 0.03, HEAD + 0.03), (0.09, HEAD + 0.19), (0.0, HEAD + 0.33)], IRON, 4, 50)
simple.box((-0.29, 2.245, -0.02), (0.29, 2.295, 0.02), IRON)
far = far_node(simple, 'far')
seen_as([far], [post])
for corner in far.data.attributes[SHADE].data:
    corner.value = max(corner.value, 0.35)
export('prop', __file__)
