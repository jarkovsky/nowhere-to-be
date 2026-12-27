# A three-axle tipper lorry for the works: a cab over the front axle, a steel body that tips about
# a hinge at the tail of the chassis, pushed up by one ram under its floor.
#
#   body               the cab's dark fittings and the front half of the chassis, on the ground
#   frame              the back half of the chassis with its two axles
#   painted            the cab, which takes the lorry's paint
#   bed                the tipping body: turns about X on its hinge, positive to tip
#   gate               the tailgate, hung from the top of the bed: turn it back by as much as the
#                      bed has tipped and it hangs plumb, letting the load out
#   ram.bed.body, ram.bed.rod   the two halves of the ram, each on its own pin, its length along
#                      its own -Z: aim each at the other's pin
#   bed.middle, bed.rim   the middle of the floor, and the top of the right-hand side
#   wheel.fl ... wheel.rr   six wheels that draw one shape
#   far, far.*         the simple shape: far.<name> stands for the node <name>
#
# Build it with: blender -b --factory-startup -P models/dumper.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Matrix, Vector

from kit.works.base import add_copy, add_mesh, add_point, bake_shade, darken_low, export, start
from kit.works.plant import (
    DARK, GLASS, RED, RUBBER, STEEL, WORN, aimed, apart, beacon, lamp, plus, ram_body, ram_halves, ram_rod, slats, span,
    turned, wheel,
)
from kit.works.solids import FRONT, SIDE, Shape, arc, hull, ring, rounded

PAINT = '#ffffff'
BED = '#8d918e'
RAIL = '#7b807d'

#: The wheels: how far out, how far forward each axle is, and their size.
WHEEL_X, AXLES, WHEEL_RADIUS, WHEEL_WIDTH = 1.05, (2.6, -1.0, -2.4), 0.62, 0.45
#: The hinge the bed tips about, and how far it tips.
HINGE = (-3.25, 1.12)
TIP = 0.87
#: The ram's pin on the chassis, and its pin under the bed's floor.
RAM_FOOT, RAM_ROD = (-1.9, 0.86), (-0.3, 1.16)
#: The bed: its outside, and how thick its floor and walls are.
BED_HALF, BED_BACK, BED_FRONT, BED_LOW, BED_HIGH = 1.25, -3.24, 1.3, 1.34, 2.66
FLOOR, WALL = 0.08, 0.08
#: The pin the gate hangs from, behind the top of the bed.
GATE = (BED_BACK - 0.04, BED_HIGH - 0.02)
#: The cab's sides, and its front at its foot and at its roof.
CAB_HALF, CAB_BACK, CAB_NOSE, CAB_LOW, CAB_ROOF = 1.22, 2.05, 3.8, 1.42, 2.84


def nose(z):
    """How far forward the cab's raked front is at height `z`."""
    return CAB_NOSE - 0.15 * max(0.0, z - 2.0) / 0.84


