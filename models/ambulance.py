# The ambulance: a high-roofed panel van of today in sulphur yellow, with two rows of green and
# yellow-green chequers along its lower sides and across its back, a red-orange band round the
# edge of its roof, chevrons on its bonnet and back doors, the blue star of life, and a light bar
# over the windscreen. Blender -b --factory-startup -P models/ambulance.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.emergency import beacon_bar, blocks, chequers_across, clean, pane, slanted  # noqa: E402

SULPHUR, GREEN, LIME, SIGNAL, LIFE, WHITE_PAINT = '#f6d83c', '#25883f', '#d2ea3c', '#e0532c', '#2f62bc', '#f1f0ea'
PLASTIC = '#26292c'
GLASS = '#16232a'
TINTED = '#31454e'
HOUSING = '#39454b'
PALE = '#e4e8e6'
GRILLE = '#17191b'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.74, -1.74, 0.895
RADIUS, TYRE, RIM = 0.4, 0.27, 0.238
TYRES = dict(lugs=13, depth=0.01, land=0.76, bulge=False, shoulder=0.04)
RIMS = dict(style='steel', colour='#c9ccca', windows=6, dish=0.06, hub=0.085, slot=0.46)
ARCH = dict(half=0.5, rise=0.5, power=2.3)

# The body: half its width, the heights of its sill, of the top of its dark foot, of its waist
# and of its roof, its two ends, and its outline from the side.
HALF = 1.03
SILL, CLAD, WAIST, ROOF = 0.4, 0.64, 1.36, 2.66
NOSE, TAIL = 2.76, -2.9
BROW = (NOSE, 0.97)
COWL, SCREEN_TOP = (2.05, 1.3), (1.33, 2.05)
BODY = [
    (2.62, SILL, 0.05),
    (NOSE, 0.52, 0.08),
    (*BROW, 0.1),
    (*COWL, 0.05),
    (*SCREEN_TOP, 0.25),
    (0.66, ROOF - 0.05, 0.5),
    (-1.0, ROOF),
    (TAIL, ROOF - 0.02, 0.07),
    (TAIL, 0.52, 0.05),
    (TAIL + 0.1, SILL + 0.02, 0.04),
]
CORNER = 0.09
# The chequers: the lines between their rows and their columns; and the band round the roof.
ROWS = [CLAD, 1.0, WAIST]
COLUMNS = [2.59 - 0.36 * k for k in range(16)]
BAND = [2.32, 2.44]
# Where the body is sliced to bend, and where anything that rides on it has to bend with it.
SLICES = {0: [-0.7, -0.35, 0.0, 0.35, 0.7], 1: [1.0, 1.3, 1.6, 1.9, 2.2, 2.38, 2.54, 2.66], 2: [1.7, 2.05]}
RIDE_SLICES = {0: SLICES[0], 1: SLICES[1], 2: ROWS + BAND + SLICES[2] + [1.72]}
SHAPE = dict(
    # Narrowing to the nose from the front arches on.
    plan=ease((2.15, HALF), (NOSE + 0.04, HALF - 0.1)),
    # Tucked in a little at the sill, and leaning in from the waist to the roof, the cab more so.
    lean=lambda y, z: (0.05 + 0.03 * step(0.9, 1.9, y)) * (z - WAIST) / (ROOF - WAIST) if z > WAIST else 0.025 * ((WAIST - z) / (WAIST - SILL)) ** 2,
    crown=lambda y: 0.05,
    # The nose, the windscreen and the brow over it are rounded as seen from above.
    bow=lambda u, y, z: (1 - u * u) * 0.09 * step(0.8, 2.3, y),
    span=(SILL, ROOF),
)


def bold(edge):
    """The edges round a side's outline that are rounded boldly: all but those along its foot."""
    return all(abs(v.co.x) > HALF - 1e-4 for v in edge.verts) and min(v.co.z for v in edge.verts) > SILL + 0.06


def on_body(solid, far=False):
    return rides(solid, HALF, None if far else RIDE_SLICES, **SHAPE)


# The windows, as they are drawn on the sides, the windscreen and the back.
DOOR_GLASS = [(1.84, 1.41, 0.03), (1.3, 1.98, 0.05), (0.96, 1.98, 0.05), (0.96, 1.41, 0.04)]
SIDE_GLASS = [(0.5, 1.5, 0.05), (0.5, 2.0, 0.05), (-0.28, 2.0, 0.05), (-0.28, 1.5, 0.05)]


def screen_plane():
    return raked_plane(COWL, SCREEN_TOP, 1)


