# The off-roader: a short, upright, old-fashioned 4x4 on big tyres, with a spare wheel on its
# back door and a rack on its roof. Blender -b --factory-startup -P models/offroader.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403

PAINT = '#ffffff'
CREAM = '#ece3ca'
GLASS = '#16232a'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.22, -1.22, 1.08
RADIUS, TYRE, RIM = 0.59, 0.4, 0.31
TYRES = dict(lugs=12, depth=0.036)
RIMS = dict(style='steel', colour=CREAM, windows=8)

# The body: half its width, the heights of its sill, wing tops, belt and roof, its two ends.
HALF = 0.98
SILL, WING, BELT, ROOF = 0.66, 1.5, 1.6, 2.31
NOSE, TAIL = 1.94, -1.92
SCREEN_FOOT, SCREEN_TOP = (0.62, 1.57), (0.45, ROOF)
BACK_FOOT, BACK_TOP = (TAIL, 1.57), (TAIL + 0.02, ROOF)
CABIN_HALF, CABIN_LEAN = 0.965, 0.06

# The wheel arches: the opening's half width and rise over the axle, and the flare round it.
ARCH = dict(half=0.645, rise=0.78, power=3.0)
FLARE = dict(thick=0.08, inside=0.9, outside=1.235, droop=(0.03, 0.17))


def tub_cuts(solid, far):
    """What is cut into the tub while it is still straight: the arches, the face's recess, the doors and the back door."""
    arches([solid], [(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)], inner=0.52, far=far, **ARCH)
    if far:
        return
    window(solid, [(-0.82, 1.0, 0.05), (0.82, 1.0, 0.05), (0.82, 1.43, 0.05), (-0.82, 1.43, 0.05)], FRONT, (0, NOSE, 0), 0.04, both=False)
    side, origin = side_plane(HALF, 0, 0)
    groove(solid, rounded([(0.44, BELT - 0.02), (0.44, 0.76, 0.05), (-0.46, 0.76, 0.05), (-0.46, BELT - 0.02)], 2, False), side, origin)
    back, back_origin, _ = raked_plane((TAIL, 0), (TAIL, 1), -1)
    groove(solid, rounded([(-0.66, BELT - 0.02), (-0.66, 0.78, 0.05), (0.66, 0.78, 0.05), (0.66, BELT - 0.02)], 2, False), back, back_origin, both=False)


