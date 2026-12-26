# The farm pickup: a plain flat-sided utility pickup of the sixties in muted green, with round
# lamps in a flat nose, a darker bed behind a short cab, three milk churns by the tailgate and
# a sheepdog sitting up behind the cab.
# Blender -b --factory-startup -P models/farmpickup.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.pickups import *  # noqa: E402,F403

PAINT = '#6b8a5a'
BED = '#566f48'
BUMPER = '#b8bcb5'
CREAM = '#efe6cc'
GLASS = '#16232a'
GRILLE = '#1b1d1f'
FLOOR_COLOUR = '#4a5a40'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.5, -1.5, 0.95
RADIUS, TYRE, RIM = 0.48, 0.27, 0.27
TYRES = dict(lugs=12, depth=0.02)
RIMS = dict(style='steel', colour=CREAM, windows=5)
ARCH = dict(half=0.59, rise=0.64, power=2.3)

# The body: half its width, its heights, and where its parts begin and end.
HALF = 0.975
SILL, WAIST, WING, BELT, ROOF = 0.64, 1.2, 1.27, 1.36, 2.34
NOSE, COWL, CAB_BACK = 2.26, 1.0, -0.42
BED_FRONT, TAIL = -0.46, -2.3
FLOOR, RAIL = 1.17, 1.62
LEAN = flank(SILL, WAIST, BELT, tuck=0.03, tip=0.03)
SIDES = {2: [WAIST]}

SCREEN_FOOT, SCREEN_TOP = (COWL, BELT - 0.02), (COWL - 0.3, ROOF)
BACK_FOOT, BACK_TOP = (CAB_BACK, BELT - 0.02), (CAB_BACK + 0.03, ROOF)
CABIN_HALF = 0.93
CABIN_SLICES = {0: [-0.47, 0.0, 0.47]}
CABIN_SHAPE = dict(lean=line((SCREEN_FOOT[1], 0.0), (ROOF, 0.08)), crown=lambda y: 0.025, span=(SCREEN_FOOT[1], ROOF))


def nose_edges(edge):
    """The edges of the nose that are rounded boldly: its two corners and the leading edge of the wings."""
    return middle(edge).y > NOSE - 0.01 and (upright(edge) or (runs(edge, 0) and middle(edge).z > WING - 0.1))


def clip_cuts(solid, far):
    """The front arches, the flat face let into the nose, and the doors."""
    arches([solid], [(FRONT_AXLE, RADIUS)], inner=0.5, far=far, **ARCH)
    if far:
        return
    window(solid, [(-0.84, 0.82, 0.03), (0.84, 0.82, 0.03), (0.84, 1.2, 0.03), (-0.84, 1.2, 0.03)], FRONT, (0, NOSE, 0), 0.04, both=False, colour=GRILLE)
    side, origin = side_plane(HALF, 0, 0)
    groove(solid, rounded([(COWL - 0.18, BELT - 0.02), (COWL - 0.18, SILL + 0.08, 0.04), (CAB_BACK + 0.1, SILL + 0.08, 0.04), (CAB_BACK + 0.1, BELT - 0.02)], 2, False), side, origin)


def bed_cuts(solid, far):
    """The back arches, the room in the bed, and the tailgate."""
    arches([solid], [(REAR_AXLE, RADIUS)], inner=0.5, far=far, **ARCH)
    bed_pocket(solid, BED_FRONT - 0.06, TAIL + 0.06, HALF - 0.07, FLOOR, FLOOR_COLOUR)
    if far:
        return
    back, origin, _ = raked_plane((TAIL, 0), (TAIL, 1), -1)
    groove(solid, [(-0.8, RAIL + 0.02), (-0.8, 1.08), (0.8, 1.08), (0.8, RAIL + 0.02)], back, origin, both=False)


def cabin_solid(far):
    def cuts(solid):
        side, origin = side_plane(CABIN_HALF, SCREEN_FOOT[1], 0)
        screen, screen_origin, screen_length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        back, back_origin, back_length = raked_plane(BACK_FOOT, BACK_TOP, -1)
        window(solid, [(COWL - 0.2, 0.08, 0.04), (COWL - 0.44, 0.76, 0.05), (CAB_BACK + 0.16, 0.76, 0.05), (CAB_BACK + 0.16, 0.08, 0.04)], side, origin, far=far)
        window(solid, [(-0.8, 0.09, 0.05), (0.8, 0.09, 0.05), (0.79, screen_length - 0.12, 0.06), (-0.79, screen_length - 0.12, 0.06)], screen, screen_origin, both=False, far=far)
        window(solid, [(-0.66, 0.14, 0.05), (0.66, 0.14, 0.05), (0.64, back_length - 0.22, 0.05), (-0.64, back_length - 0.22, 0.05)], back, back_origin, both=False, far=far)

    return panel(
        [SCREEN_FOOT, SCREEN_TOP, BACK_TOP, BACK_FOOT],
        CABIN_HALF,
        PAINT,
        far,
        edge=0.022,
        corners=[(lambda edge: middle(edge).z > SCREEN_FOOT[1] + 0.01, 0.06, 2)],
        cuts=cuts,
        slices=CABIN_SLICES,
        pitch=0,
        **CABIN_SHAPE,
    )


