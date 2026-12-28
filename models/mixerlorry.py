# A concrete mixer lorry on three axles: a tall day cab that sits on dark steps, bumper and mudguards, a
# water tank across the chassis behind it, and the great striped drum that lies back over the two rear
# axles, with its funnel, its chute and a ladder at the tail.
#
#   body               the cab's dark fittings and the front of the chassis, on the ground
#   frame              the back of the chassis, and all that carries the drum and hangs behind it
#   painted            the cab, which takes the lorry's paint
#   glass              the windows
#   drum               the drum: turns about its own long axis, its own Z
#   wheel.fl ... wheel.rr   six wheels that draw one shape
#   far, far.*         the simple shape: far.<name> stands for the node <name>
#
# Build it with: blender -b --factory-startup -P models/mixerlorry.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Matrix, Vector

from kit.yard.shapes import bent, rod, tyre
from kit.works.base import add_copy, add_mesh, bake_shade, darken_low, export, start
from kit.works.plant import DARK, GLASS, LENS, RED, STEEL, beacon, nub
from kit.works.solids import SIDE, Shape, arc, ink, rounded

PAINT = '#ffffff'
LOWER, FRAME, PALE = '#474c50', '#3a3e41', '#b9bab4'
CREAM, STRIPE, TANK = '#e9e3d2', '#4f86a3', '#dcdad0'

#: The wheels: how far out, how far forward each axle is, and their size.
WHEEL_X, AXLES, RADIUS, WIDTH = 1.0, (2.5, -1.35, -2.72), 0.52, 0.36
#: The cab: its sides, its back, its nose at the foot of the windscreen, its foot and its roof.
HALF, BACK, NOSE, FOOT, BELT, ROOF = 1.22, 2.02, 3.94, 1.2, 1.98, 3.0
#: The drum: the middle of its front, how it leans back, how long it is.
DRUM, LEAN, LONG = (1.12, 1.95), math.radians(13.5), 4.75


def nose(z):
    """How far forward the front is at height `z`: upright to the windscreen, which leans back."""
    return NOSE - 0.03 * max(0.0, 1.9 - z) - 0.27 * max(0.0, z - BELT)


def cab_x(x, z):
    return x * (1 - 0.075 * max(0.0, z - BELT))


def cab(paint, trim, glass):
    simple = paint.simple
    since = paint.mark()
    side = [(BACK, FOOT), (nose(FOOT), FOOT, 0.03), (NOSE, 1.86, 0.3), (nose(2.78), 2.78, 0.1), (3.42, ROOF, 0.2), (BACK, ROOF - 0.04, 0.08)]
    paint.prism(rounded(side, 1 if simple else 3), -HALF, HALF, PAINT, SIDE, 0.0 if simple else 0.07)
    if not simple:
        paint.sliced(since, [((0, 0, BELT), (0, 0, 1)), ((0, 2.5, 0), (0, 1, 0)), ((0, 3.3, 0), (0, 1, 0)), ((0, 0, 0), (1, 0, 0)), ((-0.8, 0, 0), (1, 0, 0)), ((0.8, 0, 0), (1, 0, 0))])

    def shaped(x, y, z):
        """The corners of the front fall back a little, and the sides draw in above the belt."""
        front = max(0.0, (y - 3.3) / (NOSE - 3.3))
        return (cab_x(x, z), y - 0.1 * front * max(0.0, (abs(x) - 0.8) / (HALF - 0.8)), z)

    bent(paint, since, shaped)
    # The windscreen, and the windows of the doors.
    glass.pane([(-1.03, nose(2.06), 2.06), (1.03, nose(2.06), 2.06), (0.98, nose(2.7), 2.7), (-0.98, nose(2.7), 2.7)], (0, 1, 0.27), GLASS, 0.012, 0.08)
    for s in (-1, 1):
        door = [(2.62, 2.0), (3.58, 1.94), (3.44, 2.68), (2.62, 2.7)]
        glass.pane([(s * cab_x(HALF, z), y, z) for y, z in door], (s, 0, 0.07), GLASS, 0.008)
        if simple:
            continue
        rear = [(2.18, 2.03), (2.5, 2.01), (2.5, 2.68), (2.18, 2.66)]
        glass.pane([(s * cab_x(HALF, z), y, z) for y, z in rear], (s, 0, 0.07), GLASS, 0.008)


