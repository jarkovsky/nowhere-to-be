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

# The thatch: a hipped roof of straw in four deep soft layers, each with a rounded lip that hangs ragged over the next.
RIDGE, EAVE = 4.3, 2.2
OVER = 0.8


def roof(t, turn):
    """A place on the roof at the share `t` of the way up, `turn` of the way round, from 0 to 4 with a corner at each whole."""
    side = int(turn) % 4
    x = (WIDE + OVER) * (1 - t) + 1.7 * t
    y = (DEEP + OVER) * (1 - t) + 0.1 * t
    corners = [(x, y), (-x, y), (-x, -y), (x, -y)]
    a, b = numpy.array(corners[side]), numpy.array(corners[(side + 1) % 4])
    spot = a + (b - a) * (turn - int(turn))
    # The corners are rounded off, as straw is laid over them.
    near = min(turn - int(turn), 1 - (turn - int(turn))) * numpy.linalg.norm(b - a)
    spot = spot * (1 - 0.06 * max(0, 1 - near / 0.7) ** 2)
    return numpy.array((*spot, EAVE + (RIDGE - EAVE) * (0.86 * t + 0.14 * t * t)))


# The places round it, closer together at the short sides than they would be by the share.
AROUND = [side + (k + 0.5) / count for side, count in enumerate((15, 9, 15, 9)) for k in range(count)]


def layer(low, high, thick):
    """One layer all the way round, from `high` down to a thick lip at `low`: a closed ring of straw."""
    base, wide = len(straw.points), 6
    for k, turn in enumerate(AROUND):
        head, foot = roof(high, turn), roof(low, turn)
        out = numpy.array((foot[0] / (WIDE + OVER), foot[1] / (DEEP + OVER), 0))
        out = out / numpy.linalg.norm(out) * 0.62 + numpy.array((0, 0, 0.78))
        down = (foot - head) / numpy.linalg.norm(foot - head)
        hang = chance.uniform(-0.05, 0.1) + (0.05 if k % 2 else -0.03)
        full = thick * chance.uniform(0.9, 1.12)
        lip = foot + down * hang
        straw.points += [Vector(p) for p in (head - out * 0.1, head + out * 0.02, head + (lip - head) * 0.5 + out * full * 0.8, lip - down * 0.16 + out * full, lip + out * full * 0.45, lip - down * 0.1 - out * 0.06)]
    count = len(AROUND)
    faces = []
    for k in range(count):
        for i in range(wide):
            a, b = base + k * wide + i, base + k * wide + (i + 1) % wide
            c, d = base + (k + 1) % count * wide + (i + 1) % wide, base + (k + 1) % count * wide + i
            faces += [(a, b, c), (a, c, d)]
    volume = sum(straw.points[i].dot(straw.points[j].cross(straw.points[k])) for i, j, k in faces)
    straw.faces += faces if volume > 0 else [f[::-1] for f in faces]
    straw.slots += [0] * len(faces)
    # Stalks that stick out below its lip, of all lengths.
    for k in range(int(len(AROUND) * 1.7)):
        turn = 4 * (k + chance.uniform(0.1, 0.9)) / (len(AROUND) * 1.7)
        foot, head = roof(low, turn), roof(high, turn)
        down = (foot - head) / numpy.linalg.norm(foot - head)
        out = numpy.array((foot[0] / (WIDE + OVER), foot[1] / (DEEP + OVER), 0.9))
        root = foot + out / numpy.linalg.norm(out) * thick * chance.uniform(0.3, 0.85) - down * 0.06
        tip = root + down * chance.uniform(0.14, 0.3) + numpy.array((chance.normal(0, 0.035), chance.normal(0, 0.035), -0.05))
        side = numpy.cross(down, out)
        side = side / numpy.linalg.norm(side) * chance.uniform(0.045, 0.085)
        straw.add(tuft(root, tip, side, 0.03 * numpy.array((out[0], out[1], 0.4))))


