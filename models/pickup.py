# The pickup: a single-cab pickup of the seventies standing high on big tyres, square-nosed,
# with a long bonnet, a short cab, an open load bed and a roll bar that carries a row of lamps.
# Blender -b --factory-startup -P models/pickup.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.pickups import *  # noqa: E402,F403

PAINT = '#ffffff'
CREAM = '#ece3ca'
GLASS = '#16232a'
GRILLE = '#1b1d1f'
LINER = '#5c5148'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.475, -1.475, 1.04
RADIUS, TYRE, RIM = 0.56, 0.4, 0.295
TYRES = dict(lugs=12, depth=0.032)
RIMS = dict(style='steel', colour=CREAM, windows=8)
ARCH = dict(half=0.66, rise=0.735, power=2.8)
FLARE = dict(thick=0.075, inside=0.9, outside=1.2)

# The body: half its width, the heights of its sill, of the crease along its shoulder, of the
# wing tops, the belt and the roof, and where its parts begin and end along it.
HALF = 1.0
SILL, SHOULDER, WING, BELT, ROOF = 0.76, 1.46, 1.58, 1.64, 2.4
NOSE, COWL, CAB_BACK = 2.36, 0.86, -0.56
BED_FRONT, TAIL = -0.6, -2.555
# The bed: the top of its floor and of its sides, and the room inside it.
FLOOR, RAIL = 1.34, 1.7
ROOM = dict(front=-0.65, back=-2.5, half=0.9)
LEAN = flank(SILL, SHOULDER, BELT, tip=0.055)
PLAN = ease((1.3, HALF), (NOSE, HALF - 0.035))
SIDES = {2: [SHOULDER, 1.2, 0.95]}

SCREEN_FOOT, SCREEN_TOP = (COWL, BELT - 0.02), (0.4, ROOF)
BACK_FOOT, BACK_TOP = (CAB_BACK, BELT - 0.02), (CAB_BACK + 0.04, ROOF)
CABIN_HALF, CABIN_LEAN = 0.935, 0.11
CABIN_SLICES = {0: [-0.5, 0.0, 0.5]}
CABIN_SHAPE = dict(lean=line((SCREEN_FOOT[1], 0.0), (ROOF, CABIN_LEAN)), crown=lambda y: 0.03, span=(SCREEN_FOOT[1], ROOF))


def nose_edges(edge):
    """The edges of the nose that are rounded boldly: its two corners and the leading edge of the wings."""
    return middle(edge).y > NOSE - 0.01 and (upright(edge) or (runs(edge, 0) and middle(edge).z > WING - 0.1))


def clip_cuts(solid, far):
    """What is cut into the front of the body while it is straight: the arches, the face's recess and the doors."""
    arches([solid], [(FRONT_AXLE, RADIUS)], inner=0.5, far=far, **ARCH)
    if far:
        return
    window(solid, [(-0.88, 1.01, 0.04), (0.88, 1.01, 0.04), (0.88, 1.47, 0.04), (-0.88, 1.47, 0.04)], FRONT, (0, NOSE, 0), 0.05, both=False, colour=GRILLE)
    side, origin = side_plane(HALF, 0, 0)
    groove(solid, rounded([(0.67, BELT - 0.02), (0.67, SILL + 0.09, 0.05), (-0.45, SILL + 0.09, 0.05), (-0.45, BELT - 0.02)], 2, False), side, origin)


def bed_cuts(solid, far):
    """The back arches, the room in the bed, and the tailgate with a pressed panel in it."""
    arches([solid], [(REAR_AXLE, RADIUS)], inner=0.5, far=far, **ARCH)
    bed_pocket(solid, floor=FLOOR - 0.03, colour=PAINT, **ROOM)
    if far:
        return
    back, origin, _ = raked_plane((TAIL, 0), (TAIL, 1), -1)
    groove(solid, [(-0.78, RAIL + 0.02), (-0.78, 1.27), (0.78, 1.27), (0.78, RAIL + 0.02)], back, origin, both=False)
    window(solid, [(-0.6, 1.36, 0.03), (0.6, 1.36, 0.03), (0.6, 1.61, 0.03), (-0.6, 1.61, 0.03)], back, origin, 0.014, both=False, colour=PAINT)


def on_screen(height):
    """Where the windscreen's line is at a height, and the back of the cab's."""
    k = (height - SCREEN_FOOT[1]) / (ROOF - SCREEN_FOOT[1])
    return SCREEN_FOOT[0] + (SCREEN_TOP[0] - SCREEN_FOOT[0]) * k, BACK_FOOT[0] + (BACK_TOP[0] - BACK_FOOT[0]) * k