def face(paint, trim, head):
    """What is on the cab: the grille, the visor's edge, the door's lines, the mirrors."""
    grille = [(-0.86, NOSE - 0.02, 1.8), (-0.62, NOSE - 0.04, 1.3), (0.62, NOSE - 0.04, 1.3), (0.86, NOSE - 0.02, 1.8)]
    trim.pane(grille, (0, 1, -0.04), DARK, 0.03, 0.06)
    if trim.simple:
        for s in (-1, 1):
            rod(trim, (s * 1.24, 3.5, 1.95), (s * 1.42, 3.64, 2.72), DARK)
        return
    # A bright bar along the top of the grille, two more across it.
    for z, half, bar in ((1.755, 0.83, PALE), (1.6, 0.74, STEEL), (1.46, 0.67, STEEL)):
        rod(trim, (-half, NOSE - 0.03, z), (half, NOSE + 0.03, z + (0.05 if bar == PALE else 0.025)), bar)
    # The wipers' ledge under the glass, and the shade over it.
    rod(trim, (-1.02, nose(2.0) - 0.08, 1.98), (1.02, nose(2.0) + 0.012, 2.03), DARK)
    nub(trim, [(nose(2.8) - 0.16, 2.8), (nose(2.72) + 0.09, 2.715), (nose(2.72) + 0.1, 2.75), (nose(2.86) - 0.16, 2.87)], -0.9, 0.9, DARK)
    for s in (-1, 1):
        x = s * HALF
        rod(trim, (x - s * 0.02, 2.55, 1.24), (x + s * 0.004, 2.565, 1.98), DARK)
        rod(trim, (x - s * 0.02, 3.62, 1.24), (x + s * 0.002, 3.635, 1.94), DARK)
        rod(trim, (x - s * 0.02, 2.62, 1.52), (x + s * 0.03, 2.76, 1.64), DARK)
        # The big mirror before the door, on two arms, and the small one over the corner of the glass.
        for z in (1.98, 2.66):
            rod(trim, (s * 1.1, 3.6, z), (s * 1.36, 3.64, z + 0.03), DARK)
        trim.box((min(s * 1.25, s * 1.43), 3.52, 1.94), (max(s * 1.25, s * 1.43), 3.68, 2.7), DARK, 0.035)
        rod(trim, (s * 0.98, 3.62, 2.72), (s * 1.18, 3.86, 2.86), DARK)


def skirts(trim, head):
    """All the dark lower part of the cab: bumper, steps and mudguards in one, cut out over the wheel."""
    simple = trim.simple
    since = trim.mark()
    steps = 3 if simple else 7
    wheel = arc((AXLES[0], RADIUS), 0.66, 4, 176, steps)
    side = [(1.72, 0.62), (1.7, 1.0), (1.84, 1.24, 0.1), (3.95, 1.24, 0.03), (4.03, 1.08, 0.04), (4.05, 0.5, 0.08), (3.95, 0.38, 0.05), (3.4, 0.38), (3.2, 0.54)]
    side = rounded(side, 1 if simple else 2) + [(y, z, True, k < steps) for k, (y, z, *_) in enumerate(wheel)]
    trim.prism(side, -HALF - 0.03, HALF + 0.03, LOWER, SIDE, 0 if simple else 0.03)
    if not simple:
        trim.sliced(since, [((-0.8, 0, 0), (1, 0, 0)), ((0.8, 0, 0), (1, 0, 0))])
    bent(trim, since, lambda x, y, z: (x, y - 0.1 * max(0.0, (y - 3.5) / 0.55) * max(0.0, (abs(x) - 0.8) / (HALF - 0.8)), z))
    if simple:
        return
    for s in (-1, 1):
        # Lamps let into the bumper's corners, two steps under the door, the flap behind the wheel.
        rod(trim, (s * 0.72, 3.88, 0.62), (s * 1.16, 3.99, 0.9), DARK)
        rod(head, (s * 0.76, 3.92, 0.73), (s * 1.12, 4.005, 0.87), LENS)
        for z in (0.58, 0.9):
            rod(trim, (s * 1.18, 3.24, z), (s * 1.27, 3.66, z + 0.05), PALE)
    rod(trim, (-0.5, 3.95, 0.52), (0.5, 4.075, 0.66), DARK)
    rod(trim, (-0.34, 3.98, 0.8), (0.34, 4.065, 0.9), CREAM)


