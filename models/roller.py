# A single-drum roller: a steel drum in a yoke in front, hinged in the middle to a back half that
# carries the engine, two tractor tyres and the driver's platform under a canopy.
#
#   body               the dark fittings, on the ground
#   painted            the yoke, the engine cover, the platform and the canopy's roof
#   driver             who works it, in hard hat and overalls: left out of one that stands parked
#   drum               the drum: turns about X on its axle
#   wheel.rl, wheel.rr the two back wheels, which draw one shape
#   far, far.*         the simple shape: far.<name> stands for the node <name>
#
# Build it with: blender -b --factory-startup -P models/roller.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Matrix

from kit.people.seated import on_the_rim, seat_in
from kit.works.base import add_copy, add_mesh, bake_shade, darken_low, export, start
from kit.works.plant import DARK, RED, RUBBER, STEEL, beacon, lamp, slats, wheel
from kit.works.solids import ABOVE, SIDE, Shape, ink, rounded

PAINT = '#ffffff'
DRUM_STEEL = '#7b807e'
DRUM_END = '#4b5052'

#: The drum's axle (forward, up), its radius and half its width.
AXLE, DRUM_RADIUS, DRUM_HALF = (1.5, 0.75), 0.75, 1.05
WHEEL_X, WHEEL_Y, WHEEL_RADIUS, WHEEL_WIDTH = 0.78, -1.25, 0.62, 0.5
#: How high the platform's floor and the canopy's roof are.
FLOOR, ROOF = 1.46, 3.0


def shell(paint):
    """All that takes the paint."""
    simple = paint.simple
    for s in (-1, 1):
        # The yoke's two cheeks outside the ends of the drum.
        paint.prism(
            rounded([(0.5, 0.62), (2.3, 0.62, 0.1), (2.44, 0.82, 0.1), (2.44, 1.2, 0.1), (2.3, 1.36, 0.1), (0.5, 1.36)], 2),
            min(s * 1.08, s * 1.2), max(s * 1.08, s * 1.2), PAINT, SIDE, 0.02)
    paint.box((-1.2, 2.3, 0.72), (1.2, 2.44, 1.3), PAINT, 0.03)
    paint.box((-1.2, 0.5, 0.72), (1.2, 0.68, 1.3), PAINT, 0.03)
    since = paint.mark()
    paint.prism(rounded([(-2.15, 1.3), (-0.75, 1.3), (-0.75, 1.98, 0.1), (-2.0, 1.74, 0.14), (-2.15, 1.6, 0.06)], 3), -0.9, 0.9, PAINT, SIDE, 0.04)
    if not simple:
        paint.sliced(since, [((0, -1.45, 0), (0, 1, 0)), ((0, 0, 0), (1, 0, 0))])
    paint.box((-0.9, -0.75, 1.3), (0.9, 0.26, FLOOR), PAINT, 0.03)
    round_off = 0.0 if simple else 0.12
    canopy = [(-0.95, -0.98, round_off), (0.95, -0.98, round_off), (0.95, 0.42, round_off), (-0.95, 0.42, round_off)]
    paint.prism(rounded(canopy, 3), ROOF, ROOF + 0.09, PAINT, ABOVE, 0.03)


def fittings(trim, head, amber, tail):
    simple = trim.simple
    # The narrow chassis between the wheels, and the hinge the machine steers by.
    trim.box((-0.48, -2.18, 0.6), (0.48, 0.28, 1.3), DARK, 0.03)
    trim.box((-0.3, 0.26, 0.76), (0.3, 0.52, 1.22), STEEL, 0.03)
    for s in (-1, 1):
        for y in (-0.74, 0.14):
            trim.box((min(s * 0.78, s * 0.86), y, FLOOR - 0.02), (max(s * 0.78, s * 0.86), y + 0.08, ROOF + 0.01), DARK)
    if simple:
        return
    trim.cylinder((0, 0.39, 0.66), (0, 0.39, 1.32), 0.1, DARK, 10, 0.02)
    trim.cylinder((-0.62, WHEEL_Y, WHEEL_RADIUS), (0.62, WHEEL_Y, WHEEL_RADIUS), 0.12, STEEL, 10)
    trim.prism(rounded([(-2.32, 0.74), (-2.14, 0.7), (-2.14, 1.3), (-2.32, 1.26, 0.06)], 2), -0.86, 0.86, DARK, SIDE, 0.03)
    # On the engine cover: the grilles, the exhaust, the air cleaner.
    for s in (-1, 1):
        slats(trim, (s * 0.9, -1.95, 1.4), (0, 0.8, 0), (0, 0, 0.26), 3, 0.012, facing=(s, 0, 0))
        lamp(trim, tail, (s * 0.68, -2.33, 1.12), (0, -1, 0), 0.055, 0.03, lit=RED, square=True)
        lamp(trim, head, (s * 0.85, 2.5, 1.12), (0, 1, 0), 0.075, 0.07, square=True)
        # A boss over each end of the drum's axle, and a rail each side of the platform.
        trim.cylinder((s * 1.19, *AXLE), (s * 1.26, *AXLE), 0.2, DARK, 12, 0.02)
        for z in (1.78, 2.06):
            trim.pipe([(s * 0.82, 0.16, z), (s * 0.82, -0.68, z)], 0.018, DARK)
    trim.cylinder((0.5, -1.2, 1.8), (0.5, -1.2, 2.12), 0.08, DARK, 10, 0.015)
    trim.cylinder((0.5, -1.2, 2.1), (0.5, -1.2, 2.66), 0.045, DARK, 8)
    trim.cylinder((-0.5, -1.15, 1.8), (-0.5, -1.15, 2.1), 0.09, DARK, 10)
    trim.cylinder((-0.5, -1.15, 2.08), (-0.5, -1.15, 2.17), 0.12, DARK, 10, 0.02)
    # The seat, and the column with its wheel.
    trim.box((-0.26, -0.64, FLOOR - 0.01), (0.26, -0.18, FLOOR + 0.2), DARK, 0.04)
    trim.box((-0.26, -0.74, FLOOR + 0.16), (0.26, -0.6, FLOOR + 0.74), DARK, 0.04)
    trim.box((-0.2, 0.02, FLOOR - 0.01), (0.2, 0.2, 2.0), DARK, 0.03)
    trim.cylinder((0, 0.05, 2.0), (0, -0.02, 2.12), 0.025, DARK, 6)
    trim.cylinder((0, -0.02, 2.12), (0, -0.035, 2.145), 0.19, DARK, 12)
    trim.pane([(-0.78, -0.56, FLOOR), (0.78, -0.56, FLOOR), (0.78, 0.0, FLOOR), (-0.78, 0.0, FLOOR)], (0, 0, 1), DARK, 0.006)
    beacon(trim, amber, (0, -0.6, ROOF + 0.09))