def cabin_solid(far):
    def cuts(solid):
        side, origin = side_plane(CABIN_HALF, SCREEN_FOOT[1], 0)
        screen, screen_origin, screen_length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        back, back_origin, back_length = raked_plane(BACK_FOOT, BACK_TOP, -1)
        low, high = 0.08, 0.64
        pillar = 0.13
        window(
            solid,
            [
                (on_screen(SCREEN_FOOT[1] + low)[0] - pillar, low, 0.04),
                (on_screen(SCREEN_FOOT[1] + high)[0] - pillar, high, 0.05),
                (-0.42, high, 0.05),
                (-0.42, low, 0.04),
            ],
            side,
            origin,
            far=far,
        )
        window(
            solid,
            [(-0.81, 0.09, 0.05), (0.81, 0.09, 0.05), (0.8, screen_length - 0.1, 0.06), (-0.8, screen_length - 0.1, 0.06)],
            screen,
            screen_origin,
            both=False,
            far=far,
        )
        window(solid, [(-0.7, 0.14, 0.05), (0.7, 0.14, 0.05), (0.68, back_length - 0.2, 0.05), (-0.68, back_length - 0.2, 0.05)], back, back_origin, both=False, far=far)

    return panel(
        [SCREEN_FOOT, (*SCREEN_TOP, 0.08), (*BACK_TOP, 0.05), BACK_FOOT],
        CABIN_HALF,
        PAINT,
        far,
        edge=0.022,
        corners=[(upright, 0.05, 3), (lambda e: runs(e, 1) and abs(middle(e).x) > CABIN_HALF - 1e-4 and middle(e).z > ROOF - 0.01, 0.07, 3)],
        cuts=cuts,
        slices=CABIN_SLICES,
        pitch=0,
        **CABIN_SHAPE,
    )


def cabin_glass():
    """The glass behind the cabin's windows: the cabin's own shape, a little smaller, plain, and stopping short of the roof."""
    top = ROOF - 0.07
    front, back = on_screen(top)
    solid = shrink(prism([SCREEN_FOOT, (front, top), (back, top), BACK_FOOT], -CABIN_HALF, CABIN_HALF, GLASS), 0.018)
    return rides(solid, CABIN_HALF, CABIN_SLICES, **CABIN_SHAPE)


