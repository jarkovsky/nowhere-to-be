# A touring bicycle: a diamond frame with a level-looking top tube that falls a little to the saddle, straight forks,
# bright mudguards, a carrier over the back wheel, a flat bar on a high stem and a brown leather saddle.
#
# Traced from "13-04-23-reiserad-RalfR-01.jpg" on Wikimedia Commons, which shows one square from the side.
# Taken from it, with the 0.7 m of the wheels as the measure:
#   - the hubs 1.08 m apart and 0.35 m up; the cranks' axle 0.28 m up, 0.1 m behind the middle
#   - the head tube from 0.74 to 0.89 m, leaning back a quarter of its height; the saddle's tube meets the top one at 0.79 m
#   - the saddle's top at 1.0 m, the bar's grips at 1.03 m
#   - the frame's tubes thick and blue, 4 cm and more; fork, rims, guards, stem and seat post bright
#   - the back carrier level with the wheel's top, on two struts a side down to the hub
# The front carrier, the lamps and the stand are left off, and it has half the spokes.
#
#   frame   the frame, in white: the game paints it
#   rest    all else; far.frame and far.rest are the two from far off
#
# It stands upright with its front wheel towards +Z, Y up (see kit/house); whoever sets it down leans it.
#
# Blender -b --factory-startup -P models/bicycle.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node  # noqa: E402
from kit.house import House  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

WHITE, BLACK, BRIGHT, STEEL, LEATHER = '#ffffff', '#2b2c2c', '#c4c8c8', '#8f9594', '#6b3a28'
HUBS = (0.54, -0.54)
UP, CRANKS = 0.35, (-0.1, 0.28)
HEAD_LOW, HEAD_TOP, SEAT = (0.35, 0.735), (0.29, 0.9), (-0.262, 0.785)

start()
frame, rest = House(), House()


def at(z, y, x=0.0):
    return (x, y, z)


def hoop(house, z, radius, thick, wide, colour, count, first=0.0, turn=360.0, sides=4, edge=0.5):
    """A hoop about a hub, or a part of one from `first` degrees (0 is ahead, 90 up) on for `turn`. With `edge` at 0 it
    has an edge outwards and one inwards, as a tyre and a rim have, and otherwise a flat face."""
    whole = turn >= 360
    rings = []
    for k in range(count if whole else count + 1):
        a = math.radians(first + turn * k / count)
        ring = []
        for c in range(sides):
            b = 2 * math.pi * (c + edge) / sides
            reach = 1.414 if edge else 1.15
            r = radius + math.cos(b) * thick * reach / 2
            ring.append(Vector((math.sin(b) * wide * reach / 2, UP + math.sin(a) * r, z + math.cos(a) * r)))
        rings.append(ring)
    if not whole:
        house.loft(rings, colour, 50)
        return
    faces = []
    for one, two in zip(rings, rings[1:] + rings[:1]):
        for i in range(sides):
            j = (i + 1) % sides
            faces.append(([one[i], one[j], two[j], two[i]], colour))
    house.solid(faces, 50)


for z in HUBS:
    hoop(rest, z, 0.329, 0.04, 0.042, BLACK, 20, edge=0)
    hoop(rest, z, 0.303, 0.018, 0.026, BRIGHT, 20, edge=0)
    rest.pipe([at(z, UP, -0.05), at(z, UP, 0.05)], 0.026, STEEL, sides=6)
    for k in range(8):
        a, side = math.radians(22.5 + 45 * k), 0.022 * (1 if k % 2 else -1)
        rest.pipe([at(z + math.cos(a) * 0.018, UP + math.sin(a) * 0.018, side), at(z + math.cos(a) * 0.3, UP + math.sin(a) * 0.3, side * 0.2)], 0.0035, BRIGHT, sides=3)
# The guards: from the forks forward over the wheel, and from the cranks back over the other.
hoop(rest, HUBS[0], 0.362, 0.006, 0.05, BRIGHT, 8, first=68, turn=108)
hoop(rest, HUBS[1], 0.362, 0.006, 0.05, BRIGHT, 10, first=20, turn=150)

# The frame: top, down and seat tubes, the head, and the stays either side of the back wheel.
for a, b, r in ((HEAD_TOP, SEAT, 0.019), (HEAD_LOW, CRANKS, 0.024), (SEAT, CRANKS, 0.019)):
    drop = -0.03 if a is HEAD_TOP else 0.03 if a is HEAD_LOW else 0
    frame.pipe([at(a[0], a[1] + drop), at(*b)], r, WHITE, sides=7)
frame.pipe([at(HEAD_LOW[0] + 0.006, HEAD_LOW[1] - 0.012), at(HEAD_TOP[0] - 0.004, HEAD_TOP[1] + 0.012)], 0.025, WHITE, sides=8)
for side in (-1, 1):
    frame.pipe([at(SEAT[0], SEAT[1] - 0.05, side * 0.016), at(HUBS[1], UP, side * 0.06)], 0.01, WHITE, sides=5)
    frame.pipe([at(CRANKS[0], CRANKS[1], side * 0.02), at(HUBS[1], UP, side * 0.06)], 0.011, WHITE, sides=5)
