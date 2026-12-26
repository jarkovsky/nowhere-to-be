# The army car: a wide, low four-wheel-drive in olive drab, flat-sided over square arches, with a
# broad sloping bonnet, a screen in two panes, a short hard cab and a canvas tilt over the back.
# It keeps its own colour. Blender -b --factory-startup -P models/armycar.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.fourbyfour import *  # noqa: E402,F403

DRAB = '#5d6a45'
SHADOW = '#2f3529'
CANVAS = '#7d7652'
WEBBING = '#6c6646'
GLASS = '#16232a'
HUB = '#727d58'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.6, -1.6, 1.0
RADIUS, TYRE, RIM = 0.56, 0.36, 0.3
TYRES = dict(lugs=12, depth=0.04)
RIMS = dict(style='steel', colour=HUB, windows=6, dish=0.08, hub=0.1)

# The body: half its width, the heights of its sill, the hull's top, the belt and the roof, its
# two ends and the back of the cab.
HALF = 1.15
SILL, HULL, BELT, ROOF = 0.62, 1.36, 1.7, 2.22
NOSE, TAIL, CAB_BACK = 2.36, -2.34, -0.95
SCREEN_FOOT, SCREEN_TOP = (0.8, BELT), (0.63, ROOF)
CABIN_HALF, CABIN_LEAN = 1.08, 0.06

# The wheel arches, nearly square, and the flare round each.
ARCH = dict(half=0.63, rise=0.76, power=4.5)
FLARE = dict(thick=0.05, inside=1.08, outside=1.2)


def rectangle(middle, size, radius):
    """The corners of a rectangle on a plane, rounded by `radius`."""
    (a, b), (w, h) = middle, size
    return [(a - w / 2, b - h / 2, radius), (a + w / 2, b - h / 2, radius), (a + w / 2, b + h / 2, radius), (a - w / 2, b + h / 2, radius)]


def hull_cuts(solid, far):
    """What is cut into the hull while it is still straight: the arches, the grille's recess, the doors and the tailboard."""
    arches([solid], [(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)], inner=0.5, far=far, **ARCH)
    if far:
        return
    window(solid, rectangle((0, 1.06), (1.3, 0.3), 0.03), FRONT, (0, NOSE, 0), 0.05, both=False, colour='#17191b')
    flank, origin = side_plane(HALF, 0, 0)
    groove(solid, rounded([(0.72, HULL - 0.02), (0.72, 0.76, 0.05), (-0.27, 0.76, 0.05), (-0.27, HULL - 0.02)], 2, False), flank, origin)
    back, back_origin, _ = raked_plane((TAIL, 0), (TAIL, 1), -1)
    groove(solid, rounded([(-0.86, HULL - 0.02), (-0.86, 0.82, 0.05), (0.86, 0.82, 0.05), (0.86, HULL - 0.02)], 2, False), back, back_origin, both=False)


def cabin_solid(far, plain=False):
    def cuts(solid):
        flank, origin = side_plane(CABIN_HALF, BELT, 0)
        screen, screen_origin, screen_length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        window(solid, [(0.67, 0.07, 0.04), (0.58, 0.42, 0.05), (-0.2, 0.42, 0.04), (-0.2, 0.07, 0.04)], flank, origin, far=far)
        window(solid, [(-0.34, 0.07, 0.04), (-0.34, 0.42, 0.04), (-0.82, 0.42, 0.05), (-0.82, 0.07, 0.04)], flank, origin, far=far)
        # The screen is two flat panes with a post between them.
        for sign in (-1, 1):
            pane = [(sign * 0.045, 0.07, 0.03), (sign * 0.97, 0.07, 0.04), (sign * 0.94, screen_length - 0.07, 0.04), (sign * 0.045, screen_length - 0.07, 0.03)]
            window(solid, pane[::sign], screen, screen_origin, both=False, far=far)
        low, low_origin = side_plane(CABIN_HALF, 0, 0)
        for y in () if far else (0.72, -0.27):
            groove(solid, [(y, HULL + 0.01), (y, ROOF - 0.1)], low, low_origin)

    return panel(
        [(SCREEN_FOOT[0], HULL - 0.03), SCREEN_FOOT, SCREEN_TOP, (CAB_BACK, ROOF), (CAB_BACK, HULL - 0.03)],
        CABIN_HALF,
        DRAB,
        far or plain,
        edge=0.022,
        corners=[(upright, 0.05, 3)],
        cuts=None if plain else cuts,
        pitch=0,
        lean=line((BELT, 0.0), (ROOF, CABIN_LEAN)),
    )


