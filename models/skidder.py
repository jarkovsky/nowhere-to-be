# A forest skidder: it drags felled trees out of the wood on a winch. Two halves on big lugged tyres hinge
# in the middle; the front one carries the engine under an open-sided bonnet and a narrow cab caged against
# branches, the back one a winch, an arch with rollers its ropes run over, and a steel shield that the ends
# of the logs are hauled up against. In front is a small blade with two horns for stacking them.
#
#   body, body.*     all that stands still; the cages and the winch's housings are drawn once for both sides
#   glass, glass.*   the panes behind the cages
#   wheel.*          the wheels, which draw one shape
#
# The origin is on the ground at the hinge, midway between the axles.
# Blender -b --factory-startup -P models/skidder.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Matrix, Vector  # noqa: E402

from kit.vehicle.field import arm, chevron_wheel, ladder, sheet  # noqa: E402
from kit.works.base import add_copy, add_mesh, bake_shade, darken_low, export, start  # noqa: E402
from kit.works.plant import LENS, lamp  # noqa: E402
from kit.works.solids import SIDE, Shape, rounded  # noqa: E402

YELLOW, SHADED, GREEN = '#eeb024', '#c98f1c', '#2f7657'
DARK, STEEL, WORN, CHROME = '#2b2e2e', '#575c5c', '#8a8b85', '#c9cdc6'
ENGINE, PANE, WIRE, BLADE = '#45494a', '#34464f', '#59655e', '#666b6a'

RADIUS, WIDTH, ACROSS, AXLE = 0.78, 0.47, 0.9, 1.4
#: The cab: half its width at the sill and under the roof, its two ends, and the heights of both.
SILL, HEAD, BACK, FRONT_ = (0.55, 1.72), (0.52, 2.64), 0.76, 1.94
MIDDLE = (BACK + FRONT_) / 2
#: The middle of the winch.
WINCH = Vector((0, -0.42, 1.46))


def wall(z):
    """How far out the cab's side stands at height z."""
    return SILL[0] + (HEAD[0] - SILL[0]) * (z - SILL[1]) / (HEAD[1] - SILL[1])


def caged(shape, glass, corners, out, frame, columns, rows, thick=0.05):
    """A window: its frame through `corners`, a pane set in it, and wire before it, standing `out`."""
    a, b, c, d = (Vector(corner) for corner in corners)
    out = Vector(out)
    for p, q, over in ((a, b, 1), (b, c, -1), (c, d, 1), (d, a, -1)):
        # The uprights stand between the bars across.
        way = (q - p).normalized() * over * thick / 2
        arm(shape, [p - way, q + way], [(0.05, thick)] * 2, frame, side=out, soft=0)
    glass.loft([[p - out * 0.012 for p in (a, b, c, d)], [p - out * 0.004 for p in (a, b, c, d)]], PANE)
    for k in range(1, columns):
        t = k / columns
        shape.pipe([a.lerp(b, t) + out * 0.03, d.lerp(c, t) + out * 0.03], 0.0075, WIRE, 3)
    for k in range(1, rows):
        t = k / rows
        shape.pipe([a.lerp(d, t) + out * 0.03, b.lerp(c, t) + out * 0.03], 0.0075, WIRE, 3)


def side_windows(shape, glass):
    """The two windows of the right side: turned half round the middle of the cab they are the left's."""
    low, high = SILL[1] + 0.03, HEAD[1] - 0.03
    for y0, y1 in ((BACK + 0.09, MIDDLE - 0.04), (MIDDLE + 0.04, FRONT_ - 0.09)):
        caged(shape, glass, [(wall(low), y0, low + 0.02), (wall(low), y1, low + 0.02), (wall(high), y1, high), (wall(high), y0, high)], (1, 0, 0.03), GREEN, 5, 8)