def tail_plane():
    return raked_plane((TAIL, 0), (TAIL, 1), -1)


def screen_glass():
    _, _, length = screen_plane()
    return [(-0.88, 0.09, 0.06), (0.88, 0.09, 0.06), (0.84, length - 0.07, 0.1), (-0.84, length - 0.07, 0.1)]


BACK_GLASS = [(0.14, 1.76, 0.04), (0.8, 1.76, 0.04), (0.8, 2.08, 0.04), (0.14, 2.08, 0.04)]


def body_cuts(solid, far):
    side, origin = side_plane(HALF, 0, 0)
    clean(solid)
    # The chequers in two rows, green and yellow-green by turns, and the band round the roof.
    chequers(solid, HALF, ROWS, COLUMNS, GREEN)
    chequers(solid, HALF, ROWS, COLUMNS, LIME, start=1)
    # The chequers across the back, six to a row.
    chequers_across(solid, TAIL, [1.0, WAIST, 1.72], [-0.84 + 0.28 * k for k in range(7)], [GREEN, LIME])
    slice_at(solid, 2, BAND)
    paint(solid, SIGNAL, lambda at: BAND[0] < at.z < BAND[1] and (at.y < TAIL + 0.2 or abs(at.x) > HALF - 1e-3))
    # The windows: the windscreen, the cab doors', one each side further back, two in the back doors.
    screen, screen_origin, _ = screen_plane()
    window(solid, screen_glass(), screen, screen_origin, both=False, far=far)
    window(solid, DOOR_GLASS, side, origin, far=far)
    window(solid, SIDE_GLASS, side, origin, far=far)
    tail, tail_origin, _ = tail_plane()
    window(solid, BACK_GLASS, tail, tail_origin, far=far)
    if not far:
        # The face: the grille between the lamps and the intake under it.
        window(solid, [(-0.5, 0.74, 0.03), (0.5, 0.74, 0.03), (0.56, 0.95, 0.03), (-0.56, 0.95, 0.03)], FRONT, (0, NOSE, 0), 0.04, both=False, colour=GRILLE)
        # Chevrons along the front of the bonnet and across the back doors, leaning out from the middle.
        bonnet, bonnet_origin, bonnet_length = raked_plane(BROW, COWL)
        chevrons = []
        for k in range(4):
            stripe = clipped(slanted(0.06 + 0.21 * k, 0.17 + 0.21 * k, 0.1, 0.36, -0.8), (0.04, 0.1), (0.88, 0.36))
            chevrons.extend(([(a * way, b) for a, b in stripe], SIGNAL) for way in (-1, 1))
        blocks(solid, chevrons, bonnet, bonnet_origin, both=False)
        across = []
        for k in range(6):
            stripe = clipped(slanted(-0.06 + 0.2 * k, 0.04 + 0.2 * k, 0.7, 0.96, -1.0), (0.03, 0.7), (0.84, 0.96))
            across.extend(([(a * way, b) for a, b in stripe], SIGNAL) for way in (-1, 1))
        blocks(solid, across, tail, tail_origin, both=False)
        # The seams: the bonnet, the cab doors, the sliding door on the right with the slot of its
        # rail behind it, and the two doors at the back.
        groove(solid, [(0.93, bonnet_length + 0.02), (0.88, 0.06), (-0.88, 0.06), (-0.93, bonnet_length + 0.02)], bonnet, bonnet_origin, both=False)
        groove(solid, [(2.03, 1.33), (1.99, 0.9)], side, origin)
        groove(solid, rounded([(0.86, 0.47), (0.86, 2.09, 0.06), (1.27, 2.09)], 2, False), side, origin)
        groove(solid, rounded([(0.72, 0.47), (0.72, 2.2, 0.06), (-0.5, 2.2, 0.06), (-0.5, 0.47)], 2, False), side, origin, both=False)
        groove(solid, [(-0.56, 1.43), (-2.2, 1.43)], side, origin, width=0.03, both=False)
        groove(solid, [(0, 0.68), (0, 2.56)], tail, tail_origin, both=False)
        groove(solid, rounded([(-0.93, 0.68), (-0.93, 2.56, 0.05), (0.93, 2.56, 0.05), (0.93, 0.68)], 2, False), tail, tail_origin, both=False)
    # Dark plastic along the foot of the body, all the way round.
    paint(solid, PLASTIC, lambda at: at.z < CLAD)
    arches([solid], [(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)], inner=0.52, far=far, **ARCH)


