# A low timber post with a lamp let into it, to light the way to a door: a squared baulk with a four-sided top, a notch cut across its front near
# its head, and a small round lamp set in the upper side of the notch that shines down on the lower one. The notch faces the front.
#
# Traced from a larch lighting bollard as sold for parks and footpaths (photograph at startsafety.uk, "single wooden bollard light";
# the size is given with it): 1.15 m high and 0.14 square. In heights of its front face: the notch begins 0.06 under the top, is deepest at 0.11 and
# ends at 0.175, half as deep as it is high; its upper side leans less than its lower one; the top rises 0.025; the lamp is a third as wide as the post,
# in a steel rim. A long crack runs down one side of it. This one has stood out for years and has gone silver.
#
# Blender -b --factory-startup -P models/pathlamp.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import add_point, export, start  # noqa: E402
from kit.house import TO_MODEL, House  # noqa: E402
from kit.wayside import packed  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

SIDE, FACE, END, FRESH, CRACK, STEEL, GLASS = '#8f8373', '#9b8f7e', '#a89b87', '#b39873', '#57493a', '#8d9092', '#fff0cf'
HIGH, W, CUT = 1.15, 0.07, 0.007


def body(house, low):
    """The post as its outline from the side, pushed through from left to right, with its edges taken off and the crack up its left side."""
    top, upper, deep, lower = HIGH - 0.027, HIGH - 0.027 - 0.068, HIGH - 0.027 - 0.127, HIGH - 0.027 - 0.2
    # From the foot of the front up, round the back and down: (out of the front, up, the colour from there to the next).
    line = [(W, low, FACE), (W, lower, FRESH), (W - 0.062, deep, FRESH), (W, upper, FACE), (W, top, END), (0.0, HIGH, END), (-W, top, SIDE), (-W, low, SIDE)]
    faces = []
    loops = []
    for x in (-W, -W + CUT, W - CUT, W):
        edge = CUT if abs(x) == W else 0.0
        loop = []
        for z, y, _ in line:
            inner = z - math.copysign(edge, z) if abs(z) == W else z
            loop.append(Vector((x, y - (0.027 if y == HIGH and edge else 0.0) * (1 if edge else 0), inner)))
        loops.append(loop)
    for one, two in zip(loops, loops[1:]):
        for i, (_, _, tone) in enumerate(line):
            j = (i + 1) % len(line)
            faces.append(([one[i], one[j], two[j], two[i]], tone))
    faces += [(loops[0], SIDE), (loops[-1], SIDE)]
    house.solid(faces)
    return upper, deep


start()
house = House()
upper, deep = body(house, -0.35)
# The lamp in the upper side of the notch.
a, b = Vector((0, upper, W)), Vector((0, deep, W - 0.062))
along = (b - a).normalized()
out = Vector((1, 0, 0)).cross(along)
if out.y > 0:
    out = -out
middle = a.lerp(b, 0.48)


def disc(radius, d):
    return [middle + out * d + (Vector((1, 0, 0)) * math.cos(t) + along * math.sin(t)) * radius for t in (2 * math.pi * k / 10 for k in range(10))]


house.loft([disc(0.027, -0.01), disc(0.027, 0.005), disc(0.021, 0.007)], STEEL)
house.loft([disc(0.0205, 0.0), disc(0.019, 0.009)], GLASS)
# The crack, and two short ones by it.
for x, z, low, high, wide in ((-1, 0.018, 0.12, HIGH - 0.03, 0.0045), (-1, -0.03, 0.5, 0.86, 0.003), (1, -0.012, 0.3, 0.92, 0.0035)):
    house.loft([[Vector((x * (W + d), y, z + s * wide * w)) for s, d in ((-1, -0.01), (1, -0.01), (0, 0.0012))] for y, w in ((low, 0.2), ((low + high) / 2, 1.0), (high, 0.5))], CRACK)
packed(house, 0, 0, 0.13, ['#6a6467', '#7b7472', '#5a5557'], 5)
near = house.node('post')
add_point('lamp', TO_MODEL @ Vector((0, deep + 0.03, W + 0.03)), parent=near)
bake_shade([near], reach=0.3, darkest=0.5)
simple = House()
simple.loft([[Vector((x, y, z)) for x, z in ((-r, -r), (r, -r), (r, r), (-r, r))] for y, r in ((-0.2, W), (HIGH - 0.027, W), (HIGH, 0.01))], SIDE)
far = simple.node('far')
bake_shade([far], reach=0.3, darkest=0.65)
export('prop', __file__)