def cab(shape, glass):
    simple = shape.simple
    # The lower cab and the tank behind it: one flat side, cut away over the front wheels.
    side = [(BACK - 0.02, 1.2, 0.02), (1.0, 1.05), (FRONT_ + 0.02, 1.05, 0.02), (FRONT_ + 0.02, SILL[1], 0.02), (BACK - 0.02, SILL[1], 0.02)]
    shape.prism([p[:2] for p in side] if simple else rounded(side, 1), -SILL[0], SILL[0], YELLOW, SIDE, 0 if simple else 0.014)
    tank = [(0.34, 1.2, 0.05), (BACK - 0.03, 1.2, 0.02), (BACK - 0.03, 1.84, 0.02), (0.38, 1.84, 0.07), (0.34, 1.7, 0.05)]
    shape.prism([p[:2] for p in tank] if simple else rounded(tank, 2), -0.52, 0.52, YELLOW, SIDE, 0 if simple else 0.02)
    roof = [(BACK - 0.07, 2.63, 0.02), (FRONT_ + 0.1, 2.63, 0.03), (FRONT_ + 0.08, 2.7, 0.05), (1.3, 2.79, 0.3), (BACK - 0.05, 2.77, 0.06)]
    shape.prism([p[:2] for p in roof] if simple else rounded(roof, 2), -0.57, 0.57, GREEN, SIDE, 0 if simple else 0.03)
    low, high = SILL[1] + 0.03, HEAD[1] - 0.03
    for s in (-1, 1):
        for y in (BACK + 0.03, MIDDLE, FRONT_ - 0.03):
            arm(shape, [(s * (wall(1.68) - 0.035), y, 1.68), (s * (wall(2.66) - 0.035), y, 2.66)], [(0.075, 0.075)] * 2, YELLOW, soft=0.25)
    if simple:
        # The windows are one dark band round the cab.
        for x, y in ((SILL[0] - 0.01, 0.5), (0.44, (FRONT_ - BACK) / 2 + 0.01)):
            shape.loft([[(-x * k, MIDDLE - y, z), (x * k, MIDDLE - y, z), (x * k, MIDDLE + y, z), (-x * k, MIDDLE + y, z)] for z, k in ((low, 1), (high, 0.96))], PANE)
        return
    caged(shape, glass, [(0.44, BACK + 0.0, 1.92), (-0.44, BACK + 0.0, 1.92), (-0.42, BACK + 0.0, high), (0.42, BACK + 0.0, high)], (0, -1, 0), GREEN, 8, 6)
    shape.box((-0.5, BACK, 1.7), (0.5, BACK + 0.05, 1.9), YELLOW)
    glass.loft([[(-0.45, y, 1.8), (0.45, y, 1.8), (0.43, y, 2.62), (-0.43, y, 2.62)] for y in (FRONT_ - 0.04, FRONT_ - 0.032)], PANE)
    shape.box((-0.5, FRONT_ - 0.07, 1.7), (0.5, FRONT_, 1.8), YELLOW)
    shape.box((-0.5, FRONT_ - 0.06, 2.55), (0.5, FRONT_ - 0.01, 2.65), YELLOW)
    # The wiper hangs from the head of the windscreen.
    shape.pipe([(0.05, FRONT_ + 0.005, 2.6), (-0.12, FRONT_ + 0.005, 2.2)], 0.009, DARK, 4)
    for s in (-1, 1):
        # The door's lower panel, its handle, and the rail beside it.
        x0, x1 = sorted((s * (SILL[0] - 0.01), s * (SILL[0] + 0.012)))
        shape.prism(rounded([(1.4, 1.14, 0.04), (1.88, 1.14, 0.04), (1.88, 1.69, 0.02), (1.4, 1.69, 0.02)], 1), x0, x1, YELLOW, SIDE)
        x = s * (SILL[0] + 0.02)
        shape.pipe([(x, 1.46, 1.58), (x + s * 0.03, 1.46, 1.56), (x + s * 0.03, 1.46, 1.4), (x, 1.46, 1.38)], 0.012, DARK, 4)
        shape.pipe([(s * 0.54, 1.98, 1.25), (s * 0.61, 2.0, 1.28), (s * 0.61, 2.0, 1.72), (s * 0.54, 1.98, 1.75)], 0.014, DARK, 4)
        # Mirrors out on arms from the front posts.
        shape.pipe([(s * 0.52, 1.95, 2.5), (s * 0.68, 2.02, 2.5), (s * 0.68, 2.02, 2.42)], 0.012, DARK, 4)
        shape.box((s * 0.68 - 0.075, 2.01, 2.16), (s * 0.68 + 0.075, 2.05, 2.44), DARK)
    # Working lamps at the back of the roof, for the winch.
    for x in (-0.4, 0.4):
        lamp(shape, shape, (x, 0.7, 2.57), (0, -1, -0.35), 0.07, 0.07)
    shape.box((-0.36, 0.33, 1.25), (0.36, 0.345, 1.7), SHADED)
    shape.cylinder((-0.3, 0.52, 1.83), (-0.3, 0.52, 1.89), 0.07, DARK, 8)


