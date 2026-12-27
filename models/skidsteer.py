# A skid-steer loader: a short tub on four wheels, the driver in a cage in the middle with the
# engine behind, and two arms that pivot high at the back and carry a bucket across the front.
#
#   body               the cage and the dark fittings, on the ground
#   painted            the tub, the engine cover, the towers, the mudguards and the roof
#   arms               the lifting arms: turn about X on their pivot, positive to lift
#   painted.arms       their plates, which take paint of their own
#   bucket             hangs on the arms' ends: turns about X, positive to roll back, negative to tip
#   ram.arms.body, ram.arms.rod, ram.bucket.body, ram.bucket.rod
#                      each a pair of rams on one pin, their length along their own -Z: aim each
#                      half at the other's pin
#   bucket.tip, bucket.inside   the middle of the cutting edge, and where a load sits
#   wheel.fl ... wheel.rr   four wheels that draw one shape
#   far, far.*         the simple shape: far.<name> stands for the node <name>
#
# Build it with: blender -b --factory-startup -P models/skidsteer.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Matrix, Vector

from kit.works.base import add_copy, add_mesh, add_point, bake_shade, darken_low, export, start
from kit.works.plant import (
    DARK, GLASS, RED, RUBBER, STEEL, aimed, apart, beacon, lamp, plus, ram_body, ram_halves, ram_rod, slats, span, turned,
    wheel,
)
from kit.works.solids import SIDE, Shape, hull, ring, rounded

PAINT = '#ffffff'
BUCKET = '#41464a'
EDGE = '#8d9294'

WHEEL_X, WHEEL_Y, WHEEL_RADIUS, WHEEL_WIDTH = 0.85, 0.72, 0.38, 0.3
TUB, CAGE = 0.68, 0.58
#: The arms' pivot at the top of the towers, the bucket's hinge at their ends, and how far each turns.
PIVOT, HINGE = (-0.9, 1.9), (1.32, 0.42)
LIFT = (0.0, 0.92)
TILT = (-1.65, 0.5)
ARM_X = (0.78, 0.92)
#: The lifting rams: their pin on the body before each tower, and their pin under each arm.
LIFT_FOOT, LIFT_ROD, LIFT_X = (-0.7, 0.86), (0.35, 1.47), 0.85
#: The tilting rams: their pin on the arms, and their pin on the back of the bucket.
TILT_FOOT, TILT_ROD, TILT_X = (0.2, 1.75), (1.422, 0.828), 0.68


