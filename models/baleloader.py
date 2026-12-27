# A front loader for a tractor, with a bale spike on it: two arms with a knee in them, joined by a
# tube, that reach from posts beside the bonnet over the front axle, and at their end an open frame
# with one long spike and two short ones below.
#
#   body               the posts, bolted to the tractor's sides
#   arms               hinged at the top of the posts: turned about X, level in the file
#   bucket             the frame with the spikes, hinged at the arms' end: turned about X
#   ram.arms.body, ram.arms.rod, ram.bucket.body, ram.bucket.rod
#                      each a pair of rams on one pin, their length along their own -Z: aim each
#                      half at the other's pin
#
# It is built in the tractor's own frame. The game draws it as it does the machines (see workmodels.js),
# by whose names its parts go.
# Blender -b --factory-startup -P models/baleloader.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.vehicle.field import arm  # noqa: E402
from kit.works.base import add_mesh, bake_shade, export, start  # noqa: E402
from kit.works.plant import STEEL, aimed, apart, pin, plus, ram_body, ram_halves, ram_rod, turned  # noqa: E402
from kit.works.solids import SIDE, Shape, rounded  # noqa: E402

RED, FRAME, TINE = '#b5402f', '#3b4041', '#9aa09f'

#: Side-view points are (forward, up). The arms' hinge, and the frame's at their end as they lie level.
PIVOT, REACH = (0.6, 1.5), 2.75
HINGE = (PIVOT[0] + REACH, PIVOT[1])
#: How far down and up the arms go, in radians, the frame staying level.
LIFT = (-0.3, 1.0)
SIDE_X = 0.53
#: The lifting rams run inside the arms, clear of the mudguards; the levelling pair along their tops.
LIFT_X, LIFT_FOOT, LIFT_ROD = 0.415, plus(PIVOT, (0.14, -0.7)), plus(PIVOT, (1.1, 0.33))
TILT_FOOT, TILT_ROD = plus(PIVOT, (1.36, 0.72)), plus(HINGE, (-0.02, 0.44))


def at(point, x):
    return (x, PIVOT[0] + point[0], PIVOT[1] + point[1])


def posts(shape):
    for s in (-1, 1):
        x0, x1 = sorted((s * (SIDE_X - 0.05), s * (SIDE_X + 0.05)))
        y, z = PIVOT
        side = [(y - 0.12, z - 0.8, 0.04), (y + 0.24, z - 0.8, 0.06), (y + 0.22, z - 0.6, 0.05), (y + 0.1, z + 0.02, 0.09), (y - 0.1, z + 0.04, 0.09)]
        shape.prism([p[:2] for p in side] if shape.simple else rounded(side, 2), x0, x1, RED, SIDE, 0.012)
        if shape.simple:
            continue
        # The bracket under it that carries it to the tractor's frame, and the pins.
        arm(shape, [(s * 0.2, y + 0.06, z - 0.72), (s * (SIDE_X + 0.02), y + 0.06, z - 0.72)], [(0.3, 0.14)] * 2, FRAME, side=(0, 1, 0), soft=0)
        pin(shape, LIFT_FOOT, *sorted((s * 0.34, s * (SIDE_X + 0.07))), 0.035, STEEL, 7, 0)
        pin(shape, PIVOT, *sorted((s * (SIDE_X - 0.09), s * (SIDE_X + 0.09))), 0.05, STEEL, 9, 0)


def arms(shape):
    path = [((0, 0), 0.17), ((0.55, 0.23), 0.22), ((1.25, 0.47), 0.27), ((1.62, 0.44), 0.27), ((2.2, 0.21), 0.22), ((REACH, 0), 0.15)]
    if shape.simple:
        path = [path[0], path[2], path[3], path[5]]
    # Narrower than the posts they turn against, so that no two sides lie in one plane.
    for s in (-1, 1):
        arm(shape, [at(p, s * SIDE_X) for p, _ in path], [(0.084, h) for _, h in path], RED)
        if shape.simple:
            continue
        x = s * SIDE_X
        # The lug on its knee that the levelling ram starts from, and the one the lifting ram pushes.
        knee = [plus(PIVOT, p) + (r,) for p, r in (((1.18, 0.5), 0.02), ((1.3, 0.77), 0.05), ((1.42, 0.77), 0.05), ((1.56, 0.5), 0.02))]
        for across in (x - 0.045, x + 0.025):
            shape.prism(rounded(knee, 2), across, across + 0.02, RED, SIDE)
        pin(shape, LIFT_ROD, *sorted((s * 0.36, s * (SIDE_X + 0.065))), 0.035, STEEL, 7, 0)
        pin(shape, HINGE, *sorted((s * (SIDE_X - 0.09), s * (SIDE_X + 0.09))), 0.045, STEEL, 9, 0)
        # Its hoses, run along the top of the arm.
        shape.pipe([at(p, x) for p in ((0.1, 0.16), (0.55, 0.36), (1.12, 0.6))], 0.022, FRAME, 4)
    a = at((2.16, 0.22), 0)
    shape.cylinder((-SIDE_X, a[1], a[2]), (SIDE_X, a[1], a[2]), 0.075, RED, 10)


