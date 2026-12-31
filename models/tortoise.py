# A desert tortoise: a high domed shell of thirteen big plates, each pale in its middle and ringed darker, over a
# skirt of small ones that turns up at its rim, a blunt scaly head on a creased neck, forelegs like shovels and
# hind legs like an elephant's. Larger than life, like every animal here, so that one sees it from a car: 0.62 m.
#   Blender -b --factory-startup -P models/tortoise.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#6f5c44', '#a98a5c', '#86694a', '#7a6b56', '#96866c', '#2a241f', '#b59a6c']
SEAM, PLATE, RIM, SKIN, SCALE, DARK, BELLY = range(7)

HEAD = (0, 0.25, 0.15)
FORE = (0.155, 0.17, 0.14)
HIND = (0.15, -0.19, 0.14)
LONG, WIDE, HIGH, LOW = 0.335, 0.245, 0.235, 0.095


def dome(u, v):
    """A point on the shell: `u` along it from -1 to 1, `v` round it from 0 (its ridge) to 1 (its rim)."""
    y = LONG * u
    round_ = max(0.0, 1 - abs(u) ** 2.6) ** 0.5
    turn = v * math.pi / 2
    x = WIDE * (0.25 + 0.75 * round_) * math.sin(turn) ** 0.86 * (1 if abs(u) < 0.98 else 0.8)
    z = LOW + 0.045 + HIGH * (max(0.0, 1 - abs(u) ** 2.3) ** 0.62) * math.cos(turn) ** 0.82
    return Vector((x, y, z))


def plates():
    """The outlines of the plates on one side, as (u, v) round each, and the row down the middle."""
    down = [-0.93, -0.62, -0.2, 0.22, 0.62, 0.93]
    middle = []
    for a, b in zip(down, down[1:]):
        c = (a + b) / 2
        middle.append([(a, -0.26), (c, -0.38), (b, -0.26), (b, 0.26), (c, 0.38), (a, 0.26)])
    side = [(-0.86, -0.41), (-0.41, 0.01), (0.01, 0.42), (0.42, 0.86)]
    flank = []
    for a, b in side:
        flank.append([(a, 0.36 if a > -0.8 else 0.4), ((a + b) / 2, 0.3), (b, 0.36 if b < 0.8 else 0.4), (b, 0.8), (a, 0.8)])
    return middle, flank


def put(out, faces):
    """Adds the faces of one solid to a shape, all turned to face out of it."""
    middle = out.points[faces[0][0][0]]
    volume = sum((out.points[a] - middle).dot((out.points[b] - middle).cross(out.points[c] - middle)) for (a, b, c), _ in faces)
    for tri, slot in faces:
        out.faces.append(tri if volume > 0 else tri[::-1])
        out.slots.append(slot)


def shell(coarse):
    """The dome in its plates: each stands up a little from the seams round it, to a paler middle."""
    out = Shape(coarse)
    # The dark dome under the plates, closed under by the belly.
    rings = []
    steps = [-0.97, -0.8, -0.45, 0, 0.45, 0.8, 0.97] if not coarse else [-0.95, -0.4, 0.4, 0.95]
    around = [k / 5 for k in range(-5, 6)] if not coarse else [-1, -0.5, 0, 0.5, 1]
    for u in steps:
        ring = []
        for v in around:
            p = dome(u, abs(v))
            ring.append(Vector((math.copysign(p.x, v) if v else 0, p.y, p.z)))
        ring += [Vector((ring[-1].x * 0.8, ring[-1].y * 0.94, LOW)), Vector((ring[0].x * 0.8, ring[0].y * 0.94, LOW))]
        rings.append(ring)
    base, count = len(out.points), len(rings[0])
    for ring in rings:
        out.points += ring
    faces = []
    for r in range(len(rings) - 1):
        for k in range(count):
            n = (k + 1) % count
            a, b, c, d = base + r * count + k, base + r * count + n, base + (r + 1) * count + n, base + (r + 1) * count + k
            slot = (PLATE if coarse else SEAM) if k < count - 3 else BELLY
            faces += [((a, c, b), slot), ((a, d, c), slot)]
    for r, flip in ((0, False), (len(rings) - 1, True)):
        first = base + r * count
        for k in range(1, count - 1):
            tri = (first, first + k, first + k + 1)
            faces.append((tri[::-1] if flip else tri, SEAM))
    put(out, faces)
    if coarse:
        return out

    def plate(outline, sign):
        points = []
        for u, v in outline:
            p = dome(u, abs(v))
            points.append(Vector(((-1 if v < 0 else 1) * sign * p.x if v else 0, p.y, p.z)))
        middle = sum(points, Vector()) / len(points)
        away = (middle - Vector((0, middle.y * 0.55, LOW - 0.05))).normalized()
        first = len(out.points)
        n = len(points)
        out.points += [p - away * 0.012 for p in points]
        out.points += [p.lerp(middle, 0.09) + away * 0.012 for p in points]
        out.points += [p.lerp(middle, 0.55) + away * 0.022 for p in points]
        faces = []
        for i in range(n):
            j = (i + 1) % n
            for level, slot in ((0, SEAM), (1, RIM)):
                a, b = first + level * n + i, first + level * n + j
                c, d = b + n, a + n
                faces += [((a, b, c), slot), ((a, c, d), slot)]
        for i in range(1, n - 1):
            faces.append(((first + 2 * n, first + 2 * n + i, first + 2 * n + i + 1), PLATE))
            faces.append(((first, first + i + 1, first + i), SEAM))
        put(out, faces)

    middle, flank = plates()
    for one in middle:
        plate(one, 1)
    for one in flank:
        plate(one, 1)
        plate(one, -1)
    # The skirt of small plates along the rim, flared at both ends.
    count = 22
    skirt = []
    for k in range(count):
        turn = 2 * math.pi * k / count
        flare = 1.0 + 0.06 * abs(math.cos(turn)) ** 3 + (0.02 if k % 2 else 0)
        x, y = math.sin(turn), math.cos(turn)
        square = (abs(x) ** 2.5 + abs(y) ** 2.5) ** (-1 / 2.5)
        px, py = WIDE * 1.0 * x * square, LONG * 1.0 * y * square
        lift = 0.012 * abs(y) ** 4
        skirt.append([Vector((px * 0.88, py * 0.88, LOW + 0.105)), Vector((px * 0.99, py * 0.99, LOW + 0.065 + lift)), Vector((px * flare, py * flare, LOW + 0.018 + lift)), Vector((px * 0.86, py * 0.86, LOW + 0.012))])
    base, faces = len(out.points), []
    for four in skirt:
        out.points += four
    for k in range(count):
        n = (k + 1) % count
        for i in range(4):
            j = (i + 1) % 4
            a, b, c, d = base + k * 4 + i, base + n * 4 + i, base + n * 4 + j, base + k * 4 + j
            slot = PLATE if i == 0 and k % 2 else RIM if i < 2 else BELLY
            faces += [((a, c, b), slot), ((a, d, c), slot)]
    put(out, faces)
    return out


