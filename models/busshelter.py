# A bus stop of a town's street: a shelter of glass in a frame of green tubes under an arched roof, and the sign on its mast.
#
# Traced from "Busshållplats, Kalmar.JPG" on Wikimedia Commons, with the height of its seat, 0.45 m, as the measure:
#   the frame    round tubes on square feet, a rail along the foot and one above head height, dark blue green
#   the roof     one sheet of smoked plastic bent over from the back to the street, in a rim of the same green, with a fascia at
#                either end cut to its curve; it reaches out past the posts on every side, most of all over the street
#   the ends     a case with a poster in it on the left, seen from the street, and a pane with the timetable on the right
#   the glass    clear, three yellow lines across it at the height of a hand
#   the bench    two planks on two round legs
#   the sign     a yellow plate with a white field on a mast at the corner, over the roof
# The poster and what is printed on the sheets are made up.
#
# It stands on the ground round the origin, its back to -Z and open to the street at +Z: 3.4 m from end to end.
#
#   shelter   all of it but the panes     glass   the panes, which are seen through     far.shelter   the whole, plain
#
# Blender -b --factory-startup -P models/busshelter.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, not_too_dark, seen_as  # noqa: E402
from kit.house import LAMP, House, toned  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

GREEN, ROOF, WOOD, YELLOW, WHITE, INK = '#3c7272', '#8fa3a6', '#c9a877', '#e2bd45', '#eeece2', '#3b4653'
PANE = '#b4cfd0'
HALF, BACK, FRONT = 1.7, -0.62, 0.45
HEAD = 2.28
start()


def roof_at(z, up=0.0):
    """How high the roof is at `z`: a shallow bow from the back to the street."""
    t = (z - 0.05) / 0.85
    return 2.44 + 0.27 * (1 - t * t) + up


def sheet(house, steps, x0, x1, thick, colour, z0=-0.8, z1=0.9, under=0.0):
    """The bent roof between two places along it."""
    across = [z0 + (z1 - z0) * k / steps for k in range(steps + 1)]
    ring = [(roof_at(z) - under, z) for z in across] + [(roof_at(z) - thick, z) for z in reversed(across)]
    house.loft([[Vector((x, y, z)) for y, z in ring] for x in (x0, x1)], colour, 40)


def poster(house, x, side):
    """What is in the case: hills under a sun, in flat colours, on the face that looks to `side`."""
    out = x + side * 0.062
    for k, (low, high, a, b, colour) in enumerate(((0.52, 1.98, -0.5, 0.33, '#8fc3cf'), (0.52, 1.08, -0.5, 0.33, '#4f8a5d'), (0.52, 0.72, -0.5, 0.33, '#f0ead8'), (1.38, 1.72, -0.26, 0.08, '#f0c94f'))):
        d = out + side * 0.003 * (k + 1)
        if k == 3:
            ring = [(1.55 + 0.17 * math.sin(math.pi * n / 5), -0.09 + 0.17 * math.cos(math.pi * n / 5)) for n in range(10)]
        elif k == 1:
            ring = [(low, a), (low, b), (high - 0.12, b), (high + 0.1, 0.12), (high - 0.08, -0.12), (high + 0.04, -0.34), (high - 0.1, a)]
        else:
            ring = [(low, a), (low, b), (high, b), (high, a)]
        house.loft([[Vector((px, y, z)) for y, z in ring] for px in (min(out - side * 0.01, d), max(out - side * 0.01, d))], colour)


def frame(house, sides):
    """The tubes: five posts along the back and the ends, the rails at their foot and over the head."""
    for x in (-HALF, -0.57, 0.57, HALF):
        house.pipe([(x, 0.0, BACK), (x, roof_at(BACK, -0.02), BACK)], 0.042, GREEN, sides, 60)
    for x in (-HALF, HALF):
        house.pipe([(x, 0.0, FRONT), (x, roof_at(FRONT, -0.02), FRONT)], 0.046, GREEN, sides, 60)


def rails(house):
    for y, wide in ((0.12, 0.05), (HEAD, 0.06)):
        house.box((-HALF, y - 0.02, BACK - wide / 2), (HALF, y + 0.02, BACK + wide / 2), GREEN)
        for x in (-HALF, HALF):
            house.box((x - wide / 2, y - 0.027, BACK), (x + wide / 2, y + 0.012, FRONT), GREEN)
    house.box((-HALF, HEAD - 0.034, FRONT - 0.03), (HALF, HEAD + 0.005, FRONT + 0.03), GREEN)


def case(house):
    """The case with the poster, which is the left end."""
    x = -HALF
    house.box((x - 0.06, 0.4, BACK + 0.05), (x + 0.06, 2.1, FRONT - 0.05), GREEN, bevel=0.015)


def seat(house, legs=8):
    for z in (-0.44, -0.27):
        house.box((-1.05, 0.42, z - 0.075), (0.45, 0.46, z + 0.075), toned(WOOD, 1.0 if z < -0.3 else 1.07))
    for x in (-0.8, 0.2):
        house.pipe([(x, 0.0, -0.355), (x, 0.42, -0.355)], 0.05, GREEN, legs, 60)


