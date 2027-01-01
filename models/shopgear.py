# What stands about before the new town's supermarket: a bank for glass or tins, and a trolley.
#
# Traced from two photographs on Wikimedia Commons:
#   bank      "Glascontainer 3 (8425467229).jpg": a tub of plastic as high as a man, a little narrower towards the top, its
#             shoulders sloped and round, a hole with a rim in the slope, a label on the front, a foot of steel and a ring on
#             top for the crane that empties it. It is white here: what it is for, it is painted for where it is set down
#   trolley   "2022100701 Einkaufswagen vor Wurzener Strasse 3 2022.jpg": a basket of wire deeper at the handle than at the far
#             end, the red board of the child's seat, legs that lean forward to a frame on four wheels, a red handle
#
# X to the right, Y up, Z out of the front (see kit/house); the bank is filled from the front, the trolley is pushed that way.
#
# Blender -b --factory-startup -P models/shopgear.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.firehouse.craft import Craft  # noqa: E402
from kit.house import Place  # noqa: E402
from kit.quays import apart  # noqa: E402
from kit.surface import SHADE  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

TUB, SLOPE, HOLE, STEEL, LABEL, INK = '#ffffff', '#f6f6f6', '#1d2022', '#8f9496', '#d8d8d4', '#7c7f80'
WIRE, TYRE, RED = '#aab1b2', '#2d3133', '#b8352c'
start()


def bank(house, fine=True):
    """Rings of its outline from the ground up, each a square with its corners cut: half as wide, half as deep, and the height."""
    levels = [(0.6, 0.56, 0.13), (0.585, 0.545, 1.25), (0.56, 0.5, 1.42), (0.49, 0.37, 1.62), (0.36, 0.24, 1.7)]
    if not fine:
        levels = [levels[0], levels[1], levels[3]]
    cut = 0.13 if fine else 0.0
    rings = []
    for w, d, y in levels:
        c = cut * w / 0.6
        corners = [(w, -d + c), (w, d - c), (w - c, d), (-w + c, d), (-w, d - c), (-w, -d + c), (-w + c, -d), (w - c, -d)] if fine else [(w, -d), (w, d), (-w, d), (-w, -d)]
        rings.append([Vector((x, y, z)) for x, z in corners])
    house.loft(rings, TUB, crease=38)
    house.box((-0.64, 0.0, -0.6), (0.64, 0.14, 0.6), STEEL, bevel=0.02 if fine else 0.0)
    # The slope its hole is in, as a place of its own.
    (y0, z0), (y1, z1) = (1.42, 0.5), (1.62, 0.37)
    up = Vector((0, y1 - y0, z1 - z0)).normalized()
    slope = Place((0, (y0 + y1) / 2, (z0 + z1) / 2), (1, 0, 0), tuple(up))
    round_ = lambda a, b, n: [(a * math.cos(t), b * math.sin(t)) for t in (2 * math.pi * k / n for k in range(n))]  # noqa: E731
    if fine:
        house.plate(slope, round_(0.19, 0.115, 10), -0.05, 0.02, INK)
        house.plate(slope, round_(0.155, 0.083, 10), -0.03, 0.028, HOLE)
        house.plate(Place((0, 0, 0.525), (1, 0, 0)), [(-0.3, 0.66), (0.3, 0.66), (0.36, 0.72), (0.36, 1.1), (0.3, 1.16), (-0.3, 1.16), (-0.36, 1.1), (-0.36, 0.72)], 0.0, 0.042, LABEL)
        for v, half in ((1.05, 0.12), (0.93, 0.25), (0.8, 0.19)):
            house.box((-half, v - 0.025, 0.55), (half, v + 0.025, 0.571), INK, soft=True)
        house.box((-0.05, 1.68, -0.05), (0.05, 1.74, 0.05), STEEL)
        ring = [(0.075 * math.cos(2 * math.pi * k / 7), 1.8 + 0.075 * math.sin(2 * math.pi * k / 7), 0.0) for k in range(8)]
        house.pipe(ring, 0.014, STEEL, 3)
    else:
        house.plate(slope, round_(0.17, 0.1, 6), -0.05, 0.03, HOLE)
        house.box((-0.34, 0.68, 0.45), (0.34, 1.14, 0.57), LABEL)