def tuft(root, tip, side, out):
    """A wisp of straw: three sides and a point."""
    made = Shape()
    made.points = [Vector(root - side), Vector(root + side), Vector(root + out), Vector(tip)]
    faces = [(0, 1, 3), (1, 2, 3), (2, 0, 3), (0, 2, 1)]
    a, b, c, d = made.points
    made.faces = faces if (b - a).cross(c - a).dot(d - a) > 0 else [f[::-1] for f in faces]
    made.slots = [1] * 4
    return made


for low, high, thick in ((-0.04, 0.36, 0.3), (0.24, 0.62, 0.25), (0.5, 0.86, 0.23), (0.75, 1.0, 0.22)):
    layer(low, high, thick)
for side in range(4):
    a0, b0, a1, b1 = roof(-0.04, side + 0.001), roof(-0.04, side + 0.999), roof(1, side + 0.001), roof(1, side + 0.999)
    coarse.add(solid([[a0, b0, b0 + (0, 0, 0.3), a0 + (0, 0, 0.3)], [a1 - (0, 0, 0.1), b1 - (0, 0, 0.1), b1 + (0, 0, 0.16), a1 + (0, 0, 0.16)]], 0))
# The ridge is capped with a fat roll of straw, pegged down.
ridge = Shape()
steps = 7
for k in range(steps):
    x = -2.05 + 4.1 * k / (steps - 1)
    full = 0.82 if k in (0, steps - 1) else 1 + 0.07 * (-1) ** k
    ridge.points += [Vector((x, y * full, RIDGE + z * full)) for y, z in ((-0.42, -0.34), (-0.36, 0.02), (-0.16, 0.2), (0.16, 0.2), (0.36, 0.02), (0.42, -0.34))]
for k in range(steps - 1):
    for i in range(6):
        a, b = k * 6 + i, k * 6 + (i + 1) % 6
        ridge.faces += [(a, b, b + 6), (a, b + 6, a + 6)]
ridge.faces += [(0, i + 1, i) for i in range(1, 5)] + [((steps - 1) * 6, (steps - 1) * 6 + i, (steps - 1) * 6 + i + 1) for i in range(1, 5)]
if sum(ridge.points[a].dot(ridge.points[b].cross(ridge.points[c])) for a, b, c in ridge.faces) < 0:
    ridge.faces = [f[::-1] for f in ridge.faces]
ridge.slots = [0] * len(ridge.faces)
straw.add(ridge)
for y in (-0.2, 0.2):
    poles.add(rod((-1.95, y, RIDGE + 0.2), (1.95, y, RIDGE + 0.2), 0.025, sides=5))


def straw_colour(points, slots):
    # Fine streaks that run down the roof, weathered grey on top and gold where it is thick and dry.
    x, y, z = points.T
    round_it = numpy.arctan2(y / (DEEP + OVER), x / (WIDE + OVER))
    fine = numpy.sin(round_it * 61 + 2 * noise(points, 0.6)) * 0.22 + 0.55 * noise(numpy.stack((round_it * 6, z * 0.35, x * 0), axis=1), 0.5, seed=2)
    colour = mixed('#a88f60', '#d2bb86', numpy.clip(0.5 + fine + 0.25 * slots, 0, 1))
    colour = mixed(colour, '#8f8468', 0.42 * numpy.clip(0.5 + noise(points, 1.1, seed=8), 0, 1) * (slots == 0))
    return mixed(colour, '#7d6845', 0.4 * (1 - smooth(z, 2.02, 2.3)))


def pole_colour(points, slots):
    return mixed('#6a5440', '#84694c', numpy.clip(0.5 + 0.7 * noise(points, 0.35), 0, 1))


hide.set(poles, pole_colour, 0, crease=70)
hide.set(planks, lambda p, s: mixed('#8d7657', '#6d5942', numpy.clip(0.4 + 0.8 * noise(p * (1, 0.2, 1), 0.3), 0, 1)), 0, crease=20)
hide.set(reeds, ['#ad9260', '#98804f', '#bda273'], 0, crease=60)
hide.set(straw, straw_colour, 0, crease=88)
hide.far.append(hide._solid(coarse, ['#b39a68', '#97804f'], 0, 20))
hide.finish(__file__, 'machine', shade=dict(reach=1.6, darkest=0.44, under=0.24))