def fittings_on(m, straight):
    """What is made from the body's own skin, so that it follows it round the corners: the glass, the bumpers and the lamps."""
    far = m.far

    def piece(part, colour, proud, *regions, casts=False):
        m.add(part, on_body(patch(straight, regions, proud, colour), far), casts=casts)

    # The front bumper, standing a little proud and reaching round to the arches.
    piece('trim', PLASTIC, 0.02, region([(2.29, 0.3), (3.0, 0.3), (3.0, 0.7), (2.29, 0.7)], -3.0, 3.0, both=False), casts=True)
    # The tail lamps, tall at the corners, with the reversing lamps under them.
    back = [(0.87, 0.6), (1.3, 0.6), (1.3, 1.4), (0.87, 1.4)]
    piece('lamp.tail', RED, 0.008, region([(-2.6, 0.9), (-3.1, 0.9), (-3.1, 1.3), (-2.6, 1.3)], 0.5, 3.0), region(back, -3.2, -2.83, FRONT))
    if far:
        return
    piece('trim', HOUSING, 0.004, region([(-2.6, 0.72), (-3.1, 0.72), (-3.1, 1.33), (-2.6, 1.33)], 0.5, 3.0), region(back, -3.2, -2.815, FRONT))
    piece('lamp.reverse', WHITE, 0.008, region([(-2.6, 0.75), (-3.1, 0.75), (-3.1, 0.87), (-2.6, 0.87)], 0.5, 3.0), region(back, -3.2, -2.83, FRONT))
    # The headlamps, wrapped round the corners of the nose and swept back along the wings.
    piece(
        'trim',
        HOUSING,
        0.004,
        region([(2.3, 0.83), (3.0, 0.74), (3.0, 1.0), (2.5, 1.04)], 0.5, 3.0),
        region([(0.6, 0.76), (1.4, 0.74), (1.4, 1.06), (0.6, 0.97)], 2.2, 3.0, FRONT),
    )
    piece(
        'lamp.head',
        WARM,
        0.009,
        region([(2.56, 0.84), (3.0, 0.8), (3.0, 0.96), (2.6, 0.99)], 0.5, 3.0),
        region([(0.66, 0.81), (1.4, 0.8), (1.4, 1.0), (0.66, 0.93)], 2.2, 3.0, FRONT),
    )
    piece('trim', AMBER, 0.008, region([(2.37, 0.85), (2.53, 0.83), (2.57, 1.005), (2.5, 1.012)], 0.5, 3.0))
    # The glass, a little inside each window.
    screen, screen_origin, _ = screen_plane()
    tail, tail_origin, _ = tail_plane()
    m.add('glass', on_body(pane(straight, screen_glass(), screen, screen_origin, (-0.3, 0.3), False, colour=GLASS)))
    m.add('glass', on_body(pane(straight, DOOR_GLASS, colour=GLASS)))
    m.add('glass', on_body(pane(straight, SIDE_GLASS, colour=TINTED)))
    m.add('glass', on_body(pane(straight, BACK_GLASS, tail, tail_origin, (-0.3, 0.3), colour=TINTED)))


