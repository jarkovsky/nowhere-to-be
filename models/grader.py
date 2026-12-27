# A motor grader: a long arched frame from the front axle back to the cab, the blade slung under
# its middle on a circle, the engine behind the cab over two axles in tandem.
#
#   body               the back half's dark fittings, on the ground
#   front              the front axle, the drawbar that carries the circle, and the two struts
#                      that hang it from the frame
#   painted            the cab, the engine cover and the mudguards
#   painted.frame      the arched frame
#   blade              the circle and the blade under it: turns about Y on the circle's middle,
#                      and rests turned as the old one was
#   wheel.fl ... wheel.rr   six wheels that draw one shape
#   far, far.*         the simple shape: far.<name> stands for the node <name>
#
# Build it with: blender -b --factory-startup -P models/grader.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Matrix, Vector

from kit.works.base import add_copy, add_mesh, bake_shade, darken_low, export, start
from kit.works.plant import CHROME, DARK, GLASS, RED, RUBBER, STEEL, beacon, lamp, slats, wheel
from kit.works.solids import SIDE, Shape, rounded

PAINT = '#ffffff'
BLADE = '#5a5f61'
EDGE = '#8d9294'

WHEEL_X, AXLES, WHEEL_RADIUS, WHEEL_WIDTH = 0.95, (4.1, -1.9, -3.3), 0.6, 0.42
#: The middle of the circle the blade turns on, how far the blade rests turned, and half its width.
CIRCLE, YAW, BLADE_HALF = (0, 1.2, 1.1), 0.45, 1.8
CAB_HALF, CAB_BACK, CAB_FRONT, CAB_LOW, CAB_ROOF = 0.8, -1.85, -0.35, 1.5, 3.22


def lean(z):
    """How far forward the cab's front is at height `z`: it leans out towards its roof."""
    return CAB_FRONT + 0.13 * (z - CAB_LOW) / (CAB_ROOF - CAB_LOW)


def beam(paint):
    """The arched frame."""
    since = paint.mark()
    paint.prism(
        rounded([
            (-0.36, 1.45), (2.2, 1.72, 2.0), (3.55, 1.55, 0.3), (3.9, 0.95, 0.05), (4.25, 0.95, 0.05), (4.25, 1.3, 0.1),
            (3.75, 1.98, 0.35), (2.2, 2.12, 2.0), (-0.36, 1.95),
        ], 3),
        -0.22, 0.22, PAINT, SIDE, 0.03)
    if not paint.simple:
        paint.sliced(since, [((0, 1.0, 0), (0, 1, 0)), ((0, 2.8, 0), (0, 1, 0))])
        # The saddle the blade's struts hang from.
        paint.box((-0.3, 1.36, 1.62), (0.3, 1.74, 2.2), PAINT, 0.03)