def cab(paint, trim, glass, head, amber):
    simple = paint.simple
    side = [
        (CAB_BACK, CAB_LOW), (3.02, CAB_LOW), (3.28, 1.05), (CAB_NOSE - 0.02, 1.05, 0.05), (CAB_NOSE, 2.0, 0.3),
        (nose(CAB_ROOF), CAB_ROOF, 0.16), (CAB_BACK, CAB_ROOF, 0.1),
    ]
    since = paint.mark()
    paint.prism(rounded(side, 3), -CAB_HALF, CAB_HALF, PAINT, SIDE, 0.05)
    if not simple:
        up, forward = (0, 0, 1), (0, 1, 0)
        paint.sliced(since, [((0, 0, 1.44), up), ((0, 0, 2.0), up), ((0, 2.42, 0), forward), ((0, 3.1, 0), forward), ((0, 0, 0), (1, 0, 0))])
    slope = Vector((0, 0.84, 0.15)).normalized()
    panes = [
        ([(-1.06, nose(z), z) for z in (2.04, 2.7)] + [(1.06, nose(z), z) for z in (2.7, 2.04)], slope),
    ]
    for s in (-1, 1):
        x = s * CAB_HALF
        panes.append(([(x, 2.5, 2.02), (x, nose(2.02) - 0.14, 2.02), (x, nose(2.68) - 0.14, 2.68), (x, 2.5, 2.68)], (s, 0, 0)))
    if not simple:
        panes.append(([(-0.7, CAB_BACK, 2.15), (0.7, CAB_BACK, 2.15), (0.7, CAB_BACK, 2.6), (-0.7, CAB_BACK, 2.6)], (0, -1, 0)))
    for corners, facing in panes:
        glass.pane(corners, facing, GLASS)
    if simple:
        return
    # The grille under the windscreen, the visor over it, the bumper with its lamps.
    trim.pane([(-0.8, CAB_NOSE, 1.2), (0.8, CAB_NOSE, 1.2), (0.8, CAB_NOSE, 1.86), (-0.8, CAB_NOSE, 1.86)], (0, 1, 0), DARK, 0.008)
    slats(trim, (-0.72, CAB_NOSE + 0.008, 1.27), (1.44, 0, 0), (0, 0, 0.52), 5, 0.014, STEEL, facing=(0, 1, 0))
    brow = nose(2.78)
    trim.prism(
        rounded([(brow - 0.1, 2.72), (brow + 0.2, 2.7, 0.02), (brow + 0.2, 2.75, 0.02), (brow - 0.1, 2.81)], 1),
        -1.16, 1.16, DARK, SIDE, 0.015)
    trim.prism(rounded([(3.5, 0.58), (3.9, 0.58, 0.06), (3.9, 1.04, 0.06), (3.5, 1.04)], 2), -1.25, 1.25, DARK, SIDE, 0.04)
    for s in (-1, 1):
        lamp(trim, head, (s * 0.92, 3.915, 0.82), (0, 1, 0), 0.085, 0.06, square=True)
        # The door: its edge behind, its handle, the step let into the skirt before the wheel.
        x = s * CAB_HALF
        out = (s, 0, 0)
        trim.pane([(x, 2.4, 1.46), (x, 2.415, 1.46), (x, 2.415, 2.76), (x, 2.4, 2.76)], out, DARK, 0.004)
        trim.box((min(x, x + s * 0.035), 2.48, 1.84), (max(x, x + s * 0.035), 2.64, 1.89), DARK, 0.01)
        trim.pane([(x, 3.36, 1.1), (x, 3.7, 1.1), (x, 3.7, 1.36), (x, 3.36, 1.36)], out, DARK, 0.006)
        # A mirror on an arm at each front corner.
        trim.pipe([(x, 3.6, 2.62), (x + s * 0.22, 3.72, 2.62), (x + s * 0.22, 3.72, 2.02), (x, 3.6, 2.02)], 0.016, DARK)
        trim.box((min(x + s * 0.2, x + s * 0.25), 3.64, 2.1), (max(x + s * 0.2, x + s * 0.25), 3.8, 2.54), DARK, 0.015)
        # The mudguard over the front wheel.
        guard = arc((AXLES[0], WHEEL_RADIUS), 0.73, 172, 14, 7) + arc((AXLES[0], WHEEL_RADIUS), 0.68, 14, 172, 7)
        trim.prism(guard, min(s * 0.8, s * 1.26), max(s * 0.8, s * 1.26), DARK, SIDE)
    beacon(trim, amber, (-0.7, 2.5, CAB_ROOF))
    # Behind the cab: the exhaust in its guard on the right, the air intake on the left.
    trim.cylinder((0.95, 1.93, 0.95), (0.95, 1.93, 3.02), 0.05, DARK, 8)
    trim.cylinder((0.95, 1.93, 1.5), (0.95, 1.93, 2.45), 0.09, STEEL, 10, 0.02)
    trim.cylinder((-0.95, 1.93, 1.0), (-0.95, 1.93, 2.78), 0.07, DARK, 8)
    trim.cylinder((-0.95, 1.93, 2.76), (-0.95, 1.93, 2.96), 0.11, DARK, 10, 0.025)
    for s in (-1, 1):
        trim.box((s * 0.95 - 0.04, 1.96, 2.1), (s * 0.95 + 0.04, 2.07, 2.18), DARK)


def rail_of(side):
    """From where to where across the machine the chassis rail of a side lies."""
    return (min(side * 0.36, side * 0.48), max(side * 0.36, side * 0.48))


