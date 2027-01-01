# What stands along the edge of the quays and lights them, each a piece of its own that the game sets down. Photographs
# (Wikimedia Commons, kept while it was drawn in .probe/refs/goods): "hamn" (Hamn, Johannes Jansson: a yellow bollard on a
# Nordic quay, with the timber along the edge behind it), "pallets" (the yellow hoops of a ladder over the edge of Ellerholzdamm
# in the port of Hamburg), "bollard3" (tyres hung on chains before a quay's wall), "trondheim" (the masts over the harbour's yard).
#
# What was taken from them, in metres:
#   bollard   a post of pipe as thick as a thigh and waist high on a round plate, closed on top, with a bar through it whose
#             ends are round: yellow, with the rust coming through where ropes run
#   rail      two heavy timbers one on the other, the joint showing, here on blocks of concrete, so that they stand as high as a
#             bumper: a length of 3.2 with its block at its left end
#   block     one more block, for the end
#   ladder    two rails and rungs of round steel down the wall from the edge, and over the edge two hoops to hold on to
#   tyre      a worn tyre as tall as a man's chest, flat on the wall on two chains
#   mast      a thin mast of steel, 17 high on a block of concrete, with a cross of arms and four floodlights
# And for the quays of a small place, where nobody loads anything heavy, after such things as they are made:
#   post      a post of cast iron with a collar and a round head, painted black, as high as a table
#   chain     2.4 of chain hung from one post to the next, its links flat and on edge by turns
# They stand apart in the file, each about its own origin; the back of the ladder and the tyre is the face of the quay's wall, and
# their height is that of the quay.
#
# X to the right, Y up, Z out of the front (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import LAMP, toned  # noqa: E402
from kit.quays import IRON, Kit  # noqa: E402

YELLOW, RUST, WORN = '#dcb02a', '#8a5a3a', '#b98a30'
TIMBER, UPPER, CONCRETE = '#6c5a46', '#7a6751', '#b3aea1'
GALV, RUBBER, TREAD = '#949a9c', '#2c2d2e', '#3a3b3c'
BLACK, LINK = '#34383a', '#4a4e50'


def bollard(house, sides=12):
    house.lathe((0, 0, 0), [(0.44, -0.05), (0.44, 0.03), (0.41, 0.05), (0.235, 0.05, RUST), (0.235, 0.16, YELLOW), (0.235, 0.5, WORN), (0.235, 0.6, YELLOW), (0.235, 0.79), (0.2, 0.82, RUST), (0.0, 0.83)],
                RUST, sides=sides, crease=50)
    for s in (-1, 1):
        rings = [[Vector((s * x, 0.62 + r * math.cos(2 * math.pi * k / 6), r * math.sin(2 * math.pi * k / 6))) for k in range(6)] for x, r in ((0.2, 0.062), (0.44, 0.062), (0.49, 0.04))]
        house.loft(rings, YELLOW, 60)


def bollard_far(house):
    house.lathe((0, 0, 0), [(0.43, 0.0), (0.43, 0.05), (0.24, 0.05, YELLOW), (0.24, 0.81), (0.0, 0.83)], RUST, sides=6, crease=180)
    house.box((-0.48, 0.56, -0.055), (0.48, 0.68, 0.055), YELLOW)


TOP, WIDE = 0.55, 0.3


def rail(house):
    house.box((0.0, TOP - 0.27, -WIDE / 2 - 0.015), (3.2, TOP - 0.135, WIDE / 2 + 0.015), TIMBER, soft=True)
    house.box((0.0, TOP - 0.125, -WIDE / 2), (3.2, TOP, WIDE / 2), UPPER, soft=True)
    block(house)


def rail_far(house):
    house.box((0.0, TOP - 0.34, -WIDE / 2), (3.2, TOP, WIDE / 2), UPPER)
    house.box((-0.21, -0.05, -0.21), (0.21, TOP - 0.25, 0.21), CONCRETE)


def block(house):
    house.loft([[Vector((x, y, z)) for x, z in ((-w, d), (w, d), (w, -d), (-w, -d))] for y, w, d in ((-0.05, 0.23, 0.23), (TOP - 0.25, 0.19, 0.19))], CONCRETE)


def ladder(house):
    for s in (-1, 1):
        x = s * 0.22
        house.pipe([(x, -4.6, 0.12), (x, 0.55, 0.12), (x, 0.82, 0.0), (x, 0.82, -0.42), (x, 0.6, -0.62), (x, 0.0, -0.62)], 0.026, YELLOW, sides=5)
    for k in range(15):
        y = -4.45 + 0.31 * k
        house.box((-0.21, y - 0.015, 0.105), (0.21, y + 0.015, 0.135), WORN if k % 3 else YELLOW, soft=True)


def ladder_far(house):
    for s in (-1, 1):
        x = s * 0.22
        house.box((x - 0.026, -4.6, 0.095), (x + 0.026, 0.8, 0.145), YELLOW)
        house.box((x - 0.026, 0.78, -0.62), (x + 0.026, 0.84, 0.12), YELLOW)
        house.box((x - 0.026, 0.0, -0.645), (x + 0.026, 0.8, -0.595), YELLOW)
    for k in range(5):
        y = -4.4 + 0.95 * k
        house.box((-0.21, y - 0.03, 0.1), (0.21, y + 0.03, 0.14), WORN)