def tub(paint, trim, glass, head, amber, tail):
    simple = paint.simple
    since = paint.mark()
    paint.prism(
        rounded([
            (-1.12, 0.5), (-0.98, 0.26), (0.92, 0.26), (1.06, 0.42), (1.06, 0.78, 0.04), (0.66, 0.9), (0.66, 1.02),
            (-0.5, 1.02), (-0.5, 1.34), (-1.12, 1.34, 0.1),
        ], 2),
        -TUB, TUB, PAINT, SIDE, 0.03)
    if not simple:
        paint.sliced(since, [((0, -0.5, 0), (0, 1, 0)), ((0, 0, 0.82), (0, 0, 1)), ((0, 0, 0), (1, 0, 0))])
    for s in (-1, 1):
        low, high = min(s * 0.675, s * 0.94), max(s * 0.675, s * 0.94)
        # The tower the arm pivots on, and a mudguard over each wheel.
        paint.prism(
            rounded([(-1.12, 0.82), (-0.78, 0.82), (-0.78, 1.7), (-0.8, 2.04, 0.06), (-1.02, 2.04, 0.06), (-1.12, 1.8)], 2),
            low, high, PAINT, SIDE, 0.025)
        if simple:
            continue
        low, high = min(s * 0.675, s * 1.0), max(s * 0.675, s * 1.0)
        paint.box((low, -1.12, 0.775), (high, -0.3, 0.82), PAINT, 0.015)
        paint.box((low, 0.3, 0.775), (high, 0.95, 0.82), PAINT, 0.015)
    # The cage: dark posts round panes of glass, under a painted roof.
    trim.prism(rounded([(-0.5, 1.02), (0.66, 1.02), (0.58, 2.14, 0.06), (-0.5, 2.14, 0.06)], 2), -CAGE, CAGE, DARK, SIDE, 0.03)
    roof = [(-0.58, 2.14), (0.72, 2.14), (0.72, 2.2, 0.04), (0.6, 2.25, 0.04), (-0.5, 2.25, 0.04), (-0.58, 2.2, 0.04)]
    paint.prism(rounded(roof, 1), -0.61, 0.61, PAINT, SIDE, 0.02)
    front = lambda z: 0.66 - 0.08 * (z - 1.02) / 1.12
    panes = [([(-0.46, front(z), z) for z in (1.12, 2.04)] + [(0.46, front(z), z) for z in (2.04, 1.12)], Vector((0, 1.12, 0.08)).normalized())]
    for s in (-1, 1):
        x = s * CAGE
        panes.append(([(x, -0.38, 1.44), (x, front(1.44) - 0.12, 1.44), (x, front(2.04) - 0.12, 2.04), (x, -0.38, 2.04)], (s, 0, 0)))
    if not simple:
        panes.append(([(-0.44, -0.5, 1.44), (0.44, -0.5, 1.44), (0.44, -0.5, 2.02), (-0.44, -0.5, 2.02)], (0, -1, 0)))
    for corners, facing in panes:
        glass.pane(corners, facing, GLASS)
    if simple:
        return
    # At the back: the engine's door with its grille, a weight low down, the exhaust, the lamps.
    trim.pane([(-0.52, -1.12, 0.6), (0.52, -1.12, 0.6), (0.52, -1.12, 1.26), (-0.52, -1.12, 1.26)], (0, -1, 0), DARK, 0.008)
    slats(trim, (0.44, -1.128, 0.68), (-0.88, 0, 0), (0, 0, 0.5), 5, 0.012, STEEL, facing=(0, -1, 0))
    trim.prism(rounded([(-1.2, 0.34), (-1.05, 0.28), (-1.05, 0.52), (-1.2, 0.5)], 1), -0.6, 0.6, DARK, SIDE, 0.02)
    trim.cylinder((0.4, -0.85, 1.32), (0.4, -0.85, 1.62), 0.04, DARK, 8)
    # The step up into the cage.
    trim.pane([(-0.46, 1.02, 0.8), (0.46, 1.02, 0.8), (0.46, 0.7, 0.9), (-0.46, 0.7, 0.9)], Vector((0, 0.12, 0.4)).normalized(), DARK, 0.008)
    for s in (-1, 1):
        lamp(trim, tail, (s * 0.82, -1.135, 1.62), (0, -1, 0), 0.05, 0.03, lit=RED, square=True)
        lamp(trim, head, (s * 0.44, 0.74, 2.31), (0, 1, -0.1), 0.06, 0.1, square=True)
        # The stub axles, the pins of the lifting rams, the pivots.
        for y in (-WHEEL_Y, WHEEL_Y):
            trim.cylinder((s * 0.6, y, WHEEL_RADIUS), (s * (WHEEL_X - 0.02), y, WHEEL_RADIUS), 0.1, DARK, 10)
        low, high = min(s * 0.7, s * 0.98), max(s * 0.7, s * 0.98)
        trim.cylinder((low, *LIFT_FOOT), (high, *LIFT_FOOT), 0.04, STEEL, 8)
        trim.cylinder((s * 0.66, *PIVOT), (s * 0.98, *PIVOT), 0.06, STEEL, 10, 0.012)
    beacon(trim, amber, (0, -0.3, 2.25))


#: The arms' side view, in model space as they rest.
ARM = [(-1.02, 1.99, 0.1), (0.86, 1.52, 0.2), (1.42, 0.44, 0.08), (1.3, 0.32, 0.08), (0.72, 1.33, 0.1), (-0.95, 1.78, 0.1)]


