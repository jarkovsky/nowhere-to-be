# The falcon's ledge near the top of a tower of sandstone: a slab of the rock standing out from the face on the worn
# layers under it, a shallow nest of sticks on it, white splashes down its front, and a stone beside the nest that
# the falcon sits on.
#
# Traced from photographs of falcons' eyries on sandstone cliffs and of a stick nest close to (iNaturalist, under open
# licences): the ledge is three times as wide as the bird is long and as deep as it is wide, the nest half its width.
#
# About the middle of the nest, at the height of the ledge's top; the rock's face is behind it, and the falcon sits at
# the point `perch`. X to the right, Y up, Z out from the face (see kit/house).
#
#   Blender -b --factory-startup -P models/falconledge.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import TO_MODEL, House, chance  # noqa: E402
from kit.small.nest import nest  # noqa: E402
from kit.works.base import add_point, bake_shade  # noqa: E402

TOP, BAND, UNDER, STONE = '#c4ae84', '#b39d73', '#a8906a', '#bda67c'
STICKS = ['#7a6249', '#6d5740', '#8a7050', '#9a8264']
CORE, DOWN, LIME = '#5a4733', '#a89878', '#ddd8ca'
#: The stone it sits on: where, how wide and how high.
PERCH = (-0.72, 0.5, 0.2, 0.3)


def build(distant):
    house = House()
    count = 7 if distant else 13

    def ring(out, y, x=0.0, z=-0.32, wide=1.08, deep=1.2, salt=1.0):
        corners = []
        for k in range(count):
            a = 2 * math.pi * (k + 0.5) / count
            r = out * (0.9 + 0.2 * chance(k, salt))
            # Squarish, as the rock breaks.
            square = 1 / max(abs(math.cos(a)) ** 4 + abs(math.sin(a)) ** 4, 1e-6) ** 0.25
            corners.append(Vector((x + math.cos(a) * r * square * wide, y, z + math.sin(a) * r * square * deep)))
        return corners

    house.loft([ring(0.88, -0.36), ring(0.97, -0.3), ring(1.0, -0.08), ring(0.95, 0.0)], TOP, 35)
    house.loft([ring(0.7, -0.68, salt=4), ring(0.82, -0.6, salt=4), ring(0.84, -0.42, salt=4), ring(0.78, -0.33, salt=4)], BAND, 35)
    house.loft([ring(0.4, -1.3, z=-0.6, salt=7), ring(0.62, -0.9, z=-0.45, salt=7), ring(0.66, -0.64, salt=7)], UNDER, 35)
    x, z, r, high = PERCH
    house.loft([ring(r * 1.1, -0.06, x, z, 1, 1, 9), ring(r * 1.12, high * 0.5, x, z, 1, 1, 9), ring(r * 0.86, high, x, z, 1, 1, 9)], STONE, 35)
    nest(house, -0.02, 0.2, 1.05, 14 if distant else 46, sticks=STICKS, core=CORE, lining=DOWN, thick=0.02, distant=distant, around=6 if distant else 10)
    if not distant:
        for n, (at, long) in enumerate(((-0.5, 0.3), (-0.34, 0.2), (0.12, 0.26), (0.3, 0.17))):
            front = max(p.z for p in ring(1.0, 0) if abs(p.x - at) < 0.45)
            house.beam((at, -0.02, front - 0.06), (at + 0.03, -0.02 - long, front - 0.07), 0.07, 0.06, LIME)
    return house


start()
near = build(False).node('ledge')
bake_shade([near], floor=False, reach=0.4, darkest=0.55)
far = far_node(build(True), 'far')
seen_as([far], [near])
add_point('perch', TO_MODEL @ Vector((PERCH[0], PERCH[3], PERCH[1])))
export('prop', __file__)