def bonnet(shape):
    simple, start_, nose = shape.simple, FRONT_, 3.06
    top = [(start_, 1.6), (nose - 0.02, 1.52), (nose, 1.62, 0.05), (nose - 0.05, 1.7, 0.06), (start_, 1.79)]
    shape.prism([p[:2] for p in top] if simple else rounded(top, 2), -0.5, 0.5, YELLOW, SIDE, 0 if simple else 0.025)
    # The radiator's housing, square and full width, behind a grille of slats.
    front = [(2.62, 0.98), (nose - 0.09, 0.98, 0.02), (nose, 1.58, 0.02), (2.62, 1.6)]
    shape.prism([p[:2] for p in front], -0.52, 0.52, YELLOW, SIDE, 0 if simple else 0.012)
    chin = [(start_ - 0.1, 0.98), (start_ - 0.1, 0.84, 0.03), (2.35, 0.72, 0.05), (2.75, 0.74, 0.05), (nose - 0.08, 0.92, 0.03), (nose - 0.08, 0.99)]
    shape.prism([p[:2] for p in chin] if simple else rounded(chin, 2), -0.48, 0.48, GREEN, SIDE)
    shape.box((-0.4, start_, 0.95), (0.4, 2.64, 1.62), DARK)
    if simple:
        return
    lean = 0.09 / 0.6

    def face(z, out=0.0):
        return nose - 0.09 + (z - 0.98) * lean + out

    shape.prism([(face(1.04, -0.02), 1.04), (face(1.04, 0.006), 1.04), (face(1.47, 0.006), 1.47), (face(1.47, -0.02), 1.47)], -0.44, 0.44, DARK, SIDE)
    for k in range(8):
        z = 1.065 + k * 0.053
        shape.prism([(face(z), z), (face(z, 0.022), z), (face(z + 0.026, 0.022), z + 0.026), (face(z + 0.026), z + 0.026)], -0.45, 0.45, YELLOW, SIDE)
    for x in (-0.45, -0.15, 0.15, 0.45):
        shape.prism([(face(1.03), 1.03), (face(1.03, 0.026), 1.03), (face(1.48, 0.026), 1.48), (face(1.48), 1.48)], x - 0.016, x + 0.016, YELLOW, SIDE)
    for x in (-0.4, 0.4):
        shape.box((x - 0.07, nose - 0.04, 1.455), (x + 0.07, nose + 0.004, 1.595), DARK)
        shape.box((x - 0.056, nose - 0.02, 1.47), (x + 0.056, nose + 0.014, 1.58), LENS)
    # What is seen of the engine through its open sides.
    for s in (-1, 1):
        x0, x1 = sorted((s * 0.3, s * 0.45))
        shape.box((x0, 2.02, 1.08), (x1, 2.5, 1.3), ENGINE)
        shape.box((x0, 2.05, 1.34), (x1, 2.46, 1.44), STEEL, 0.02)
        for k in range(3):
            shape.cylinder((s * 0.42, 2.12 + k * 0.14, 1.3), (s * 0.42, 2.12 + k * 0.14, 1.52), 0.025, WORN, 5)
        shape.cylinder((s * 0.4, 2.55, 1.2), (s * 0.47, 2.55, 1.2), 0.09, STEEL, 9)
        shape.pipe([(s * 0.44, 2.3, 1.16), (s * 0.49, 2.2, 1.0), (s * 0.47, 2.06, 1.1), (s * 0.42, 2.03, 1.4)], 0.02, DARK, 4)
        # Corner straps from the bonnet's lid down to the sill.
        shape.box((min(s * 0.46, s * 0.51), start_ + 0.005, 0.97), (max(s * 0.46, s * 0.51), start_ + 0.06, 1.62), YELLOW)
        # A bar from the cab's roof down to the nose turns branches aside.
        shape.pipe([(s * 0.47, FRONT_ + 0.02, 2.66), (s * 0.47, FRONT_ + 0.1, 2.64), (s * 0.47, nose - 0.1, 1.76), (s * 0.47, nose - 0.09, 1.64)], 0.032, YELLOW, 6)
    # The exhaust, up from the bonnet and back along the right-hand bar.
    shape.pipe([(0.3, 2.42, 1.7), (0.3, 2.42, 1.86), (0.33, 2.3, 1.95), (0.34, 2.06, 2.06), (0.34, 2.03, 2.2)], 0.04, STEEL, 8)
    shape.cylinder((0.34, 2.03, 2.14), (0.34, 2.03, 2.62), 0.066, STEEL, 9)
    shape.pipe([(0.34, 2.03, 2.6), (0.34, 2.03, 2.86), (0.34, 1.96, 2.98)], 0.036, STEEL, 7)
    shape.cylinder((-0.2, 2.3, 1.74), (-0.2, 2.3, 1.92), 0.075, DARK, 9)