frame.pipe([at(*CRANKS, -0.04), at(*CRANKS, 0.04)], 0.027, WHITE, sides=8)
# The fork: a crown under the head and two straight blades.
rest.box((-0.06, HEAD_LOW[1] - 0.045, HEAD_LOW[0] - 0.015), (0.06, HEAD_LOW[1] - 0.008, HEAD_LOW[0] + 0.035), STEEL)
for side in (-1, 1):
    rest.pipe([at(HEAD_LOW[0] + 0.01, HEAD_LOW[1] - 0.02, side * 0.048), at(HUBS[0], UP, side * 0.05)], 0.014, BRIGHT, sides=6)
# The stem and the bar, with its grips swept back.
rest.pipe([at(HEAD_TOP[0] - 0.003, HEAD_TOP[1]), at(HEAD_TOP[0] - 0.025, 0.985), at(HEAD_TOP[0] + 0.05, 1.015)], 0.016, BRIGHT, sides=6)
rest.pipe([at(0.27, 1.03, -0.3), at(0.335, 1.02, -0.17), at(0.34, 1.015, 0), at(0.335, 1.02, 0.17), at(0.27, 1.03, 0.3)], 0.012, STEEL, sides=5)
for side in (-1, 1):
    rest.pipe([at(0.262, 1.032, side * 0.315), at(0.305, 1.026, side * 0.215)], 0.018, LEATHER, sides=6)
# The saddle on its post: narrow before, broad behind.
rest.pipe([at(SEAT[0], SEAT[1] - 0.03), at(SEAT[0] - 0.055, 0.955)], 0.014, BRIGHT, sides=6)
rings = []
for z, half, top, low in ((-0.15, 0.018, 0.985, 0.955), (-0.24, 0.034, 0.988, 0.942), (-0.34, 0.075, 0.996, 0.945), (-0.41, 0.084, 1.004, 0.955), (-0.43, 0.06, 1.0, 0.972)):
    rings.append([Vector((-half, low, z)), Vector((-half * 0.9, top - 0.008, z)), Vector((0, top, z)), Vector((half * 0.9, top - 0.008, z)), Vector((half, low, z))])
rest.loft(rings, LEATHER, 60)
# The cranks with their wheel, and the pedals.
for side, way in ((-1, 1), (1, -1)):
    foot = (CRANKS[0] + way * 0.12, CRANKS[1] - way * 0.12)
    rest.beam(at(*CRANKS, side * 0.055), at(*foot, side * 0.06), 0.016, 0.026, BLACK, up=(1, 0, 0))
    rest.box((side * 0.1 - 0.04, foot[1] - 0.011, foot[0] - 0.035), (side * 0.1 + 0.04, foot[1] + 0.011, foot[0] + 0.035), BLACK)
rest.pipe([at(*CRANKS, 0.046), at(*CRANKS, 0.052)], 0.09, BLACK, sides=14, crease=40)
for y in (0.085, -0.055):
    rest.pipe([at(CRANKS[0], CRANKS[1] + y, 0.049), at(HUBS[1], UP + y * 0.45, 0.049)], 0.005, BLACK, sides=3)
# The carrier: a level grid over the back guard, on struts from the hub.
TOP = 0.755
for x in (-0.06, 0, 0.06):
    rest.pipe([at(-0.33, TOP, x), at(-0.72, TOP, x)], 0.006, BLACK, sides=4)
for z in (-0.34, -0.52, -0.71):
    rest.pipe([at(z, TOP - 0.002, -0.066), at(z, TOP - 0.002, 0.066)], 0.006, BLACK, sides=4)
for side in (-1, 1):
    for z in (-0.44, -0.66):
        rest.pipe([at(HUBS[1], UP + 0.02, side * 0.068), at(z, TOP, side * 0.062)], 0.006, BLACK, sides=4)
    rest.pipe([at(-0.34, TOP, side * 0.05), at(SEAT[0] - 0.03, SEAT[1] - 0.05, side * 0.02)], 0.005, BLACK, sides=3)
near = [frame.node('frame'), rest.node('rest')]
bake_shade(near, reach=0.35, darkest=0.6)

# From far off: the wheels as hoops, the frame's tubes, the saddle, the bar and the carrier.
for z in HUBS:
    hoop(rest, z, 0.322, 0.056, 0.042, BLACK, 12, sides=3)
for a, b, r in ((HEAD_TOP, SEAT, 0.022), (HEAD_LOW, CRANKS, 0.026), (SEAT, CRANKS, 0.022), (SEAT, (HUBS[1], UP), 0.02), (CRANKS, (HUBS[1], UP), 0.02)):
    frame.pipe([at(a[0], a[1] - 0.02), at(*b)], r, WHITE, sides=3)
rest.pipe([at(HUBS[0], UP), at(HEAD_TOP[0], HEAD_TOP[1]), at(0.3, 1.015)], 0.024, BRIGHT, sides=3)
rest.pipe([at(*SEAT), at(SEAT[0] - 0.055, 0.955)], 0.02, BRIGHT, sides=3)
rest.box((-0.3, 1.005, 0.285), (0.3, 1.035, 0.325), STEEL)
rest.box((-0.07, 0.95, -0.42), (0.07, 1.0, -0.2), LEATHER)
rest.box((-0.07, TOP - 0.02, -0.72), (0.07, TOP + 0.005, -0.33), BLACK)
far = [far_node(frame, 'far.frame'), far_node(rest, 'far.rest')]
bake_shade(far, reach=0.35, darkest=0.8)
export('prop', __file__)
