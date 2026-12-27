# The hay pickup: a rounded American farm pickup of the late forties in faded blue. Its lamps sit in
# the noses of big separate wings, either side of five bright level bars; the bonnet is a long egg
# between them, the cab one rounded shell with a screen in two panes; a narrow bed with a rolled
# rail stands between domed back wings, with running boards along the sides. Bales of hay are
# stacked on it.
# Blender -b --factory-startup -P models/haypickup.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.pickups import bale  # noqa: E402
from kit.vehicle.trucks import BRIGHT, blade, capped_wheels, rounded_front, rounded_wings, underneath  # noqa: E402

PAINT = '#7d9cab'
CREAM = '#efe6cc'
STRAW = ('#e0c46a', '#d6b85c', '#e8cf7a')
FRAME = '#26292b'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.473, -1.473, 0.800
RADIUS, TYRE, RIM = 0.385, 0.245, 0.215
LIFT = 0.03

# The bed: where it begins and ends, half its width, its floor and its rail.
BED_FRONT, BED_BACK, BED_HALF = -0.505, -2.480, 0.665
FLOOR, RAIL = 0.66, 1.105 + LIFT


def bed(m):
    """The box: two sides with a rolled rail along the top and posts at the ends, and the tailgate."""
    long, middle_y = BED_FRONT - BED_BACK, (BED_FRONT + BED_BACK) / 2
    low = 0.585 + LIFT
    if m.far:
        m.add('painted', box((BED_HALF * 2, long, RAIL - low), (0, middle_y, (RAIL + low) / 2), PAINT))
        return
    m.add('painted', box((BED_HALF * 2 - 0.02, long - 0.01, 0.05), (0, middle_y, FLOOR - 0.025), PAINT))
    m.add('painted', mirrored(box((0.03, long, RAIL - low), (BED_HALF - 0.015, middle_y, (RAIL + low) / 2), PAINT)))
    m.add('painted', mirrored(pipe([(BED_HALF + 0.022, BED_FRONT + 0.004, RAIL), (BED_HALF + 0.022, BED_BACK - 0.020, RAIL)], 0.030, PAINT, 5)), 70)
    for y in (BED_FRONT - 0.075, BED_BACK + 0.045):
        m.add('painted', mirrored(box((0.030, 0.085, RAIL - low - 0.02), (BED_HALF + 0.012, y, (RAIL + low) / 2 - 0.01), PAINT)))
    m.add('painted', box((BED_HALF * 2 - 0.056, 0.03, RAIL - low), (0, BED_FRONT - 0.016, (RAIL + low) / 2), PAINT))
    m.add('painted', box((BED_HALF * 2 - 0.02, 0.035, RAIL - low - 0.02), (0, BED_BACK + 0.010, (RAIL + low) / 2 - 0.01), PAINT))
    m.add('painted', box((0.86, 0.02, 0.17), (0, BED_BACK - 0.010, 0.87 + LIFT), PAINT), casts=False)
    m.add('painted', pipe([(-BED_HALF + 0.03, BED_BACK, RAIL - 0.02), (BED_HALF - 0.03, BED_BACK, RAIL - 0.02)], 0.026, PAINT, 5), 70)


def hay(m):
    """The bales: what fills the bed is one block; on it, over the rails, lie six, two abreast and three deep, and one more on top."""
    size, middle_y = (0.80, 0.63, 0.40), (BED_FRONT + BED_BACK) / 2
    top = RAIL + 0.032
    if m.far:
        m.add('trim', box((1.62, 1.92, 0.40), (0, middle_y, top + 0.20), STRAW[0]))
        m.add('trim', bale((0.1, middle_y, top + 0.60), size, STRAW[1], far=True))
        return
    m.add('cargo', box((BED_HALF * 2 - 0.08, BED_FRONT - BED_BACK - 0.08, top - FLOOR + 0.02), (0, middle_y, (top + FLOOR) / 2 + 0.006), STRAW[1]))
    for i, x in enumerate((-0.41, 0.41)):
        for k in range(3):
            at = (x, middle_y + 0.645 - k * 0.645, top + 0.20)
            m.add('cargo', bale(at, size, STRAW[(k + 1 + i) % 3], yaw=((k * 7 + 5 + i * 3) % 5 - 2) * 0.8))
    m.add('cargo', bale((0.1, middle_y, top + 0.60), size, STRAW[1], yaw=7))


def build(m):
    far = m.far
    cab = rounded_front(m, PAINT, FRONT_AXLE, LIFT, flat=8.5, deep=0.034, few=(150, 115, 130))
    rounded_wings(m, PAINT, REAR_AXLE, LIFT, BED_HALF - 0.02, few=120, flat=11.0)
    bed(m)
    hay(m)

    # The frame, the running boards with the sill over them, and a bright bumper at each end
    # (far off the frame itself runs on to the front one).
    underneath(m, (FRONT_AXLE, REAR_AXLE), RADIUS, TRACK, 2.23 if far else 2.0, BED_BACK + 0.02, 0.36, 0.48, plain=True)
    m.add('trim', mirrored(box((0.250, 1.66, 0.075), (0.785, -0.110, 0.375 + LIFT), FRAME)))
    m.add('painted', mirrored(box((0.10, 0.52, 0.15), (0.700, -0.690, 0.485 + LIFT), PAINT)))
    for y, half, facing in ((2.235, 0.900, 1), (BED_BACK - 0.085, 0.860, -1)):
        z = 0.480 + LIFT
        if far:
            m.add('trim', box((half * 2, 0.07, 0.17), (0, y + facing * 0.02, z), BRIGHT))
        else:
            pressed = [(-0.02, z - 0.085), (0.030, z - 0.078), (0.050, z), (0.030, z + 0.078), (-0.02, z + 0.085)]
            m.add('trim', blade(half, y, 0.03, pressed, BRIGHT, facing=facing, bow=0.075, corner=0.06, pieces=1), 40)

    # The lamps at the back stand on short arms beside the bed; round mirrors, and handles.
    m.add('lamp.tail', mirrored(box((0.085, 0.05, 0.105), (0.770, BED_BACK - 0.050, 0.700 + LIFT), RED)))
    if not far:
        m.add('trim', mirrored(box((0.100, 0.07, 0.120), (0.770, BED_BACK - 0.022, 0.700 + LIFT), BRIGHT)))
        m.add('trim', mirrored(pipe([(0.775, 0.660, 1.27 + LIFT), (0.960, 0.640, 1.300 + LIFT)], 0.010, BRIGHT, 4)), 70)
        m.add('trim', mirrored(move(lathe([(0, 0), (0.074, 0), (0.070, 0.014), (0, 0.036)], 8, BRIGHT, axis=1), (0.965, 0.620, 1.315 + LIFT))), 50)
        m.add('trim', mirrored(box((0.030, 0.150, 0.026), (0.826, -0.150, 1.215 + LIFT), BRIGHT)))
    capped_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, CREAM, sides=16, grooves=1)

    # The plates lie on the bumpers' flat faces.
    m.point('plate.front', (0, 2.284, 0.480 + LIFT))
    m.point('plate.rear', (0, BED_BACK - 0.134, 0.480 + LIFT), (0, 0, 180))
    m.point('lamp.beam', (0, cab['lamp'][1] + 0.02, cab['lamp'][2]))
    m.point('seat', (-0.36, 0.12, 1.24))
    m.point('bed.middle', (0, (BED_FRONT + BED_BACK) / 2, FLOOR))


make('traffic', build, __file__, paintable=False)