def chassis(front, back):
    """The ladder of the chassis in two lengths, with all that hangs from it."""
    for s in (-1, 1):
        rail = rail_of(s)
        front.box((rail[0], -0.4, 0.78), (rail[1], 3.6, 1.02), DARK, 0.015)
        back.box((rail[0], -3.55, 0.78), (rail[1], -0.4, 1.02), DARK, 0.015)
        # The beam the two back axles rock on, and the lugs the bed hinges in.
        back.prism(rounded([(-2.6, 0.5), (-0.8, 0.5), (-0.8, 0.64), (-1.5, 0.8), (-1.9, 0.8), (-2.6, 0.64)], 1), s * 0.5, s * 0.6, STEEL, SIDE, 0.012)
        back.prism(hull(ring(HINGE, 0.12, 'pin', 10) + [(-3.5, 0.82), (-3.0, 0.82)]), s * 0.58, s * 0.66, DARK, SIDE, 0.012)
        back.box((rail[0] - 0.012, -1.95, 0.77), (rail[1] + 0.012, -1.65, 0.9), STEEL)
    # Under the cab the engine, behind it a tank on the right and a locker with a step on the left.
    front.box((-0.34, 2.15, 0.48), (0.34, 3.52, 1.1), DARK, 0.05)
    front.cylinder((0.86, 0.15, 0.72), (0.86, 1.3, 0.72), 0.27, WORN, 12, 0.04)
    for y in (0.4, 1.0):
        front.cylinder((0.86, y, 0.72), (0.86, y + 0.07, 0.72), 0.28, DARK, 12)
    front.box((0.46, 0.5, 0.74), (0.7, 0.95, 0.96), DARK)
    front.box((-1.12, 0.2, 0.46), (-0.6, 1.25, 0.98), DARK, 0.04)
    front.box((-0.62, 0.5, 0.8), (-0.46, 0.95, 0.96), DARK)
    front.box((-0.44, 0.55, 0.82), (0.44, 0.7, 0.98), DARK)
    # The axles: a beam in front, two with their drives behind.
    front.cylinder((-0.9, AXLES[0], WHEEL_RADIUS), (0.9, AXLES[0], WHEEL_RADIUS), 0.075, STEEL, 8)
    for s in (-1, 1):
        front.box((rail_of(s)[0] - 0.012, AXLES[0] - 0.12, 0.66), (rail_of(s)[1] + 0.012, AXLES[0] + 0.12, 0.8), STEEL)
    for y in AXLES[1:]:
        back.cylinder((-0.9, y, WHEEL_RADIUS), (0.9, y, WHEEL_RADIUS), 0.1, STEEL, 8)
        drive = [(0, -0.2, True), (0.14, -0.16, True), (0.2, 0, True), (0.14, 0.16, True), (0, 0.2, True)]
        back.lathe(drive, STEEL, 10, (0, y, WHEEL_RADIUS), (0, 1, 0))
    back.cylinder((-0.69, *HINGE), (0.69, *HINGE), 0.045, STEEL, 8)
    back.cylinder((-0.5, *RAM_FOOT), (0.5, *RAM_FOOT), 0.05, STEEL, 8)
    # The bar across the tail that carries the lamps.
    back.box((-1.2, -3.56, 0.8), (1.2, -3.44, 1.0), DARK, 0.02)


def tub(shape):
    """The tipping body without its gate, in model space."""
    simple = shape.simple
    inside = BED_HALF - WALL
    across = [
        (-BED_HALF, BED_LOW), (BED_HALF, BED_LOW), (BED_HALF, BED_HIGH), (inside, BED_HIGH),
        (inside, BED_LOW + FLOOR), (-inside, BED_LOW + FLOOR), (-inside, BED_HIGH), (-BED_HALF, BED_HIGH),
    ]
    shape.prism(across, BED_BACK, BED_FRONT - WALL, BED, FRONT)
    # The headboard stands above the sides and reaches forward to shelter the cab.
    shape.prism(
        rounded([
            (BED_FRONT - WALL, BED_LOW), (BED_FRONT, BED_LOW), (BED_FRONT, 2.9), (1.76, 2.96, 0.03), (1.76, 3.03, 0.03),
            (BED_FRONT - WALL, 3.03),
        ], 1),
        -BED_HALF, BED_HALF, BED, SIDE)
    for s in (-1, 1):
        # The sills it sits on the chassis by.
        low, high = min(s * 0.38, s * 0.56), max(s * 0.38, s * 0.56)
        shape.box((low, -3.2, 1.025), (high, 1.2, BED_LOW + 0.01), RAIL)
    if simple:
        return
    for s in (-1, 1):
        x = s * BED_HALF
        low, high = min(x - s * 0.02, x + s * 0.05), max(x - s * 0.02, x + s * 0.05)
        # A rail along the top of each side, and the stakes that stiffen it.
        inner, outer = span(s, BED_HALF - 0.1, BED_HALF + 0.05)
        shape.box((inner, BED_BACK, BED_HIGH - 0.11), (outer, BED_FRONT, BED_HIGH + 0.02), RAIL, 0.02)
        for k in range(6):
            y = BED_BACK + 0.36 + k * 0.78
            shape.box((low, y - 0.045, BED_LOW + 0.02), (high, y + 0.045, BED_HIGH - 0.1), RAIL, 0.012)
        shape.box((low, BED_BACK, BED_LOW - 0.03), (high, BED_FRONT, BED_LOW + 0.09), RAIL, 0.012)
        # The lugs of the ram under the floor, and the ears the gate hangs from.
        shape.prism(hull(ring(RAM_ROD, 0.09, 'pin', 8) + [(-0.48, BED_LOW + 0.01), (-0.12, BED_LOW + 0.01)]), s * 0.13, s * 0.19, RAIL, SIDE)
        ear = hull(ring(GATE, 0.07, 'pin', 8) + [(BED_BACK + 0.2, BED_HIGH - 0.1), (BED_BACK + 0.2, BED_HIGH)])
        shape.prism(ear, *span(s, BED_HALF + 0.05, BED_HALF + 0.1), RAIL, SIDE)
    shape.cylinder((-0.19, *RAM_ROD), (0.19, *RAM_ROD), 0.04, RAIL, 8)


