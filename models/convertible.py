# The convertible: a small open car of the 1960s in pale yellow, out for the day with its hood
# folded: blade bumpers, round lamps, a bright frame round its windscreen, a picnic basket
# strapped on its boot, and two people in it unless it is parked.
# Blender -b --factory-startup -P models/convertible.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.cars import *  # noqa: E402,F403

YELLOW = '#e3cd82'
BRIGHT = '#b8bcb5'
BLACK = '#17191b'
GLASS = '#16232a'
FLOOR = '#4a3428'
SEAT = '#7a4a2f'
HOOD = '#efe6cc'
WICKER, WICKER_LID, CLOTH = '#b08a55', '#9a7443', '#c9584a'
CREAM = '#e9e2cf'
INDICATOR = '#e39a3b'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.18, -1.18, 0.72
RADIUS, TYRE, RIM = 0.33, 0.17, 0.215
TYRES = dict(segments=16, grooves=0, shoulder=0.04)
ARCH = dict(half=0.4, rise=0.37, power=2.2)

# The body: half its width, the heights of its sill, of its widest line and of the doors' tops,
# its two ends as drawn (the nose and the tail bow out further in the middle), and its outline
# from the side.
HALF = 0.8
SILL, WAIST, TOP = 0.2, 0.54, 0.84
NOSE, TAIL = 1.88, -1.93
BOW, STERN = 0.07, 0.04
SHOULDER = 0.07
BODY = [
    (1.8, SILL, 0.06),
    (NOSE, 0.342, 0.08),
    (NOSE, 0.612, 0.1),
    (1.6, 0.762, 0.25),
    (0.7, 0.822, 0.5),
    (0.45, TOP),
    (-0.8, TOP),
    (-1.6, 0.822, 0.4),
    (-1.88, 0.742, 0.1),
    (TAIL, 0.6, 0.08),
    (TAIL, 0.36, 0.08),
    (-1.84, SILL, 0.06),
]
SLICES = {0: [-0.45, 0.0, 0.45], 1: [1.5, 1.72, -1.55, -1.78], 2: [WAIST, 0.7]}
SHAPE = dict(
    plan=ease((TAIL, 0.7), (-1.3, HALF), (1.2, HALF), (NOSE, 0.66)),
    lean=lambda y, z: 0.03 * ((z - WAIST) / (TOP - WAIST)) ** 1.5 if z > WAIST else 0.06 * ((WAIST - z) / (WAIST - SILL)) ** 1.6,
    crown=lambda y: 0.03,
    bow=lambda u, y, z: (1 - u * u) * (BOW * step(1.45, NOSE, y) - STERN * step(1.5, -TAIL, -y)),
    span=(SILL, TOP),
)

# The cockpit, cut down into the body, and the windscreen.
COCKPIT = dict(front=0.3, back=-0.76, half=0.62, floor=0.4)
SCREEN_FOOT, SCREEN_TOP = (0.44, 0.83), (0.2, 1.18)


def round_edges(edge):
    """The whole outline of a side: the shoulders, the nose, the tail and the sill are all rounded alike."""
    return all(abs(v.co.x) > HALF - 1e-4 for v in edge.verts)


def on_body(solid, far=False):
    return rides(solid, HALF, None if far else SLICES, **SHAPE)


def body_cuts(solid, far):
    arches([solid], [(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)], inner=0.47, far=far, **ARCH)
    room = COCKPIT
    pit = [(-room['half'], room['back'], 0.1), (room['half'], room['back'], 0.1), (room['half'], room['front'], 0.08), (-room['half'], room['front'], 0.08)]
    window(solid, pit, ABOVE, (0, 0, 0.95), 0.95 - room['floor'], both=False, colour=FLOOR)
    if far:
        return
    # The doors' seams, up to where the shoulders turn in, and the grille's oval mouth.
    side, origin = side_plane(HALF, 0, 0)
    groove(solid, [(0.5, 0.28), (0.5, TOP - SHOULDER - 0.01)], side, origin)
    groove(solid, [(-0.52, 0.28), (-0.52, TOP - SHOULDER - 0.01)], side, origin)
    mouth = [(math.cos(a) * 0.34, 0.47 + math.sin(a) * 0.085) for a in [2 * math.pi * k / 14 for k in range(14)]]
    window(solid, mouth, FRONT, (0, NOSE, 0), 0.07, both=False, steps=1, colour=BLACK)