def build(m):
    far = m.far
    # The front of the body, from the nose to the back of the cab: the wings, and the doors up
    # to the belt.
    clip = panel(
        [(NOSE - 0.1, SILL), (NOSE, 0.86), (NOSE, WING - 0.04), (COWL + 0.16, WING), (COWL - 0.02, BELT), (CAB_BACK, BELT), (CAB_BACK, SILL)],
        HALF,
        PAINT,
        far,
        edge=0.025,
        corners=[(nose_edges, 0.06, 3)],
        cuts=lambda solid: clip_cuts(solid, far),
        slices=SIDES,
        pitch=0,
        plan=PLAN,
        lean=LEAN,
    )
    m.add('painted', clip)

    # The bed, a tub of its own behind the cab.
    bed = panel(
        [(BED_FRONT, SILL), (BED_FRONT, RAIL), (TAIL, RAIL), (TAIL, 0.86), (TAIL + 0.1, SILL)],
        HALF,
        PAINT,
        far,
        edge=0.025,
        corners=[(lambda e: upright(e) and middle(e).y < TAIL + 0.01, 0.05, 3)],
        cuts=lambda solid: bed_cuts(solid, far),
        slices=SIDES,
        pitch=0,
        lean=LEAN,
    )
    m.add('painted', bed)
    bed_liner(m, ROOM['front'] - 0.012, ROOM['back'] + 0.012, ROOM['half'] - 0.03, FLOOR, colour=LINER)
    bed_rails(m, BED_FRONT - 0.01, TAIL + 0.07, 0.88, RAIL, PAINT)

    for y in (FRONT_AXLE, REAR_AXLE):
        m.add('painted', mirrored(flare(y, RADIUS, colour=PAINT, feet=(SILL, SILL), far=far, **ARCH, **FLARE)), 50)

    # The bonnet, standing a little above the wings.
    m.add(
        'painted',
        panel(
            [(NOSE + 0.012, WING - 0.08), (NOSE + 0.012, WING - 0.005, 0.04), (COWL + 0.13, WING + 0.035), (COWL + 0.13, WING - 0.08)],
            0.8,
            PAINT,
            far,
            edge=0.03,
            slices={0: [-0.6, -0.3, 0.0, 0.3, 0.6]},
            pitch=0,
            plan=ease((1.3, 0.8), (NOSE, 0.77)),
            crown=lambda y: 0.03,
        ),
    )

    # The cabin and its glass; the far shape's windows are dark of themselves.
    m.add('painted', cabin_solid(far))
    if not far:
        m.add('glass', cabin_glass())

    # Under the body, and the bumpers.
    chassis(m, 2.2, -2.42, 0.54, 0.8)
    bumper(m, NOSE - 0.03, 0.17, 0.71, 0.2, 1.1, CREAM)
    bumper(m, TAIL + 0.05, 0.13, 0.73, 0.19, 1.1, CREAM, facing=-1)

    # The face: a dark grille with bright bars between two round lamps in pale surrounds, and
    # amber lamps under them.
    if not far:
        for k in range(5):
            m.add('trim', box((0.92, 0.024, 0.032), (0, NOSE - 0.04, 1.09 + k * 0.075), METAL))
        for side in (-1, 1):
            surround = box((0.34, 0.03, 0.34), (side * 0.66, NOSE - 0.038, 1.27), CREAM)
            m.add('trim', soften(surround, 0.04, 2, where=lambda e: runs(e, 1)))
        m.add('trim', mirrored(box((0.26, 0.03, 0.06), (0.66, NOSE - 0.038, 1.055), AMBER)))
        # The panel under the windscreen, and a small amber lamp on each wing.
        m.add('trim', prism([(COWL + 0.115, 1.59), (COWL + 0.115, 1.61), (COWL - 0.01, 1.652), (COWL - 0.01, 1.632)], -0.8, 0.8, '#26292c'))
        m.add('trim', rides(mirrored(box((0.03, 0.13, 0.05), (HALF - 0.004, 2.12, 1.515), AMBER)), HALF, plan=PLAN, lean=LEAN))
    round_lamp(m, 'lamp.head', (0.66, NOSE - 0.02, 1.27), 0.135, bezel=METAL)

    # The back: lamps on the bed's corners either side of the tailgate, and its handle.
    square_lamp(m, 'lamp.tail', (0.885, TAIL, 1.5), (0.11, 0.24), -1)
    square_lamp(m, 'lamp.reverse', (0.885, TAIL, 1.31), (0.11, 0.07), -1, lens=WHITE)
    if not far:
        m.add('trim', box((0.3, 0.03, 0.045), (0, TAIL - 0.012, 1.655), '#c9cdc6'))

    # The roll bar behind the cab and its lamps.
    roll_bar(m, -0.86, 0.88, RAIL + 0.03, ROOF + 0.13, (-1.6, RAIL + 0.03))

    # Mirrors, handles, wipers, steps, mud flaps and the exhaust.
    mirror(m, (0.92, 0.6, 1.8), 0.15, (0.13, 0.26))
    handle(m, (HALF - 0.004, -0.3, 1.52), 0.16, '#c9cdc6')
    screen, screen_origin, _ = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
    wipers(m, screen, screen_origin, 0.8)
    step_bar(m, 0.62, -0.5, 1.08, 0.64, (0.9, SILL + 0.02))
    mud_flap(m, (1.05, -2.2, 0.8), (0.38, 0.4))
    exhaust(m, (0.6, -1.9, 0.6), (0.6, TAIL - 0.1, 0.6))

    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, RIMS)

    # The plates lie on the bumpers' flat faces.
    m.point('plate.front', (0, NOSE + 0.141, 0.81))
    m.point('plate.rear', (0, TAIL - 0.081, 0.825), (0, 0, 180))
    m.point('hitch', (0, TAIL - 0.17, 0.66), (0, 0, 180))
    m.point('winch', (0, NOSE + 0.15, 0.72))
    m.point('lamp.beam', (0, NOSE + 0.05, 1.27))
    m.point('seat', (-0.45, 0.05, 1.42))
    m.point('rack', (0, -0.06, ROOF + 0.03))
    m.point('flag', (0.88, -2.38, RAIL + 0.04))
    m.point('teddy', (-0.35, 0.1, ROOF + 0.025))
    m.point('bed.middle', (0, (ROOM['front'] + ROOM['back']) / 2, FLOOR))


make('garage', build, __file__)