def chassis(front, trim, tail):
    """The chassis in two lengths, `front` and the rest, with all that stands on it and hangs from it."""
    simple = trim.simple
    for s in (-1, 1):
        rod(front, (s * 0.36, 1.9, 0.72), (s * 0.48, 3.4, 1.0), FRAME)
        rod(trim, (s * 0.36, -3.95, 0.72), (s * 0.48, 1.9, 1.0), FRAME)
        # The drum's own frame on top of it, and the leg from its tail up to the rollers under the drum's neck.
        rod(trim, (s * 0.44, -3.9, 1.0), (s * 0.6, 1.7, 1.14), PALE)
        nub(trim, [(-2.35, 1.1), (-2.0, 1.1), (-3.05, 2.3), (-3.3, 2.3)], min(s * 0.62, s * 0.8), max(s * 0.62, s * 0.8), PALE)
        # The mudguards over the back wheels in one flat plate that comes down behind; the guard between the axles.
        x0, x1 = sorted((s * 0.74, s * 1.24))
        if simple:
            rod(trim, (x0, -3.44, 0.98), (x1, -0.64, 1.2), PALE)
            rod(trim, (s * 0.5, -0.5, 0.48), (s * 1.2, 1.6, 0.94), LOWER)
            continue
        nub(trim, [(-0.62, 0.86), (-0.72, 1.2), (-3.3, 1.2), (-3.46, 0.66), (-3.42, 0.66), (-3.24, 1.15), (-0.78, 1.15), (-0.66, 0.86)], x0, x1, PALE)
        nub(trim, [(1.66, 0.48), (1.66, 0.94), (-0.56, 0.94), (-0.56, 0.48)], min(s * 1.12, s * 1.2), max(s * 1.12, s * 1.2), LOWER)
        rod(trim, (s * 0.5, -0.5, 0.5), (s * 1.12, 1.6, 0.92), FRAME)
        # The inner wheel of each pair behind.
        for y in AXLES[1:]:
            trim.lathe([(0, -0.12), (RADIUS - 0.01, -0.12, True), (RADIUS - 0.01, 0.12, True), (0, 0.12)], '#2b2f2e', 12, (s * 0.62, y, RADIUS))
        rod(trim, (s * 1.19, -0.5, 0.75), (s * 1.215, 1.6, 0.79), PALE)
        rod(trim, (s * 0.62, -4.08, 0.62), (s * 1.16, -3.98, 0.86), LOWER)
        rod(tail, (s * 0.72, -4.1, 0.67), (s * 1.12, -4.06, 0.81), RED)
    for y in AXLES if not simple else ():
        rod(front if y > 0 else trim, (-0.8, y - 0.07, RADIUS - 0.07), (0.8, y + 0.07, RADIUS + 0.07), FRAME)
    rod(trim, (-1.15, -4.06, 0.84), (1.15, -3.9, 0.98), FRAME)
    # The stand before the drum, that holds its motor, and the water tank across it.
    nub(trim, [(0.72, 1.12), (1.58, 1.12), (1.34, 2.3), (1.02, 2.3)], -0.42, 0.42, PALE)
    tank = [(0, -0.88), (0.24, -0.84), (0.34, -0.7, True), (0.34, 0.7, True), (0.24, 0.84), (0, 0.88)]
    trim.lathe(tank if not simple else tank[2:4], TANK, 12, (0, 1.42, 2.5))
    if simple:
        return
    # The engine's breath: an intake as tall as the cab on one side, the pipe on the other.
    rod(trim, (-1.12, 1.8, 1.24), (-0.72, 1.98, 2.86), DARK)
    trim.cylinder((0.96, 1.86, 1.2), (0.96, 1.86, 2.5), 0.11, STEEL, 7)
    trim.pipe([(0.96, 1.86, 2.4), (0.96, 1.86, 3.14), (0.96, 1.72, 3.26)], 0.055, STEEL, 6)
    # A drum of water for rinsing, along the frame by the tail.
    trim.cylinder((0.96, -2.1, 1.38), (0.96, -1.2, 1.38), 0.17, STEEL, 8)