def roll(shape):
    """The drum about its own axle."""
    if shape.simple:
        shape.cylinder((-DRUM_HALF, 0, 0), (DRUM_HALF, 0, 0), DRUM_RADIUS, DRUM_STEEL, 20)
        return
    inner, rim = DRUM_RADIUS - 0.13, DRUM_HALF - 0.1
    bands = shape.lathe(
        [
            (0, -rim), (inner, -rim), (inner + 0.04, -DRUM_HALF, True), (DRUM_RADIUS - 0.02, -DRUM_HALF, True),
            (DRUM_RADIUS, -DRUM_HALF + 0.02, True), (DRUM_RADIUS, DRUM_HALF - 0.02, True),
            (DRUM_RADIUS - 0.02, DRUM_HALF, True), (inner + 0.04, DRUM_HALF, True), (inner, rim), (0, rim),
        ],
        DRUM_STEEL, 20)
    for band in (bands[0], bands[-2]):
        for face in band:
            face.material_index = ink(DRUM_END)


start()
paint, trim, head, amber, tail = (Shape() for _ in range(5))
shell(paint)
fittings(trim, head, amber, tail)
body = add_mesh('body', trim)
painted = add_mesh('painted', paint, parent=body)
lamps = [add_mesh(name, lit, parent=body) for name, lit in (('lamp.head', head), ('lamp.amber', amber), ('lamp.tail', tail))]
shape = Shape()
roll(shape)
drum = add_mesh('drum', shape, parent=body, frame=Matrix.Translation((0, *AXLE)))
shape = Shape()
wheel(shape, WHEEL_RADIUS, WHEEL_WIDTH, 0.3, lugs=11, depth=0.05, stagger=True, dish=0.1, hub=0.13, sides=14)
left = add_mesh('wheel.rl', shape, parent=body, frame=Matrix.Translation((-WHEEL_X, WHEEL_Y, WHEEL_RADIUS)))
wheels = [left, add_copy('wheel.rr', left, (WHEEL_X, WHEEL_Y, WHEEL_RADIUS), body)]

standing = [body, painted] + lamps
bake_shade(standing, standing + [drum] + wheels)
bake_shade([drum], [drum, painted])
bake_shade([left], floor=False)
darken_low(painted, 0.6, 1.3, 0.07)
# Who works it is shaded by the machine and leaves no shade on it.
someone = Shape()
seat_in(someone, (0, -0.44, 1.75), hands=on_the_rim((0, -0.035, 2.15), 0.18, 75), feet=((-0.3, 0.06, 1.55), (0.3, 0.06, 1.55)), lean=8, top='#c8642a', bottom='#c8642a', skin='#b57f58', hat='hardhat', hat_colour='#f0c53a')
bake_shade([add_mesh('driver', someone, parent=body)], standing)

# The far shape.
paint, trim = Shape(simple=True), Shape(simple=True)
shell(paint)
fittings(trim, None, None, None)
for x in (-WHEEL_X, WHEEL_X):
    trim.cylinder((x - WHEEL_WIDTH / 2, WHEEL_Y, WHEEL_RADIUS), (x + WHEEL_WIDTH / 2, WHEEL_Y, WHEEL_RADIUS), WHEEL_RADIUS, RUBBER, 10)
shape = Shape(simple=True)
roll(shape)
bake_shade([add_mesh('far', trim), add_mesh('far.painted', paint), add_mesh('far.drum', shape, frame=Matrix.Translation((0, *AXLE)))])

export('machine', __file__)
