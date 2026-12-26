# The hay pickup: a rounded old farm pickup of the late forties in faded blue, with separate
# wings, a flat bed of boards with low plank sides, and bales of hay stacked on it.
# Blender -b --factory-startup -P models/haypickup.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.pickups import *  # noqa: E402,F403

PAINT = '#7d9cab'
WOOD = '#9a7a52'
PLANK = '#86683f'
CREAM = '#efe6cc'
BRIGHT = '#b8bcb5'
STRAW = ('#e0c46a', '#d6b85c', '#e8cf7a')
FRAME = '#26292b'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.45, -1.45, 0.86
RADIUS, TYRE, RIM = 0.44, 0.28, 0.25
TYRES = dict(lugs=10, depth=0.016, land=0.66, shoulder=0.04)
RIMS = dict(style='steel', colour=CREAM, windows=5)

# The front, and the cab's heights.
NOSE, COWL, CAB_BACK = 2.2, 0.95, -0.47
SILL, BELT, ROOF, BOARD = 0.58, 1.42, 2.14, 0.56
CAB_HALF = 0.9

# The bed: where it begins and ends, half its width and the top of its boards.
BED_FRONT, BED_BACK, BED_HALF, BED = -0.52, -2.42, 0.9, 1.14


def build(m):
    far = m.far
    cab = old_front(
        m,
        PAINT,
        FRONT_AXLE,
        RADIUS,
        TRACK + TYRE / 2,
        NOSE,
        COWL,
        CAB_BACK,
        SILL,
        BELT,
        ROOF,
        BOARD,
        CAB_HALF,
        cowl_half=0.74,
        bonnet=(0.68, 0.48, 1.46, 1.3, 0.68),
        wing=(0.68, 0.47),
        lamp=0.115,
        rake=0.24,
        grille=CREAM,
        fine=False,
    )

    # The frame, and a bright bumper at each end.
    chassis(m, 2.12, -2.36, 0.4, 0.68, half=0.45, colour=FRAME)
    plain_bumper(m, 2.24, 0.14, 0.55, 0.17, 0.95, BRIGHT)
    plain_bumper(m, BED_BACK + 0.03, 0.13, 0.55, 0.17, 0.9, BRIGHT, facing=-1)

    # The back wings, round over the wheels under the edges of the bed.
    outer = TRACK + TYRE / 2 + 0.045
    m.add('painted', mirrored(pontoon(REAR_AXLE, RADIUS, 0.64, 0.6, outer, PAINT, start=8, end=172, steps=8, nose=False, fine=False, far=far)), 50)

    # The bed: boards on a frame, low plank sides held by stakes, and a board across the back.
    length, middle_y = BED_FRONT - BED_BACK, (BED_FRONT + BED_BACK) / 2
    m.add('trim', box((BED_HALF * 2 - 0.1, length - 0.06, 0.14), (0, middle_y, BED - 0.12), FRAME))
    if far:
        m.add('trim', box((BED_HALF * 2, length, 0.36), (0, middle_y, BED + 0.13), WOOD))
    else:
        for k in range(6):
            m.add('trim', box((0.292, length, 0.06), ((k - 2.5) * 0.3, middle_y, BED - 0.03), WOOD if k % 2 else '#a3825a'))
        for side in (-1, 1):
            m.add('trim', box((0.035, length, 0.3), (side * (BED_HALF - 0.018), middle_y, BED + 0.16), PLANK))
            for y in (BED_FRONT - 0.12, middle_y, BED_BACK + 0.12):
                m.add('trim', box((0.05, 0.07, 0.5), (side * (BED_HALF + 0.02), y, BED + 0.1), WOOD))
        m.add('trim', box((BED_HALF * 2 - 0.07, 0.035, 0.3), (0, BED_BACK + 0.018, BED + 0.16), PLANK))
        m.add('trim', box((BED_HALF * 2 - 0.07, 0.035, 0.42), (0, BED_FRONT - 0.018, BED + 0.22), PLANK))

    # The hay: bales two abreast and three deep in two layers, and one more on top.
    # The far shape has them as two blocks; the lower layer, half hidden, is left plain.
    size = (0.84, 0.6, 0.42)
    if far:
        m.add('trim', box((1.72, 1.84, 0.85), (0, BED_FRONT - 0.97, BED + 0.425), STRAW[0]))
        m.add('trim', bale((0.1, middle_y, BED + 0.21 + 0.85), size, STRAW[1], far=True))
    else:
        for level in range(2):
            for i, x in enumerate((-0.43, 0.43)):
                for k in range(3):
                    at = (x, BED_FRONT - 0.36 - k * 0.61, BED + 0.21 + level * 0.425)
                    m.add('cargo', bale(at, size, STRAW[(k + level + i) % 3], yaw=((k * 7 + level * 5 + i * 3) % 5 - 2) * 0.8, far=not level))
        m.add('cargo', bale((0.1, middle_y, BED + 0.21 + 0.85), size, STRAW[1], yaw=7))

    # The lamps at the back, under the bed, mirrors on short arms, handles and the exhaust.
    plain_lamp(m, 'lamp.tail', (0.74, BED_BACK + 0.03, 0.95), 0.06, -1)
    mirror(m, (CAB_HALF - 0.05, 0.62, 1.62), 0.16, (0.12, 0.17))
    handle(m, (CAB_HALF - 0.002, -0.2, 1.3), 0.15, BRIGHT)
    exhaust(m, (0.45, -1.9, 0.44), (0.45, BED_BACK - 0.08, 0.44), 0.035)

    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, RIMS)

    m.point('plate.front', (0, 2.381, 0.635))
    m.point('plate.rear', (0, BED_BACK - 0.101, 0.635), (0, 0, 180))
    m.point('lamp.beam', (0, cab['lamp'][1] + 0.05, cab['lamp'][2]))
    m.point('seat', (-0.4, 0.15, 1.2))
    m.point('bed.middle', (0, middle_y, BED))


make('traffic', build, __file__, paintable=False)
