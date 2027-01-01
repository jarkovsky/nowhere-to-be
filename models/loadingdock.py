# The platform along the side of a shed on the quays, where lorries back up, under a roof that hangs from the wall: that of the
# goods shed on Dessauer Strasse in the free port of Hamburg (see models/goodsshed.py). Photograph (Wikimedia Commons, kept
# while it was drawn in .probe/refs/halls): "dessauer" (at its right edge).
#
# What was taken from it, in metres:
#   the platform  as high as the bed of a lorry, of concrete with an edge of steel, two strides deep, open at the end
#   the roof      of boards on rafters, falling outward a little, felt on top, with a broad board along its edge; it is carried
#                 by timber brackets from the wall, each a beam with a curved brace under it
#   also          rails of timber along the wall at hip height
# What is not that shed's: the rubber blocks that a lorry backs on to, the lamps, and the steps at the end.
#
# A kit, its back the face of the shed's wall:
#   deck    a bay of 4 m, its middle at 0: the platform with its roof
#   steps   three steps down from the platform's end, which go to the right from 0, and the board that closes the roof's end
#
# X to the right as you stand before it, Y up, Z out of the wall (see kit/house).
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import LAMP, toned  # noqa: E402
from kit.quays import IRON, Kit  # noqa: E402

BAY, HIGH, OUT = 4.0, 1.12, 2.3
CONCRETE, WORN, STEEL, RUBBER = '#a19e95', '#aeaba1', '#6a7074', '#2b2d2e'
WOOD, BOARDS, FELT, EDGE = '#6b5543', ['#8a7358', '#7f6a51', '#927a5e'], ['#55585a', '#5b5e60'], '#5a4738'
#: The roof: how high its underside is at the wall and at its edge, and how far out that is.
INNER, OUTER, REACH = 4.42, 4.1, 2.75


def roofline(z):
    return INNER + (OUTER - INNER) * z / REACH