def house(paint, trim, glass, head, amber, tail):
    simple = paint.simple
    since = paint.mark()
    brow = lean(CAB_ROOF)
    paint.prism(
        rounded([(CAB_BACK, CAB_LOW), (CAB_FRONT, CAB_LOW), (brow, CAB_ROOF, 0.08), (CAB_BACK, CAB_ROOF, 0.08)], 2),
        -CAB_HALF, CAB_HALF, PAINT, SIDE, 0.04)
    if not simple:
        paint.sliced(since, [((0, 0, 2.0), (0, 0, 1)), ((0, -1.1, 0), (0, 1, 0)), ((0, 0, 0), (1, 0, 0))])
    paint.prism(
        rounded([
            (CAB_BACK - 0.1, CAB_ROOF), (brow + 0.12, CAB_ROOF), (brow + 0.12, CAB_ROOF + 0.05, 0.03),
            (CAB_BACK - 0.1, CAB_ROOF + 0.09, 0.03),
        ], 1),
        -0.86, 0.86, PAINT, SIDE, 0.02)
    # The engine cover behind the cab.
    since = paint.mark()
    paint.prism(rounded([(-4.1, 1.25), (CAB_BACK, 1.25), (CAB_BACK, 2.3), (-3.85, 2.06, 0.16), (-4.1, 1.8, 0.08)], 3), -0.85, 0.85, PAINT, SIDE, 0.04)
    if not simple:
        paint.sliced(since, [((0, -3.0, 0), (0, 1, 0)), ((0, 0, 0), (1, 0, 0))])
    slope = Vector((0, CAB_ROOF - CAB_LOW, -0.13)).normalized()
    panes = [([(-0.68, lean(z), z) for z in (1.72, 3.06)] + [(0.68, lean(z), z) for z in (3.06, 1.72)], slope)]
    for s in (-1, 1):
        x = s * CAB_HALF
        panes.append(([(x, -1.7, 2.1), (x, lean(2.1) - 0.14, 2.1), (x, lean(3.06) - 0.14, 3.06), (x, -1.7, 3.06)], (s, 0, 0)))
    if not simple:
        panes.append(([(-0.66, CAB_BACK, 2.44), (0.66, CAB_BACK, 2.44), (0.66, CAB_BACK, 3.06), (-0.66, CAB_BACK, 3.06)], (0, -1, 0)))
        for s in (-1, 1):
            x = s * CAB_HALF
            panes.append(([(x, -0.95, 1.62), (x, lean(1.62) - 0.14, 1.62), (x, lean(2.0) - 0.14, 2.0), (x, -0.95, 2.0)], (s, 0, 0)))
    for corners, facing in panes:
        glass.pane(corners, facing, GLASS)
    # Under it all: the back frame, the cases the two axles each side are driven through.
    trim.box((-0.5, -4.12, 0.75), (0.5, -0.3, 1.27), DARK, 0.03)
    trim.box((-0.62, CAB_BACK, 1.24), (0.62, -0.32, CAB_LOW + 0.02), DARK, 0.03)
    for s in (-1, 1):
        low, high = min(s * 0.5, s * 0.72), max(s * 0.5, s * 0.72)
        trim.prism(rounded([(-3.78, 0.3, 0.2), (-1.42, 0.3, 0.2), (-1.42, 0.86, 0.2), (-3.78, 0.86, 0.2)], 2), low, high, DARK, SIDE, 0.03)
    if simple:
        return
    for s in (-1, 1):
        # A mudguard over each pair of wheels.
        paint.box((min(s * 0.8, s * 1.2), -4.0, 1.25), (max(s * 0.8, s * 1.2), -1.2, 1.3), PAINT, 0.015)
        x = s * CAB_HALF
        out = (s, 0, 0)
        trim.pane([(x, -1.08, 1.56), (x, -1.065, 1.56), (x, -1.065, 2.07), (x, -1.08, 2.07)], out, DARK, 0.004)
        trim.box((min(x, x + s * 0.035), -1.02, 2.0), (max(x, x + s * 0.035), -0.88, 2.05), DARK, 0.01)
        trim.pipe([(x, -0.42, 2.9), (x + s * 0.2, -0.3, 2.9), (x + s * 0.2, -0.3, 2.5)], 0.016, DARK)
        trim.box((min(x + s * 0.18, x + s * 0.23), -0.37, 2.36), (max(x + s * 0.18, x + s * 0.23), -0.23, 2.72), DARK, 0.012)
        # The steps up to the door, before the wheels.
        trim.box((min(s * 0.48, s * 1.0), -1.14, 0.82), (max(s * 0.48, s * 1.0), -0.8, 0.9), DARK)
        trim.box((min(s * 0.48, s * 1.0), -1.14, 1.2), (max(s * 0.48, s * 1.0), -0.8, 1.28), DARK)
        slats(trim, (s * 0.85, -3.8, 1.5), (0, 1.3, 0), (0, 0, 0.4), 4, 0.012, facing=out)
        lamp(trim, head, (s * 0.6, lean(CAB_ROOF) + 0.16, CAB_ROOF + 0.14), (0, 1, -0.1), 0.065, 0.1, square=True)
        lamp(trim, tail, (s * 0.72, -4.27, 1.08), (0, -1, 0), 0.055, 0.03, lit=RED, square=True)
    trim.prism(rounded([(-4.26, 0.82), (-4.1, 0.78), (-4.1, 1.26), (-4.26, 1.22, 0.05)], 2), -0.88, 0.88, DARK, SIDE, 0.03)
    trim.pane([(0.6, -4.1, 1.34), (-0.6, -4.1, 1.34), (-0.6, -4.1, 1.76), (0.6, -4.1, 1.76)], (0, -1, 0), DARK, 0.008)
    trim.cylinder((0.45, -2.6, 2.1), (0.45, -2.6, 2.5), 0.085, DARK, 10, 0.015)
    trim.cylinder((0.45, -2.6, 2.48), (0.45, -2.6, 3.05), 0.045, DARK, 8)
    trim.cylinder((-0.45, -2.5, 2.1), (-0.45, -2.5, 2.46), 0.09, DARK, 10)
    trim.cylinder((-0.45, -2.5, 2.44), (-0.45, -2.5, 2.53), 0.12, DARK, 10, 0.02)
    beacon(trim, amber, (0, -1.4, CAB_ROOF + 0.09))