def frames(shape):
    """The two halves of the chassis, the axles, and the hinge between them."""
    if shape.simple:
        shape.box((-0.34, -2.05, 0.68), (0.34, 2.3, 1.12), GREEN)
        return
    fore = [(0.16, 0.86, 0.04), (0.3, 0.68, 0.05), (2.3, 0.68), (2.3, 1.06), (0.3, 1.14, 0.05), (0.16, 1.04, 0.04)]
    aft = [(-0.18, 0.86, 0.04), (-0.34, 0.66, 0.05), (-2.05, 0.66), (-2.05, 1.16, 0.04), (-0.8, 1.2, 0.1), (-0.3, 1.1, 0.05), (-0.18, 1.02, 0.04)]
    for outline_, ends in ((fore, (0.5, 2.28)), (aft, (-2.03, -0.5))):
        for s in (-1, 1):
            x0, x1 = sorted((s * 0.24, s * 0.34))
            shape.prism(rounded(outline_, 1), x0, x1, GREEN, SIDE)
        shape.box((-0.25, ends[0], 0.72), (0.25, ends[1], 1.04), DARK)
    for y in (-AXLE, AXLE):
        shape.lathe([(0.12, -0.7), (0.12, -0.24, True), (0.22, -0.1, True), (0.22, 0.1, True), (0.12, 0.24, True), (0.12, 0.7)], DARK, 9, (0, y, RADIUS))
    # The hinge: forks that lap each other on a pin, and the steering rams on both sides.
    shape.box((-0.17, -0.22, 0.98), (0.17, 0.5, 1.03), STEEL)
    shape.box((-0.17, -0.5, 1.035), (0.17, 0.22, 1.085), GREEN)
    shape.box((-0.15, -0.5, 0.72), (0.15, 0.5, 0.8), DARK)
    shape.cylinder((0, 0, 0.7), (0, 0, 1.13), 0.075, WORN, 8)
    for s in (-1, 1):
        shape.cylinder((s * 0.4, 0.5, 0.9), (s * 0.39, 0.0, 0.9), 0.05, DARK, 7)
        shape.cylinder((s * 0.39, 0.02, 0.9), (s * 0.38, -0.42, 0.9), 0.025, CHROME, 6)
        for y in (0.5, -0.42):
            x0, x1 = sorted((s * 0.33, s * 0.44))
            shape.box((x0, y - 0.05, 0.85), (x1, y + 0.05, 0.95), GREEN)
        # Steps up to the door between the wheels, and hoses to the winch.
        ladder(shape, (s * 0.62, 0.42, 0.55), (s * 0.57, 0.42, 1.2), (0, 0.32, 0), 2, DARK, 0.016, treads=True)
        shape.pipe([(s * 0.12, 0.36, 1.3), (s * 0.16, 0.16, 1.32), (s * 0.18, 0.0, 1.22), (s * 0.18, -0.2, 1.3)], 0.022, DARK, 4)


def housing(shape):
    """The round housing on the right of the winch's drum, about the middle of the winch, and its foot."""
    if shape.simple:
        shape.lathe([(0.26, 0.14), (0.24, 0.42)], YELLOW, 8)
        return
    shape.lathe([(0.26, 0.14), (0.27, 0.3), (0.22, 0.41, True), (0, 0.47, True)], YELLOW, 14)
    shape.lathe([(0.285, 0.2), (0.285, 0.24)], SHADED, 14)
    shape.prism([(-0.3, -0.36), (0.3, -0.36), (0.2, -0.06), (-0.2, -0.06)], 0.18, 0.3, GREEN, SIDE)


def winch(shape):
    """The drum of the winch with its ropes, led back over the arch."""
    shape.cylinder(WINCH + Vector((-0.15, 0, 0)), WINCH + Vector((0.15, 0, 0)), 0.17, STEEL, 8 if shape.simple else 10)
    if shape.simple:
        return
    for x in (-0.1, -0.033, 0.033, 0.1):
        shape.lathe([(0.17, x - 0.033), (0.195, x, True), (0.17, x + 0.033)], WORN, 9, WINCH)
    for x in (-0.12, 0.12):
        shape.pipe([(x * 0.7, -0.6, 1.58), (x, -1.96, 1.78)], 0.012, WORN, 3)


