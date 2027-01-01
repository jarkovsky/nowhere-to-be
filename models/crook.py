# The shepherd's crook: it stands beside the shepherd on the foothills' pasture.
#
# Traced from the two photographs of a shepherd's crook in a museum's collection,
# https://commons.wikimedia.org/wiki/File:Crook,_shepherd's_(AM_1958.105.1-2).jpg and the next one, (AM_1958.105.1-3):
# one stick from end to end, its bark off and the wood gone brown with handling, as thick all the way as a thumb and a
# little thicker at the foot; it wanders from side to side as it grew, sways back below its head and comes round in an
# open hook, more than half a circle and as wide as two hands, that ends in a straight piece cut off square.
#
# It is 1.85 m high, upright, its foot at the origin and its hook towards +X.
#
# Blender -b --factory-startup -P models/crook.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, chance  # noqa: E402

SIDES = 6
WOOD, DARK, LIGHT, END = '#8a6239', '#734d2a', '#a37a4b', '#c9a877'


def tube(house, path, tones, end, smooth=60):
    """A round rod through `path`, each [x, y, radius], in the plane z = 0; `tones` gives each length's colour by side."""
    rings = []
    for i, (x, y, r) in enumerate(path):
        before, after = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
        way = Vector((after[0] - before[0], after[1] - before[1], 0)).normalized()
        side = Vector((-way.y, way.x, 0))
        rings.append([Vector((x, y, 0)) + side * math.sin(a) * r + Vector((0, 0, 1)) * math.cos(a) * r for a in (2 * math.pi * k / SIDES for k in range(SIDES))])
    faces = [(rings[0], end), (rings[-1], end)]
    for i, (one, two) in enumerate(zip(rings, rings[1:])):
        faces += [([one[k], one[(k + 1) % SIDES], two[(k + 1) % SIDES], two[k]], tones(i, k)) for k in range(SIDES)]
    house.solid(faces, smooth)


start()
house = House()
stick = [(0, 0, 0.023), (0.012, 0.25, 0.023), (0.016, 0.5, 0.021), (-0.004, 0.8, 0.021), (-0.012, 1.1, 0.019), (0.006, 1.35, 0.019), (-0.012, 1.52, 0.019), (-0.03, 1.64, 0.019)]
WIDE, TURNS = 0.1, 9
middle = (-0.03 + WIDE * 0.98, 1.74)
for k in range(TURNS + 1):
    a = math.pi * 1.02 - k / TURNS * math.pi * 1.22
    stick.append((middle[0] + math.cos(a) * WIDE, middle[1] + math.sin(a) * WIDE, 0.018))
last, before = stick[-1], stick[-2]
long = math.hypot(last[0] - before[0], last[1] - before[1])
stick.append((last[0] + (last[0] - before[0]) / long * 0.06, last[1] + (last[1] - before[1]) / long * 0.06, 0.017))
tube(house, stick, lambda i, k: (WOOD, DARK, WOOD, LIGHT)[int(chance(i, k, 3.1) * 4)], END)
house.node('body')
export('prop', __file__)