def cabin_glass():
    """The glass behind the cabin's windows: the cabin's own shape, a little smaller, stopping short of the roof."""
    top = ROOF - 0.07
    k = (top - SCREEN_FOOT[1]) / (ROOF - SCREEN_FOOT[1])
    front = SCREEN_FOOT[0] + (SCREEN_TOP[0] - SCREEN_FOOT[0]) * k
    back = BACK_FOOT[0] + (BACK_TOP[0] - BACK_FOOT[0]) * k
    solid = shrink(prism([SCREEN_FOOT, (front, top), (back, top), BACK_FOOT], -CABIN_HALF, CABIN_HALF, GLASS), 0.018)
    return rides(solid, CABIN_HALF, CABIN_SLICES, **CABIN_SHAPE)


def build(m):
    far = m.far
    # The front of the body, from the nose to the back of the cab.
    m.add(
        'painted',
        panel(
            [(NOSE - 0.08, SILL), (NOSE, SILL + 0.16), (NOSE, WING - 0.03), (COWL + 0.14, WING), (COWL - 0.02, BELT), (CAB_BACK, BELT), (CAB_BACK, SILL)],
            HALF,
            PAINT,
            far,
            edge=0.022,
            corners=[(nose_edges, 0.05, 2)],
            cuts=lambda solid: clip_cuts(solid, far),
            slices=SIDES,
            pitch=0,
            lean=LEAN,
        ),
    )
    # The bed, a darker tub of its own with taller sides.
    m.add(
        'painted',
        panel(
            [(BED_FRONT, SILL), (BED_FRONT, RAIL), (TAIL, RAIL), (TAIL, SILL + 0.14), (TAIL + 0.08, SILL)],
            HALF,
            BED,
            far,
            edge=0.022,
            cuts=lambda solid: bed_cuts(solid, far),
            slices=SIDES,
            pitch=0,
            lean=LEAN,
        ),
    )
    for y in (FRONT_AXLE, REAR_AXLE):
        m.add('painted', mirrored(flare(y, RADIUS, colour=PAINT if y > 0 else BED, thick=0.05, inside=0.9, outside=1.1, feet=(SILL, SILL), far=far, **ARCH)), 50)

    # The bonnet, standing a little above the wings, the cabin and its glass.
    m.add(
        'painted',
        panel(
            [(NOSE + 0.01, WING - 0.08), (NOSE + 0.01, WING + 0.03, 0.04), (COWL + 0.12, WING + 0.075), (COWL - 0.04, BELT + 0.02), (COWL - 0.04, WING - 0.08)],
            0.68,
            PAINT,
            far,
            edge=0.03,
            pitch=0,
        ),
    )
    m.add('painted', cabin_solid(far))
    if not far:
        m.add('glass', cabin_glass())

    # Under the body, and a pale bumper at each end.
    chassis(m, 2.1, -2.2, 0.46, 0.7, half=0.48)
    plain_bumper(m, NOSE - 0.03, 0.15, 0.6, 0.19, 1.02, BUMPER)
    plain_bumper(m, TAIL + 0.03, 0.14, 0.6, 0.19, 1.02, BUMPER, facing=-1)

    # The face: round lamps either side of a grille of three level bars, with small lamps below.
    if not far:
        for z in (0.91, 1.01, 1.11):
            m.add('trim', box((0.82, 0.024, 0.036), (0, NOSE - 0.03, z), BUMPER))
        m.add('lamp.amber', mirrored(box((0.12, 0.03, 0.07), (0.62, NOSE - 0.03, 0.9), AMBER)))
        lens = lathe([(0, -0.023), (0.125, -0.023), (0.125, 0.012), (0, 0.04)], 10, WARM, axis=1)
        m.add('lamp.head', mirrored(move(lens, (0.62, NOSE - 0.02, 1.07))), 50)
        ring = lathe([(0.12, -0.03), (0.15, -0.03), (0.15, 0.02), (0.12, 0.02)], 10, CREAM, axis=1)
        m.add('trim', mirrored(move(ring, (0.62, NOSE - 0.02, 1.07))), 50)
    else:
        round_lamp(m, 'lamp.head', (0.62, NOSE - 0.012, 1.07), 0.125)
    plain_lamp(m, 'lamp.tail', (0.87, TAIL - 0.005, 1.2), 0.06, -1)

    # Mirrors, handles, wipers and the exhaust.
    mirror(m, (0.9, COWL - 0.42, 1.55), 0.16, (0.12, 0.2))
    handle(m, (HALF - 0.002, CAB_BACK + 0.26, 1.22), 0.15, BUMPER)
    screen, screen_origin, _ = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
    wipers(m, screen, screen_origin, 0.78)
    exhaust(m, (0.5, -1.8, 0.5), (0.5, TAIL - 0.1, 0.5), 0.035)

    # The churns by the tailgate and the dog behind the cab.
    for x in (-0.5, 0.0, 0.5):
        can = churn((x, TAIL + 0.38, FLOOR), segments=6 if far else 10)
        m.add('trim' if far else 'cargo', can, 50)
    if not far:
        m.add('cargo', sheepdog((0.3, BED_FRONT - 0.42, FLOOR)))

    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, RIMS)

    m.point('plate.front', (0, NOSE + 0.121, 0.695))
    m.point('plate.rear', (0, TAIL - 0.111, 0.695), (0, 0, 180))
    m.point('lamp.beam', (0, NOSE + 0.05, 1.07))
    m.point('seat', (-0.42, 0.2, 1.15))
    m.point('bed.middle', (0, (BED_FRONT + TAIL) / 2, FLOOR))


make('traffic', build, __file__, paintable=False)