def deck(house):
    house.box((-BAY / 2, -0.2, 0.0), (BAY / 2, HIGH - 0.03, OUT - 0.04), CONCRETE)
    # Its top is laid in two slabs, and its edge is of steel.
    for a, b in ((-BAY / 2, -0.01), (0.01, BAY / 2)):
        house.box((a, HIGH - 0.06, 0.0), (b, HIGH, OUT - 0.07), WORN if a < 0 else toned(WORN, 0.96))
    house.box((-BAY / 2, HIGH - 0.2, OUT - 0.1), (BAY / 2, HIGH + 0.012, OUT + 0.03), STEEL)
    for u in (-0.95, 0.95):
        house.box((u - 0.13, 0.42, OUT - 0.06), (u + 0.13, HIGH - 0.22, OUT + 0.16), RUBBER, bevel=0.03)
    # Timber along the wall, either side of the doorway.
    for a, b in ((-BAY / 2, -1.62), (1.62, BAY / 2)):
        house.box((a, HIGH + 0.75, 0.02), (b, HIGH + 0.97, 0.2), WOOD)
    # The bracket in the middle of the bay's ends is shared with the next bay: half of it each.
    for s in (-1, 1):
        x0, x1 = sorted((s * BAY / 2, s * (BAY / 2 - 0.08)))
        block = lambda outline: house.loft([[Vector((x, y, z)) for z, y in outline] for x in (x0, x1)], WOOD)  # noqa: E731
        block([(0.17, 2.55), (0.33, 2.55), (0.33, INNER - 0.1), (0.17, INNER - 0.1)])
        block([(0.1, roofline(0.1) - 0.3), (REACH - 0.15, roofline(REACH - 0.15) - 0.26), (REACH - 0.15, roofline(REACH - 0.15) - 0.1), (0.1, roofline(0.1) - 0.1)])
        block([(0.3, 2.75), (0.3, 2.98), (0.75, 3.5), (1.3, 3.84), (1.9, roofline(1.9) - 0.27), (2.15, roofline(2.15) - 0.27), (1.4, 3.68), (0.87, 3.34)])
    canopy(house, True)
    lantern(house, 0.0)
    # A lamp under it.
    house.box((-0.08, roofline(1.3) - 0.3, 1.22), (0.08, roofline(1.3) - 0.05, 1.38), IRON, soft=True)
    rings = [[Vector((a * r, y, 1.3 + b * r)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for y, r in ((3.72, 0.3), (3.98, 0.09))]
    house.loft(rings, IRON)
    house.loft([[Vector((a * r, y, 1.3 + b * r)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for y, r in ((3.62, 0.14), (3.74, 0.2))], LAMP, ends=IRON)


def lantern(house, x):
    """A lamp on an arm of pipe out over the canopy's edge, under a shade of enamelled iron: it is seen from over the water."""
    z = REACH + 0.34
    house.pipe([(x, OUTER - 0.12, REACH), (x, OUTER + 0.3, REACH + 0.12), (x, OUTER + 0.34, z), (x, OUTER + 0.1, z)], 0.03, IRON, sides=4)
    house.lathe((x, OUTER - 0.1, z), [(0.33, -0.02), (0.12, 0.2), (0.0, 0.24)], STEEL, sides=8)
    house.lathe((x, OUTER - 0.1, z), [(0.0, -0.3), (0.15, -0.24), (0.21, -0.1), (0.2, 0.02), (0.0, 0.03)], LAMP, sides=8)


def canopy(house, fine):
    if fine:
        count = 8
        for k in range(count):
            z0, z1 = REACH * k / count + 0.008, REACH * (k + 1) / count - 0.008
            house.loft([[Vector((x, y, z)) for z, y in ((z0, roofline(z0) - 0.1), (z1, roofline(z1) - 0.1), (z1, roofline(z1) - 0.04), (z0, roofline(z0) - 0.04))] for x in (-BAY / 2, BAY / 2)], BOARDS[k % 3], 180)
        house.loft([[Vector((x, roofline(z) + h, z)) for z, h in ((0.0, -0.05), (REACH, -0.05), (REACH, 0.03), (1.3, 0.05), (1.28, 0.09), (0.0, 0.09))] for x in (-BAY / 2, BAY / 2)], FELT[0])
    else:
        house.loft([[Vector((x, roofline(z) + h, z)) for z, h in ((0.0, -0.12), (REACH, -0.12), (REACH, 0.05), (0.0, 0.08))] for x in (-BAY / 2, BAY / 2)], [BOARDS[0], EDGE, FELT[0], FELT[0]])
    house.box((-BAY / 2, OUTER - 0.3, REACH - 0.02), (BAY / 2, OUTER + 0.06, REACH + 0.05), EDGE)


def deck_far(house):
    house.box((-BAY / 2, -0.2, 0.0), (BAY / 2, HIGH, OUT), WORN)
    house.box((-BAY / 2, HIGH - 0.19, OUT - 0.1), (BAY / 2, HIGH + 0.012, OUT + 0.03), STEEL)
    for u in (-0.95, 0.95):
        house.box((u - 0.13, 0.42, OUT - 0.06), (u + 0.13, HIGH - 0.22, OUT + 0.16), RUBBER)
    for s in (-1, 1):
        x0, x1 = sorted((s * BAY / 2, s * (BAY / 2 - 0.08)))
        for outline in (((0.17, 2.55), (0.33, 2.55), (0.33, INNER - 0.1), (0.17, INNER - 0.1)), ((0.3, 2.75), (2.15, roofline(2.15) - 0.27), (1.8, roofline(1.8) - 0.27), (0.3, 3.1)),
                        ((0.1, roofline(0.1) - 0.3), (REACH - 0.15, roofline(REACH - 0.15) - 0.26), (REACH - 0.15, roofline(REACH - 0.15) - 0.1), (0.1, roofline(0.1) - 0.1))):
            house.loft([[Vector((x, y, z)) for z, y in outline] for x in (x0, x1)], WOOD, 180)
    canopy(house, False)
    house.loft([[Vector((a * r, y, REACH + 0.34 + b * r)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for y, r in ((OUTER - 0.12, 0.28), (OUTER + 0.1, 0.08))], STEEL, 180)


def steps(house, fine=True):
    for k in range(3):
        x = 0.34 * (3 - k)
        house.box((0.0, -0.2, 0.5 + 0.01 * k), (x, HIGH * (k + 1) / 4, 1.7 - 0.01 * k), toned(WORN, 0.92 + 0.05 * k), bevel=0.02 if fine else 0.0)
    if fine:
        # A hand rail of pipe.
        house.pipe([(0.98, 0.0, 1.62), (0.98, 1.05, 1.62), (0.05, 2.0, 1.62), (0.05, 1.1, 1.62)], 0.03, STEEL, sides=5)
    outline = [(0.0, INNER - 0.32), (REACH + 0.05, OUTER - 0.3), (REACH + 0.05, OUTER + 0.07), (0.0, INNER + 0.1)]
    house.loft([[Vector((x, y, z)) for z, y in outline] for x in (-0.01, 0.05)], EDGE)


start()
kit = Kit()
kit.piece('deck', deck, deck_far, -2.5, low=(0.0, 0.9, 0.14))
kit.piece('steps', steps, lambda h: steps(h, False), 2.5)
kit.shaded()
export('prop', __file__)