def tyre(house, sides=14, fine=True):
    y, r, hole, thick = -1.25, 0.68, 0.36, 0.36
    ring = lambda k: [Vector((math.sin(a) * q, y + math.cos(a) * q, z)) for a in (2 * math.pi * k / sides,) for q, z in  # noqa: E731
                      ((hole, 0.06), (r * 0.82, 0.02), (r, 0.09), (r, thick - 0.05), (r * 0.82, thick + 0.02), (hole, thick - 0.04))]
    faces = []
    for k in range(sides):
        one, two = ring(k), ring((k + 1) % sides)
        faces += [([one[i], one[(i + 1) % 6], two[(i + 1) % 6], two[i]], (RUBBER, RUBBER, TREAD if k % 2 else toned(TREAD, 1.25), RUBBER, RUBBER, '#1d1e1f')[i]) for i in range(6)]
    house.solid(faces, 180)
    for s in (-1, 1):
        if fine:
            count = 4
            for k in range(count):
                a, b = (Vector((s * (0.42 - 0.08 * t), 0.02 - 0.78 * t, 0.06 + 0.02 * (k % 2))) for t in (k / count, (k + 1) / count))
                house.bar(a, b, (0, 0, 1) if k % 2 else (1, 0, 0.3), 0.07 if k % 2 else 0.04, 0.05, RUST)
        else:
            house.beam((s * 0.42, 0.02, 0.07), (s * 0.34, -0.76, 0.07), 0.05, 0.04, RUST, up=(0, 0, 1))


def mast(house, sides=8):
    house.box((-0.5, -0.1, -0.5), (0.5, 0.95, 0.5), CONCRETE, bevel=0.05)
    house.lathe((0, 0.9, 0), [(0.34, 0.0), (0.34, 0.06), (0.2, 0.06), (0.17, 5.0), (0.09, 15.6), (0.0, 15.65)], GALV, sides=sides, crease=50)
    for a, b in (((-1.45, 0), (1.45, 0)), ((0, -1.45), (0, 1.45))):
        house.beam((a[0], 16.25, a[1]), (b[0], 16.25, b[1]), 0.1, 0.1, GALV)
        house.beam((a[0], 15.5, a[1]), (b[0], 15.5, b[1]), 0.06, 0.06, GALV)
    # A man can stand up there: a hoop of rail round the arms.
    for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        out, side = Vector((dx, 0, dz)), Vector((dz, 0, -dx))
        at = lambda u, v, d: Vector((0, 15.85, 0)) + side * u + Vector((0, v, 0)) + out * (1.5 + d)  # noqa: E731
        # A flat lamp that looks down and out, in a hood.
        house.loft([[at(u * 0.34, v * 0.24 + w, d + t) for u, v, t in ((-1, -1, 0.0), (1, -1, 0.0), (1, 1, 0.16), (-1, 1, 0.16))] for d, w in ((-0.16, 0.06), (0.06, 0.0))], IRON)
        house.loft([[at(u * 0.29, v * 0.19 + w, d + t) for u, v, t in ((-1, -1, 0.015), (1, -1, 0.015), (1, 1, 0.145), (-1, 1, 0.145))] for d, w in ((0.03, 0.01), (0.1, -0.02))], LAMP)


def mast_far(house):
    house.box((-0.5, -0.1, -0.5), (0.5, 0.95, 0.5), CONCRETE)
    house.lathe((0, 0.9, 0), [(0.19, 0.0), (0.17, 5.0), (0.09, 15.6)], GALV, sides=4, crease=180)
    for a, b in (((-1.45, 0), (1.45, 0)), ((0, -1.45), (0, 1.45))):
        house.beam((a[0], 16.25, a[1]), (b[0], 16.25, b[1]), 0.1, 0.1, GALV)
        house.beam((a[0], 15.5, a[1]), (b[0], 15.5, b[1]), 0.06, 0.06, GALV)
    for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        half = Vector((0.11, 0.24, 0.34)) if dx else Vector((0.34, 0.24, 0.11))
        middle = Vector((dx * 1.52, 15.87, dz * 1.52))
        house.box(middle - half, middle + half, IRON)


def post(house, sides=9):
    house.lathe((0, 0, 0), [(0.17, -0.05), (0.17, 0.07), (0.13, 0.1), (0.105, 0.6), (0.135, 0.63), (0.135, 0.73), (0.1, 0.76), (0.125, 0.86), (0.08, 0.95), (0.0, 0.98)], BLACK, sides=sides, crease=40)


def post_far(house):
    house.lathe((0, 0, 0), [(0.15, 0.0), (0.11, 0.6), (0.12, 0.93), (0.0, 0.97)], BLACK, sides=5, crease=180)


SPAN, HUNG, SAG = 2.4, 0.68, 0.16


def chain(house, links=12):
    at = lambda t: Vector((SPAN * t, HUNG - 4 * SAG * t * (1 - t), 0.0))  # noqa: E731
    for k in range(links):
        a, b = at((k - 0.12) / links), at((k + 1.12) / links)
        flat = k % 2
        house.beam(a, b, 0.085 if flat else 0.03, 0.03 if flat else 0.085, LINK if flat else toned(LINK, 1.25))


def chain_far(house):
    at = lambda t: Vector((SPAN * t, HUNG - 4 * SAG * t * (1 - t), 0.0))  # noqa: E731
    for t0, t1 in ((0.0, 0.3), (0.3, 0.7), (0.7, 1.0)):
        house.beam(at(t0), at(t1), 0.05, 0.06, LINK, soft=False)


start()
kit = Kit()
kit.piece('bollard', bollard, bollard_far, -6.0, low=(0.0, 0.5, 0.12))
kit.piece('rail', rail, rail_far, -4.0, low=(0.0, 0.4, 0.15))
kit.piece('block', block, None, 1.0)
kit.piece('ladder', ladder, ladder_far, 3.0)
kit.piece('tyre', tyre, lambda h: tyre(h, 7, False), 5.0)
kit.piece('mast', mast, mast_far, 8.0)
kit.piece('post', post, post_far, 11.0)
kit.piece('chain', chain, chain_far, 13.0)
kit.shaded()
export('prop', __file__)