def build(m):
    far = m.far
    # The hull: one flat-topped tub from nose to tail.
    hull = panel(
        [(NOSE, 0.76), (NOSE, HULL), (TAIL, HULL), (TAIL, 0.72), (TAIL + 0.08, SILL), (NOSE - 0.14, SILL)],
        HALF,
        DRAB,
        far,
        edge=0.025,
        cuts=lambda solid: hull_cuts(solid, far),
        axes=(1,),
        plan=ease((0.8, HALF), (NOSE, HALF - 0.05)),
    )
    m.add('painted', hull)
    for y in (FRONT_AXLE, REAR_AXLE):
        m.add('trim', mirrored(flare(y, RADIUS, colour=SHADOW, feet=(SILL - 0.02, SILL - 0.02), far=far, **ARCH, **FLARE)), 50)

    # The bonnet lies on the hull, nearly its whole width, and slopes down to the nose.
    def bonnet_cuts(solid):
        if not far:
            top, top_origin, top_length = raked_plane((NOSE, 1.5), (SCREEN_FOOT[0] - 0.02, 1.68))
            groove(solid, [(0, 0.08), (0, top_length)], top, top_origin, both=False)
            for x in (-0.55, 0.55):
                for k in range(3):
                    window(solid, rectangle((x, 0.5 + k * 0.1), (0.5, 0.04), 0.0), top, top_origin, 0.02, both=False, steps=1, colour='#17191b')

    m.add(
        'painted',
        panel(
            [(NOSE + 0.012, HULL - 0.03), (NOSE + 0.012, 1.5, 0.04), (SCREEN_FOOT[0] - 0.02, 1.68), (SCREEN_FOOT[0] - 0.02, HULL - 0.03)],
            1.1,
            DRAB,
            far,
            edge=0.03,
            cuts=bonnet_cuts,
            pitch=0,
            plan=ease((SCREEN_FOOT[0], 1.1), (NOSE, 1.05)),
        ),
    )

    # The cab and its glass.
    m.add('painted', cabin_solid(far))
    if not far:
        m.add('glass', paint(shrink(cabin_solid(far, plain=True), 0.018), GLASS))

    # The canvas over the back on its hoops, strapped down each side.
    tilt(m, 'trim', CAB_BACK - 0.02, TAIL + 0.05, 1.09, HULL - 0.02, 2.14, CANVAS, bows=4)
    if not far:
        span = (TAIL + 0.05) - (CAB_BACK - 0.02)
        for k in range(4):
            y = CAB_BACK - 0.02 + span * k / 3 + (0.04 if k == 0 else -0.04 if k == 3 else 0)
            m.add('trim', mirrored(box((0.014, 0.05, 0.42), (1.092, y, HULL + 0.2), WEBBING)), casts=False)
        m.add('trim', box((0.05, 0.014, 0.62), (0, TAIL + 0.045, HULL + 0.34), WEBBING), casts=False)

    # Under the body, the sills between the arches and the bumpers with their shackles.
    m.add('trim', prism([(2.3, 0.66), (2.0, 0.46), (-2.0, 0.46), (-2.28, 0.66), (-2.28, 0.7), (2.3, 0.7)], -0.49, 0.49, CHASSIS))
    for y in (FRONT_AXLE, REAR_AXLE):
        axle(m, y, RADIUS, 0.8, tube=0.06, diff=0.17, offset=0.2)
    m.add('trim', mirrored(box((0.1, FRONT_AXLE - REAR_AXLE - 1.5, 0.1), (HALF + 0.01, 0, SILL - 0.02), SHADOW)))
    bumper(m, NOSE - 0.02, 0.14, 0.64, 0.22, 1.2, SHADOW, corner=0.05)
    bumper(m, TAIL + 0.02, 0.14, 0.64, 0.22, 1.2, SHADOW, facing=-1, corner=0.05)
    if not far:
        m.add('trim', mirrored(box((0.05, 0.05, 0.12), (0.7, NOSE + 0.125, 0.75), STEEL)), SOFT)

    # The face: louvres across the grille, a lamp each side of it and a marker over each lamp.
    if not far:
        m.add('painted', join(*[box((1.28, 0.024, 0.036), (0, NOSE - 0.024, 0.965 + k * 0.064), DRAB) for k in range(4)]), SOFT)
        m.add('trim', mirrored(box((0.1, 0.03, 0.05), (0.88, NOSE + 0.002, 1.27), AMBER)))
    round_lamp(m, 'lamp.head', (0.88, NOSE - 0.012, 1.07), 0.11, bezel=SHADOW)

    # The back: lamps, and the aerial on the cab's corner.
    square_lamp(m, 'lamp.tail', (1.0, TAIL, 1.14), (0.11, 0.16), -1, housing=SHADOW)
    square_lamp(m, 'lamp.reverse', (1.0, TAIL, 0.94), (0.1, 0.07), -1, housing=SHADOW, lens=WHITE)
    aerial(m, (0.96, CAB_BACK + 0.1, ROOF - 0.02), 1.7, 6)

    # Mirrors, handles, wipers.
    mirror(m, (1.08, 0.72, 1.88), 0.05, (0.1, 0.17), SHADOW)
    handle(m, (HALF + 0.012, -0.13, 1.2), 0.15, SHADOW)
    screen, screen_origin, _ = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
    wipers(m, screen, screen_origin, 0.9)

    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, RIMS)

    m.point('plate.front', (0, NOSE + 0.121, 0.75))
    m.point('plate.rear', (0, TAIL - 0.121, 0.75), (0, 0, 180))
    m.point('hitch', (0, TAIL - 0.14, 0.6), (0, 0, 180))
    m.point('lamp.beam', (0, NOSE + 0.05, 1.07))
    m.point('seat', (-0.5, 0.1, 1.45))


make('traffic', build, __file__, paintable=False)