def trolley(house, fine=True):
    wire = lambda a, b, r=0.009: house.pipe([a, b], r, WIRE, 3 if r < 0.012 else 4)  # noqa: E731
    # The basket: at the handle (-z) and at its far end, half as wide there, its floor and its rim.
    back, front = (-0.4, 0.28, 0.52, 1.0), (0.45, 0.2, 0.62, 0.92)
    at = lambda t, side, s: (side * (back[1] + (front[1] - back[1]) * t), back[2] + (front[2] - back[2]) * t + ((back[3] - back[2]) * (1 - t) + (front[3] - front[2]) * t) * s, back[0] + (front[0] - back[0]) * t - 0.05 * s * (1 - t) + 0.05 * s * t)  # noqa: E731
    if fine:
        for side in (-1, 1):
            for s, r in ((0.0, 0.012), (0.28, 0.008), (0.56, 0.008), (1.0, 0.013)):
                wire(at(0, side, s), at(1, side, s), r)
            for k in range(7):
                wire(at(k / 6, side, 0.0), at(k / 6, side, 1.0), 0.008)
        for t in (0, 1):
            for s, r in ((0.0, 0.012), (0.5, 0.008), (1.0, 0.013)):
                wire(at(t, -1, s), at(t, 1, s), r)
            for k in range(1, 5):
                a, b = at(t, -1, 0.0), at(t, 1, 0.0)
                c, d = at(t, -1, 1.0), at(t, 1, 1.0)
                mix = lambda p, q: tuple(p[i] + (q[i] - p[i]) * k / 5 for i in range(3))  # noqa: E731
                wire(mix(a, b), mix(c, d), 0.008)
        for k in range(1, 5):
            a, b = at(0, -1, 0.0), at(0, 1, 0.0)
            c, d = at(1, -1, 0.0), at(1, 1, 0.0)
            mix = lambda p, q: tuple(p[i] + (q[i] - p[i]) * k / 5 for i in range(3))  # noqa: E731
            wire(mix(a, b), mix(c, d), 0.008)
        house.box((-0.15, 0.72, -0.37), (0.15, 0.93, -0.345), RED, soft=True)
    else:
        # From far off a basket of wire is a few thicker ones, with as much to be seen between them.
        for side in (-1, 1):
            house.beam(at(0, side, 0.95), at(1, side, 0.95), 0.03, 0.05, WIRE)
            house.beam(at(0, side, 0.3), at(1, side, 0.3), 0.02, 0.05, WIRE)
        for t in (0, 1):
            house.beam(at(t, -1, 0.95), at(t, 1, 0.95), 0.03, 0.05, WIRE)
        for x in (-0.1, 0.1):
            house.beam((x, 0.52, -0.4), (x, 0.62, 0.45), 0.04, 0.03, WIRE)
    for side in (-1, 1):
        # Its handle's arms, its legs, and the frame on its wheels.
        x = side * 0.25
        house.pipe([(side * 0.28, 0.9, -0.44), (side * 0.27, 1.03, -0.56)], 0.014, WIRE, 4 if fine else 3)
        house.pipe([(x, 0.54, -0.36), (x, 0.17, -0.42)], 0.016, WIRE, 4 if fine else 3)
        house.pipe([(x, 0.54, -0.3), (side * 0.2, 0.17, 0.36)], 0.016, WIRE, 4 if fine else 3)
        house.pipe([(x, 0.17, -0.44), (side * 0.2, 0.17, 0.4)], 0.016, WIRE, 4 if fine else 3)
        for z, u in ((-0.42, x), (0.36, side * 0.2)):
            house.box((u - 0.022, 0.09, z - 0.03), (u + 0.022, 0.18, z + 0.03), WIRE)
            turned = Place((u - 0.014, 0.062, z - 0.02), (0, 0, -1))
            house.plate(turned, [(0.062 * math.cos(t), 0.062 * math.sin(t)) for t in (2 * math.pi * k / (8 if fine else 4) + 0.39 for k in range(8 if fine else 4))], 0.0, 0.028, TYRE) if side > 0 else house.plate(Place((u + 0.014, 0.062, z - 0.02), (0, 0, 1)), [(0.062 * math.cos(t), 0.062 * math.sin(t)) for t in (2 * math.pi * k / (8 if fine else 4) + 0.39 for k in range(8 if fine else 4))], 0.0, 0.028, TYRE)
    house.pipe([(-0.29, 1.03, -0.56), (0.29, 1.03, -0.56)], 0.022, RED, 6 if fine else 4)


def made(name, draw, low=(0.0, 0.5, 0.18)):
    near, far = Craft(), Craft()
    draw(near)
    draw(far, False)
    for house in (near, far):
        apart(house)
    whole = near.node(name)
    plain = far_node(far, 'far.' + name)
    bake_shade([whole], reach=0.5, darkest=0.5)
    darken_low(whole, *low)
    seen_as([plain], [whole])
    for each in (whole, plain):
        for corner in each.data.attributes[SHADE].data:
            corner.value = max(corner.value, 0.32)


made('bank', bank)
made('trolley', trolley)
export('prop', __file__)