def cabin_solid(far, plain=False):
    def cuts(solid):
        side, origin = side_plane(CABIN_HALF, SCREEN_FOOT[1], 0)
        screen, screen_origin, screen_length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        back, back_origin, _ = raked_plane(BACK_FOOT, BACK_TOP, -1)
        window(solid, [(0.44, 0.1, 0.04), (0.32, 0.64, 0.04), (-0.36, 0.64, 0.04), (-0.36, 0.1, 0.04)], side, origin, far=far)
        window(solid, [(-0.56, 0.1, 0.04), (-0.56, 0.64, 0.04), (-1.72, 0.64, 0.04), (-1.72, 0.1, 0.04)], side, origin, far=far)
        window(
            solid,
            [(-0.8, 0.1, 0.05), (0.8, 0.1, 0.05), (0.76, screen_length - 0.09, 0.05), (-0.76, screen_length - 0.09, 0.05)],
            screen,
            screen_origin,
            both=False,
            far=far,
        )
        window(solid, [(-0.66, 0.14, 0.05), (0.66, 0.14, 0.05), (0.64, 0.63, 0.05), (-0.64, 0.63, 0.05)], back, back_origin, both=False, far=far)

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
    # The tub: the lower body from nose to tail, wing tops at the front and the belt behind them.
    tub = panel(
        [
            (NOSE, 0.8),
            (NOSE, WING),
            (0.68, WING + 0.03),
            (0.6, BELT),
            (TAIL, BELT),
            (TAIL, 0.74),
            (TAIL + 0.08, SILL),
            (NOSE - 0.14, SILL),
        ],
        HALF,
        PAINT,
        far,
        edge=0.025,
        cuts=lambda solid: tub_cuts(solid, far),
        slices={0: [-0.86, -0.74, 0.74, 0.86]},
        axes=(1,),
        plan=ease((0.6, HALF), (NOSE, HALF - 0.05)),
        # The tops of the wings fall away a little to their outer edges.
        crown=lambda u, y: 0.036 * (1 - u**4) * step(0.5, 0.75, y),
    )
    m.add('painted', tub)

    for y in (FRONT_AXLE, REAR_AXLE):
        feet = (0.74, SILL) if y > 0 else (SILL, 0.72)
        m.add('painted', mirrored(flare(y, RADIUS, colour=PAINT, feet=feet, far=far, **ARCH, **FLARE)), 50)

    # The bonnet, standing a little above the wings, narrowing to the nose and crowned.
    m.add(
        'painted',
        panel(
            [(NOSE + 0.015, WING - 0.03), (NOSE + 0.015, 1.565, 0.03), (0.635, 1.615), (0.635, WING - 0.03)],
            0.7,
            PAINT,
            far,
            edge=0.03,
            slices={0: [-0.35, 0.0, 0.35], 1: [1.07, 1.5]},
            pitch=0,
            plan=ease((0.635, 0.7), (NOSE, 0.62)),
            crown=ease((0.635, 0.055), (NOSE, 0.03)),
        ),
    )

    # The cabin and its glass.
    m.add('painted', cabin_solid(far))
    if not far:
        m.add('glass', paint(shrink(cabin_solid(far, plain=True), 0.018), GLASS))

    # The roof, a separate lid with a gutter's overhang.
    m.add(
        'trim',
        panel(
            [(0.53, ROOF - 0.01), (0.53, ROOF + 0.065), (TAIL - 0.05, ROOF + 0.065), (TAIL - 0.05, ROOF - 0.01)],
            0.955,
            CREAM,
            far,
            edge=0.028,
            axes=(0, 1),
            pitch=0.45,
            crown=lambda y: 0.035,
        ),
    )

    # Under the body, and the bumpers.
    m.add('trim', prism([(1.9, 0.68), (1.62, 0.5), (-1.6, 0.5), (-1.86, 0.68), (-1.86, 0.72), (1.9, 0.72)], -0.5, 0.5, '#26292b'))
    bumper(m, NOSE - 0.01, 0.17, 0.735, 0.19, 1.04)
    bumper(m, TAIL + 0.02, 0.15, 0.695, 0.19, 1.04, facing=-1)

    # The face: a pale panel in the recess with the grille and the lamps on it, indicators under
    # it, and the bull bar with its spot lamps.
    if not far:
        face = prism(rounded([(-0.8, 1.02, 0.04), (0.8, 1.02, 0.04), (0.8, 1.41, 0.04), (-0.8, 1.41, 0.04)], 3), -0.06, -0.014, CREAM, FRONT, (0, NOSE, 0))
        m.add('trim', face)
        m.add('trim', box((0.66, 0.02, 0.28), (0, NOSE - 0.02, 1.215), '#1b1d1f'))
        for k in range(4):
            m.add('trim', box((0.66, 0.022, 0.03), (0, NOSE - 0.012, 1.11 + k * 0.07), CREAM))
        m.add('trim', mirrored(box((0.19, 0.03, 0.08), (0.66, NOSE - 0.004, 0.955), DARK)))
        m.add('trim', mirrored(box((0.15, 0.03, 0.06), (0.66, NOSE + 0.002, 0.955), AMBER)))
    round_lamp(m, 'lamp.head', (0.57, NOSE - 0.014, 1.215), 0.14)
    bull_bar(m, NOSE + 0.13, 0.9, 1.45, 0.385, lamps=0.22)

    # The back: lamps, the spare wheel on its carrier, a fuel can.
    square_lamp(m, 'lamp.tail', (0.78, TAIL, 1.2), (0.15, 0.28), -1)
    square_lamp(m, 'lamp.reverse', (0.78, TAIL, 0.96), (0.13, 0.08), -1, lens=WHITE)
    fit_spare(m, (0, TAIL - 0.02 - TYRE / 2, 1.44), RADIUS, TYRE, RIM, TYRES, RIMS)
    if not far:
        m.add('trim', move(lathe([(0, 0.02), (0.1, 0.02), (0.1, -0.2), (0, -0.2)], 8, DARK, axis=1), (0, TAIL, 1.44)))
    jerry_can(m, (0.8, TAIL, 1.58))

    # Mirrors, handles, the snorkel, mud flaps and the exhaust.
    mirror(m, (0.97, 0.47, 1.68), 0.16)
    handle(m, (HALF + 0.012, -0.3, 1.37))
    screen, screen_origin, _ = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
    wipers(m, screen, screen_origin + screen[1] * 0.07, 0.8)
    if not far:
        strip = box((0.03, 0.84, 0.045), (HALF + 0.004, -0.01, 1.1), RUBBER)
        m.add('trim', mirrored(soften(strip, 0.01, 1)))
        # A pale line along the body under the windows.
        m.add('trim', mirrored(box((0.012, 0.52 - TAIL - 0.04, 0.06), (HALF - 0.002, (0.52 + TAIL + 0.04) / 2, 1.5), CREAM)), casts=False)
        for z in (0.98, 1.46):
            m.add('trim', mirrored(box((0.03, 0.08, 0.04), (HALF + 0.004, 0.475, z), DARK)))
            m.add('trim', box((0.08, 0.03, 0.04), (0.695, TAIL - 0.004, z), DARK))
    snorkel(m, [(1.0, 1.02, 1.44), (1.03, 0.7, 1.52), (1.02, 0.6, 1.66), (0.975, 0.45, 2.36), (0.975, 0.45, 2.44)], (0.975, 0.45, 2.5))
    mud_flap(m, (1.06, 0.545, 0.7))
    mud_flap(m, (1.06, TAIL + 0.01, 0.72))
    exhaust(m, (0.6, -1.5, 0.6), (0.6, TAIL - 0.1, 0.6))

    # The rack and what rides on it.
    rack(m, 0.28, -1.8, 0.8, ROOF + 0.17, ROOF + 0.05)
    duffel(m, (-0.14, -1.05, ROOF + 0.185), (1.1, 0.72, 0.36))
    crate(m, (0.3, -0.2, ROOF + 0.185), (0.62, 0.68, 0.3))

    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, RIMS)

    # The plates lie on the bumpers' flat faces; the back one beside the spare wheel, not under it.
    m.point('plate.front', (0, NOSE + 0.161, 0.83))
    m.point('plate.rear', (-0.55, TAIL - 0.131, 0.79), (0, 0, 180))
    m.point('hitch', (0, TAIL - 0.2, 0.62), (0, 0, 180))
    m.point('winch', (0, NOSE + 0.24, 0.72))
    m.point('lamp.beam', (0, NOSE + 0.05, 1.22))
    m.point('seat', (-0.42, 0.0, 1.3))
    m.point('rack', (0, -0.76, ROOF + 0.19))
    m.point('flag', (0.7, -1.74, ROOF + 0.3))
    m.point('teddy', (-0.38, 0.1, ROOF + 0.19))


make('garage', build, __file__)