def fore(trim):
    """The front axle and the drawbar."""
    trim.prism(rounded([(4.0, 0.45), (4.2, 0.45), (4.2, 0.76), (4.0, 0.76)], 1), -0.72, 0.72, DARK, SIDE, 0.03)
    if trim.simple:
        # The circle's plate, held up to the frame.
        trim.box((-0.6, 0.7, 1.2), (0.6, 1.9, 1.28), STEEL)
        trim.box((-0.14, 1.2, 1.24), (0.14, 1.6, 1.9), DARK)
        return
    trim.box((-0.2, 3.94, 0.72), (0.2, 4.26, 0.97), DARK, 0.03)
    for s in (-1, 1):
        trim.cylinder((s * 0.7, AXLES[0], WHEEL_RADIUS), (s * 0.76, AXLES[0], WHEEL_RADIUS), 0.12, STEEL, 10)
        # One side of the drawbar, from the ball under the nose back to the beam over the circle.
        trim.pipe([(0, 3.78, 1.04), (s * 0.72, 0.92, 1.3)], 0.055, STEEL, 6)
        # A strut from the saddle down to the drawbar: its cylinder above, its rod below.
        top, foot = Vector((s * 0.52, 1.55, 2.05)), Vector((s * 0.72, 0.95, 1.34))
        middle = top.lerp(foot, 0.6)
        trim.cylinder(top, middle, 0.06, DARK, 10, 0.012)
        trim.cylinder(top.lerp(foot, 0.55), foot, 0.03, CHROME, 8)
    trim.cylinder((0, 3.78, 0.98), (0, 3.78, 1.1), 0.09, STEEL, 8)
    trim.box((-0.8, 0.84, 1.24), (0.8, 0.98, 1.36), STEEL, 0.02)
    trim.box((-0.5, 0.86, 1.17), (0.5, 1.75, 1.23), STEEL, 0.015)
    trim.box((-0.56, 1.48, 1.98), (0.56, 1.62, 2.12), DARK, 0.02)


