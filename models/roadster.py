# The roadster: a little open two-seater from 1989, low and rounded, with an oval mouth, lamps
# that pop up out of its bonnet, its hood folded away behind the seats and small alloy wheels.
# Blender -b --factory-startup -P models/roadster.py
import math
import os
import sys

from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.cars import *  # noqa: E402,F403

PAINT = '#ffffff'
GLASS = '#16232a'
BLACK = '#17191b'
INSIDE = '#2a2e33'
SEAT = '#3d4247'
HOOD = '#2b2f33'
ALLOY = '#c9cdc6'
INDICATOR = '#e39a3b'
MARKER = '#b8452f'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.13, -1.13, 0.72
RADIUS, TYRE, RIM = 0.31, 0.21, 0.195
TYRES = dict(segments=20, grooves=1, shoulder=0.035)
ARCH = dict(half=0.385, rise=0.375, power=2.2)

# The body: half its width, the heights of its sill, of its widest line and of the doors' tops,
# its two ends as drawn (the nose and the tail bow out further in the middle), and its outline
# from the side.
HALF = 0.84
SILL, WAIST, TOP = 0.19, 0.52, 0.86
NOSE, TAIL = 1.88, -1.96
BOW, STERN = 0.09, 0.07
BONNET_FRONT, BONNET_BACK = (1.7, 0.692), (1.1, 0.795)
BODY = [
    (1.78, SILL, 0.07),
    (NOSE, 0.312, 0.1),
    (NOSE, 0.488, 0.12),
    (*BONNET_FRONT, 0.3),
    (*BONNET_BACK, 0.6),
    (0.53, 0.845),
    (-0.75, 0.87),
    (-1.5, 0.885, 0.5),
    (-1.86, 0.85, 0.14),
    (TAIL, 0.72, 0.1),
    (TAIL, 0.42, 0.1),
    (-1.8, SILL, 0.08),
]
SLICES = {0: [-0.56, -0.28, 0.0, 0.28, 0.56], 1: [1.4, 1.55, 1.7, 1.8, -1.45, -1.65, -1.82], 2: [0.33, WAIST, 0.7]}
SHAPE = dict(
    # Narrowing to a round nose and a round tail.
    plan=ease((TAIL, 0.7), (-1.25, HALF), (1.2, HALF), (NOSE, 0.67)),
    # Round sides: widest at the waist, tucked under at the sill and leaning in to the doors' tops.
    lean=lambda y, z: 0.035 * ((z - WAIST) / (TOP - WAIST)) ** 1.5 if z > WAIST else 0.07 * ((WAIST - z) / (WAIST - SILL)) ** 1.6,
    crown=lambda y: 0.035,
    bow=lambda u, y, z: (1 - u * u) * (BOW * step(1.4, NOSE, y) - STERN * step(1.45, -TAIL, -y)),
    span=(SILL, 0.885),
)

# The cockpit, cut down into the body, and the windscreen.
COCKPIT = dict(front=0.36, back=-0.72, half=0.66, floor=0.38)
SCREEN_FOOT, SCREEN_TOP = (0.55, 0.83), (0.12, 1.2)

# A lamp that pops up: its hinge on the straight body, the length and width of its lid, how the
# bonnet slopes there and how far the lid tips up above level when it stands.
FALL = (BONNET_FRONT[1] - BONNET_BACK[1]) / (BONNET_FRONT[0] - BONNET_BACK[0])
HINGE = (0.5, 1.39, BONNET_BACK[1] + (1.39 - BONNET_BACK[0]) * FALL)
LID, LID_WIDE = 0.29, 0.34
SLOPE = math.degrees(math.atan(FALL))
LIFT = 33.0


def round_edges(edge):
    """The whole outline of a side: the shoulders, the nose, the tail and the sill are all rounded alike."""
    return all(abs(v.co.x) > HALF - 1e-4 for v in edge.verts)


def on_body(solid, far=False):
    return rides(solid, HALF, None if far else SLICES, **SHAPE)