def along(t, out=0.0):
    """A place `t` along the drum's middle line from its front, `out` above it, as (forward, up)."""
    return (DRUM[0] - math.cos(LEAN) * t - math.sin(LEAN) * out, DRUM[1] + math.sin(LEAN) * t - math.cos(LEAN) * -out)


def drum(shape):
    """The drum along its own Z from its front end, which is at the origin, eight stripes round it."""
    profile = [(0, 0), (0.62, 0.02, True), (0.92, 0.26), (1.09, 1.25, True), (1.12, 2.0, True), (1.03, 3.0), (0.79, 4.05), (0.81, 4.2), (0.62, 4.21), (0.55, LONG), (0.42, LONG - 0.3), (0, LONG - 0.3)]
    if shape.simple:
        profile = [(0, 0), (0.86, 0.1, True), (1.1, 1.3, True), (1.07, 2.7, True), (0.8, 4.1, True), (0.58, LONG, True), (0, LONG)]
    bands = shape.lathe(profile, CREAM, 16, axis=(0, 0, 1), phase=math.pi / 16)
    for j, band in enumerate(bands):
        for k, piece in enumerate(band):
            if shape.simple:
                stripe = 1 <= j <= 3 and k % 2 == 0
                dark = False
            else:
                stripe = 2 <= j <= 5 and k % 4 < 2
                dark = j in (6, 9, 10)
            if stripe or dark:
                piece.material_index = ink(STRIPE if stripe else FRAME)


