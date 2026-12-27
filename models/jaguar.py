# A jaguar asleep along a bough: heavy in the shoulder, golden with dark rosettes and a cream
# belly, all four legs let hang on either side and its tail hanging behind. The top of the bough
# is at 1.5 m. Only its right side and its back are spotted, which are all that is seen of it. The head turns at the neck, and the tail in two parts.
#   Blender -b --factory-startup -P models/jaguar.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

from mathutils import Vector
from mathutils.bvhtree import BVHTree

COLOURS = ['#d39a48', '#f0dfb8', '#33241a', '#b5772f', '#9a5a4a']
COAT, CREAM, SPOT, INNER, NOSE = range(5)

BOUGH = 1.5
NECK = (0, 0.74, BOUGH + 0.36)
TAIL = (0, -0.8, BOUGH + 0.24)
TIP = (0, -0.93, BOUGH - 0.36)


def spots(shape, places, size, ringed=False):
    """Dark ragged spots laid on the skin of `shape`, or rosettes with a darker gold inside them if they are
    `ringed`: `places` are (where a ray at it comes from, where it goes to)."""
    skin = BVHTree.FromPolygons(shape.points, shape.faces)
    made = Shape()
    for i, (source, aim) in enumerate(places):
        source, aim = Vector(source), Vector(aim)
        spot, normal, _, _ = skin.ray_cast(source, (aim - source).normalized())
        if not spot:
            continue
        across = normal.cross(Vector((0, 1, 0.2))).normalized()
        along = across.cross(normal).normalized()
        rings = [(size * (0.85 + 0.3 * ((i * 0.37) % 1)), 0.008, SPOT, 5)]
        if ringed:
            rings.append((size * 0.55, 0.016, INNER, 3))
        for reach, lift, slot, sides in rings:
            base = len(made.points)
            for k in range(sides):
                a = 2 * math.pi * (k + 0.37 * i) / sides
                r = reach * (0.85 + 0.3 * ((k * 0.61 + i * 0.29) % 1))
                made.points.append(spot + along * math.cos(a) * r * 1.15 + across * math.sin(a) * r * 0.85 - normal * 0.012)
            made.points += [spot + normal * lift, spot - normal * 0.03]
            for k in range(sides):
                n = (k + 1) % sides
                faces = [(base + k, base + n, base + sides), (base + n, base + k, base + sides + 1)]
                a, b, c = (made.points[j] for j in faces[0])
                if (b - a).cross(c - a).dot(normal) < 0:
                    faces = [face[::-1] for face in faces]
                made.faces += faces
                made.slots += [slot, slot]
    return made