def mouldboard(shape):
    """The circle and the blade in the blade's own frame: the circle's middle at the origin."""
    low, top = 0.1 - CIRCLE[2], 0.74 - CIRCLE[2]
    if shape.simple:
        shape.prism([(-0.1, low), (-0.22, (low + top) / 2), (-0.12, top), (-0.26, (low + top) / 2)], -BLADE_HALF, BLADE_HALF, BLADE, SIDE)
        shape.box((-0.5, -0.24, top - 0.2), (0.5, -0.14, 0.04), STEEL)
        return
    shape.lathe([(0.62, -0.05), (0.76, -0.05), (0.76, 0.05), (0.62, 0.05)], STEEL, 20, (0, 0, 0), (0, 0, 1), ring=True)
    face = [(-0.08, low + 0.05), (-0.17, low + 0.2), (-0.21, (low + top) / 2), (-0.17, top - 0.12), (-0.1, top)]
    back = [(y - 0.05, z) for y, z in face]
    outline = [p + (True, i < len(face) - 1) for i, p in enumerate(face)] + [p + (True, i < len(face) - 1) for i, p in enumerate(back[::-1])]
    shape.prism(outline, -BLADE_HALF, BLADE_HALF, BLADE, SIDE)
    shape.prism([(-0.145, low + 0.07), (-0.065, low + 0.07), (-0.06, low), (-0.13, low)], -BLADE_HALF - 0.02, BLADE_HALF + 0.02, EDGE, SIDE)
    for s in (-1, 1):
        # The two arms down from the circle to the back of the blade, and the bar between them.
        shape.box((min(s * 0.45, s * 0.55), -0.34, low + 0.26), (max(s * 0.45, s * 0.55), -0.2, -0.04), STEEL, 0.015)
        shape.box((min(s * 0.55, s * 0.63), -0.34, -0.06), (max(s * 0.55, s * 0.63), 0.1, 0.06), STEEL, 0.015)
    shape.box((-0.5, -0.33, low + 0.36), (0.5, -0.23, low + 0.46), STEEL, 0.015)


start()
paint, trim, glass, head, amber, tail = (Shape() for _ in range(6))
house(paint, trim, glass, head, amber, tail)
body = add_mesh('body', trim)
painted = add_mesh('painted', paint, parent=body)
windows = add_mesh('glass', glass, parent=body)
lamps = [add_mesh(name, lit, parent=body) for name, lit in (('lamp.head', head), ('lamp.amber', amber), ('lamp.tail', tail))]
shape = Shape()
fore(shape)
front = add_mesh('front', shape, parent=body)
shape = Shape()
beam(shape)
frame = add_mesh('painted.frame', shape, parent=body)
resting = Matrix.Translation(CIRCLE) @ Matrix.Rotation(YAW, 4, 'Z')
shape = Shape()
mouldboard(shape)
blade = add_mesh('blade', shape, parent=body, frame=resting)

shape = Shape()
wheel(shape, WHEEL_RADIUS, WHEEL_WIDTH, 0.31, lugs=11, depth=0.045, stagger=True, dish=0.09, hub=0.13, sides=14)
wheels = []
for row, y in zip('fmr', AXLES):
    for side, x in (('l', -WHEEL_X), ('r', WHEEL_X)):
        name, at = 'wheel.' + row + side, (x, y, WHEEL_RADIUS)
        wheels.append(add_copy(name, wheels[0], at, body) if wheels else add_mesh(name, shape, parent=body, frame=Matrix.Translation(at)))

standing = [body, painted, windows, front, frame] + lamps
bake_shade(standing, standing + wheels + [blade])
bake_shade([blade], floor=False)
bake_shade([wheels[0]], floor=False)
darken_low(painted, 1.25, 1.8, 0.06)

# The far shape.
paint, trim, glass = (Shape(simple=True) for _ in range(3))
house(paint, trim, glass, None, None, None)
for y in AXLES[1:]:
    for x in (-WHEEL_X, WHEEL_X):
        trim.cylinder((x - WHEEL_WIDTH / 2, y, WHEEL_RADIUS), (x + WHEEL_WIDTH / 2, y, WHEEL_RADIUS), WHEEL_RADIUS, RUBBER, 10)
far = [add_mesh('far', trim), add_mesh('far.painted', paint), add_mesh('far.glass', glass)]
shape = Shape(simple=True)
fore(shape)
for x in (-WHEEL_X, WHEEL_X):
    shape.cylinder((x - WHEEL_WIDTH / 2, AXLES[0], WHEEL_RADIUS), (x + WHEEL_WIDTH / 2, AXLES[0], WHEEL_RADIUS), WHEEL_RADIUS, RUBBER, 10)
far.append(add_mesh('far.front', shape))
shape = Shape(simple=True)
beam(shape)
far.append(add_mesh('far.painted.frame', shape))
shape = Shape(simple=True)
mouldboard(shape)
far.append(add_mesh('far.blade', shape, frame=resting))
bake_shade(far)

export('machine', __file__)
