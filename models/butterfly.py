# A butterfly with its wings open: two broad fore wings with a dark tip and two round hind ones, each pair one piece that
# beats, and a thin dark body. Its wings are white here, and the game paints each butterfly's a colour of its own.
#
# Traced from photographs of a brimstone and two whites in flight (iNaturalist, under open licences): each fore wing as
# long as the body twice over, with a point, and the hind wing as deep as it is long. Many times as large as life, or
# there would be nothing to see (0.5 m across). Eight of them drift together, so each is a few dozen triangles.
#
# Its nodes: body, wing.r and wing.l. It flies at 0.3 m here.
#
#   Blender -b --factory-startup -P models/butterfly.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector

from kit.animal import assemble
from kit.forms import Shape, at
from kit.swamp.birds import left

COLOURS = ['#ffffff', '#3a342e', '#2b2622', '#dedede']
WING, EDGE, BODY, SHADED = range(4)

HIGH = 0.3
ROOT = (0.008, 0.0, HIGH)


def plate(shape, points, slot, z, thick=0.0035):
    """A thin flat piece with the outline `points`, which turns left as seen from above, fanned out from its middle."""
    middle = (sum(x for x, _ in points) / len(points), sum(y for _, y in points) / len(points))
    base = len(shape.points)
    shape.points.extend([Vector((*middle, z + thick)), Vector((*middle, z - thick)), *(Vector((x, y, z)) for x, y in points)])
    count = len(points)
    for k in range(count):
        one, two = base + 2 + k, base + 2 + (k + 1) % count
        shape.faces.extend([(base, one, two), (base + 1, two, one)])
        shape.slots.extend([slot, slot])
    return shape


def build(coarse):
    z = HIGH
    body = Shape(coarse).tube([at(-0.085, z, 0.005), at(-0.02, z, 0.011), at(0.05, z, 0.011), at(0.08, z, 0.006)], sides=4, start='point', end='dome', slot=BODY, far=(3, [0, 3]))
    wing = Shape(coarse)
    plate(wing, [(0.008, -0.01), (0.13, -0.015), (0.2, 0.06), (0.19, 0.125), (0.1, 0.1), (0.008, 0.045)], WING, z)
    if not coarse:
        plate(wing, [(0.2, 0.06), (0.235, 0.1), (0.245, 0.15), (0.19, 0.125)], EDGE, z)
    plate(wing, [(0.008, 0.0), (0.02, -0.1), (0.075, -0.145), (0.135, -0.12), (0.15, -0.06), (0.12, -0.004)], SHADED, z - 0.006)
    return {'body': body, 'wing.r': wing, 'wing.l': Shape(coarse).add(wing).mirror_only()}


assemble(__file__, COLOURS, build, kind='alone', origins={'wing.r': ROOT, 'wing.l': left(ROOT)},
         shade={one: dict(reach=0.05, floor=False) for one in ('body', 'wing.r', 'wing.l')})