def body_cuts(solid, far):
    arches([solid], [(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)], inner=0.46, far=far, **ARCH)
    room = COCKPIT
    pit = [(-room['half'], room['back'], 0.1), (room['half'], room['back'], 0.1), (room['half'], room['front'], 0.08), (-room['half'], room['front'], 0.08)]
    window(solid, pit, ABOVE, (0, 0, 0.95), 0.95 - room['floor'], both=False, colour=INSIDE)
    if far:
        return
    # The seams of the doors, of the bonnet (which makes way for the lamps) and of the boot lid.
    seams(
        solid,
        [
            slab((0.5, 0.56, SILL + 0.05), (1.2, 0.574, 1.2), both=True),
            slab((0.5, -0.627, SILL + 0.05), (1.2, -0.613, 1.2), both=True),
            slab((-0.644, 0.653, 0.5), (0.644, 0.667, 1.2)),
            slab((0.63, 0.653, 0.5), (0.644, 1.357, 1.2), both=True),
            slab((0.3, 1.343, 0.5), (0.644, 1.357, 1.2), both=True),
            slab((0.3, 1.343, 0.4), (0.314, 1.747, 1.2), both=True),
            slab((-0.314, 1.733, 0.4), (0.314, 1.747, 1.2)),
            slab((0.6, -1.9, 0.5), (0.614, -0.993, 1.2), both=True),
            slab((-0.614, -1.007, 0.5), (0.614, -0.993, 1.2)),
        ],
    )
    # The oval mouth.
    mouth = [(math.cos(a) * 0.4, 0.325 + math.sin(a) * 0.06) for a in [2 * math.pi * k / 14 for k in range(14)]]
    window(solid, mouth, FRONT, (0, NOSE, 0), 0.07, both=False, steps=1, colour=BLACK)
    # The wells the lamps fold down into.
    x, y, z = HINGE
    well = prism([(y - 0.006, 0.7), (y + LID + 0.006, 0.5), (y + LID + 0.006, 1.0), (y - 0.006, 1.0)], x - LID_WIDE / 2 - 0.006, x + LID_WIDE / 2 + 0.006, BLACK)
    cut(solid, mirrored(well))


def popups(m, straight):
    """The two lamps that pop up, each three parts that turn together about its hinge: a dark box, its painted lid and its lens."""
    x, y, z = HINGE
    rest = SLOPE - LIFT
    hinge = shaped_place(HINGE, HALF, **SHAPE)
    # The lid is a piece of the bonnet's own skin, so that it lies in the bonnet when it is down.
    a = math.radians(SLOPE)
    under = [(y - 0.05, z - 0.03 + 0.05 * math.tan(-a)), (y + LID + 0.05, z - 0.03 + (LID + 0.05) * math.tan(a)), (y + LID + 0.05, 1.0), (y - 0.05, 1.0)]
    lid = patch(
        straight,
        [
            region([(x - LID_WIDE / 2, y), (x + LID_WIDE / 2, y), (x + LID_WIDE / 2, y + LID), (x - LID_WIDE / 2, y + LID)], 0.3, 1.2, ABOVE, both=False),
            region(under, 0.2, 0.9, both=False),
        ],
        0.004,
        PAINT,
    )
    # The box and the lens are made standing up and folded down.
    front = (LID * math.cos(math.radians(LIFT)), LID * math.sin(math.radians(LIFT)))
    housing = prism([(0.0, -0.002), (front[0], front[1] - 0.002), (front[0], front[1] - 0.165), (0.015, -0.028)], -LID_WIDE / 2 + 0.006, LID_WIDE / 2 - 0.006, BLACK)
    lens = lathe([(0, -0.02), (0.075, -0.02), (0.075, 0.004), (0, 0.012)], 12, WARM, axis=1)
    move(lens, (0, front[0], front[1] - 0.085))
    ring = lathe([(0, -0.02), (0.09, -0.02), (0.09, 0.002), (0, 0.002)], 12, '#3a4044', axis=1)
    move(ring, (0, front[0], front[1] - 0.085))
    join(housing, ring)
    for solid in (housing, lens):
        turn(solid, 'X', rest)
        move(solid, (x, y, z))
        on_body(solid)
    on_body(lid)
    for side, sign in (('right', 1), ('left', -1)):
        place = Vector((sign * hinge.x, hinge.y, hinge.z))
        for name, solid in (('popup.%s' % side, housing), ('popup.%s.painted' % side, lid), ('lamp.head.%s' % side, lens)):
            part = copy(solid)
            if sign < 0:
                facing_left(part)
            m.stand(name, move(part, -place), place)
    for solid in (housing, lid, lens):
        solid.free()


