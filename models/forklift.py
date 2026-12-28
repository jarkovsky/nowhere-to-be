# A counterbalanced forklift truck of today: a coloured body that sweeps up from under the driver's feet to
# the great weight over the small back wheels, a dark cab under one round arch, and a mast in front whose
# two rams push from the roof of the cab.
#
#   body               the dark fittings: the cab, the mast, the axles, on the ground
#   painted            the body, which takes the paint
#   glass              the windows
#   forks              the carriage with its two forks: slides up the mast, and is down at rest
#   forks.middle       the middle of the top of the forks, where a load stands
#   wheel.fl ... wheel.rr   the wheels, big in front; the small back ones steer
#   far, far.*         the simple shape: far.<name> stands for the node <name>
#
# Build it with: blender -b --factory-startup -P models/forklift.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Matrix

from kit.yard.shapes import bent, rod, tyre
from kit.works.base import add_copy, add_mesh, add_point, bake_shade, darken_low, export, start
from kit.works.plant import CHROME, DARK, GLASS, LENS, RED, STEEL, beacon
from kit.works.solids import SIDE, Shape, arc, rounded

PAINT = '#ffffff'
CAB, FRAME, IRON = '#3d4346', '#2a2e31', '#454b4e'

#: The axles (forward), how far out the wheels are, their radius and their width.
FRONT, REAR = (0.93, 0.47, 0.35, 0.27), (-0.93, 0.45, 0.29, 0.22)
HALF = 0.6
#: The mast: where its back is, how high it stands; and the front of the carriage, which the forks reach out from.
MAST, MAST_TOP, FACE, REACH = 1.2, 2.24, 1.5, 1.1
#: How the cab draws in: from its waist up to its roof.
WAIST, ROOF = 1.15, 2.14


def cab_x(x, z):
    return x * (1 - 0.2 * max(0.0, z - WAIST) / (ROOF - WAIST))


def hull(paint, trim):
    """The body. The arch over each back wheel goes right through, and the axle hangs in it."""
    simple = paint.simple
    steps = 2 if simple else 5
    since = paint.mark()
    wheel = arc((REAR[0], REAR[2]), 0.35, 12, 172, steps)
    side = rounded([(-0.5, 0.17), (0.5, 0.17, 0.05), (0.62, 0.36, 0.03), (-0.36, 1.1, 0.25), (-0.86, 1.27, 0.1), (-1.12, 1.23, 0.1), (-1.25, 1.02, 0.08), (-1.28, 0.62)], 1 if simple else 3)
    side += [(-1.27, 0.34)] + [(y, z, True, k < steps) for k, (y, z, _, _) in enumerate(wheel[::-1])]
    paint.prism(side, -HALF, HALF, PAINT, SIDE, 0.05)
    if not simple:
        paint.sliced(since, [((0, 0, 0.62), (0, 0, 1)), ((0, 0, 1.0), (0, 0, 1)), ((-0.36, 0, 0), (1, 0, 0)), ((0.36, 0, 0), (1, 0, 0)), ((0, -0.36, 0), (0, 1, 0))])

    def rounder(x, y, z):
        """The weight behind is round seen from above, and draws in at its foot."""
        back = max(0.0, -0.8 - y) / 0.48
        return (x * (1 - 0.17 * back * back), y + 0.09 * back * (x / HALF) ** 2, z)

    bent(paint, since, rounder)
    if simple:
        return
    # The vents behind: a dark mouth with bars across it, and the slots low in each side.
    trim.prism(rounded([(-1.28, 0.93, 0.02), (-1.1, 0.93), (-1.1, 1.15), (-1.225, 1.15, 0.03)], 1), -0.38, 0.38, FRAME, SIDE, 0.012)
    for z in (0.98, 1.05, 1.12):
        rod(trim, (-0.33, -1.295 + (z - 0.93) * 0.25, z - 0.012), (0.33, -1.2, z + 0.012), STEEL)
    rod(trim, (-0.09, -1.34, 0.6), (0.09, -1.24, 0.68), FRAME)
    for s in (-1, 1):
        for k in range(4):
            y0, y1 = -0.36, -0.12 + 0.1 * (3 - k)
            rod(trim, (s * (HALF - 0.02), y0, 0.56 + 0.075 * k), (s * (HALF + 0.004), y1, 0.595 + 0.075 * k), FRAME)


