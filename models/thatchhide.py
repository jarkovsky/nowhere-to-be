# The hide at the waterhole: a low hut of poles and split reeds under a deep shaggy thatch, open along its front above the
# sill, 6 m long and 4.4 m to the ridge, with a bench inside and a ramp of planks up to its door behind.
#   Blender -b --factory-startup -P models/thatchhide.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy
from mathutils import Vector
from kit.forms import Shape
from kit.savanna.beast import mixed, noise, smooth
from kit.savanna.still import box, rod, solid, still

chance = numpy.random.default_rng(5)
hide = still()
WIDE, DEEP, FLOOR = 3.0, 1.9, 0.55

poles, reeds, planks, straw, coarse = Shape(), Shape(), Shape(), Shape(), Shape()
for x in (-WIDE, -1.0, 1.0, WIDE):
    for y in (-DEEP, DEEP):
        lean = chance.normal(0, 0.03, 2)
        poles.add(rod((x, y, -0.2), (x + lean[0], y + lean[1], 2.62), 0.085, 0.07, sides=7))
        coarse.add(rod((x, y, 0), (x, y, 2.6), 0.09, sides=3, slot=1))
for y in (-DEEP, DEEP):
    poles.add(rod((-WIDE - 0.35, y, 2.5), (WIDE + 0.35, y, 2.55), 0.075, sides=7)).add(rod((-WIDE - 0.1, y * 1.03, FLOOR + 0.98), (WIDE + 0.1, y * 1.03, FLOOR + 1.0), 0.05, sides=6))
for x in (-WIDE, WIDE):
    poles.add(rod((x, -DEEP - 0.2, 2.45), (x, DEEP + 0.2, 2.45), 0.07, sides=7)).add(rod((x, -DEEP, FLOOR + 1.0), (x, DEEP, FLOOR + 1.0), 0.05, sides=6))
# The floor of planks on short stumps, and the ramp behind.
for k in range(16):
    x0 = -WIDE - 0.05 + k * 0.382
    planks.add(box((x0, -DEEP - 0.12, FLOOR - 0.05), (x0 + 0.36, DEEP + 0.12, FLOOR + chance.uniform(-0.008, 0.008))))
for k in range(7):
    y0 = -DEEP - 0.2 - k * 0.27
    z = FLOOR - 0.02 - k * 0.078
    planks.add(box((-0.55, y0 - 0.24, z - 0.045), (0.55 + chance.uniform(-0.04, 0.05), y0, z)))
for x in (-0.42, 0.42):
    planks.add(solid([[(x + side, -DEEP - 0.1, FLOOR - 0.07), (x + side, -DEEP - 0.1, FLOOR - 0.2), (x + side, -DEEP - 2.1, -0.1), (x + side, -DEEP - 2.1, FLOOR - 0.62)] for side in (-0.035, 0.035)]))
planks.add(box((-2.5, 0.35, FLOOR + 0.42), (2.5, 0.7, FLOOR + 0.47)))
for x in (-2.2, 0, 2.2):
    planks.add(box((x - 0.05, 0.4, FLOOR), (x + 0.05, 0.65, FLOOR + 0.42)))


def screen(a, b, low, high, door=None):
    """A wall of split reeds between two places on the ground, each a little out of line."""
    a, b = numpy.array(a, dtype=float), numpy.array(b, dtype=float)
    long = numpy.linalg.norm(b - a)
    count = int(long / 0.18)
    for k in range(count):
        t = (k + 0.5) / count
        spot = a + (b - a) * t
        if door and door[0] < t * long < door[1]:
            continue
        way = (b - a) / long
        across = numpy.array((-way[1], way[0]))
        w, d = 0.089, 0.026
        top = high + chance.uniform(-0.03, 0.06)
        nudge = chance.normal(0, 0.012, 2)
        ring = lambda z, sway: [(*(spot + nudge * sway + way * i * w + across * j * d), z) for i, j in ((-1, -0.5), (1, -0.5), (0, 1))]
        reeds.add(solid([ring(low + chance.uniform(-0.08, 0), 0), ring(top, 1)], int(chance.integers(0, 3))))


screen((-WIDE, DEEP), (WIDE, DEEP), 0.12, FLOOR + 0.98)
screen((-WIDE, -DEEP), (WIDE, -DEEP), 0.12, 2.42, door=(2.35, 3.65))
for x in (-WIDE, WIDE):
    screen((x, -DEEP), (x, -0.2), 0.12, 2.4)
    screen((x, -0.2), (x, DEEP), 0.12, FLOOR + 0.98)
for y, high in ((DEEP, FLOOR + 0.98), (-DEEP, 2.4)):
    coarse.add(box((-WIDE, y - 0.03, 0.1), (WIDE, y + 0.03, high), 1))
for x in (-WIDE, WIDE):
    coarse.add(box((x - 0.03, -DEEP, 0.1), (x + 0.03, DEEP, FLOOR + 1.0), 1))

# The thatch: a hipped roof in five courses, each of bundles that hang over the one below and end raggedly.
RIDGE, EAVE = 4.3, 2.2
OVER = 0.75


def roof(t, side):
    """The corners of one side of the roof at the share `t` of the way up: (left, right)."""
    x = (WIDE + OVER) * (1 - t) + 1.7 * t
    y = (DEEP + OVER) * (1 - t) + 0.06 * t
    z = EAVE + (RIDGE - EAVE) * (0.88 * t + 0.12 * t * t)
    corners = [(x, y), (-x, y), (-x, -y), (x, -y)]
    a, b = corners[side], corners[(side + 1) % 4]
    return numpy.array((*a, z)), numpy.array((*b, z))


