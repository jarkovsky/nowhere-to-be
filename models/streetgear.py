# What stands along the streets of a new part of a town: a lamp, a bench, a bin and the guard round a young tree.
#
# Traced from photographs on Wikimedia Commons:
#   lamp    "Street light with motion detector in Osnabrück.jpg": a pole of galvanised steel that narrows as it goes up, and on
#           the top of it, with no arm, a flat dark head like a shovel, its light in a pane let into the underside
#   bench   "Atlantinkatu Helsinki 2022-09-16 01.jpg", a street of 2022: end frames of flat black steel with level arms, pale
#           slats for a seat and dark ones for a back that leans
#   guard   the same: four round posts that lean in a little, half logs nailed across them at the top and lower down, green straps
#           to the trunk, two bags of water round its foot
#   bin     "Mülleimer Spielplatz Fürth.JPG": a bow of flat galvanised steel on two legs, and a box with rounded corners hung in it
#
# Each stands on the ground round the origin, its front to +Z: the lamp's head reaches that way and whoever sits looks there.
# The trunk in the guard ends at 2.9 m, in the tree's crown.
#
# Blender -b --factory-startup -P models/streetgear.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, not_too_dark, seen_as  # noqa: E402
from kit.house import LAMP, House, chance, toned  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

ZINC, HEAD, BLACK, SLAT = '#a7aeb1', '#454b4f', '#34393c', '#c9b48f'
POST, BARK, BAG, STRAP = '#a08b6f', '#7d6b58', '#3f5c4b', '#35523f'
start()
made = []


def piece(name, draw, simple, reach=0.4, dirty=0.0):
    house = House()
    draw(house)
    near = house.node(name)
    bake_shade([near], reach=reach, darkest=0.5)
    if dirty:
        darken_low(near, 0.0, dirty, 0.14)
    house = House()
    simple(house)
    far = far_node(house, 'far.' + name)
    seen_as([far], [near])
    made.append(far)


# --- The lamp ----------------------------------------------------------------------------------------------------------------
TOP = 6.35


def shovel(house, sides):
    """The head: narrow and thick where it takes the pole, wide and thin over the street, rising a little as it goes out."""
    rings = []
    for z, half, low, high in ((-0.09, 0.05, 0.0, 0.1), (0.24, 0.11, 0.025, 0.125), (0.44, 0.165, 0.045, 0.12), (0.78, 0.165, 0.065, 0.115), (0.84, 0.13, 0.08, 0.108))[::1 if sides else 4]:
        y = TOP + 0.03 + 0.05 * z
        if sides:
            shape = [(-half, low), (half, low), (half, (low + high) / 2), (half * 0.6, high), (-half * 0.6, high), (-half, (low + high) / 2)]
        else:
            shape = [(-0.13, 0.03), (0.13, 0.03), (0.13, 0.11), (-0.13, 0.11)]
        rings.append([Vector((x, y + up, z)) for x, up in shape])
    house.loft(rings, HEAD, 40, ends=HEAD)


def lamp(house):
    house.lathe((0, 0, 0), [(0.085, -0.2), (0.08, 1.3), (0.068, 1.36), (0.045, TOP - 0.1)], ZINC, 7, 50)
    house.lathe((0, 0, 0), [(0.0, TOP - 0.16, HEAD), (0.056, TOP - 0.16), (0.056, TOP + 0.05), (0.0, TOP + 0.05)], HEAD, 6, 50)
    # The door to its cables, on the side away from the street.
    house.box((-0.045, 0.55, -0.086), (0.045, 0.95, -0.07), toned(ZINC, 0.8))
    shovel(house, 6)
    house.loft([[Vector((x, TOP + 0.03 + 0.05 * z + (0.035 if z < 0.5 else 0.05) + up, z)) for x, z in ((-0.11, 0.42), (0.11, 0.42), (0.11, 0.74), (-0.11, 0.74))] for up in (-0.012, 0.02)], LAMP)


def far_lamp(house):
    house.lathe((0, 0, 0), [(0.085, -0.2), (0.076, 1.33), (0.05, TOP)], ZINC, 4, 50)
    shovel(house, 0)