def build(m):
    far = m.far
    outline = dict(edge=0.02, corners=[(round_edges, SHOULDER, 4)], pitch=0, steps=4)
    body = panel(BODY, HALF, YELLOW, far, cuts=lambda solid: body_cuts(solid, far), slices=SLICES, **outline, **SHAPE)
    m.add('painted', body)
    m.add('trim', prism([(1.62, 0.25), (1.3, 0.16), (-1.5, 0.16), (-1.72, 0.25), (-1.72, 0.3), (1.62, 0.3)], -0.45, 0.45, '#202325'))

    room = COCKPIT
    if not far:
        # The cockpit: a dashboard in the body's colour, the wheel, two seats, and the hood
        # folded down behind them.
        dash = box((room['half'] * 2 + 0.02, 0.16, 0.16), (0, room['front'] - 0.04, 0.75), YELLOW)
        m.add('painted', soften(dash, 0.035, 2))
        steering_wheel(m, (-0.31, 0.06, 0.8), 0.17, 26, BLACK, BRIGHT, 0.24)
        for x in (-0.31, 0.31):
            seat(m, (x, -0.3, room['floor']), 0.46, SEAT, 0.46, 14, rest=False, fine=False)
        hood = prism(rounded([(-0.74, 0.82), (-0.74, 0.94, 0.06), (-1.04, 0.96, 0.07), (-1.1, 0.84)], 3), -0.7, 0.7, HOOD)
        m.add('trim', soften(hood, 0.035, 2))

        # The people: the one who drives in a cap, and a passenger.
        sitter(m, (-0.31, -0.3, 0.52), '#54707e', SKIN, None, '#c9b48a', hands=(-0.31, 0.02, 0.8), part='people', fine=False)
        sitter(m, (0.31, -0.3, 0.52), '#b5674f', SKIN, '#6b4630', None, reach=0.2, part='people', fine=False)

        # The picnic basket on a rack on the boot, with a cloth under its lid and two straps.
        rails = rounded([(-0.3, -1.25, 0.06), (0.3, -1.25, 0.06), (0.3, -1.7, 0.06), (-0.3, -1.7, 0.06)], 2)
        m.add('trim', pipe([(x, y, 0.85) for x, y in rails], 0.012, BRIGHT, 5, loop=True), 70)
        basket = soften(box((0.52, 0.36, 0.2), (0, -1.47, 0.955), WICKER), 0.03, 1)
        m.add('trim', basket)
        m.add('trim', soften(box((0.56, 0.4, 0.05), (0, -1.47, 1.075), WICKER_LID), 0.02, 1))
        m.add('trim', box((0.535, 0.375, 0.02), (0, -1.47, 1.045), CLOTH))
        for x in (-0.16, 0.16):
            m.add('trim', box((0.035, 0.41, 0.265), (x, -1.47, 0.975), SEAT))

    # The windscreen in its bright frame.
    screen_frame(m, SCREEN_FOOT, SCREEN_TOP, 0.64, 0.04, BRIGHT, GLASS, 0.03)
    if not far:
        screen, screen_origin, _ = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        wipers(m, screen, screen_origin + screen[1] * 0.05 + screen[2] * 0.012, 0.55)
        m.add('trim', pipe([(-0.74, 0.3, 0.84), (-0.78, 0.33, 0.93)], 0.01, BRIGHT, 5), 70)
        m.add('trim', move(lathe([(0, -0.02), (0.05, -0.012), (0.055, 0.012), (0, 0.02)], 8, BRIGHT, axis=1), (-0.78, 0.33, 0.95)))

    # The face: round lamps in the wings, small amber ones under them, a bright ring round the
    # mouth with two bars across it, and a blade of a bumper with two uprights.
    riding_lamp(m, 'lamp.head', (0.52, NOSE - 0.05, 0.64), 0.1, 1, BRIGHT, WARM, 0.035, on_body, sides=10)
    bumper(m, NOSE + BOW - 0.07, 0.1, 0.33, 0.065, 0.74, BRIGHT, 1, 0.1, 0.02)
    bumper(m, TAIL - STERN + 0.07, 0.1, 0.36, 0.065, 0.74, BRIGHT, -1, 0.1, 0.02)
    if not far:
        riding_lamp(m, 'trim', (0.56, NOSE - 0.03, 0.47), 0.04, 1, BRIGHT, INDICATOR, 0.02, on_body, sides=6)
        ring = [(math.cos(a) * 0.35, NOSE + 0.002, 0.47 + math.sin(a) * 0.095) for a in [2 * math.pi * k / 14 for k in range(14)]]
        m.add('trim', on_body(pipe(ring, 0.014, BRIGHT, 5, loop=True)), 70)
        for z in (0.44, 0.5):
            m.add('trim', on_body(box((0.62, 0.012, 0.012), (0, NOSE - 0.03, z), BRIGHT)))
        for y, facing in ((NOSE + BOW + 0.03, 1), (TAIL - STERN - 0.03, -1)):
            m.add('trim', mirrored(soften(box((0.05, 0.05, 0.15), (0.3, y, 0.38), BRIGHT), 0.015, 1)))
        # A bright strip along each side, and the doors' handles.
        strip(m, (HALF + 0.004, 1.55, 0.6), (HALF + 0.004, -1.6, 0.6), (0.014, 0.022), BRIGHT, on_body)
        m.add('trim', on_body(mirrored(box((0.02, 0.11, 0.025), (HALF + 0.004, -0.38, 0.7), BRIGHT))))
        exhaust(m, (-0.36, -1.6, 0.25), (-0.36, TAIL - STERN - 0.05, 0.25), 0.028, BRIGHT)

    # The tail: two small round lamps a side, red over amber.
    back = TAIL + 0.004
    riding_lamp(m, 'lamp.tail', (0.56, back, 0.62), 0.05, -1, BRIGHT, RED, 0.025, on_body, sides=8)
    if not far:
        riding_lamp(m, 'trim', (0.56, back, 0.5), 0.04, -1, BRIGHT, INDICATOR, 0.02, on_body, sides=6)

    stand_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, capped_rim, colour=CREAM, cap=BRIGHT, ring=BRIGHT, slots=False, segments=10)

    plate_holder(m, (0, NOSE + BOW + 0.036, 0.29), 1, BLACK)
    plate_holder(m, (0, TAIL - STERN - 0.012, 0.52), -1, BLACK)
    m.point('lamp.beam', (0, NOSE + BOW + 0.05, 0.64))
    m.point('seat', (-0.31, -0.3, 0.52))


make('traffic', build, __file__, paintable=False)