def arch(shape):
    """The arch over the rear axle and the shield behind it."""
    simple = shape.simple
    cheek = [(-0.95, 1.12), (-2.1, 1.02), (-2.3, 1.14, 0.03), (-2.2, 1.7, 0.1), (-1.98, 1.88, 0.08), (-1.82, 1.82, 0.08), (-1.68, 1.5, 0.15), (-1.05, 1.22, 0.05)]
    for s in (-1, 1):
        x0, x1 = sorted((s * 0.36, s * 0.42))
        shape.prism([p[:2] for p in cheek] if simple else rounded(cheek, 2), x0, x1, GREEN, SIDE)
        if not simple:
            # A wing out from the top of each cheek down to the shield's edge.
            sheet(shape, [[(s * 0.4, -2.2, 1.68), (s * 0.6, -2.24, 1.56), (s * 0.78, -2.27, 1.3)], [(s * 0.4, -2.3, 1.16), (s * 0.62, -2.31, 1.16), (s * 0.84, -2.32, 1.16)]], 0.03, GREEN)
            arm(shape, [(s * 0.3, -1.7, 0.86), (s * 0.52, -2.3, 0.72)], [(0.08, 0.1)] * 2, GREEN, side=(0, 0, 1))
    # The shield, bent back at its foot, with two ribs and worn bright along its lower edge.
    rows = [[(x, y, z) for x in (-0.98, 0, 0.98)] for y, z in ((-2.31, 1.2), (-2.36, 0.72), (-2.42, 0.5), (-2.56, 0.3))]
    sheet(shape, rows[::3] if simple else rows, 0.05, STEEL)
    if simple:
        return
    sheet(shape, [[(x, y, z) for x in (-0.985, 0.985)] for y, z in ((-2.545, 0.33), (-2.6, 0.25))], 0.07, WORN)
    arm(shape, [(-1.0, -2.315, 1.2), (1.0, -2.315, 1.2)], [(0.09, 0.07)] * 2, GREEN, side=(0, 1, 0))
    for x in (-0.94, -0.33, 0.33, 0.94):
        arm(shape, [(x, -2.36, 1.17), (x, -2.4, 0.73), (x, -2.46, 0.5), (x, -2.59, 0.31)], [(0.05, 0.06)] * 4, DARK, soft=0)
    # The fairlead the ropes run through: upright rollers between two cross rollers.
    for y, z, r in ((-2.05, 1.72, 0.06), (-1.88, 1.74, 0.045)):
        shape.cylinder((-0.37, y, z), (0.37, y, z), r, WORN, 10)
    shape.box((-0.37, -2.14, 1.83), (0.37, -1.86, 1.87), GREEN)
    for x in (-0.22, 0.0, 0.22):
        shape.cylinder((x, -2.13, 1.44), (x, -2.13, 1.84), 0.035, WORN, 6)
    shape.box((-0.37, -2.18, 1.4), (0.37, -2.06, 1.46), GREEN)
    # Two chokers hang ready down the shield.
    for x in (-0.12, 0.12):
        shape.pipe([(x, -2.14, 1.64), (x, -2.24, 1.6), (x * 1.3, -2.38, 1.2), (x * 2, -2.47, 0.55)], 0.014, WORN, 3)


