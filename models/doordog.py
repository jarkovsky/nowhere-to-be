# The mountain hotel's dog, asleep on the step before the door: a big mountain dog of the brown and white kind, lying on
# its chest with its hips rolled over to one side, its forelegs out in front and its chin between them. Larger than
# life, as the other animals here are (see dog.py), and lying down, which those never do.
#
#   body   it all but the head, lying on the ground over the origin, its front to +Z
#   head   the head with its neck, about the joint it lifts and turns on
#
# Blender -b --factory-startup -P models/doordog.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

BROWN, DEEP, WHITE, BLACK = '#8f5430', '#5f3722', '#efe7da', '#2a2321'
JOINT = (0, 0.24, 0.46)


def tube(house, stations, tone, sides=8, flat=None, side=None, stripe=None):
    """A limb through `stations` of (x, y, z, half width, half height), closed at both ends; no lower than `flat`.
    Its width lies level, or along `side`. A `stripe` (colour, from ring, to ring) runs along the top of it."""
    middles = [Vector(s[:3]) for s in stations]
    rings = []
    for i, (x, y, z, wide, high) in enumerate(stations):
        along = (middles[min(i + 1, len(middles) - 1)] - middles[max(i - 1, 0)]).normalized()
        across = Vector((0, 1, 0)).cross(along) if side is None else Vector(side) - along * along.dot(Vector(side))
        across.normalize()
        up = along.cross(across)
        ring = []
        for k in range(sides):
            a = 2 * math.pi * (k + (0.5 if stripe is None else 0)) / sides
            p = middles[i] + across * (math.cos(a) * wide) + up * (math.sin(a) * high)
            if flat is not None:
                p.y = max(flat, p.y)
            ring.append(p)
        rings.append(ring)
    if stripe is None:
        house.loft(rings, tone, 180)
        return
    faces = [(rings[0][::-1], tone), (rings[-1], tone)]
    for i in range(len(rings) - 1):
        for k in range(sides):
            n = (k + 1) % sides
            top = 2 * k + 1 == sides // 2 and stripe[1] <= i < stripe[2]
            faces.append(([rings[i][k], rings[i][n], rings[i + 1][n], rings[i + 1][k]], stripe[0] if top else tone))
    house.solid(faces, 180)


def ball(house, at, radii, tone, sides=6, rings=4):
    """An egg with its middle `at`, its poles before and behind."""
    x, y, z = at
    a, b, c = radii
    turns = [math.pi * (i + 0.4) / (rings - 0.2) for i in range(rings)]
    tube(house, [(x, y, z - c * math.cos(t), a * math.sin(t), b * math.sin(t)) for t in turns], tone, sides)


start()
house = House()
# The trunk, deepest at the shoulders, sinking on to its side at the hips.
tube(house, [(-0.05, 0.13, -0.66, 0.07, 0.08), (-0.05, 0.16, -0.6, 0.17, 0.15), (-0.04, 0.19, -0.44, 0.245, 0.19), (-0.01, 0.19, -0.16, 0.245, 0.19),
             (0, 0.21, 0.12, 0.255, 0.215), (0, 0.23, 0.33, 0.235, 0.215), (0, 0.22, 0.47, 0.16, 0.16), (0, 0.21, 0.53, 0.07, 0.08)], BROWN, 10, 0.0)
# The white breast, and the white of the forelegs lying out in front.
tube(house, [(0, 0.11, 0.2, 0.1, 0.1), (0, 0.13, 0.36, 0.185, 0.13), (0, 0.15, 0.5, 0.155, 0.13), (0, 0.15, 0.57, 0.07, 0.07)], WHITE, 8, 0.0)
for side in (-1, 1):
    tube(house, [(side * 0.2, 0.17, 0.14, 0.05, 0.08), (side * 0.215, 0.15, 0.22, 0.085, 0.13), (side * 0.2, 0.09, 0.36, 0.075, 0.085)], BROWN, 7, 0.0)
    tube(house, [(side * 0.2, 0.085, 0.3, 0.055, 0.06), (side * 0.18, 0.065, 0.5, 0.055, 0.06), (side * 0.155, 0.055, 0.7, 0.052, 0.052),
                 (side * 0.15, 0.055, 0.78, 0.07, 0.056), (side * 0.15, 0.05, 0.86, 0.066, 0.05), (side * 0.15, 0.04, 0.9, 0.035, 0.03)], WHITE, 7, 0.0)