def build(coarse):
    body = shell(coarse)

    head = Shape(coarse)
    head.tube([
        at(0.17, 0.13, 0.05, 0.04, 0.045), at(0.29, 0.155, 0.044, 0.038, 0.042), at(0.34, 0.185, 0.05, 0.043, 0.042, n=2.4),
        at(0.39, 0.193, 0.05, 0.042, 0.04, n=2.5), at(0.435, 0.185, 0.034, 0.032, 0.03, n=2.6),
    ], sides=8, start='cone', end=('dome', 0.016), far=(4, [0, 2, 4]), slot=lambda u, angle, p: SCALE if u > 1.4 and angle < 70 else SKIN)
    if not coarse:
        head.add(Shape().ball((0.044, 0.392, 0.203), (0.008, 0.013, 0.012), sides=5, rings=2, slot=DARK).mirror())
        head.tube([at(0.4, 0.168, 0.044, 0.004), at(0.452, 0.17, 0.02, 0.004)], sides=4, slot=DARK, start='flat', end='flat')

    fore = Shape(coarse)
    x, y, z = FORE
    fore.tube([
        at(y, z + 0.02, 0.05, 0.05, x=x * 0.8), at(y + 0.045, z - 0.03, 0.045, 0.058, x=x + 0.03), at(y + 0.055, 0.045, 0.036, 0.055, x=x + 0.045), at(y + 0.065, 0.0, 0.034, 0.062, 0.05, x=x + 0.05),
    ], sides=7, start='cone', end='flat', far=(3, [0, 3]), slot=lambda u, angle, p: SCALE if (int(u * 3) + int(angle / 60)) % 2 else SKIN)
    hind = Shape(coarse)
    x, y, z = HIND
    hind.tube([at(y, z + 0.02, 0.05, 0.055, x=x * 0.8), at(y - 0.02, 0.07, 0.044, 0.05, x=x + 0.015), at(y - 0.02, 0.0, 0.048, 0.055, x=x + 0.02)],
              sides=7, start='cone', end='flat', far=(3, [0, 2]), slot=lambda u, angle, p: SCALE if (int(u * 3) + int(angle / 60)) % 2 else SKIN)
    return {'body': body, 'head': head, 'leg.fr': fore, 'leg.rr': hind}


def left(spot):
    return (-spot[0], spot[1], spot[2])


def both(coarse):
    """The legs of the two sides are mirror images here: they stand out sideways."""
    shapes = build(coarse)
    for name, other in (('leg.fr', 'leg.fl'), ('leg.rr', 'leg.rl')):
        shapes[other] = Shape(coarse).add(shapes[name]).mirror_only()
    return shapes


assemble(__file__, COLOURS, both, kind='alone', shade={'body': {'reach': 0.25}, 'head': {'reach': 0.12}},
         origins={'head': HEAD, 'leg.fr': FORE, 'leg.rr': HIND, 'leg.fl': left(FORE), 'leg.rl': left(HIND)})