def cab(trim, glass):
    simple = trim.simple
    since = trim.mark()
    # Its foot follows the sweep of the body, and in front of the door it comes down as a mudguard.
    side = rounded(
        [(-0.38, 1.0), (0.6, 0.3), (0.62, 0.5), (0.72, 0.66, 0.08), (0.93, 0.73, 0.06), (0.8, 1.35), (0.55, ROOF - 0.03, 0.09), (0.0, ROOF, 0.2), (-0.36, 2.06, 0.12)], 1 if simple else 3)
    trim.prism(side, -0.54, 0.54, CAB, SIDE, 0.035)
    bent(trim, since, lambda x, y, z: (cab_x(x, z), y, z))
    door = rounded([(-0.2, 1.5, 0.04), (0.655, 1.36, 0.04), (0.47, 1.98, 0.06), (0.0, 2.02, 0.1), (-0.2, 1.93, 0.06)], 1)
    if simple:
        door = [(-0.2, 1.5), (0.655, 1.36), (0.47, 1.98), (-0.12, 1.98)]
    for s in (-1, 1):
        def at(y, z):
            return (s * cab_x(0.54, z), y, z)
        glass.pane([at(p[0], p[1]) for p in door], (s, 0, 0.17), GLASS, 0.008)
        if not simple:
            # A small window low in the door, to see the wheel by.
            glass.pane([at(0.2, 1.24), at(0.6, 1.18), at(0.52, 0.84)], (s, 0, 0.05), GLASS, 0.006)
    # The windscreen leans back, and the window behind stands nearly upright.
    half = 0.41
    glass.pane([(-half, 0.823, 1.3), (half, 0.823, 1.3), (half * 0.9, 0.61, 1.99), (-half * 0.9, 0.61, 1.99)], (0, 1, 0.42), GLASS, 0.012, 0.06)
    if simple:
        return
    glass.pane([(-half, -0.372, 1.32), (half, -0.372, 1.32), (half * 0.88, -0.36, 1.92), (-half * 0.88, -0.36, 1.92)], (0, -1, 0), GLASS, 0.008, 0.04)
    for s in (-1, 1):
        x = s * cab_x(0.545, 1.4)
        # The door: its shut line in front, its handle.
        rod(trim, (min(x, x + s * 0.03), -0.24, 1.36), (max(x, x + s * 0.03), -0.21, 1.46), FRAME)
        for z in (0.88, 0.94, 1.0):
            rod(trim, (s * 0.52, 0.68, z), (s * 0.546, 0.8, z + 0.025), FRAME)
        # A mirror each side at the front of the roof.
        trim.pipe([(s * 0.42, 0.62, 1.98), (s * 0.58, 0.76, 1.93)], 0.012, FRAME, 4)
        rod(trim, (min(s * 0.55, s * 0.68), 0.75, 1.8), (max(s * 0.55, s * 0.68), 0.79, 1.96), FRAME)


def arch(trim):
    """The bars that carry the roof back down to the weight, a hand's breadth clear of the cab."""
    for s in (-1, 1):
        points = [(s * 0.5, -0.92, 1.22), (s * 0.49, -0.8, 1.52), (s * 0.47, -0.62, 1.82), (s * 0.45, -0.38, 2.04), (s * 0.43, -0.08, 2.14)]
        trim.pipe(points if not trim.simple else points[::4], 0.05, CAB, 3 if trim.simple else 6)
    if not trim.simple:
        trim.pipe([(-0.46, -0.52, 1.93), (0.46, -0.52, 1.93)], 0.03, CAB, 4)


