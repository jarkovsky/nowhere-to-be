# The storks' nest on its pole at the edge of a field: a tarred timber pole with a round staging of planks on four struts, and on it the great heap of
# sticks the storks add to every spring, wider than it is high, lined with hay and whitewashed down one side.
#
# Traced from photographs of a nest on its pole over reeds and of another close to, with a stork on it (iNaturalist, under
# open licences): the nest is two thirds as deep as a stork's legs are long and as wide as the bird is tall and half as
# much again, its sides steep, with loose ends out all round it; the pole is a tenth as thick as the nest is wide.
#
# About the foot of the pole. The storks stand 6.9 m up. X to the right, Y up, Z to the front (see kit/house).
#
#   Blender -b --factory-startup -P models/storknest.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.small.nest import nest  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

POLE, PLANK, STRUT = '#6f5b46', '#8a7459', '#5f4e3d'
STICKS = ['#8b7257', '#6f5942', '#9c8468', '#7c664d', '#a8937a']
CORE, HAY, LIME = '#5e4a36', '#b39a63', '#d9d5c8'
STAGING, RIM = 6.4, 7.0


def build(distant):
    house = House()
    sides = 5 if distant else 8
    ring = lambda r, y: [Vector((math.cos(a) * r, y, math.sin(a) * r)) for a in (2 * math.pi * (k + 0.5) / sides for k in range(sides))]
    house.loft([ring(0.17, -0.6), ring(0.15, 2.5), ring(0.12, STAGING - 0.1)], POLE, 60)
    # Four struts from the pole out to the staging, and its planks, sawn round.
    if not distant:
        for k in range(4):
            a = math.pi / 4 + k * math.pi / 2
            c, s = math.cos(a), math.sin(a)
            house.beam((c * 0.1, STAGING - 0.85, s * 0.1), (c * 0.72, STAGING - 0.09, s * 0.72), 0.07, 0.07, STRUT)
        for z in (-0.42, 0.42):
            house.beam((-0.78, STAGING - 0.11, z), (0.78, STAGING - 0.11, z), 0.09, 0.09, STRUT)
        for n in range(6):
            x = -0.75 + 0.3 * n
            reach = math.sqrt(0.93 ** 2 - min(0.9, abs(x)) ** 2) if abs(x) < 0.9 else 0.3
            house.beam((x, STAGING - 0.04, -reach), (x, STAGING - 0.04, reach), 0.27, 0.05, toned(PLANK, 0.9 + 0.2 * chance(n, 1.1)))
    else:
        house.loft([[Vector((p.x * 7, STAGING - 0.14, p.z * 7)) for p in ring(0.12, 0)], [Vector((p.x * 7.4, STAGING - 0.01, p.z * 7.4)) for p in ring(0.12, 0)]], PLANK, 60)
    nest(house, STAGING - 0.01, RIM, 1.9, 26 if distant else 84, sticks=STICKS, core=CORE, lining=HAY, thick=0.032, distant=distant, around=7 if distant else 12)
    if not distant:
        # Where they have whitewashed it.
        for n in range(5):
            a = 0.5 + n * 0.17
            house.beam((math.cos(a) * 0.9, RIM - 0.1, math.sin(a) * 0.9), (math.cos(a) * (0.97 - 0.03 * (n % 2)), STAGING + 0.16 + 0.12 * (n % 3), math.sin(a) * (0.97 - 0.03 * (n % 2))), 0.06, 0.03, LIME)
    return house


start()
near = build(False).node('nest')
bake_shade([near], floor=False, reach=0.45, darkest=0.55)
far = far_node(build(True), 'far')
seen_as([far], [near])
export('prop', __file__)
