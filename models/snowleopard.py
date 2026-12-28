# A snow leopard: a long low cat in thick pale grey fur, white below, with dark broken rosettes along its back and
# sides, small spots on its head and legs, broad paws, a short face with small round ears, and a ringed tail nearly
# as long as the rest of it and as thick as a leg. Larger than life, like every animal here.
#   Blender -b --factory-startup -P models/snowleopard.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import math

from kit.animal import assemble
from kit.forms import Shape, at

from mathutils import Vector
from mathutils.bvhtree import BVHTree

COLOURS = ['#c9c6bf', '#f3f1ec', '#49484c', '#a8a5a0', '#2a2b30', '#c99a92', '#b9c0a4']
COAT, WHITE, SPOT, INNER, DARK, NOSE, EYE = range(7)

NECK = (0, 0.7, 0.8)
TAIL = (0, -0.74, 0.8)
ELBOW = (0.165, 0.5, 0.5)
STIFLE = (0.175, -0.5, 0.52)


def spots(shape, places):
    """Dark flecks laid on the skin of `shape`, following it: `places` are (where a ray at the skin comes from, where it goes to,
    how large), and those larger than 0.06 are rosettes, with a paler heart."""
    skin = BVHTree.FromPolygons(shape.points, shape.faces)
    made = Shape()
    for i, (source, aim, size) in enumerate(places):
        source = Vector(source)
        spot, normal, _, _ = skin.ray_cast(source, (Vector(aim) - source).normalized())
        if not spot:
            continue
        across = normal.cross(Vector((0, 1, 0.2))).normalized()
        along = across.cross(normal).normalized()
        rings = [(size, 0.004, SPOT, 6 if size > 0.06 else 4)]
        if size > 0.06:
            rings.append((size * 0.5, 0.01, INNER, 4))
        for reach, lift, slot, sides in rings:
            base = len(made.points)
            for k in range(sides):
                a = 2 * math.pi * (k + 0.37 * i) / sides
                r = reach * (0.82 + 0.36 * ((k * 0.61 + i * 0.29) % 1))
                point, facing, _, _ = skin.find_nearest(spot + along * math.cos(a) * r * 1.2 + across * math.sin(a) * r * 0.85)
                made.points.append(point + facing * lift)
            made.points.append(spot + normal * (lift + 0.006))
            # A low cone, and the flat of it underneath, out of sight.
            faces = [(base + k, base + (k + 1) % sides, base + sides) for k in range(sides)]
            faces += [(base, base + k + 1, base + k) for k in range(1, sides - 1)]
            a, b, c = (made.points[j] for j in faces[0])
            if (b - a).cross(c - a).dot(normal) < 0:
                faces = [face[::-1] for face in faces]
            made.faces += faces
            made.slots += [slot] * len(faces)
    return made


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.84, 0.74, 0.06),
        at(-0.74, 0.74, 0.17, 0.18, 0.19),
        at(-0.48, 0.73, 0.235, 0.22, 0.23, n=2.1),
        at(-0.02, 0.69, 0.225, 0.2, 0.24),
        at(0.4, 0.72, 0.235, 0.22, 0.27, n=2.1),
        at(0.64, 0.76, 0.2, 0.2, 0.25),
        at(0.82, 0.79, 0.13, 0.14, 0.17),
        at(0.9, 0.8, 0.05),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 3, 5, 7]),
        slot=lambda u, angle, p: WHITE if angle > 122 else INNER if coarse and angle < 100 else COAT)
    if not coarse:
        places = []
        for k in range(5):
            places.append(((1.5, -0.64 + 0.28 * k, 1.35), (0.05, -0.64 + 0.28 * k, 0.76), 0.1))
        for k in range(5):
            places.append(((1.5, -0.5 + 0.23 * k, 0.75), (0, -0.5 + 0.23 * k, 0.69), 0.06))
        marks = spots(body, places).mirror()
        marks.add(spots(body, [((0, -0.52 + 0.28 * k, 2), (0.02 * (-1) ** k, -0.52 + 0.28 * k, 0.8), 0.06) for k in range(5)]))
        body.add(marks)

    head = Shape(coarse)
    head.tube([
        at(0.6, 0.79, 0.17, 0.17, 0.2),
        at(0.82, 0.88, 0.165, 0.15, 0.18),
        at(0.98, 0.95, 0.2, 0.165, 0.18),
        at(1.09, 0.94, 0.172, 0.13, 0.16),
        at(1.17, 0.905, 0.126, 0.09, 0.12),
        at(1.22, 0.89, 0.1, 0.07, 0.09),
    ], sides=8, start='cone', end=('dome', 0.03), far=(4, [0, 2, 3, 5]),
        slot=lambda u, angle, p: WHITE if angle > 112 or u > 3.8 and angle > 40 else COAT)
    ear = Shape(coarse)
    ear.ball((0.142, 0.94, 1.1), (0.066, 0.03, 0.064), sides=6, rings=3, slot=INNER)
    if not coarse:
        head.add(ear.mirror())
        head.ball((0, 1.25, 0.93), (0.04, 0.022, 0.026), sides=5, rings=2, slot=NOSE)
        side = Shape()
        side.ball((0.1, 1.122, 0.998), (0.03, 0.024, 0.024), sides=5, rings=2, slot=EYE)
        side.ball((0.105, 1.138, 0.999), (0.015, 0.014, 0.016), sides=4, rings=2, slot=DARK)
        head.add(side.mirror())
        marks = spots(head, [((0.1, 1.06, 2), (0.05, 1.02, 1), 0.034), ((1.2, 0.92, 0.95), (0, 0.9, 0.93), 0.036),
                             ((1.2, 0.8, 0.95), (0, 0.8, 0.9), 0.036), ((1.2, 0.7, 0.78), (0, 0.7, 0.78), 0.045)])
        head.add(marks.mirror())

    front = Shape(coarse)
    x, y, top = ELBOW
    front.tube([
        at(y + 0.02, top + 0.22, 0.07, 0.14, 0.13, x=x * 0.8), at(y + 0.01, top, 0.1, 0.13, 0.125, x=x), at(y, 0.33, 0.08, 0.092, 0.09, x=x),
        at(y, 0.14, 0.074, 0.08, 0.078, x=x), at(y + 0.03, 0.065, 0.094, 0.125, 0.08, x=x), at(y + 0.045, 0.0, 0.092, 0.135, 0.08, x=x),
    ], sides=6, slot=lambda u, angle, p: WHITE if u > 3 or angle > 130 else COAT, start=('cone', 0.05), end='flat', far=(3, [1, 5]))
    hind = Shape(coarse)
    x, y, top = STIFLE
    hind.tube([
        at(y, top + 0.2, 0.09, 0.19, 0.18, x=x * 0.82), at(y, top - 0.06, 0.105, 0.15, 0.14, x=x), at(y - 0.1, 0.32, 0.076, 0.088, 0.09, x=x),
        at(y - 0.16, 0.22, 0.066, 0.07, 0.078, x=x), at(y - 0.13, 0.11, 0.068, 0.072, 0.074, x=x), at(y - 0.09, 0.06, 0.09, 0.12, 0.08, x=x),
        at(y - 0.075, 0.0, 0.088, 0.13, 0.08, x=x),
    ], sides=6, slot=lambda u, angle, p: WHITE if u > 4 else COAT, start=('cone', 0.05), end='flat', far=(3, [0, 3, 6]))
    if not coarse:
        # On both sides of each leg alike, as one shape serves for the left and the right.
        front.add(spots(front, [((side, y0, z), (0.165, y0, z), 0.045) for side in (-1, 1) for y0, z in ((0.52, 0.38),)]))
        hind.add(spots(hind, [((side, y0, z), (0.175, y0, z), 0.05) for side in (-1, 1) for y0, z in ((-0.5, 0.4),)]))

    # Low behind it and turned up at the end, ringed more and more closely towards its dark tip.
    tail = Shape(coarse)
    tail.tube([at(-0.72, 0.8, 0.09), at(-0.92, 0.68, 0.098), at(-1.16, 0.52, 0.106), at(-1.44, 0.4, 0.112), at(-1.74, 0.37, 0.116), at(-2.02, 0.44, 0.112), at(-2.22, 0.57, 0.085)],
              sides=5, start='cone', end='dome', far=(3, [0, 2, 4, 6]),
              slot=lambda u, angle, p: SPOT if u > 5 or int(u) % 2 and angle < 125 else COAT)
    return {'body': body, 'head': head, 'leg.fr': front, 'leg.rr': hind, 'tail': tail}


def left(spot):
    return (-spot[0], spot[1], spot[2])


assemble(__file__, COLOURS, build, kind='alone', shadow=(0.34, 0.52, 0.1), copies={'leg.fl': 'leg.fr', 'leg.rl': 'leg.rr'},
         origins={'head': NECK, 'tail': TAIL, 'leg.fr': ELBOW, 'leg.fl': left(ELBOW), 'leg.rr': STIFLE, 'leg.rl': left(STIFLE)})