def build(coarse):
    z = BOUGH
    body = Shape(coarse)
    body.tube([
        at(-0.92, z + 0.24, 0.07),
        at(-0.82, z + 0.25, 0.2, 0.19, 0.2),
        at(-0.55, z + 0.25, 0.265, 0.25, 0.24),
        at(-0.1, z + 0.22, 0.255, 0.2, 0.23),
        at(0.35, z + 0.25, 0.265, 0.25, 0.25),
        at(0.6, z + 0.29, 0.225, 0.23, 0.22),
        at(0.78, z + 0.34, 0.17, 0.17, 0.17),
        at(0.88, z + 0.36, 0.06),
    ], sides=10, start='cone', end='cone', way=(0, 1, 0), far=(4, [0, 2, 5, 7]),
        slot=lambda u, angle, p: CREAM if angle > 128 else COAT)
    limbs = Shape(coarse)
    # A foreleg let hang, and a hind leg with its haunch drawn up.
    limbs.tube([at(0.42, z + 0.3, 0.1, 0.15, x=0.17), at(0.5, z + 0.08, 0.092, 0.12, x=0.31), at(0.52, z - 0.2, 0.07, 0.085, x=0.35),
                at(0.52, z - 0.42, 0.062, 0.07, x=0.35), at(0.55, z - 0.53, 0.086, 0.09, x=0.35), at(0.585, z - 0.6, 0.07, 0.075, x=0.35)],
               sides=5, slot=lambda u, angle, p: CREAM if u > 3.2 else COAT, start='cone', end='dome', far=(3, [0, 3]))
    if not coarse:
        limbs.ball((0.2, -0.52, z + 0.2), (0.14, 0.3, 0.2), sides=7, rings=4, slot=COAT, tilt=12)
    limbs.tube([at(-0.34, z + 0.06, 0.09, 0.12, x=0.27), at(-0.42, z - 0.12, 0.07, 0.09, x=0.34), at(-0.56, z - 0.33, 0.055, 0.062, x=0.345),
                at(-0.53, z - 0.46, 0.08, 0.075, x=0.345), at(-0.48, z - 0.52, 0.07, 0.07, x=0.345)],
               sides=5, slot=lambda u, angle, p: CREAM if u > 2.4 else COAT, start='cone', end='dome', far=(3, [0, 3]))
    body.add(limbs.mirror())
    if not coarse:
        places = []
        for row, (up, inward) in enumerate(((0.12, 0.0), (0.27, 0.06), (0.41, 0.12))):
            for k in range(5):
                y = -0.72 + 0.29 * k + (row % 2) * 0.12
                places.append(((1.5, y, z + up + 0.25), (inward, y, z + up)))
        ringed = [place for place in places if place[1][2] < z + 0.4]
        body.add(spots(body, ringed, 0.082, ringed=True))
        body.add(spots(body, places[len(ringed):], 0.066))
        small = [((1.5, y, high), (0.3, y, high))
                 for y, high in ((0.51, z - 0.02), (0.53, z - 0.22), (-0.42, z - 0.08))]
        body.add(spots(body, small, 0.045))

    head = Shape(coarse)
    head.tube([
        at(0.6, z + 0.32, 0.18), at(0.76, z + 0.39, 0.215, 0.185, 0.19), at(0.9, z + 0.42, 0.215, 0.175, 0.185),
        at(1.01, z + 0.395, 0.165, 0.125, 0.15), at(1.08, z + 0.36, 0.125, 0.09, 0.115), at(1.14, z + 0.345, 0.1, 0.072, 0.09),
    ], sides=10, start='cone', end=('dome', 0.035), far=(5, [0, 2, 3, 5]),
        slot=lambda u, angle, p: CREAM if angle > 112 or u > 3.9 and angle > 45 else COAT)
    if not coarse:
        head.ball((0, 1.17, z + 0.392), (0.046, 0.028, 0.03), sides=6, rings=3, slot=NOSE)
        side = Shape()
        side.ball((0.056, 1.12, z + 0.325), (0.062, 0.066, 0.056), sides=6, rings=3, slot=CREAM)
        side.ball((0.155, 0.83, z + 0.56), (0.068, 0.03, 0.068), sides=6, rings=3, slot=SPOT)
        side.ball((0.155, 0.85, z + 0.555), (0.042, 0.02, 0.044), sides=6, rings=3, slot=CREAM)
        # An eye shut, in a line.
        side.tube([at(1.035, z + 0.468, 0.01, x=0.06), at(1.015, z + 0.45, 0.02, x=0.11), at(0.96, z + 0.462, 0.008, x=0.165)],
                  sides=4, slot=SPOT, start='point', end='point')
        head.add(side.mirror())
        head.add(spots(head, [((x * 3, 0.9 + abs(x), z + 1.4), (x, 0.9 + abs(x), z + 0.4)) for x in (-0.09, 0.09)], 0.03))
        head.add(spots(head, [((1.2, y, high), (0, y, high)) for y, high in ((0.92, z + 0.42), (0.86, z + 0.33), (0.76, z + 0.42))], 0.034))

    tail = Shape(coarse)
    tail.tube([at(-0.74, z + 0.3, 0.08), at(-0.88, z + 0.2, 0.068), at(-0.94, z + 0.0, 0.06), at(-0.94, z - 0.2, 0.056), at(-0.93, z - 0.38, 0.054)],
              sides=5, start='cone', end='dome', far=(3, [0, 4]), slot=lambda u, angle, p: SPOT if 2 < u < 3 else COAT)
    tip = Shape(coarse)
    tip.tube([at(-0.93, z - 0.36, 0.05), at(-0.93, z - 0.5, 0.053), at(-0.92, z - 0.62, 0.054), at(-0.88, z - 0.76, 0.052), at(-0.8, z - 0.87, 0.045)],
             sides=5, start='cone', end='dome', far=(3, [0, 3]), slot=lambda u, angle, p: SPOT if int(u) % 2 else COAT)
    return {'body': body, 'head': head, 'tail': tail, 'tip': tip}


assemble(__file__, COLOURS, build, {'head': NECK, 'tail': TAIL, 'tip': TIP}, parents={'tip': 'tail'}, kind='alone',
         shade={one: dict(floor=False, reach=0.4) for one in ('body', 'head', 'tail', 'tip')})