def course(low, high, side, thick):
    """One course of thatch on one side of the roof: a slab that reaches from `high` down over the course below, thick at its
    foot, which is cut into tufts of all lengths."""
    (a0, b0), (a1, b1) = roof(low, side), roof(high, side)
    down = (a0 + b0 - a1 - b1) / 2
    down /= numpy.linalg.norm(down)
    out = numpy.cross(b0 - a0, -down)
    out /= numpy.linalg.norm(out)
    out = out if out[2] > 0 else -out
    count = max(2, round(numpy.linalg.norm(b0 - a0) / 0.26))
    shares = numpy.concatenate(([0], (numpy.arange(1, count) + chance.uniform(-0.3, 0.3, count - 1)) / count, [1]))
    rows = []
    for k, t in enumerate(shares):
        edge = k in (0, count)
        drop = 0 if edge else chance.uniform(-0.05, 0.09)
        full = thick * (0.9 if edge else chance.uniform(0.75, 1.15))
        foot, head = a0 + (b0 - a0) * t + down * drop, a1 + (b1 - a1) * t
        middle = head + (foot - head) * 0.55
        rows.append((head, middle + out * (0.05 + full * 0.6), foot + out * full, foot + down * 0.03 - out * 0.02))
    base, wide = len(straw.points), len(rows[0])
    straw.points += [Vector(p) for row in rows for p in row]
    faces, slots = [], []
    for k in range(count):
        tone = int(chance.integers(0, 4))
        for i in range(wide):
            a, b = base + k * wide + i, base + k * wide + (i + 1) % wide
            faces += [(a, b, b + wide), (a, b + wide, a + wide)]
            slots += [tone] * 2
    for first, turn in ((base, 1), (base + count * wide, -1)):
        faces += [(first, first + i + 1, first + i)[::turn] for i in range(1, wide - 1)]
        slots += [0] * (wide - 2)
    volume = sum((straw.points[i] - straw.points[base]).dot((straw.points[j] - straw.points[base]).cross(straw.points[k] - straw.points[base])) for i, j, k in faces)
    straw.faces += faces if volume > 0 else [f[::-1] for f in faces]
    straw.slots += slots


for side in range(4):
    for step in range(6):
        course(step / 6 - 0.05, min(1.0, (step + 1.2) / 6), side, 0.17 if step else 0.24)
    (a0, b0), (a1, b1) = roof(-0.04, side), roof(1, side)
    coarse.add(solid([[a0, b0, b0 + (0, 0, 0.2), a0 + (0, 0, 0.2)], [a1 - (0, 0, 0.1), b1 - (0, 0, 0.1), b1 + (0, 0, 0.1), a1 + (0, 0, 0.1)]], 0))
# A roll of straw down each hip, over the seam where two sides meet.
for corner in range(4):
    (foot, _), (head, _) = roof(-0.05, corner), roof(1.0, corner)
    away = numpy.array((numpy.sign(foot[0]), numpy.sign(foot[1]), 0)) * 0.03
    for k in range(5):
        low, high = foot + (head - foot) * k / 5, foot + (head - foot) * min(1, (k + 1.12) / 5)
        straw.add(rod(low + away + (0, 0, 0.12), high + away + (0, 0, 0.05), 0.16, 0.11, sides=5, slot=int(chance.integers(0, 4))))
# The ridge is capped with a roll of straw, pegged down.
for k in range(9):
    x = -1.95 + k * 0.434
    # Every other bundle is a little fuller, so that no two share a face where they overlap.
    full = 1 + 0.05 * (k % 2)
    straw.add(solid([[(px, y * full, RIDGE + z * full) for y, z in ((-0.34, -0.22), (-0.24, 0.05), (0, 0.17), (0.24, 0.05), (0.34, -0.22))] for px in (x, x + 0.45)], int(chance.integers(0, 4))))
for y in (-0.2, 0.2):
    poles.add(rod((-1.9, y, RIDGE + 0.09), (1.9, y, RIDGE + 0.09), 0.025, sides=5))


def straw_colour(points, slots):
    tone = numpy.array((0.1, 0.35, 0.6, 0.85))[slots]
    colour = mixed('#9c8254', '#c9b07a', numpy.clip(tone + 0.3 * noise(points, 0.5), 0, 1))
    return mixed(colour, '#6f5b3d', 0.45 * (1 - smooth(points[:, 2], 2.0, 2.45)))


def pole_colour(points, slots):
    return mixed('#6a5440', '#84694c', numpy.clip(0.5 + 0.7 * noise(points, 0.35), 0, 1))


hide.set(poles, pole_colour, 0, crease=70)
hide.set(planks, lambda p, s: mixed('#8d7657', '#6d5942', numpy.clip(0.4 + 0.8 * noise(p * (1, 0.2, 1), 0.3), 0, 1)), 0, crease=20)
hide.set(reeds, ['#ad9260', '#98804f', '#bda273'], 0, crease=60)
hide.set(straw, straw_colour, 0, crease=48)
hide.far.append(hide._solid(coarse, ['#b39a68', '#97804f'], 0, 20))
hide.finish(__file__, 'machine', shade=dict(reach=1.6, darkest=0.44, under=0.24))