def arm_parts(paint, trim):
    for s in (-1, 1):
        low, high = min(s * ARM_X[0], s * ARM_X[1]), max(s * ARM_X[0], s * ARM_X[1])
        since = paint.mark()
        paint.prism(rounded(ARM, 3), low, high, PAINT, SIDE, 0.02)
        if paint.simple:
            continue
        paint.sliced(since, [((0, 0.0, 0), (0, 1, 0)), ((0, 0, 1.0), (0, 0, 1))])
        # The lugs of the two rams: one under the arm, one on its inner face.
        paint.prism(hull(ring(LIFT_ROD, 0.07, 'pin', 8) + [(0.15, 1.6), (0.55, 1.5)]), min(s * 0.8, s * 0.9), max(s * 0.8, s * 0.9), PAINT, SIDE)
        paint.prism(hull(ring(TILT_FOOT, 0.07, 'pin', 8) + [(0.0, 1.66), (0.4, 1.56)]), *span(s, 0.74, 0.785), PAINT, SIDE)
        trim.cylinder((s * 0.62, *TILT_FOOT), (s * 0.79, *TILT_FOOT), 0.035, STEEL, 8)
        trim.cylinder((s * 0.57, *HINGE), (s * 0.95, *HINGE), 0.045, STEEL, 8)
    if paint.simple:
        return
    # The tube that ties the two arms together, low at the front.
    trim.cylinder((-ARM_X[0] - 0.01, 1.23, 0.62), (ARM_X[0] + 0.01, 1.23, 0.62), 0.06, DARK, 10)


#: The bucket's skin in model space as it rests: down its back, along its floor to the edge, and back inside.
SKIN = [
    (1.6, 0.93), (1.47, 0.86), (1.46, 0.3), (1.52, 0.1), (1.66, 0.04), (2.16, 0.04),
    (2.14, 0.075), (1.67, 0.09), (1.57, 0.14), (1.515, 0.32), (1.52, 0.82), (1.6, 0.89),
]
BUCKET_HALF = 0.9


def bucket_parts(shape):
    if shape.simple:
        shape.prism(SKIN[:6] + [(2.1, 0.12), (1.7, 0.86)], -BUCKET_HALF, BUCKET_HALF, BUCKET, SIDE)
        return
    curved = (False, False, True, True, False, False, False, True, True, False, False, False)
    shape.prism([p + (c or curved[i - 1], c) for i, (p, c) in enumerate(zip(SKIN, curved))], -BUCKET_HALF + 0.04, BUCKET_HALF - 0.04, BUCKET, SIDE)
    for s in (-1, 1):
        shape.prism(SKIN[:6] + [(2.1, 0.12), (1.7, 0.86)], *span(s, BUCKET_HALF - 0.04, BUCKET_HALF), BUCKET, SIDE, 0.012)
        # The ears on its back that take the arms' pin and the ram's.
        ear = hull(ring(HINGE, 0.09, 'hinge', 8) + ring(TILT_ROD, 0.07, 'ram', 8) + [(1.47, 0.86), (1.465, 0.3)])
        for low, high in ((0.59, 0.62), (0.74, 0.77)):
            shape.prism(ear, min(s * low, s * high), max(s * low, s * high), BUCKET, SIDE)
        shape.cylinder((s * 0.58, *TILT_ROD), (s * 0.78, *TILT_ROD), 0.03, EDGE, 8)
    shape.prism([(1.98, 0.01), (2.21, 0.01), (2.17, 0.058), (1.98, 0.058)], -BUCKET_HALF - 0.01, BUCKET_HALF + 0.01, EDGE, SIDE)


def rest_of(point, about, angle):
    """Where a point that turns about `about` is when the part has turned by `angle`."""
    return plus(about, turned((point[0] - about[0], point[1] - about[1]), angle))


start()
paint, trim, glass, head, amber, tail = (Shape() for _ in range(6))
tub(paint, trim, glass, head, amber, tail)
body = add_mesh('body', trim)
painted = add_mesh('painted', paint, parent=body)
windows = add_mesh('glass', glass, parent=body)
lamps = [add_mesh(name, lit, parent=body) for name, lit in (('lamp.head', head), ('lamp.amber', amber), ('lamp.tail', tail))]