piece('lamp', lamp, far_lamp)

# --- The bench ---------------------------------------------------------------------------------------------------------------
#: The line of the seat and of the back, seen from the end: (out to the front, up).
SEAT = ((0.24, 0.45), (-0.2, 0.42))
BACK = ((-0.22, 0.44), (-0.34, 0.86))


def frames(house, fine=True):
    for s in (-1, 1):
        x = s * 0.87

        def bar(points, wide=0.03, high=0.06):
            for a, b in zip(points, points[1:]):
                house.beam((x, a[1], a[0]), (x, b[1], b[0]), wide * 2, high, BLACK, up=(0, 0, 1) if abs(b[1] - a[1]) > abs(b[0] - a[0]) else (0, 1, 0), soft=False)
        bar(((0.27, 0.0), (0.25, 0.64)), 0.03)
        bar(((-0.24, 0.0), (-0.22, 0.44), (-0.34, 0.88)), 0.033)
        bar(((0.28, 0.655), (-0.3, 0.655)), 0.037, 0.05)
        if fine:
            bar(((0.24, 0.4), (-0.22, 0.385)), 0.026, 0.05)


def bench(house):
    frames(house)
    for k in range(6):
        z = 0.23 - 0.084 * k
        y = 0.425 + 0.03 * (z + 0.2) / 0.44
        house.box((-0.84, y, z - 0.032), (0.84, y + 0.028, z + 0.032), toned(SLAT, 0.92 + 0.14 * chance(k, 2)))
    for k in range(4):
        t = 0.16 + 0.235 * k
        z, y = (a + (b - a) * t for a, b in zip(*BACK))
        house.beam((-0.84, y, z + 0.03), (0.84, y, z + 0.03), 0.075, 0.024, toned('#4b4f50', 0.9 + 0.2 * chance(k, 5)), up=(0, 0.3, 1), soft=False)


def far_bench(house):
    frames(house, False)
    house.box((-0.84, 0.42, -0.22), (0.84, 0.455, 0.26), SLAT)
    house.beam((-0.84, 0.67, -0.25), (0.84, 0.67, -0.25), 0.4, 0.03, '#4b4f50', up=(0, 0.3, 1), soft=False)


piece('bench', bench, far_bench, dirty=0.12)

# --- The bin -----------------------------------------------------------------------------------------------------------------


def rounded(half, deep, by, steps):
    """The corners of a rectangle with round corners, as (x, z)."""
    points = []
    for cx, cz, first in ((1, 1, 0.0), (-1, 1, 0.5), (-1, -1, 1.0), (1, -1, 1.5)):
        for k in range(steps + 1):
            a = math.pi * (first + 0.5 * k / steps)
            points.append((cx * (half - by) + math.cos(a) * by, cz * (deep - by) + math.sin(a) * by))
    return points


def bow(house, round_at):
    """The flat steel it hangs from: up one side, over the top and down the other."""
    inner = [(-0.27, 0.0)] + [(-0.27 + 0.07 * (1 - math.cos(a)), 0.93 + 0.07 * math.sin(a)) for a in round_at]
    way = inner + [(-x, y) for x, y in reversed(inner)]
    rings = []
    for k, (x, y) in enumerate(way):
        before, after = way[max(k - 1, 0)], way[min(k + 1, len(way) - 1)]
        along = Vector((after[0] - before[0], after[1] - before[1])).normalized()
        out = Vector((-along.y, along.x)) * 0.012
        rings.append([Vector((x + s * out.x, y + s * out.y, z)) for s, z in ((1, -0.1), (1, 0.1), (-1, 0.1), (-1, -0.1))])
    house.loft(rings, ZINC, 50, ends=ZINC)


def bin_(house):
    bow(house, (0.0, math.pi / 4, math.pi / 2))
    box = rounded(0.235, 0.15, 0.05, 2)
    low, high = 0.17, 0.78
    house.loft([[Vector((x * by, y, z * by)) for x, z in box] for y, by in ((low, 0.9), (low + 0.03, 1.0), (high, 1.0))], toned(ZINC, 1.06), 45, ends=toned(ZINC, 0.6))
    # Its mouth, dark, and the slot to lift it by.
    house.loft([[Vector((x * 0.9, y, z * 0.86)) for x, z in box] for y in (high - 0.02, high + 0.004)], '#2f3335', 45)
    house.loft([[Vector((x, 0.69 + y, z)) for x, y in rounded(0.07, 0.03, 0.029, 1)] for z in (0.14, 0.154)], '#35393b', 45)