def sign(house, lines=True):
    x, z = HALF, FRONT
    house.pipe([(x, 2.3, z), (x, 2.98, z)], 0.032, GREEN, 6 if lines else 4, 60)
    house.box((x - 0.24, 2.95, z - 0.02), (x + 0.24, 3.5, z + 0.02), YELLOW, bevel=0.01 if lines else 0.0)
    house.box((x - 0.2, 3.0, z - 0.024), (x + 0.2, 3.26, z + 0.024), WHITE)
    if lines:
        # A bus, drawn plainly, over four lines of print.
        house.box((x - 0.12, 3.335, z - 0.027), (x + 0.12, 3.45, z + 0.027), INK)
        house.box((x - 0.1, 3.39, z - 0.033), (x + 0.07, 3.43, z + 0.033), YELLOW)
        for w in (-0.065, 0.065):
            house.box((x + w - 0.022, 3.31, z - 0.027), (x + w + 0.022, 3.34, z + 0.027), INK)
        for k in range(4):
            house.box((x - 0.17, 3.215 - 0.055 * k, z - 0.03), (x + (0.14, 0.05, 0.1, -0.02)[k], 3.233 - 0.055 * k, z + 0.03), INK)


house = House()
frame(house, 6)
rails(house)
for x in (-HALF, -0.57, 0.57, HALF):
    house.box((x - 0.07, 0.0, BACK - 0.07), (x + 0.07, 0.03, BACK + 0.07), toned(GREEN, 0.8))
for x in (-HALF, HALF):
    house.box((x - 0.07, 0.0, FRONT - 0.07), (x + 0.07, 0.03, FRONT + 0.07), toned(GREEN, 0.8))
# The roof: the sheet, the rim along its two long edges, the fascias at its ends and a rib under it at every post.
sheet(house, 8, -HALF - 0.3, HALF + 0.3, 0.02, ROOF)
for z in (-0.81, 0.91):
    house.box((-HALF - 0.32, roof_at(z) - 0.045, z - 0.025), (HALF + 0.32, roof_at(z) + 0.02, z + 0.025), GREEN)
for s in (-1, 1):
    a, b = sorted((s * (HALF + 0.27), s * (HALF + 0.31)))
    across = [-0.8 + 1.7 * k / 8 for k in range(9)]
    ring = [(roof_at(z, 0.03), z) for z in across] + [(roof_at(z) - 0.05 - 0.06 * (1 - ((z - 0.05) / 0.85) ** 2), z) for z in reversed(across)]
    house.loft([[Vector((x, y, z)) for y, z in ring] for x in (a, b)], GREEN, 40)
for x in (-0.57, 0.57):
    sheet(house, 8, x - 0.02, x + 0.02, 0.05, GREEN, -0.78, 0.88, 0.012)
# The light under it.
house.box((-1.1, 2.4, -0.24), (1.1, 2.46, -0.14), GREEN)
house.box((-1.06, 2.385, -0.225), (1.06, 2.41, -0.155), LAMP)
for x in (-0.57, 0.57):
    house.box((x - 0.015, 2.45, -0.205), (x + 0.015, 2.67, -0.175), GREEN)
case(house)
for side in (-1, 1):
    poster(house, -HALF, side)
# The timetable on the right, in a frame of its own inside the pane, and the lines across the glass.
x = HALF - 0.03
house.box((x - 0.025, 1.2, -0.42), (x + 0.005, 1.86, 0.1), GREEN)
house.box((x - 0.031, 1.24, -0.38), (x - 0.02, 1.82, 0.06), WHITE)
for k in range(3):
    house.box((x - 0.034, 1.3, -0.35 + 0.135 * k), (x - 0.025, 1.7, -0.25 + 0.135 * k), '#b9c3c4')
house.box((x - 0.034, 1.73, -0.35), (x - 0.025, 1.79, 0.03), YELLOW)
for k in range(3):
    y = 1.06 + 0.045 * k
    for a, b in ((-HALF + 0.05, -0.62), (-0.52, 0.52), (0.62, HALF - 0.05)):
        house.box((a, y, BACK - 0.008), (b, y + 0.018, BACK + 0.008), YELLOW)
    house.box((HALF - 0.008, y, BACK + 0.05), (HALF + 0.008, y + 0.018, FRONT - 0.05), YELLOW)
seat(house)
sign(house)
shelter = house.node('shelter')
bake_shade([shelter], reach=0.5, darkest=0.55)
darken_low(shelter, 0.0, 0.15, 0.1)

# The panes, from rail to rail.
house = House()
for a, b in ((-HALF + 0.045, -0.615), (-0.525, 0.525), (0.615, HALF - 0.045)):
    house.box((a, 0.14, BACK - 0.005), (b, HEAD - 0.02, BACK + 0.005), PANE)
house.box((HALF - 0.005, 0.14, BACK + 0.045), (HALF + 0.005, HEAD - 0.02, FRONT - 0.045), PANE)
house.node('glass')

# From far off.
house = House()
frame(house, 3)
rails(house)
sheet(house, 4, -HALF - 0.31, HALF + 0.31, 0.05, GREEN)
case(house)
for s in (-1, 1):
    a, b = sorted((-HALF, -HALF + s * 0.072))
    for low, high, colour in ((0.52, 0.72, '#f0ead8'), (0.72, 1.02, '#4f8a5d'), (1.02, 1.98, '#9cc4bb')):
        house.box((a, low, -0.5), (b, high, 0.33), colour)
house.box((HALF - 0.064, 1.2, -0.42), (HALF - 0.025, 1.86, 0.1), GREEN)
house.box((HALF - 0.066, 1.24, -0.38), (HALF - 0.05, 1.82, 0.06), WHITE)
house.box((-HALF, 1.06, BACK - 0.008), (HALF, 1.17, BACK + 0.008), YELLOW)
house.box((HALF - 0.008, 1.06, BACK), (HALF + 0.008, 1.17, FRONT), YELLOW)
house.box((-1.1, 2.4, -0.24), (1.1, 2.46, -0.14), GREEN)
house.box((-0.03, 2.45, -0.205), (0.03, 2.67, -0.175), GREEN)
seat(house, 3)
sign(house, False)
far = far_node(house, 'far.shelter')
seen_as([far], [shelter])
not_too_dark([far])
export('landmark', __file__)
