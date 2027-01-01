# What goes round with the cable of the chair lift: a chair for two, and the big wheel the cable turns about at each end.
#
# Traced from the chair lift from Ráztoka up to Pustevny in the Beskids (eight photographs on Wikimedia Commons: the
# chairs from the chair behind, the top station with its wheel, a pylon): blue tubes, one from the grip out round the
# wheels of the pylon and back in a long curve to one side of the seat, a thinner one straight down to the other; a
# seat and back of slats, the bar swung up; a little yellow plate for the number, which is left off.
#
#   chair   a chair, its grip on the cable at the origin, facing +Z, the way it goes
#   wheel   a wheel, 4.6 m across to the cable, turning about the upright through its own middle
#
# The two stand six metres apart in the file. Each is set down alone, about its own origin, many times over: no far shapes.
#
# Blender -b --factory-startup -P models/liftchair.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh  # noqa: E402
from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

BLUE, DEEP, SLAT, GRIP, PLATE = '#2f6fae', '#285f96', '#4a4038', '#6d7378', '#e3c23f'
RIM, SPOKE, TYRE = '#9aa1a5', '#aab1b5', '#35383b'
SEAT = -2.45  # LIFT.drop in src/world/alpine.js
R = 2.3  # half of LIFT.gauge
AWAY = 6.0
HIGH = 2.5  # how high the cable is in the file, so that the chair stands on the ground


def raised(house, name, x=0.0):
    """The node of what was drawn about the cable's own height, lifted to where that is in the file."""
    bmesh.ops.translate(house.shape, verts=house.shape.verts[:], vec=(0, 0, HIGH))  # up, in Blender's own axes
    return house.node(name, (x, HIGH, 0))


start()
house = House()
# The grip and the two tubes, which hang back so that the seat is under the cable. The side that bows out is the one away
# from the pylon, going up as well as going down.
house.box((-0.06, -0.09, -0.24), (0.06, 0.07, 0.24), GRIP, soft=True)
house.pipe([(0, -0.03, 0), (-0.17, -0.12, -0.03), (-0.2, -0.42, -0.1), (-0.02, -0.85, -0.2), (0.42, -1.3, -0.28), (0.63, -1.75, -0.31), (0.64, SEAT + 0.02, -0.3)], 0.034, BLUE, 4, 180)
house.pipe([(-0.19, -0.38, -0.09), (-0.5, -1.0, -0.22), (-0.64, -1.5, -0.3), (-0.64, SEAT + 0.02, -0.3)], 0.026, BLUE, 4, 180)
house.box((-0.42, -1.16, -0.27), (-0.14, -1.0, -0.245), PLATE, soft=True)
# The seat and its back, and the arms from one to the other.
house.box((-0.66, SEAT - 0.05, -0.32), (0.66, SEAT, 0.16), SLAT)
house.box((-0.63, SEAT + 0.14, -0.35), (0.63, SEAT + 0.5, -0.31), DEEP)
for k in (-1, 1):
    house.pipe([(k * 0.65, SEAT + 0.34, -0.3), (k * 0.65, SEAT + 0.32, 0.08), (k * 0.65, SEAT - 0.02, 0.14)], 0.022, BLUE, 3, 180)
# The bar, swung up over the heads, with its rest for the feet.
house.pipe([(-0.62, SEAT + 0.62, -0.3), (-0.56, SEAT + 1.12, 0.0), (0.56, SEAT + 1.12, 0.0), (0.62, SEAT + 0.62, -0.3)], 0.02, BLUE, 3, 180)
chair = raised(house, 'chair')


def round_at(radius, y, sides=20):
    return [Vector((AWAY + math.sin(2 * math.pi * k / sides) * radius, y, math.cos(2 * math.pi * k / sides) * radius)) for k in range(sides)]


# The wheel: a rim with a groove for the cable lined in rubber, spokes of folded sheet and a hub. The cable runs 0.34 m
# under its middle.
SIDES = 20
rings = [round_at(r, y) for r, y in ((R - 0.17, -0.44), (R + 0.1, -0.44), (R + 0.1, -0.38), (R - 0.02, -0.34), (R + 0.1, -0.28), (R + 0.1, -0.22), (R - 0.17, -0.22))]
tones = [RIM, RIM, TYRE, TYRE, RIM, RIM, RIM]
house.solid([([one[i], one[(i + 1) % SIDES], two[(i + 1) % SIDES], two[i]], tone)
             for one, two, tone in zip(rings, rings[1:] + rings[:1], tones) for i in range(SIDES)], 40)
for k in range(10):
    a = 2 * math.pi * k / 10
    out, side = Vector((math.sin(a), 0, math.cos(a))), Vector((math.cos(a), 0, -math.sin(a)))
    middle = Vector((AWAY, 0, 0))
    ends = []
    for r, y, wide, deep in ((0.24, 0.0, 0.05, 0.2), (R - 0.12, -0.33, 0.075, 0.1)):
        at = middle + out * r + Vector((0, y, 0))
        ends.append([at - side * wide + Vector((0, -deep / 2, 0)), at + side * wide + Vector((0, -deep / 2, 0)), at + Vector((0, deep / 2, 0))])
    house.loft(ends, SPOKE)
house.lathe((AWAY, 0, 0), [(0.3, -0.3), (0.34, -0.24), (0.34, 0.12), (0.17, 0.2), (0.14, 0.34)], GRIP, 10, 40)
wheel = raised(house, 'wheel', AWAY)

bake_shade([chair], reach=0.4, darkest=0.7)
bake_shade([wheel], reach=0.5, darkest=0.65)
export('prop', __file__)