shape = Shape()
wheel(shape, WHEEL_RADIUS, WHEEL_WIDTH, 0.2, lugs=10, depth=0.035, stagger=True, dish=0.06, hub=0.08, sides=14)
wheels = []
for row, y in (('f', WHEEL_Y), ('r', -WHEEL_Y)):
    for side, x in (('l', -WHEEL_X), ('r', WHEEL_X)):
        name, at = 'wheel.' + row + side, (x, y, WHEEL_RADIUS)
        wheels.append(add_copy(name, wheels[0], at, body) if wheels else add_mesh(name, shape, parent=body, frame=Matrix.Translation(at)))

paint, trim = Shape(), Shape()
arm_parts(paint, trim)
arms = add_mesh('arms', trim, (0, *PIVOT), body)
arm_paint = add_mesh('painted.arms', paint, (0, *PIVOT), arms)
shape = Shape()
bucket_parts(shape)
bucket = add_mesh('bucket', shape, (0, *HINGE), arms)
add_point('bucket.tip', (0, 2.21, 0.03), bucket)
add_point('bucket.inside', (0, 1.82, 0.22), bucket)

# The rams. The lifting pair work between the body and the arms; the tilting pair ride on the arms.
rams = []
spans = [apart(LIFT_FOOT, rest_of(LIFT_ROD, PIVOT, LIFT[0] + (LIFT[1] - LIFT[0]) * k / 40)) for k in range(41)]
length, rod_length = ram_halves('arms', spans)
shape = Shape()
ram_body(shape, length, 0.055, (-LIFT_X, LIFT_X))
rams.append(add_mesh('ram.arms.body', shape, parent=body, frame=aimed(LIFT_FOOT, LIFT_ROD)))
shape = Shape()
ram_rod(shape, rod_length, 0.03, (-LIFT_X, LIFT_X))
rams.append(add_mesh('ram.arms.rod', shape, parent=arms, frame=aimed(LIFT_ROD, LIFT_FOOT)))
spans = [apart(TILT_FOOT, rest_of(TILT_ROD, HINGE, TILT[0] + (TILT[1] - TILT[0]) * k / 40)) for k in range(41)]
length, rod_length = ram_halves('bucket', spans)
shape = Shape()
ram_body(shape, length, 0.045, (-TILT_X, TILT_X))
rams.append(add_mesh('ram.bucket.body', shape, parent=arms, frame=aimed(TILT_FOOT, TILT_ROD)))
shape = Shape()
ram_rod(shape, rod_length, 0.025, (-TILT_X, TILT_X))
rams.append(add_mesh('ram.bucket.rod', shape, parent=bucket, frame=aimed(TILT_ROD, TILT_FOOT)))

standing = [body, painted, windows] + lamps
bake_shade(standing, standing + wheels)
bake_shade([wheels[0]], floor=False)
bake_shade([arms, arm_paint], floor=False)
for node in [bucket] + rams:
    bake_shade([node], floor=False)
darken_low(painted, 0.26, 0.8, 0.08)

# The far shape.
paint, trim, glass = (Shape(simple=True) for _ in range(3))
tub(paint, trim, glass, None, None, None)
for y in (-WHEEL_Y, WHEEL_Y):
    for x in (-WHEEL_X, WHEEL_X):
        trim.cylinder((x - WHEEL_WIDTH / 2, y, WHEEL_RADIUS), (x + WHEEL_WIDTH / 2, y, WHEEL_RADIUS), WHEEL_RADIUS, RUBBER, 10)
far = [add_mesh('far', trim), add_mesh('far.painted', paint), add_mesh('far.glass', glass)]
paint = Shape(simple=True)
arm_parts(paint, None)
far.append(add_mesh('far.painted.arms', paint, (0, *PIVOT)))
shape = Shape(simple=True)
bucket_parts(shape)
far.append(add_mesh('far.bucket', shape, (0, *HINGE)))
bake_shade(far)

print('REACH arms %.2f to %.2f, bucket %.2f to %.2f' % (*LIFT, *TILT))
export('machine', __file__)