def tailgate(shape):
    shape.box((-BED_HALF, BED_BACK - 0.07, BED_LOW), (BED_HALF, BED_BACK - 0.005, BED_HIGH - 0.03), BED, 0.012)
    if shape.simple:
        return
    for z in (1.52, 2.02, 2.46):
        shape.box((-BED_HALF + 0.02, BED_BACK - 0.11, z - 0.05), (BED_HALF - 0.02, BED_BACK - 0.06, z + 0.05), RAIL, 0.012)
    shape.cylinder((-BED_HALF - 0.1, *GATE), (BED_HALF + 0.1, *GATE), 0.03, RAIL, 8)


start()
front, back, paint, glass, head, amber, tail = (Shape() for _ in range(7))
cab(paint, front, glass, head, amber)
chassis(front, back)
for s in (-1, 1):
    lamp(back, tail, (s * 0.95, -3.565, 0.9), (0, -1, 0), 0.07, 0.04, lit=RED, square=True)
body = add_mesh('body', front)
frame = add_mesh('frame', back, parent=body)
painted = add_mesh('painted', paint, parent=body)
windows = add_mesh('glass', glass, parent=body)
lamps = [add_mesh(name, lit, parent=body) for name, lit in (('lamp.head', head), ('lamp.amber', amber), ('lamp.tail', tail))]

shape = Shape()
wheel(shape, WHEEL_RADIUS, WHEEL_WIDTH, 0.34, lugs=11, depth=0.045, stagger=True, dish=0.09, hub=0.13, sides=14)
wheels = []
for row, y in zip('fmr', AXLES):
    for side, x in (('l', -WHEEL_X), ('r', WHEEL_X)):
        name, at = 'wheel.' + row + side, (x, y, WHEEL_RADIUS)
        wheels.append(add_copy(name, wheels[0], at, body) if wheels else add_mesh(name, shape, parent=body, frame=Matrix.Translation(at)))

hinge = (0, *HINGE)
shape = Shape()
tub(shape)
bed = add_mesh('bed', shape, hinge, body)
shape = Shape()
tailgate(shape)
gate = add_mesh('gate', shape, (0, *GATE), bed)
add_point('bed.middle', (0, (BED_BACK + BED_FRONT - WALL) / 2, BED_LOW + FLOOR), bed)
add_point('bed.rim', (BED_HALF, (BED_BACK + BED_FRONT - WALL) / 2, BED_HIGH + 0.02), bed)

# The ram: how far apart its pins are as the bed goes from down to right up.
spans = [apart(RAM_FOOT, plus(HINGE, turned((RAM_ROD[0] - HINGE[0], RAM_ROD[1] - HINGE[1]), TIP * k / 40))) for k in range(41)]
length, rod_length = ram_halves('bed', spans)
shape = Shape()
ram_body(shape, length, 0.09)
ram = [add_mesh('ram.bed.body', shape, parent=body, frame=aimed(RAM_FOOT, RAM_ROD))]
shape = Shape()
ram_rod(shape, rod_length, 0.05)
ram.append(add_mesh('ram.bed.rod', shape, parent=bed, frame=aimed(RAM_ROD, RAM_FOOT)))

standing = [body, frame, painted, windows] + lamps
bake_shade(standing, standing + [bed, gate] + wheels)
bake_shade([wheels[0]], floor=False)
bake_shade([bed, gate], floor=False)
for node in ram:
    bake_shade([node], floor=False)
darken_low(painted, 1.05, 1.6, 0.06)

# The far shape.
front, back, paint, glass = (Shape(simple=True) for _ in range(4))
cab(paint, front, glass, None, None)
front.box((-0.48, -3.0, 0.6), (0.48, 3.2, 1.02), DARK)
for y in AXLES:
    for x in (-WHEEL_X, WHEEL_X):
        front.cylinder((x - WHEEL_WIDTH / 2, y, WHEEL_RADIUS), (x + WHEEL_WIDTH / 2, y, WHEEL_RADIUS), WHEEL_RADIUS, RUBBER, 10)
far = [add_mesh('far', front), add_mesh('far.painted', paint), add_mesh('far.glass', glass)]
shape = Shape(simple=True)
tub(shape)
tailgate(shape)
far.append(add_mesh('far.bed', shape, hinge))
bake_shade(far)

print('BED inside %.2f long, %.2f wide, %.2f deep; tips %.2f' % (BED_FRONT - WALL - BED_BACK, 2 * (BED_HALF - WALL), BED_HIGH - BED_LOW - FLOOR, TIP))
export('machine', __file__)
