# The windsock of a bush airstrip: a gum pole, whitewashed at its foot, with a steel swivel on top that holds a hoop out on four stays,
# and the sock on the hoop, in three stripes that hang one from the other.
#
# Traced from photographs of windsocks at small grass strips (Wikimedia Commons, from geograph.org.uk: Badminton, Crowfield).
# There the sock is 2.4 to 2.6 times as long as its mouth is wide and a little under half as wide at its end; the mouth stands off
# the pole by two thirds of its own width; the pole is seven times as high as the mouth is wide. The cloth is sewn in rings, sags
# between them and is creased along its underside, and it goes over the hoop with a hem.
# It stands 5.2 m high to the swivel. The mouth is 0.8 m across, the sock 2.5 m long.
#
#   pole           the pole and its footing
#     swivel       turns about the pole: the head, the stays and the hoop. The sock trails behind it
#       sock.1     hinged at the hoop
#         sock.2   hinged at the end of the one before
#           sock.3
#
#   Blender -b --factory-startup -P models/bushwindsock.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit.bush.things import bar, chance, lathe, together  # noqa: E402

COLOURS = ['#8d7a62', '#e9e4d8', '#c9c2b2', '#5d5f5a', '#c4412c', '#f1ece0']
WOOD, WHITE, EARTHY, STEEL, RED, CREAM = range(6)

TOP = 5.2
MOUTH, OUT, LONG = 0.4, 0.55, 0.84
#: How much narrower the sock gets in a metre.
TAPER = 0.043 / 0.42


def crooked(radius, angle, height):
    """A pole that grew: never quite straight, nor quite round."""
    return radius * (1 + 0.07 * math.sin(3 * angle + height)), angle, height


pole = lathe([(0.1, 0.2), (0.097, 0.5), (0.092, 1.1), (0.088, 1.12), (0.08, 2.2), (0.071, 3.4), (0.064, 4.5), (0.058, 5.06)], 9,
             [WHITE, WHITE, WHITE, WOOD, WOOD, WOOD, WOOD], place=crooked)
for p in pole.points:
    sway = 0.03 * math.sin(math.pi * max(p.z, 0) / 5.06)
    p.x += sway
    p.y -= 0.6 * sway
# The footing, cast in a cut drum and whitewashed, with earth splashed up it.
pole.add(lathe([(0.35, -0.15), (0.355, 0.07), (0.35, 0.21), (0.325, 0.25), (0.12, 0.29)], 14, [EARTHY, WHITE, WHITE, WHITE]))
# Two straps and a collar where the head goes on.
for height, reach in ((4.62, 0.071), (4.9, 0.068)):
    pole.add(lathe([(reach, height), (reach, height + 0.045)], 9, STEEL))
pole.add(lathe([(0.066, 5.0), (0.066, 5.1), (0.03, 5.115)], 9, STEEL))

swivel = lathe([(0.05, 5.125), (0.05, 5.29), (0.036, 5.31)], 10, STEEL)
for k in range(4):
    a = math.radians(45 + 90 * k)
    x, z = math.cos(a), math.sin(a)
    swivel.add(bar((x * 0.03, -0.02, TOP + z * 0.03), (x * 0.372, -OUT, TOP + z * 0.372), 0.0105, sides=5, slot=STEEL))
# A weight out in front that keeps it level.
swivel.add(bar((0, 0.02, TOP), (0, 0.34, TOP), 0.012, sides=5, slot=STEEL))
swivel.add(bar((0, 0.3, TOP), (0, 0.4, TOP), 0.034, sides=8, slot=STEEL))


def turned_back(shape, start):
    """Lays a shape turned about the Z axis along the way the sock trails, its foot at `start`."""
    shape.points = [Vector((p.x, start - p.z, TOP + p.y)) for p in shape.points]
    return shape


hoop = lathe([(0.392, -0.014), (0.392, 0.014), (0.36, 0.014), (0.36, -0.014)], 16, STEEL, closed=True)
swivel.add(turned_back(hoop, -OUT))


def stripe(which):
    """One of the three: a red ring and a white one, with an inside and an outside, narrowing, sagging between the seams."""
    first = which * LONG
    wide = MOUTH - first * TAPER
    # Each comes out of the one before it, so that no gap opens when they hang at an angle.
    begin = -0.05 if which else -0.03
    tuck = 0.016 if which else 0.0
    marks = [(begin, -tuck), (0.05, -tuck * 0.6), (0.2, 0.012), (0.42, -0.004), (0.62, 0.012), (0.8, 0.0), (LONG, -0.003)]
    outside = [(wide - max(along, 0) * TAPER + swell, along) for along, swell in marks]
    inside = [(r - 0.009, along) for r, along in (outside[-1], outside[3], outside[0])]
    ring = [RED, RED, RED, CREAM, CREAM, CREAM, CREAM, CREAM, RED, RED]

    def place(radius, angle, along):
        # Up is a quarter turn round. The cloth is drawn tight above and hangs in folds below, more of them the further back.
        below = max(0.0, -math.sin(angle))
        between = math.sin(math.pi * min(max(along, 0) / LONG, 1)) ** 2
        fold = 0.02 * between * below * math.sin(9 * angle + which * 2 + along * 7)
        return radius * (1 + 0.05 * between * below) + fold, angle, along

    shape = lathe(outside + inside, 16, ring, closed=True, place=place)
    if which == 2:
        # Its end has been in the wind for years.
        for index, p in enumerate(shape.points):
            if p.z > LONG - 0.01:
                p.z += 0.05 * (chance(index % 16, 3) - 0.6)
    return turned_back(shape, -OUT - first)


together(__file__, 'prop', COLOURS,
         {'pole': pole, 'swivel': swivel, 'sock.1': stripe(0), 'sock.2': stripe(1), 'sock.3': stripe(2)},
         {'swivel': (0, 0, TOP), 'sock.1': (0, -OUT, TOP), 'sock.2': (0, -OUT - LONG, TOP), 'sock.3': (0, -OUT - 2 * LONG, TOP)},
         {'swivel': 'pole', 'sock.1': 'swivel', 'sock.2': 'sock.1', 'sock.3': 'sock.2'},
         dict(reach=0.6, darkest=0.55, under=0.24), alone=('swivel', 'sock.1', 'sock.2', 'sock.3'))