def spout(trim):
    """The tail: the funnel over the drum's mouth, the hood under it, the chute, the ladder up to it."""
    simple = trim.simple
    y, z = along(LONG)
    # The funnel is wide above and narrow below, and open.
    rings = []
    for wide, back, ahead, up in ((0.22, y - 0.12, y + 0.16, z + 0.12), (0.5, y - 0.5, y + 0.3, z + 0.62), (0.44, y - 0.44, y + 0.24, z + 0.6), (0.14, y - 0.06, y + 0.1, z + 0.2)):
        rings.append([(-wide, back, up), (wide, back, up), (wide, ahead, up), (-wide, ahead, up)])
    trim.loft(rings[:2] if simple else rings, PALE if simple else FRAME)
    # The two cheeks each side of the mouth that the chute hangs from.
    for s in (-1, 1):
        nub(trim, [(y + 0.55, z - 0.62), (y + 0.2, z + 0.34), (y - 0.16, z + 0.3), (y - 0.42, z - 0.7), (y - 0.1, z - 1.25), (y + 0.2, z - 1.3)], min(s * 0.5, s * 0.57), max(s * 0.5, s * 0.57), PALE)
    # The chute, a trough folded up behind.
    top, low = Vector((0, y - 0.05, z - 0.42)), Vector((0, y - 0.62, z - 1.66))
    way = (low - top).normalized()
    out = Vector((0, way.z, -way.y))
    if out.y > 0:
        out = -out
    rings = []
    for at in (top, low):
        rings.append([tuple(at + Vector((x, 0, 0)) + out * d) for x, d in ((-0.3, 0.2), (-0.18, 0.0), (0.18, 0.0), (0.3, 0.2), (0.26, 0.2), (0.15, 0.05), (-0.15, 0.05), (-0.26, 0.2))])
    trim.loft(rings, PALE, [True] * 8, [False] * 8, [True, True])
    if simple:
        return
    # The ladder up the right side, and the step to look in from.
    for x in (0.78, 1.12):
        rod(trim, (x - 0.018, -3.86, 1.0), (x + 0.018, -3.82, 3.5), PALE)
    for k in range(4):
        rod(trim, (0.78, -3.855, 1.3 + k * 0.45), (1.12, -3.825, 1.335 + k * 0.45), PALE)
    rod(trim, (0.56, -3.85, 2.62), (1.16, -3.36, 2.66), STEEL)
    trim.pipe([(1.12, -3.36, 2.66), (1.12, -3.36, 3.5), (1.12, -3.84, 3.5)], 0.018, PALE, 4)
    # The rollers under the drum's neck.
    ring = along(4.13, -0.8)
    rod(trim, (-0.8, ring[0] - 0.1, ring[1] - 0.24), (0.8, ring[0] + 0.1, ring[1] - 0.1), PALE)


start()
paint, trim, back, glass, head, amber, tail = (Shape() for _ in range(7))
cab(paint, trim, glass)
face(paint, trim, head)
skirts(trim, head)
chassis(trim, back, tail)
spout(back)
beacon(trim, amber, (-0.72, 2.9, ROOF - 0.03))
body = add_mesh('body', trim)
frame = add_mesh('frame', back, parent=body)
painted = add_mesh('painted', paint, parent=body)
panes = add_mesh('glass', glass, parent=body)
lamps = [add_mesh(name, lit, parent=body) for name, lit in (('lamp.head', head), ('lamp.amber', amber), ('lamp.tail', tail))]
shape = Shape()
tyre(shape, RADIUS, WIDTH, 0.3, 16, '#b9bbb6', 0.09, 0.12)
wheels = []
for axle, y in zip('fmr', AXLES):
    for side, x in (('l', -WHEEL_X), ('r', WHEEL_X)):
        name = 'wheel.%s%s' % (axle, side)
        at = (x, y, RADIUS)
        wheels.append(add_copy(name, wheels[0], at, body) if wheels else add_mesh(name, shape, parent=body, frame=Matrix.Translation(at)))
# The drum's own Z runs back and up from the middle of its front.
lie = Matrix.Translation((0, *DRUM)) @ Matrix.Rotation(math.pi / 2 - LEAN, 4, 'X')
shape = Shape()
drum(shape)
barrel = add_mesh('drum', shape, parent=body, frame=lie)
standing = [body, frame, painted, panes, barrel] + lamps
bake_shade(standing, standing + wheels)
bake_shade(wheels[:1], floor=False)
darken_low(painted, 1.2, 1.8, 0.05)

# The far shape.
paint, trim, back, barrel = (Shape(simple=True) for _ in range(4))
cab(paint, trim, trim)
face(paint, trim, None)
skirts(trim, None)
chassis(trim, back, None)
spout(back)
for y in AXLES:
    for s in (-1, 1):
        (trim if y > 0 else back).lathe([(RADIUS, -WIDTH / 2, True), (RADIUS, WIDTH / 2, True)], '#2b2f2e', 18, (s * WHEEL_X, y, RADIUS))
drum(barrel)
bake_shade([add_mesh('far', trim), add_mesh('far.frame', back),
 add_mesh('far.painted', paint), add_mesh('far.drum', barrel, frame=lie)])
export('machine', __file__)