def bucket(shape):
    y, z = HINGE
    face = y + 0.09
    for s in (-1, 1):
        # A cheek at the end of each arm, from the arm's pin up to the ram's.
        if not shape.simple:
            for across in (s * SIDE_X - 0.075, s * SIDE_X + 0.055):
                shape.prism(rounded([(y - 0.06, z - 0.07, 0.05), (y + 0.07, z - 0.28, 0.02), (y + 0.07, z + 0.5, 0.02), (y - 0.06, z + 0.5, 0.05)], 2), across, across + 0.02, RED, SIDE)
            pin(shape, TILT_ROD, *sorted((s * (SIDE_X - 0.085), s * (SIDE_X + 0.085))), 0.03, STEEL, 7, 0)
        shape.box((s * SIDE_X - 0.05, face - 0.03, z - 0.36), (s * SIDE_X + 0.05, face + 0.04, z + 0.56), FRAME, 0.012)
    # The two bars across, and the post between them that the long spike is set in.
    for low, high in ((-0.36, -0.24), (0.44, 0.56)):
        shape.box((-0.66, face - 0.02, z + low), (0.66, face + 0.055, z + high), FRAME, 0.015)
    shape.box((-0.07, face - 0.025, z - 0.3), (0.07, face + 0.05, z + 0.5), FRAME, 0.012)
    spikes = [(0, 0.0, 1.12, 0.042)] + ([] if shape.simple else [(s * 0.36, -0.3, 0.5, 0.028) for s in (-1, 1)])
    for x, up, length, radius in spikes:
        if not shape.simple:
            shape.cylinder((x, face + 0.03, z + up), (x, face + 0.11, z + up), radius * 1.7, STEEL, 9)
        shape.lathe([(radius, 0), (radius * 0.85, length * 0.7, True), (0, length)], TINE, 9, (x, face + 0.04, z + up), (0, 1, 0))


def rest_of(point, centre, angle):
    """Where a point of a part goes as the part turns about `centre`."""
    return plus(centre, turned((point[0] - centre[0], point[1] - centre[1]), angle))


start()
turns = [LIFT[0] + (LIFT[1] - LIFT[0]) * k / 40 for k in range(41)]
shape = Shape()
posts(shape)
body = add_mesh('body', shape)
shape = Shape()
arms(shape)
lifted = add_mesh('arms', shape, (0, *PIVOT), body)
shape = Shape()
bucket(shape)
frame = add_mesh('bucket', shape, (0, *HINGE), lifted)
rams = []
length, rod_length = ram_halves('arms', [apart(LIFT_FOOT, rest_of(LIFT_ROD, PIVOT, turn)) for turn in turns])
shape = Shape()
ram_body(shape, length, 0.042, (-LIFT_X, LIFT_X))
rams.append(add_mesh('ram.arms.body', shape, parent=body, frame=aimed(LIFT_FOOT, LIFT_ROD)))
shape = Shape()
ram_rod(shape, rod_length, 0.024, (-LIFT_X, LIFT_X))
rams.append(add_mesh('ram.arms.rod', shape, parent=lifted, frame=aimed(LIFT_ROD, LIFT_FOOT)))
# The frame turns back as far as the arms lift, to stay level.
length, rod_length = ram_halves('bucket', [apart(TILT_FOOT, rest_of(TILT_ROD, HINGE, -turn)) for turn in turns])
shape = Shape()
ram_body(shape, length, 0.038, (-SIDE_X, SIDE_X))
rams.append(add_mesh('ram.bucket.body', shape, parent=lifted, frame=aimed(TILT_FOOT, TILT_ROD)))
shape = Shape()
ram_rod(shape, rod_length, 0.021, (-SIDE_X, SIDE_X))
rams.append(add_mesh('ram.bucket.rod', shape, parent=frame, frame=aimed(TILT_ROD, TILT_FOOT)))
for node in [body, lifted, frame] + rams:
    bake_shade([node], floor=False, darkest=0.65)

shape = Shape(simple=True)
posts(shape)
far = [add_mesh('far', shape)]
shape = Shape(simple=True)
arms(shape)
far.append(add_mesh('far.arms', shape, (0, *PIVOT)))
shape = Shape(simple=True)
bucket(shape)
far.append(add_mesh('far.bucket', shape, (0, *HINGE)))
bake_shade(far, floor=False, darkest=0.65)
export('prop', __file__)