# The hips are over on the left, so both hind feet come out on the right.
tube(house, [(0.17, 0.17, -0.6, 0.06, 0.08), (0.215, 0.18, -0.5, 0.12, 0.155), (0.25, 0.16, -0.34, 0.125, 0.15), (0.265, 0.12, -0.18, 0.085, 0.1), (0.26, 0.1, -0.1, 0.03, 0.04)],
     BROWN, 8, 0.0)
tube(house, [(0.3, 0.07, -0.52, 0.04, 0.045), (0.335, 0.06, -0.36, 0.055, 0.055), (0.35, 0.055, -0.14, 0.048, 0.05)], BROWN, 6, 0.0)
tube(house, [(0.35, 0.055, -0.18, 0.05, 0.052), (0.35, 0.05, -0.04, 0.062, 0.052), (0.345, 0.04, 0.04, 0.034, 0.032)], WHITE, 6, 0.0)
tube(house, [(0.3, 0.045, -0.66, 0.04, 0.045), (0.41, 0.045, -0.56, 0.05, 0.046), (0.47, 0.045, -0.42, 0.058, 0.046), (0.48, 0.035, -0.34, 0.03, 0.03)], WHITE, 6, 0.0)
# The tail, heavy with hair, swept round along the other side, and white at its tip.
tube(house, [(-0.06, 0.12, -0.62, 0.05, 0.06), (-0.14, 0.08, -0.74, 0.075, 0.075), (-0.28, 0.07, -0.74, 0.085, 0.07), (-0.39, 0.065, -0.62, 0.08, 0.065), (-0.41, 0.06, -0.48, 0.06, 0.055)],
     BROWN, 7, 0.0)
tube(house, [(-0.41, 0.06, -0.52, 0.058, 0.053), (-0.4, 0.05, -0.4, 0.05, 0.045), (-0.37, 0.035, -0.28, 0.014, 0.014)], WHITE, 6, 0.0)
body = house.node('body')

# --- The head -----------------------------------------------------------------------------------------------------------------------------
house = House()
X, Y, Z = JOINT
at = lambda *stations: [(x, Y + y, Z + z, wide, high) for x, y, z, wide, high in stations]
tube(house, at((0, -0.04, -0.2, 0.1, 0.09), (0, -0.02, -0.12, 0.17, 0.15), (0, 0.03, 0.0, 0.165, 0.15), (0, 0.07, 0.1, 0.17, 0.145), (0, 0.065, 0.19, 0.14, 0.12), (0, 0.05, 0.25, 0.08, 0.075)),
     BROWN, 10, stripe=(WHITE, 2, 5))
# The muzzle and the lips hanging at its sides, which the blaze between the eyes runs down to.
tube(house, at((0, 0.02, 0.16, 0.09, 0.07), (0, 0.022, 0.23, 0.105, 0.085), (0, 0.012, 0.33, 0.092, 0.075), (0, 0.01, 0.4, 0.075, 0.062), (0, 0.01, 0.43, 0.035, 0.035)), WHITE, 8)
ball(house, (0, Y + 0.05, Z + 0.425), (0.036, 0.028, 0.026), BLACK)
for side in (-1, 1):
    ball(house, (side * 0.088, Y + 0.118, Z + 0.212), (0.02, 0.02, 0.018), BLACK, 5, 3)
    # An ear: a soft flap from the side of the skull, hanging over the cheek.
    tube(house, at((side * 0.115, 0.165, 0.02, 0.055, 0.03), (side * 0.172, 0.135, 0.025, 0.08, 0.028), (side * 0.196, 0.05, 0.045, 0.085, 0.022), (side * 0.19, -0.045, 0.06, 0.045, 0.014)), DEEP, 6, side=(0, 0, 1))
head = house.node('head', JOINT)

bake_shade([body, head], reach=0.3, darkest=0.55)
export('prop', __file__)
