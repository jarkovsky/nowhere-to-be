# The stop at the end of a branch line: a heavy beam on two trestles of old rails, with the blue and white diamond
# that forbids a train to go on.
#
# Traced from the one at the end of the line at Malá Morávka:
# commons.wikimedia.org/wiki/File:Malá_Morávka,_nádraží,_zarážedlo,_zpříma.jpg and ..._zarážedlo,_boční.jpg:
#   the beam 2.5 m long, 0.3 m high and nearly as deep, tarred, its ends cracked; each trestle two lengths of rail that
#   lean together under the beam, one foot before it and one behind, rusty; on the middle of the beam's face the
#   diamond, white sheet with a blue one inside, in two halves with a seam between them, a good half metre across
#
# Its origin is between the rails on top of the sleepers, and trains come from the front.
#
# X is to the right as one looks at the front, Y up, Z out of the front (see kit/house).
#
# Blender -b --factory-startup -P models/bufferstop.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

TAR, ENDS, RUST, WORN, WHITE, BLUE, BOLT = '#4b3a2f', '#75604c', '#6b4636', '#8a6a55', '#e9e6dc', '#4f86c4', '#3d3732'
HIGH, DEEP, LONG = 0.3, 0.26, 2.5
BEAM = 1.12


def rail(house, foot, head, tone):
    """A length of old rail from one point to another: a foot, a web and a head, its head outwards."""
    foot, head = Vector(foot), Vector(head)
    run = (head - foot).normalized()
    side = Vector((1, 0, 0))
    out = run.cross(side).normalized()
    if out.y < 0:
        out = -out
    section = [(-0.06, -0.07), (0.06, -0.07), (0.06, -0.055), (0.012, -0.035), (0.012, 0.03), (0.034, 0.04), (0.034, 0.07), (-0.034, 0.07), (-0.034, 0.04), (-0.012, 0.03), (-0.012, -0.035), (-0.06, -0.055)]
    house.loft([[at + side * u + out * v for u, v in section] for at in (foot, head)], tone)


start()
house = House()
for k, x in enumerate((-0.72, 0.72)):
    for s in (-1, 1):
        # They lean together and pass each other under the beam, one a hand further out than the other.
        rail(house, (x + s * 0.045, -0.32, s * 0.72), (x + s * 0.045, BEAM - 0.1, -s * 0.0), RUST if (k + s) % 2 else toned(RUST, 1.12))
    # The iron that holds the beam, and its bolts.
    house.box((x - 0.14, BEAM - 0.19, -0.16), (x + 0.14, BEAM - 0.14, 0.16), RUST)
    for dx in (-0.08, 0.08):
        house.box((x + dx - 0.025, BEAM - 0.03, DEEP / 2 - 0.01), (x + dx + 0.025, BEAM + 0.02, DEEP / 2 + 0.02), BOLT)
# The beam, its edges worn off.
c = 0.025
section = [(-HIGH / 2 + c, -DEEP / 2), (HIGH / 2 - c, -DEEP / 2), (HIGH / 2, -DEEP / 2 + c), (HIGH / 2, DEEP / 2 - c), (HIGH / 2 - c, DEEP / 2), (-HIGH / 2 + c, DEEP / 2), (-HIGH / 2, DEEP / 2 - c), (-HIGH / 2, -DEEP / 2 + c)]
rings = []
for k, x in enumerate((-LONG / 2, -LONG / 2 + 0.5, -0.1, 0.6, LONG / 2 - 0.3, LONG / 2)):
    rings.append([(x, BEAM + y + 0.012 * (chance(k, i) - 0.5), z + 0.012 * (chance(k, i, 2) - 0.5)) for i, (y, z) in enumerate(section)])
house.loft(rings, [TAR, TAR, toned(TAR, 1.15), TAR, toned(TAR, 0.95), TAR, TAR, TAR], ends=ENDS)
# Two straps round its ends, against the cracks.
for x in (-1.1, 1.08):
    house.loft([[(x + dx, BEAM + y * 1.07, z * 1.07) for y, z in section] for dx in (0, 0.06)], BOLT)
# The diamond, in two halves.
Z = DEEP / 2 + 0.02
TALL, WIDE, MID = 0.4, 0.36, BEAM + 0.05
house.beam((0, MID - 0.3, Z + 0.005), (0, MID + 0.3, Z + 0.005), 0.05, 0.03, BOLT, up=(0, 0, 1), soft=False)
for s in (-1, 1):
    for grow, z0, z1, tone in ((1.0, 0.02, 0.034, WHITE), (0.56, 0.03, 0.042, BLUE)):
        corners = [(-WIDE * grow, 0.004), (WIDE * grow, 0.004), (0, TALL * grow)]
        corners = [(u, MID + s * v) for u, v in corners]
        if s < 0:
            corners.reverse()
        house.loft([[(u, v, Z + z) for u, v in corners] for z in (z0, z1)], tone)
body = house.node('body')
bake_shade([body], reach=0.6, darkest=0.55)

simple = House()
simple.box((-LONG / 2, BEAM - HIGH / 2, -DEEP / 2), (LONG / 2, BEAM + HIGH / 2, DEEP / 2), TAR)
for x in (-0.72, 0.72):
    for s in (-1, 1):
        simple.beam((x, -0.3, s * 0.7), (x, BEAM - 0.1, 0), 0.13, 0.11, RUST, soft=False)
simple.loft([[(u, MID + v, Z + z) for u, v in ((-WIDE, 0), (0, -TALL), (WIDE, 0), (0, TALL))] for z in (0, 0.03)], WHITE)
far = far_node(simple, 'far')
seen_as([far], [body])
export('prop', __file__)
