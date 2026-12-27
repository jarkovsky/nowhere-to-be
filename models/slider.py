# A pond turtle basking: a dark domed shell with ochre lines on it and a paler rim, a yellow plate
# underneath, a neck striped yellow and green stretched up into the sun, and its hind legs held out behind.
# The head turns at the neck. Larger than life.
#   Blender -b --factory-startup -P models/slider.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

from mathutils import Vector

COLOURS = ['#4c4d33', '#3b3d2b', '#a8893f', '#d8b44e', '#56683a', '#e2c84c', '#1a1814', '#6d6b3c']
SHELL, DEEP, RIM, PLATE, SKIN, STRIPE, DARK, SCUTE = range(8)

NECK = (0, 0.24, 0.13)


def shell(shape, coarse):
    """The dome, in scutes: a row down the middle and one to each side of it, each a little raised in its own shade."""
    sides = 8 if coarse else 14
    rows = [(1.0, 0.085), (0.97, 0.125), (0.76, 0.215), (0.4, 0.27)] if not coarse else [(1.0, 0.09), (0.6, 0.25)]
    base = len(shape.points)
    for out, high in rows:
        for k in range(sides):
            a = 2 * math.pi * k / sides
            shape.points.append(Vector((0.235 * out * math.sin(a), 0.31 * out * math.cos(a) - 0.01, high)))
    top = len(shape.points)
    shape.points += [Vector((0, -0.01, 0.285 if not coarse else 0.28)), Vector((0, -0.01, 0.05))]
    under = top + 1
    for r in range(len(rows) - 1):
        for k in range(sides):
            n = (k + 1) % sides
            a, b, c, d = base + r * sides + k, base + r * sides + n, base + (r + 1) * sides + n, base + (r + 1) * sides + k
            slot = RIM if r == 0 and not coarse else (SHELL, DEEP, SCUTE)[(k + r) % 3 if r == 1 else (k // 2 + r) % 2]
            shape.faces += [(a, c, b), (a, d, c)]
            shape.slots += [slot, slot]
    last = base + (len(rows) - 1) * sides
    for k in range(sides):
        n = (k + 1) % sides
        shape.faces += [(last + k, top, last + n), (base + k, base + n, under)]
        shape.slots += [SHELL if k % 4 < 2 else SCUTE, PLATE]


def build(coarse):
    body = Shape(coarse)
    shell(body, coarse)
    if not coarse:
        legs = Shape()
        legs.tube([at(0.15, 0.1, 0.05, 0.04, x=0.14), at(0.21, 0.06, 0.045, 0.03, x=0.23), at(0.27, 0.02, 0.05, 0.016, x=0.27)], sides=5, slot=SKIN, start='cone', end='dome')
        legs.tube([at(-0.2, 0.09, 0.05, 0.04, x=0.12), at(-0.29, 0.07, 0.045, 0.03, x=0.18), at(-0.4, 0.075, 0.055, 0.014, x=0.21)], sides=5, slot=SKIN, start='cone', end='dome')
        body.add(legs.mirror())
        body.tube([at(-0.28, 0.08, 0.025), at(-0.4, 0.05, 0.004)], sides=4, slot=SKIN, start='cone', end='point')
    head = Shape(coarse)
    head.tube([at(0.2, 0.12, 0.06, 0.05, 0.05), at(0.3, 0.155, 0.052, 0.046, 0.046), at(0.36, 0.205, 0.05, 0.044, 0.044), at(0.4, 0.24, 0.058, 0.046, 0.045), at(0.465, 0.25, 0.052, 0.04, 0.037), at(0.515, 0.243, 0.027, 0.024, 0.022)],
              sides=10, start='cone', end='dome', far=(3, [0, 2, 5]),
              slot=lambda u, angle, p: STRIPE if 72 < angle < 108 or angle > 145 else SKIN)
    if not coarse:
        head.add(Shape().ball((0.051, 0.45, 0.268), (0.01, 0.015, 0.015), sides=4, rings=2, slot=DARK).mirror())
    return {'body': body, 'head': head}


assemble(__file__, COLOURS, build, {'head': NECK}, kind='alone', shade={'body': dict(reach=0.2), 'head': dict(reach=0.15)})
