# The shorty: a small short-wheelbase 4x4 with a flat face, square arches under dark flares, an
# upright screen and a pale lid of a roof, its spare in a cover on the back door.
# Blender -b --factory-startup -P models/shorty.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.fourbyfour import *  # noqa: E402,F403

PAINT = '#ffffff'
CREAM = '#ece3ca'
GLASS = '#16232a'
FLARES = '#2b2f31'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.05, -1.05, 0.76
RADIUS, TYRE, RIM = 0.46, 0.32, 0.25
TYRES = dict(lugs=12, depth=0.03)
RIMS = dict(style='steel', colour=CREAM, windows=6, dish=0.07, hub=0.085)

# The body: half its width, the heights of its sill, wing tops, belt and roof, its two ends.
HALF = 0.79
SILL, WING, BELT, ROOF = 0.5, 1.2, 1.27, 2.0
NOSE, TAIL = 1.8, -1.78
SCREEN_FOOT, SCREEN_TOP = (0.5, 1.25), (0.4, ROOF)
BACK_FOOT, BACK_TOP = (TAIL, 1.25), (TAIL + 0.015, ROOF)
CABIN_HALF, CABIN_LEAN = 0.775, 0.045

# The wheel arches, nearly square, and the flare round each.
ARCH = dict(half=0.54, rise=0.66, power=3.6)
FLARE = dict(thick=0.048, inside=0.7, outside=0.945)


def rectangle(middle, size, radius):
    """The corners of a rectangle on a plane, rounded by `radius`."""
    (a, b), (w, h) = middle, size
    return [(a - w / 2, b - h / 2, radius), (a + w / 2, b - h / 2, radius), (a + w / 2, b + h / 2, radius), (a - w / 2, b + h / 2, radius)]


def tub_cuts(solid, far):
    """What is cut into the tub while it is still straight: the arches, the grille's recess, the doors and the back door."""
    arches([solid], [(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)], inner=0.32, far=far, **ARCH)
    if far:
        return
    window(solid, rectangle((0, 0.98), (0.74, 0.3), 0.03), FRONT, (0, NOSE, 0), 0.05, both=False, colour='#17191b')
    flank, origin = side_plane(HALF, 0, 0)
    groove(solid, rounded([(0.42, BELT - 0.02), (0.42, 0.6, 0.05), (-0.44, 0.6, 0.05), (-0.44, BELT - 0.02)], 2, False), flank, origin)
    back, back_origin, _ = raked_plane((TAIL, 0), (TAIL, 1), -1)
    groove(solid, rounded([(-0.5, BELT - 0.02), (-0.5, 0.62, 0.05), (0.5, 0.62, 0.05), (0.5, BELT - 0.02)], 2, False), back, back_origin, both=False)


def cabin_solid(far, plain=False):
    def cuts(solid):
        flank, origin = side_plane(CABIN_HALF, SCREEN_FOOT[1], 0)
        screen, screen_origin, screen_length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        back, back_origin, _ = raked_plane(BACK_FOOT, BACK_TOP, -1)
        window(solid, [(0.36, 0.09, 0.04), (0.29, 0.6, 0.04), (-0.4, 0.6, 0.04), (-0.4, 0.09, 0.04)], flank, origin, far=far)
        window(solid, [(-0.58, 0.09, 0.04), (-0.58, 0.6, 0.04), (-1.6, 0.6, 0.06), (-1.6, 0.09, 0.04)], flank, origin, far=far)
        window(
            solid,
            [(-0.66, 0.09, 0.04), (0.66, 0.09, 0.04), (0.63, screen_length - 0.08, 0.05), (-0.63, screen_length - 0.08, 0.05)],
            screen,
            screen_origin,
            both=False,
            far=far,
        )
        window(solid, [(-0.54, 0.12, 0.05), (0.54, 0.12, 0.05), (0.52, 0.58, 0.05), (-0.52, 0.58, 0.05)], back, back_origin, both=False, far=far)

    return panel(
        [SCREEN_FOOT, SCREEN_TOP, BACK_TOP, BACK_FOOT],
        CABIN_HALF,
        PAINT,
        far or plain,
        edge=0.02,
        corners=[(upright, 0.05, 3)],
        cuts=None if plain else cuts,
        pitch=0,
        lean=line((SCREEN_FOOT[1], 0.0), (ROOF, CABIN_LEAN)),
    )