def build(m):
    far = m.far
    outline = dict(edge=0.02, corners=[(round_edges, 0.1, 4)], pitch=0, steps=4)
    body = panel(BODY, HALF, PAINT, far, cuts=lambda solid: body_cuts(solid, far), slices=SLICES, **outline, **SHAPE)
    m.add('painted', body)
    m.add('trim', prism([(1.6, 0.24), (1.3, 0.15), (-1.5, 0.15), (-1.75, 0.24), (-1.75, 0.3), (1.6, 0.3)], -0.45, 0.45, '#202325'))

    room = COCKPIT
    if not far:
        straight = panel(BODY, HALF, PAINT, far, **outline)
        popups(m, straight)
        straight.free()

        # The cockpit: the dashboard with a hood over the dials, the wheel, a console between the
        # seats, and the folded hood under its cover behind them.
        dash = box((room['half'] * 2 + 0.02, 0.2, 0.2), (0, room['front'] - 0.06, 0.745), INSIDE)
        m.add('trim', soften(dash, 0.04, 2))
        m.add('trim', soften(box((0.36, 0.16, 0.07), (-0.33, room['front'] - 0.09, 0.865), INSIDE), 0.025, 2))
        steering_wheel(m, (-0.33, 0.11, 0.77), 0.15, 22, BLACK)
        m.add('trim', soften(box((0.18, 0.86, 0.17), (0, -0.2, room['floor'] + 0.08), INSIDE), 0.03, 2))
        for x in (-0.33, 0.33):
            seat(m, (x, -0.3, room['floor']), 0.44, SEAT, 0.5, 16)
        cover = prism(rounded([(-0.7, 0.84), (-0.7, 0.93, 0.05), (-1.0, 0.95, 0.06), (-1.04, 0.87)], 3), -0.69, 0.69, HOOD)
        m.add('trim', soften(cover, 0.03, 2))
        # A bright hoop behind the seats.
        hoop = rounded([(-0.38, 0.8), (-0.38, 1.17, 0.1), (0.38, 1.17, 0.1), (0.38, 0.8)], 3, loop=False)
        m.add('trim', pipe(placed(hoop, FRONT, depth=-0.86), 0.026, ALLOY, 8), 70)

    # The windscreen in its black frame, with the wipers along its foot.
    screen_frame(m, SCREEN_FOOT, SCREEN_TOP, 0.67, 0.05, BLACK, GLASS, 0.04)
    if not far:
        m.add('trim', soften(box((1.36, 0.1, 0.03), (0, SCREEN_FOOT[0] + 0.03, 0.865), BLACK), 0.01, 1))
        screen, screen_origin, _ = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        wipers(m, screen, screen_origin + screen[1] * 0.06 + screen[2] * 0.01, 0.6)
        mirror(m, (0.76, 0.44, 0.9), 0.09, (0.13, 0.09), BLACK)
        m.add('trim', on_body(mirrored(box((0.02, 0.12, 0.03), (HALF + 0.002, -0.4, 0.75), BLACK))))

        # Indicators beside the mouth, marker lamps on the wings, and the exhaust.
        m.add('trim', on_body(mirrored(soften(box((0.14, 0.05, 0.055), (0.6, NOSE - 0.02, 0.45), INDICATOR), 0.012, 1))))
        m.add('trim', on_body(mirrored(box((0.02, 0.11, 0.045), (HALF + 0.001, 1.62, 0.55), INDICATOR))))
        m.add('trim', on_body(mirrored(box((0.02, 0.11, 0.045), (HALF + 0.001, -1.7, 0.57), MARKER))))
        exhaust(m, (0.4, -1.7, 0.235), (0.4, TAIL - 0.03, 0.235), 0.03, ALLOY)

    # The tail lamps in rounded black surrounds: red, with amber outside it and the reversing lamp inside.
    back = TAIL + 0.004
    boxed_lamp(m, 'lamp.tail', (0.56, back, 0.6), (0.2, 0.105), -1, None, RED, 0.03, ride=on_body)
    boxed_lamp(m, 'lamp.reverse', (0.405, back, 0.6), (0.08, 0.105), -1, None, WHITE, 0.03, ride=on_body)
    if not far:
        m.add('trim', on_body(mirrored(soften(box((0.09, 0.062, 0.105), (0.71, back - 0.011, 0.6), INDICATOR), 0.012, 1))))
        m.add('trim', on_body(mirrored(soften(box((0.48, 0.05, 0.15), (0.56, back - 0.006, 0.6), BLACK), 0.03, 2))))

    stand_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, spoked_rim, colour=ALLOY, spokes=7, twin=False, dish=0.05, hub=0.05, segments=12)

    plate_holder(m, (0, NOSE + BOW + 0.012, 0.47), 1, BLACK)
    plate_holder(m, (0, TAIL - STERN - 0.014, 0.6), -1, BLACK)
    m.point('hitch', (0, TAIL - STERN - 0.02, 0.33), (0, 0, 180))
    m.point('winch', (0, NOSE + BOW - 0.02, 0.24))
    m.point('lamp.beam', (0, NOSE + BOW + 0.05, 0.84))
    m.point('seat', (-0.33, -0.3, 0.5))
    m.point('rack', (0, -1.42, 0.92))
    m.point('flag', (0.6, -1.76, 0.87))
    m.point('teddy', (0.33, -0.3, 0.5))


make('garage', build, __file__)