def build(m):
    far = m.far
    # Every corner of the outline is rounded where it is drawn, so only the sides' edges are rounded here.
    outline = dict(edge=0, corners=[(bold, CORNER, 3)], pitch=0, steps=4)
    body = panel(BODY, HALF, SULPHUR, far, cuts=lambda solid: body_cuts(solid, far), slices=SLICES, **outline, **SHAPE)
    m.add('painted', body)
    # Dark lips round the arches.
    for y in () if far else (FRONT_AXLE, REAR_AXLE):
        ring = flare(y, RADIUS, ARCH['half'], ARCH['rise'], 0.04, 0.94, HALF + 0.014, PLASTIC, ARCH['power'], feet=(SILL, SILL), edge=0)
        m.add('trim', mirrored(ring), 50)
    m.add('trim', prism([(2.6, 0.44), (2.3, 0.3), (-2.5, 0.3), (-2.84, 0.44), (-2.84, 0.48), (2.6, 0.48)], -0.55, 0.55, '#202325'))

    straight = panel(BODY, HALF, SULPHUR, far, cuts=clean, **outline)
    fittings_on(m, straight)
    straight.free()

    side, origin = side_plane(HALF, 0, 0)
    if not far:
        # The grille's bars, the small lamps under the headlamps and the panel under the windscreen.
        for z in (0.79, 0.845, 0.9):
            m.add('trim', on_body(box((1.0, 0.03, 0.022), (0, NOSE - 0.022, z), '#646a6c')))
        m.add('trim', on_body(mirrored(box((0.16, 0.03, 0.05), (0.76, NOSE + 0.012, 0.6), '#e4e7e0'))))
        m.add('trim', on_body(box((1.1, 0.03, 0.1), (0, NOSE + 0.008, 0.45), GRILLE)))
        m.add('trim', on_body(box((1.86, 0.1, 0.03), (0, COWL[0] + 0.03, COWL[1] - 0.004), PLASTIC)))
        screen, screen_origin, _ = screen_plane()
        wipers(m, screen, screen_origin + screen[1] * 0.07, 0.86, shaped=on_body)
        # The star of life on each side and high on the left back door, with its white staff.
        star_at = (-2.0, 1.9)
        m.add('painted', on_body(mirrored(badge(star(6, 0.3, 0.09, math.pi / 2), side, origin, star_at, 0.004, LIFE, 0.01))), casts=False)
        m.add('painted', on_body(mirrored(badge([(-0.02, -0.21), (0.02, -0.21), (0.02, 0.21), (-0.02, 0.21)], side, origin, star_at, 0.007, WHITE_PAINT, 0.01))), casts=False)
        tail, tail_origin, _ = tail_plane()
        m.add('painted', badge(star(6, 0.11, 0.033, math.pi / 2), tail, tail_origin, (-0.47, 2.22), 0.004, LIFE, 0.01), casts=False)
        # The handle of the back doors, the step's tread and the lamps' dark feet at the back corners.
        m.add('trim', box((0.05, 0.03, 0.22), (-0.07, TAIL - 0.012, 1.42), PLASTIC))
        m.add('trim', box((1.3, 0.085, 0.012), (0, TAIL - 0.052, 0.654), '#3d4247'))
        m.add('trim', mirrored(box((0.3, 0.05, 0.13), (0.78, TAIL - 0.005, 2.515), PLASTIC)))

    # Blue lamps in the grille and high at the back corners, in the light bar's two banks.
    for way, front, rear in () if far else ((-1, 'lamp.blue.a', 'lamp.blue.b'), (1, 'lamp.blue.b', 'lamp.blue.a')):
        m.add(front, on_body(box((0.13, 0.03, 0.045), (way * 0.36, NOSE - 0.012, 0.845), BLUE)))
        m.add(rear, box((0.25, 0.04, 0.09), (way * 0.78, TAIL - 0.035, 2.515), BLUE))

    # Mirrors on arms, handles, mud flaps, and on the roof the light bar, a cooling box and an aerial.
    mirror(m, (HALF - 0.05, 1.83, 1.52), 0.17, (0.15, 0.36), PLASTIC)
    handle(m, (HALF - 0.004, 1.0, 1.24), 0.17, PLASTIC)
    handle(m, (HALF - 0.004, 0.58, 1.24), 0.17, PLASTIC, both=False)
    mud_flap(m, (TRACK, FRONT_AXLE - 0.53, 0.46), (0.27, 0.26))
    mud_flap(m, (TRACK, REAR_AXLE - 0.53, 0.46), (0.27, 0.26))
    beacon_bar(m, (0, 0.42, ROOF + 0.02), 0.86, depth=0.3, height=0.11, middle=PALE, feet=0.7, drop=0.04)
    cooler = box((0.92, 0.84, 0.2), (0, -1.5, ROOF + 0.12), '#e8e6dc')
    m.add('trim', cooler if far else soften(cooler, 0.04, 1))
    aerial(m, (-0.5, -0.5, ROOF + 0.03), 0.5)

    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, RIMS)

    # The step across the back, and flat holders for the number plates.
    bumper(m, TAIL + 0.02, 0.12, 0.45, 0.2, 0.99, PLASTIC, facing=-1, corner=0.06)
    m.add('trim', box((0.56, 0.03, 0.15), (0, NOSE + 0.104, 0.62), PLASTIC))
    m.add('trim', box((0.56, 0.02, 0.15), (0, TAIL - 0.106, 0.55), '#33373a'))
    m.point('plate.front', (0, NOSE + 0.12, 0.62))
    m.point('plate.rear', (0, TAIL - 0.117, 0.55), (0, 0, 180))
    m.point('hitch', (0, TAIL - 0.12, 0.42), (0, 0, 180))
    m.point('winch', (0, NOSE + 0.1, 0.4))
    m.point('lamp.beam', (0, NOSE, 0.9))
    m.point('seat', (-0.48, 1.05, 1.2))
    m.point('rack', (0, -1.0, ROOF + 0.05))
    m.point('flag', (0.8, -2.6, ROOF))
    m.point('teddy', (-0.45, -0.2, ROOF + 0.04))


make('garage', build, __file__, paintable=False)