def blade(shape):
    simple, y = shape.simple, 3.42
    curve = [(0.07, 0.68), (-0.01, 0.55), (-0.045, 0.4), (-0.035, 0.24), (0.05, 0.08)]
    rows = [[(x, y + a, z) for x in ((-1.12, 1.12) if simple else (-1.12, 0, 1.12))] for a, z in curve]
    sheet(shape, rows[::2] if simple else rows, 0.05, BLADE)
    for s in (-1, 1):
        # The arms it is carried on, and the rams that lift it.
        path = [(s * 0.42, 1.98, 0.78), (s * 0.46, 2.6, 0.55), (s * 0.5, y - 0.07, 0.31)]
        arm(shape, path, [(0.1, 0.15), (0.1, 0.15), (0.1, 0.12)], GREEN)
        if simple:
            continue
        x0, x1 = sorted((s * 0.36, s * 0.49))
        shape.prism(rounded([(1.86, 0.68, 0.04), (2.1, 0.68, 0.06), (2.12, 0.86, 0.06), (1.86, 0.98, 0.04)], 1), x0, x1, GREEN, SIDE)
        a, b = Vector((s * 0.57, 2.1, 1.0)), Vector((s * 0.6, y - 0.09, 0.5))
        shape.cylinder(a, a.lerp(b, 0.62), 0.055, STEEL, 8)
        shape.cylinder(a.lerp(b, 0.6), b, 0.028, CHROME, 7)
        x0, x1 = sorted((s * 0.46, s * 0.63))
        shape.box((x0, 2.03, 0.93), (x1, 2.16, 1.05), GREEN)
        x0, x1 = sorted((s * 0.56, s * 0.64))
        shape.box((x0, y - 0.13, 0.44), (x1, y - 0.02, 0.56), GREEN)
        # The horns on its top edge that hold a log.
        x0, x1 = sorted((s * 0.74, s * 0.8))
        shape.prism(rounded([(y - 0.05, 0.42, 0.01), (y + 0.02, 0.42), (y + 0.09, 0.66), (y + 0.26, 0.92, 0.01), (y + 0.02, 0.8, 0.05), (y - 0.07, 0.62, 0.05)], 1), x0, x1, BLADE, SIDE)
        x0, x1 = sorted((s * 1.1, s * 1.135))
        shape.prism([(y + 0.09, 0.69), (y - 0.05, 0.56), (y - 0.085, 0.4), (y - 0.07, 0.22), (y + 0.02, 0.05), (y + 0.09, 0.07), (y + 0.02, 0.38)], x0, x1, BLADE, SIDE)
    if not simple:
        sheet(shape, [[(x, y + a, z) for x in (-1.125, 1.125)] for a, z in ((0.02, 0.15), (0.085, 0.04))], 0.065, WORN)


def build(shape, glass):
    cab(shape, glass)
    bonnet(shape)
    frames(shape)
    winch(shape)
    arch(shape)
    blade(shape)


def tyre(shape):
    chevron_wheel(shape, RADIUS, WIDTH, 0.4, YELLOW, '#b9b3a2', lugs=10, depth=0.06, dish=0.13, hub=0.15, sides=16, proud=0.02)


#: Half a turn about the middle of the cab: what makes the left side's windows of the right's.
HALF_ROUND = Matrix.Translation((0, 2 * MIDDLE, 0)) @ Matrix.Rotation(math.pi, 4, 'Z')

start()
shape, glass = Shape(), Shape()
build(shape, glass)
body, panes = add_mesh('body', shape), add_mesh('glass', glass)
shape, glass = Shape(), Shape()
side_windows(shape, glass)
cages, housings = [add_mesh('body.cage.r', shape)], []
cages.append(add_copy('body.cage.l', cages[0], (0, 0, 0)))
cages[1].matrix_basis = HALF_ROUND
add_copy('glass.l', add_mesh('glass.r', glass), (0, 0, 0)).matrix_basis = HALF_ROUND
shape = Shape()
housing(shape)
for name, turn in (('body.winch.r', 0), ('body.winch.l', math.pi)):
    at = Matrix.Translation(WINCH) @ Matrix.Rotation(turn, 4, 'Z')
    housings.append(add_copy(name, housings[0], WINCH) if housings else add_mesh(name, shape, frame=at))
    housings[-1].matrix_basis = at
shape = Shape()
tyre(shape)
wheels = []
for name, x, y in (('wheel.fr', 1, 1), ('wheel.rr', 1, -1), ('wheel.fl', -1, 1), ('wheel.rl', -1, -1)):
    at = (x * ACROSS, y * AXLE, RADIUS)
    wheels.append(add_copy(name, wheels[0], at) if wheels else add_mesh(name, shape, frame=Matrix.Translation(at)))
bake_shade([body, cages[0], housings[0], wheels[0]], [body] + cages + housings + wheels)
darken_low(body, 0.2, 1.1, 0.12)

shape = Shape(simple=True)
build(shape, None)
for turn in (0, math.pi):
    with shape.at(Matrix.Translation(WINCH) @ Matrix.Rotation(turn, 4, 'Z')):
        housing(shape)
for x in (-1, 1):
    for y in (-1, 1):
        with shape.at(Matrix.Translation((x * ACROSS, y * AXLE, RADIUS))):
            tyre(shape)
bake_shade([add_mesh('far', shape)])
export('machine', __file__)