def far_bin(house):
    bow(house, (math.pi / 4,))
    house.box((-0.23, 0.17, -0.145), (0.23, 0.78, 0.145), toned(ZINC, 1.06), top='#2f3335')


piece('bin', bin_, far_bin, dirty=0.1)

# --- The guard round a young tree ------------------------------------------------------------------------------------------
CORNERS = ((1, 1), (-1, 1), (-1, -1), (1, -1))


def lean(y):
    """How far the posts are from the middle at the height `y`."""
    return 0.37 - 0.05 * y


def posts(house, sides):
    for k, (sx, sz) in enumerate(CORNERS):
        tall = 1.42 + 0.06 * chance(k, 4)
        foot, head = lean(0.0), lean(tall)
        house.pipe([(sx * foot, -0.1, sz * foot), (sx * head, tall, sz * head)], 0.042 if sides > 4 else 0.046, toned(POST, 0.9 + 0.2 * chance(k, 7)), sides, 70)


def rails(house, heights):
    """Half logs nailed across the outsides of the posts, two of them lying over the ends of the other two."""
    for n, y in enumerate(heights):
        for k in range(4):
            (ax, az), (bx, bz) = CORNERS[k], CORNERS[(k + 1) % 4]
            level = y + 0.018 * (k % 2) + 0.007 * chance(k, n, 9)
            r = lean(level) + 0.035
            a, b = Vector((ax * r, level, az * r)), Vector((bx * r, level, bz * r))
            along = (b - a).normalized()
            over = 0.1 if k % 2 else 0.02
            house.beam(a - along * over, b + along * over, 0.05, 0.075, toned(POST, 0.96 + 0.2 * chance(k, n, 3)), soft=False)


def trunk(house, sides):
    house.lathe((0, 0, 0), [(0.055, -0.1), (0.045, 0.3), (0.036, 1.6), (0.026, 2.9)], BARK, sides, 60)


def bag(house, side):
    """A bag of water laced round the trunk: full at the foot, drawn together at its neck, with a loop to carry it by."""
    rings = []
    for y, wide, deep, shift in ((0.02, 0.14, 0.085, 0.15), (0.16, 0.15, 0.095, 0.145), (0.42, 0.12, 0.07, 0.12), (0.58, 0.095, 0.03, 0.1)):
        ring = []
        for k in range(8):
            a = 2 * math.pi * k / 8
            crease = 1 - 0.1 * (k % 2) * (1 if y > 0.1 else 0)
            ring.append(Vector((math.cos(a) * wide * crease, y + 0.03 * math.cos(a) * (y > 0.5), side * shift + math.sin(a) * deep * crease)))
        rings.append(ring)
    house.loft(rings, [toned(BAG, 1.1 if k % 2 else 0.96) for k in range(8)], 60, ends=toned(BAG, 0.8))


def guard(house):
    trunk(house, 6)
    posts(house, 6)
    rails(house, (1.36, 0.95))
    for side in (-1, 1):
        bag(house, side)
    # The straps: from two posts round the trunk.
    for (ax, az), (bx, bz) in (((1, 1), (-1, -1)), ((-1, 1), (1, -1))):
        r = lean(1.22)
        for x, z in ((ax, az), (bx, bz)):
            house.beam((x * r, 1.24, z * r), (x * 0.03, 1.16, z * 0.03), 0.014, 0.05, STRAP, soft=False)


def far_guard(house):
    trunk(house, 3)
    posts(house, 3)
    rails(house, (1.36,))
    for s in (-1, 1):
        a, b = sorted((s * 0.05, s * 0.21))
        house.box((-0.1, 0.0, a), (0.1, 0.52, b), BAG)


piece('guard', guard, far_guard)
not_too_dark(made)
export('prop', __file__)
