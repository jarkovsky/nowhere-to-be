# A thin tree that beavers felled: it lies beside the stump it was cut from, by a pond they live in.
#
# Traced from two that lie beside their stumps, by a river and in a wood:
#   https://commons.wikimedia.org/wiki/File:Tree_gnawed_at_by_european_beaver_01.jpg
#   https://commons.wikimedia.org/wiki/File:A_tree_gnawed_by_a_beaver_in_Dübener_Heide.jpg
# What the photographs give:
#   - the butt narrows to a blunt end over nearly twice its thickness, in shallow bites, and is paler than all the rest
#   - behind it the bark is eaten off in ragged tongues, longer on one side; further along the trunk keeps it, grey
#   - the boughs are bitten off a hand from the trunk, each to a slanting pale end
#
# It is 4.5 m long and 0.26 m through at the butt, along X from the butt's point at the origin, its underside at the ground.
#
# Blender -b --factory-startup -P models/gnawedtrunk.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, chance  # noqa: E402

SIDES = 9
SILVER, GREY, PALE, FRESH, BITE = '#c9c2b2', '#aba392', '#d6ccb4', '#dcc193', '#c7a673'
BARK, BARK_DARK, BARK_LIGHT = '#8b8272', '#756c5e', '#9d9584'
#: How far along it each ring is, how thick it is there, and how the middle of it bends to the side and up from the ground.
RINGS = [
    (0.0, 0.03, 0.0, 0.0), (0.1, 0.062, 0.0, 0.0), (0.24, 0.092, 0.0, 0.0), (0.42, 0.128, 0.0, 0.0),
    (0.95, 0.125, 0.03, 0.01), (1.7, 0.114, 0.09, 0.03), (2.5, 0.1, 0.1, 0.02), (3.3, 0.085, 0.06, 0.03),
    (3.95, 0.07, -0.03, 0.07), (4.45, 0.055, -0.12, 0.12),
]
BITTEN = 3


def ring(i):
    x, r, side, up = RINGS[i]
    points = []
    for k in range(SIDES):
        a = 2 * math.pi * k / SIDES
        # A bite goes in between two ribs, and those of the next row lie across them.
        by = (1.1 if (k + i) % 2 else 0.84) if 0 < i < BITTEN else 0.96 + 0.08 * chance(i, k, 1.7)
        points.append(Vector((x + (0.02 * ((k + i) % 2) if 0 < i < BITTEN else 0), 0.125 + up + r * by * math.sin(a), side + r * by * math.cos(a))))
    return points


def tone(i, k):
    """Between ring i and the next."""
    if i < BITTEN:
        return (FRESH, BITE)[(i + k) % 2]
    # The tongues where the bark is gone: two lengths of it on one side, one on the other, and a few patches on.
    bare = i == 3 and k not in (6, 7) or i == 4 and k in (1, 2, 3) or i > 4 and chance(i, k, 4.3) > 0.88
    return (SILVER, GREY, PALE)[int(chance(i, k, 8.1) * 3)] if bare else (BARK, BARK_DARK, BARK_LIGHT)[int(chance(i, k, 2.9) * 3)]


def stub(house, i, angle, long, thick):
    """What is left of a bough that stood out of the trunk at ring i, bitten off on a slant."""
    x, r, side, up = RINGS[i]
    foot = Vector((x, 0.125 + up, side))
    out = Vector((0.5, math.sin(angle), math.cos(angle))).normalized()
    across = out.cross(Vector((1, 0, 0))).normalized()
    over = across.cross(out)
    start_at, end = foot + out * r * 0.5, foot + out * (r + long)
    rings = []
    for at, width, slant in ((start_at, thick, 0), (end, thick * 0.85, 0.9)):
        turn = [2 * math.pi * k / 6 for k in range(6)]
        rings.append([at + across * math.cos(t) * width + over * math.sin(t) * width + out * math.sin(t) * width * slant for t in turn])
    faces = [(rings[0], BARK), (rings[1], FRESH)]
    faces += [([rings[0][k], rings[0][(k + 1) % 6], rings[1][(k + 1) % 6], rings[1][k]], (BARK, BARK_DARK)[k % 2]) for k in range(6)]
    house.solid(faces, 50)


start()
house = House()
rings = [ring(i) for i in range(len(RINGS))]
faces = [(rings[0], FRESH), (rings[-1], FRESH)]
for i, (one, two) in enumerate(zip(rings, rings[1:])):
    faces += [([one[k], one[(k + 1) % SIDES], two[(k + 1) % SIDES], two[k]], tone(i, k)) for k in range(SIDES)]
house.solid(faces, 45)
for i, angle, long, thick in ((5, 1.2, 0.16, 0.035), (6, 2.5, 0.12, 0.03), (7, 0.5, 0.22, 0.03), (8, 1.9, 0.3, 0.024)):
    stub(house, i, angle, long, thick)
house.node('body')
export('prop', __file__)