def mast(trim):
    simple = trim.simple
    for s in (-1, 1):
        x0, x1 = min(s * 0.31, s * 0.42), max(s * 0.31, s * 0.42)
        if simple:
            rod(trim, (x0, MAST, 0.12), (x1, MAST + 0.13, MAST_TOP), IRON)
            continue
        trim.box((x0, MAST, 0.12), (x1, MAST + 0.13, MAST_TOP), IRON, 0.012)
        # The inner pair of channels, and a lift ram behind each side.
        rod(trim, (min(s * 0.24, s * 0.31), MAST + 0.03, 0.2), (max(s * 0.24, s * 0.31), MAST + 0.15, MAST_TOP - 0.06), FRAME)
        trim.cylinder((s * 0.34, MAST - 0.045, 0.3), (s * 0.34, MAST - 0.045, 1.5), 0.036, FRAME, 6)
        rod(trim, (s * 0.32, MAST - 0.065, 1.5), (s * 0.36, MAST - 0.025, MAST_TOP - 0.05), CHROME)
        # The rams that tilt it, from the cab's roof: a fat drum at the mast's end.
        trim.cylinder((s * 0.39, 0.46, 2.12), (s * 0.39, 0.98, 2.15), 0.042, CAB, 6)
        rod(trim, (s * 0.37, 0.98, 2.13), (s * 0.41, MAST + 0.03, 2.17), CHROME)
        trim.cylinder((s * 0.43, 1.12, 2.16), (s * 0.31, 1.12, 2.16), 0.075, STEEL, 9)
        # The foot of the mast on the axle.
        rod(trim, (min(s * 0.3, s * 0.4), FRONT[0] - 0.08, 0.2), (max(s * 0.3, s * 0.4), MAST + 0.02, 0.42), FRAME)
    for z in (0.16, MAST_TOP - 0.13):
        rod(trim, (-0.402, MAST - 0.01, z), (0.402, MAST + 0.07, z + 0.12), IRON)
    if simple:
        return
    rod(trim, (-0.402, MAST - 0.01, 1.18), (0.402, MAST + 0.05, 1.27), IRON)
    for x in (-0.16, 0.16):
        # The chains.
        rod(trim, (x - 0.02, MAST + 0.08, 0.5), (x + 0.02, MAST + 0.1, MAST_TOP - 0.1), STEEL)


def under(trim):
    """The two axles and what is between the body and the front wheels."""
    rod(trim, (-0.36, 0.45, 0.16), (0.36, 1.18, 0.7), FRAME)
    rod(trim, (-0.36, REAR[0] - 0.1, 0.2), (0.36, REAR[0] + 0.1, 0.6), FRAME)
    if trim.simple:
        return
    # A mudguard over each front wheel, and a flap behind it.
    for s in (-1, 1):
        x0, x1 = min(s * 0.33, s * 0.61), max(s * 0.33, s * 0.61)
        guard = arc((FRONT[0], FRONT[2]), 0.4, 175, 40, 4) + arc((FRONT[0], FRONT[2]), 0.36, 40, 175, 4)
        trim.prism(guard, x0, x1, CAB, SIDE)
        rod(trim, (x0 + 0.02, 0.52, 0.14), (x1 - 0.02, 0.545, 0.4), FRAME)
        rod(trim, (min(s * 0.5, s * 0.62), 0.24, 0.3), (max(s * 0.5, s * 0.62), 0.5, 0.33), STEEL)