def build(m):
    far = m.far
    # The tub: flat wings at the front, the belt behind them.
    tub = panel(
        [(NOSE, 0.62), (NOSE, WING, 0.03), (0.56, WING + 0.02), (0.5, BELT), (TAIL, BELT), (TAIL, 0.58), (TAIL + 0.06, SILL), (NOSE - 0.1, SILL)],
        HALF,
        PAINT,
        far,
        edge=0.022,
        cuts=lambda solid: tub_cuts(solid, far),
        axes=(1,),
        plan=ease((0.5, HALF), (NOSE, HALF - 0.04)),
    )
    m.add('painted', tub)
    for y in (FRONT_AXLE, REAR_AXLE):
        feet = (0.58, SILL - 0.02) if y > 0 else (SILL - 0.02, 0.56)
        m.add('trim', mirrored(flare(y, RADIUS, colour=FLARES, feet=feet, far=far, **ARCH, **FLARE)), 50)

    # The bonnet stands above the wings and narrows to the nose; three louvres are let into it.
    m.add(
        'painted',
        panel(
            [(NOSE + 0.012, WING - 0.03), (NOSE + 0.012, 1.275, 0.035), (0.525, 1.315), (0.525, WING - 0.03)],
            0.57,
            PAINT,
            far,
            edge=0.028,
            axes=(0, 1),
            plan=ease((0.525, 0.57), (NOSE, 0.5)),
            crown=lambda y: 0.022,
        ),
    )
    if not far:
        for k in range(3):
            m.add('trim', box((0.3, 0.035, 0.012), (0, 1.02 + k * 0.085, 1.31 - k * 0.0068), '#17191b'), casts=False)

    # The cabin, its glass and the roof, a pale lid with a gutter's overhang.
    m.add('painted', cabin_solid(far))
    if not far:
        m.add('glass', paint(shrink(cabin_solid(far, plain=True), 0.018), GLASS))
    m.add(
        'trim',
        panel(
            [(0.46, ROOF - 0.01), (0.46, ROOF + 0.055), (TAIL - 0.04, ROOF + 0.055), (TAIL - 0.04, ROOF - 0.01)],
            0.765,
            CREAM,
            far,
            edge=0.026,
            axes=(0, 1),
            pitch=0.4,
            crown=lambda y: 0.03,
        ),
    )

    # Under the body, and the bumpers with a towing eye each side.
    m.add('trim', prism([(1.74, 0.52), (1.5, 0.38), (-1.5, 0.38), (-1.72, 0.52), (-1.72, 0.56), (1.74, 0.56)], -0.3, 0.3, CHASSIS))
    bumper(m, NOSE - 0.01, 0.14, 0.56, 0.16, 0.84, corner=0.06)
    bumper(m, TAIL + 0.02, 0.13, 0.54, 0.16, 0.84, facing=-1, corner=0.06)
    for y in (FRONT_AXLE, REAR_AXLE):
        axle(m, y, RADIUS, 0.6, tube=0.055, diff=0.15, offset=0.16)

    # The face: body-coloured slats across a dark grille between the lamps, indicators under them.
    if not far:
        m.add('painted', join(*[box((0.72, 0.024, 0.036), (0, NOSE - 0.024, 0.885 + k * 0.064), PAINT) for k in range(4)]), SOFT)
        m.add('trim', mirrored(box((0.13, 0.03, 0.055), (0.6, NOSE + 0.002, 0.79), AMBER)))
    round_lamp(m, 'lamp.head', (0.58, NOSE - 0.012, 0.99), 0.12)

    # The back: lamps, and the spare in its cover on the door.
    square_lamp(m, 'lamp.tail', (0.66, TAIL, 0.98), (0.12, 0.24), -1)
    square_lamp(m, 'lamp.reverse', (0.66, TAIL, 0.76), (0.11, 0.07), -1, lens=WHITE)
    r, w = RADIUS + 0.02, TYRE + 0.03
    cover = lathe([(0, 0), (r - 0.06, 0), (r, -0.05), (r, -w + 0.05), (r - 0.05, -w), (0, -w)], 8 if far else 16, CREAM, axis=1)
    if not far:
        join(cover, lathe([(r + 0.004, -0.02), (r + 0.012, -0.03), (r + 0.012, -0.06), (r + 0.004, -0.07)], 16, '#cfc5a8', axis=1))
    m.stand('wheel.spare', cover, (0, TAIL - 0.03, 1.25), 50)
    if not far:
        m.add('trim', move(lathe([(0, 0.02), (0.09, 0.02), (0.09, -0.08), (0, -0.08)], 8, DARK, axis=1), (0, TAIL, 1.25)))

    # Mirrors, handles and hinges, the snorkel, the mud flaps behind the back wheels and the exhaust.
    mirror(m, (0.78, 0.4, 1.36), 0.1, (0.15, 0.2))
    handle(m, (HALF + 0.012, -0.32, 1.1), 0.14)
    screen, screen_origin, _ = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
    wipers(m, screen, screen_origin + screen[1] * 0.06, 0.66)
    if not far:
        for z in (0.78, 1.17):
            m.add('trim', mirrored(box((0.03, 0.07, 0.035), (HALF + 0.004, 0.45, z), DARK)))
            m.add('trim', box((0.07, 0.03, 0.035), (0.53, TAIL - 0.004, z), DARK))
        m.add('trim', mirrored(box((0.2, 0.86, 0.04), (HALF - 0.05, -0.01, SILL - 0.04), FLARES)), SOFT)
    snorkel(m, [(0.8, 0.95, 1.12), (0.83, 0.62, 1.2), (0.82, 0.5, 1.32), (0.79, 0.4, 2.04), (0.79, 0.4, 2.11)], (0.79, 0.4, 2.16), radius=0.038)
    mud_flap(m, (0.82, TAIL + 0.01, 0.56), (0.3, 0.28))
    exhaust(m, (-0.42, -1.3, 0.46), (-0.42, TAIL - 0.08, 0.46), 0.035)

    # The rack and what rides on it.
    rack(m, 0.22, -1.68, 0.64, ROOF + 0.16, ROOF + 0.05, rail=0.09, bars=4)
    duffel(m, (-0.12, -1.12, ROOF + 0.175), (0.9, 0.6, 0.3))
    crate(m, (0.2, -0.3, ROOF + 0.175), (0.56, 0.56, 0.26))

    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, RIMS)

    m.point('plate.front', (0, NOSE + 0.131, 0.64))
    m.point('plate.rear', (0, TAIL - 0.111, 0.62), (0, 0, 180))
    m.point('hitch', (0, TAIL - 0.16, 0.48), (0, 0, 180))
    m.point('winch', (0, NOSE + 0.14, 0.56))
    m.point('lamp.beam', (0, NOSE + 0.05, 0.99))
    m.point('seat', (-0.34, -0.05, 1.0))
    m.point('rack', (0, -0.72, ROOF + 0.18))
    m.point('flag', (0.56, -1.6, ROOF + 0.27))
    m.point('teddy', (-0.35, 0.05, ROOF + 0.18))


make('garage', build, __file__)