def carriage(shape):
    """The forks in the model's own frame, down on the ground."""
    simple = shape.simple
    for s in (-1, 1):
        x0, x1 = min(s * 0.24, s * 0.37), max(s * 0.24, s * 0.37)
        # Each fork is one bent bar: up the front of the carriage, along the ground, thinner to its tip.
        fork = [(FACE, 0.03), (FACE + 0.05, 0.03), (FACE + REACH, 0.045), (FACE + REACH, 0.06), (FACE + 0.1, 0.075), (FACE + 0.05, 0.12), (FACE + 0.05, 0.62), (FACE, 0.62)]
        if simple:
            rod(shape, (x0, FACE, 0.03), (x1, FACE + REACH, 0.07), IRON)
            continue
        shape.prism(fork, x0, x1, IRON, SIDE, 0.006)
    if simple:
        rod(shape, (-0.55, FACE - 0.06, 0.12), (0.55, FACE, 0.62), FRAME)
        rod(shape, (-0.54, FACE - 0.05, 0.6), (0.54, FACE - 0.03, 1.12), FRAME)
        return
    for z in (0.16, 0.5):
        shape.box((-0.55, FACE - 0.07, z), (0.55, FACE, z + 0.11), FRAME, 0.01)
    for s in (-1, 1):
        rod(shape, (min(s * 0.2, s * 0.24), MAST + 0.14, 0.14), (max(s * 0.2, s * 0.24), FACE - 0.04, 0.64), FRAME)
        rod(shape, (min(s * 0.49, s * 0.54), FACE - 0.06, 0.12), (max(s * 0.49, s * 0.54), FACE - 0.01, 0.62), FRAME)
    # The guard that a load leans back on: open, so that the driver sees his forks through it.
    shape.pipe([(-0.52, FACE - 0.035, 0.58), (-0.52, FACE - 0.035, 1.12), (0.52, FACE - 0.035, 1.12), (0.52, FACE - 0.035, 0.58)], 0.02, FRAME, 4)
    for k in range(6):
        x = -0.37 + k * 0.148
        rod(shape, (x - 0.011, FACE - 0.045, 0.6), (x + 0.011, FACE - 0.025, 1.11), FRAME)


start()
paint, trim, glass, head, amber, tail, forks = (Shape() for _ in range(7))
hull(paint, trim)
cab(trim, glass)
arch(trim)
mast(trim)
under(trim)
for s in (-1, 1):
    rod(trim, (s * 0.4, 0.66, 1.99), (s * 0.52, 0.735, 2.1), FRAME)
    rod(head, (s * 0.415, 0.73, 2.005), (s * 0.505, 0.745, 2.085), LENS)
    rod(tail, (s * 0.27, -1.275, 0.61), (s * 0.38, -1.2, 0.68), RED)
beacon(trim, amber, (0.3, -0.12, ROOF - 0.005))
carriage(forks)
body = add_mesh('body', trim)
painted = add_mesh('painted', paint, parent=body)
panes = add_mesh('glass', glass, parent=body)
lamps = [add_mesh(name, lit, parent=body) for name, lit in (('lamp.head', head), ('lamp.amber', amber), ('lamp.tail', tail))]
slide = add_mesh('forks', forks, origin=(0, FACE, 0.05), parent=body)
add_point('forks.middle', (0, FACE + REACH / 2, 0.075), slide)
wheels = []
for axle, (y, x, radius, width), rim in (('f', FRONT, 0.19), ('r', REAR, 0.15)):
    shape = Shape()
    tyre(shape, radius, width, rim, 16, '#c9c6ba', 0.05, 0.075)
    left = add_mesh('wheel.%sl' % axle, shape, parent=body, frame=Matrix.Translation((-x, y, radius)))
    wheels += [left, add_copy('wheel.%sr' % axle, left, (x, y, radius), body)]

standing = [body, painted, panes] + lamps
bake_shade(standing, standing + [slide] + wheels)
bake_shade([slide], [slide, body])
bake_shade(wheels[::2], floor=False)
darken_low(painted, 0.3, 0.8, 0.07)

# The far shape.
paint, trim, forks = (Shape(simple=True) for _ in range(3))
hull(paint, None)
cab(trim, trim)
arch(trim)
mast(trim)
under(trim)
for y, x, radius, width in (FRONT, REAR):
    for s in (-1, 1):
        with trim.at(Matrix.Translation((s * x, y, radius))):
            trim.lathe([(radius, -width / 2, True), (radius, width / 2, True)], '#2b2f2e', 18)
carriage(forks)
bake_shade([add_mesh('far', trim), add_mesh('far.painted', paint), add_mesh('far.forks', forks, origin=(0, FACE, 0.05))])
export('machine', __file__)
