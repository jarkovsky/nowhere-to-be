# The mountain truck: a small forward-control carrier on portal axles, its cab over the front
# wheels under a pale roof with a beacon on it, and a short drop-side bed behind.
# Blender -b --factory-startup -P models/mountaintruck.py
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
FRONT_AXLE, REAR_AXLE, TRACK = 1.25, -1.25, 0.72
RADIUS, TYRE, RIM = 0.5, 0.36, 0.27
TYRES = dict(lugs=12, depth=0.035)
RIMS = dict(style='steel', colour=CREAM, windows=6, dish=0.08, hub=0.09)

# The cab: half its width, the heights of its sill, belt and roof, its two ends.
CAB_HALF = 0.84
SILL, BELT, ROOF = 0.8, 1.52, 2.4
NOSE, CAB_BACK = 2.08, 0.52
SCREEN_FOOT, SCREEN_TOP = (NOSE, BELT), (NOSE - 0.2, ROOF - 0.02)
CAB_SHAPE = dict(lean=line((BELT, 0.0), (ROOF, 0.07)))
ARCH = dict(half=0.6, rise=0.7, power=3.0)

# The bed: 1.76 wide inside its boards, as the loads it takes are.
BED_FRONT, BED_BACK, BED_FLOOR, BED_HALF, BED_SIDES = 0.38, -2.14, 1.42, 0.93, 0.31


def rectangle(middle, size, radius):
    """The corners of a rectangle on a plane, rounded by `radius`."""
    (a, b), (w, h) = middle, size
    return [(a - w / 2, b - h / 2, radius), (a + w / 2, b - h / 2, radius), (a + w / 2, b + h / 2, radius), (a - w / 2, b + h / 2, radius)]


def cab_solid(far, plain=False):
    def cuts(solid):
        arches([solid], [(FRONT_AXLE, RADIUS)], inner=0.3, far=far, **ARCH)
        flank, origin = side_plane(CAB_HALF, BELT, 0)
        screen, screen_origin, screen_length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        steps = 1 if far else 2
        # The door's window, the small one behind it, the windscreen and the one in the back.
        window(solid, [(1.9, 0.07, 0.05), (1.77, 0.72, 0.08), (0.98, 0.72, 0.04), (0.98, 0.07, 0.04)], flank, origin, steps=steps)
        window(
            solid,
            [(-0.7, 0.07, 0.05), (0.7, 0.07, 0.05), (0.67, screen_length - 0.1, 0.08), (-0.67, screen_length - 0.1, 0.08)],
            screen,
            screen_origin,
            both=False,
            steps=steps,
        )
        if far:
            return
        window(solid, [(0.86, 0.07, 0.04), (0.86, 0.72, 0.04), (0.64, 0.72, 0.05), (0.64, 0.07, 0.04)], flank, origin, steps=steps)
        back, back_origin, _ = raked_plane((CAB_BACK, BELT), (CAB_BACK, ROOF), -1)
        window(solid, rectangle((0, 0.4), (1.0, 0.44), 0.05), back, back_origin, both=False, steps=steps)
        window(solid, rectangle((0, 1.25), (0.62, 0.2), 0.03), FRONT, (0, NOSE, 0), 0.04, both=False, steps=steps, colour='#17191b')
        low, low_origin = side_plane(CAB_HALF, 0, 0)
        groove(solid, [(0.92, ROOF - 0.1), (0.92, 1.27), (1.97, 1.27), (1.97, BELT - 0.03)], low, low_origin)

    def outline(edge):
        """The cab's upright corners and the edges of its roof, but not the edge of the wheel arch."""
        if all(abs(v.co.y - FRONT_AXLE) < ARCH['half'] + 0.01 and v.co.z < RADIUS + ARCH['rise'] + 0.01 for v in edge.verts):
            return False
        return all(abs(v.co.x) > CAB_HALF - 1e-4 and v.co.z > SILL + 0.01 for v in edge.verts)

    if plain:
        # The glass stops short of the roof's rounded edges and above the wheels' pockets.
        top, low = ROOF - 0.1, 1.27
        header = SCREEN_FOOT[0] + (SCREEN_TOP[0] - SCREEN_FOOT[0]) * (top - BELT) / (SCREEN_TOP[1] - BELT)
        profile = [(NOSE, low), SCREEN_FOOT, (header, top), (CAB_BACK, top), (CAB_BACK, low)]
        return panel(profile, CAB_HALF, GLASS, True, **CAB_SHAPE)
    return panel(
        [(NOSE - 0.04, SILL), SCREEN_FOOT, (*SCREEN_TOP, 0.08), (CAB_BACK, ROOF, 0.06), (CAB_BACK, SILL)],
        CAB_HALF,
        PAINT,
        far,
        edge=0,
        corners=[(outline, 0.07, 3), (sharp, 0.02, 2)],
        cuts=cuts,
        pitch=0,
        **CAB_SHAPE,
    )


def build(m):
    far = m.far

    # The frame, the axles on their portals, and what hangs between the rails.
    rails(m, NOSE - 0.1, BED_BACK - 0.12, 0.27, 0.72, 0.92, 0.1, cross=(0.2, -0.6, -2.1))
    for y in (FRONT_AXLE, REAR_AXLE):
        axle(m, y, RADIUS + 0.14, 0.58, tube=0.06, diff=0.16, offset=0.14, portal=0.14)
    if not far:
        m.add('trim', box((0.4, 1.1, 0.4), (0, 0.9, 0.86), CHASSIS))
        m.add('trim', pipe([(0.1, 0.36, 0.74), (0.14, REAR_AXLE + 0.16, RADIUS + 0.14)], 0.035, STEEL, 6), 70)

    # The cab, its glass and the flares round its arches.
    m.add('painted', cab_solid(far))
    m.add('glass', shrink(cab_solid(far, plain=True), 0.018))
    m.add('trim', mirrored(flare(FRONT_AXLE, RADIUS, colour=FLARES, feet=(SILL - 0.02, SILL - 0.02), far=far, thick=0.05, inside=0.76, outside=0.925, **ARCH)), 50)
    m.add('trim', box((1.5, 0.3, 0.12), (0, 0.68, SILL), CHASSIS))

    # The roof, a pale lid with a peak over the screen, and the beacon on it.
    m.add(
        'trim',
        panel(
            [(NOSE - 0.15, ROOF - 0.01), (NOSE - 0.15, ROOF + 0.05), (CAB_BACK - 0.03, ROOF + 0.05), (CAB_BACK - 0.03, ROOF - 0.01)],
            0.79,
            CREAM,
            far,
            edge=0.025,
            axes=(0, 1),
            pitch=0.4,
            crown=lambda y: 0.03,
        ),
    )
    beacon(m, (0, 0.78, ROOF + 0.07))

    # The face: slats across a dark grille, the lamps low at its corners, the bumper under it.
    if not far:
        m.add('painted', join(*[box((0.6, 0.022, 0.03), (0, NOSE - 0.02, 1.19 + k * 0.06), PAINT) for k in range(3)]), SOFT)
        m.add('trim', mirrored(box((0.14, 0.03, 0.06), (0.56, NOSE + 0.002, 1.25), AMBER)))
    round_lamp(m, 'lamp.head', (0.55, NOSE - 0.014, 1.02), 0.12)
    bumper(m, NOSE - 0.03, 0.15, 0.58, 0.2, 0.88, corner=0.06)

    # Mirrors on long arms, handles, wipers, and the air intake that stands behind the cab.
    mirror(m, (0.82, 1.84, 1.92), 0.2, (0.15, 0.32), DARK)
    handle(m, (CAB_HALF + 0.012, 1.06, BELT - 0.12), 0.16)
    screen, screen_origin, _ = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
    wipers(m, screen, screen_origin, 0.7)
    m.add('trim', pipe([(0.68, 0.45, 0.95), (0.68, 0.45, ROOF + 0.14)], 0.045, DARK, 4 if far else 6), 70)
    if not far:
        m.add('trim', move(lathe([(0, 0), (0.085, 0), (0.085, 0.08), (0.04, 0.11), (0, 0.11)], 8, DARK, axis=2), (0.68, 0.45, ROOF + 0.12)), 50)
        m.add('trim', mirrored(box((0.2, 0.22, 0.04), (0.8, 0.6, 0.66), DARK)))

    # The bed on its subframe, the guard behind the cab, and the wings over the back wheels.
    bed(m, 'painted', BED_FRONT, BED_BACK, BED_HALF, BED_FLOOR, BED_SIDES, PAINT, head=0.4, stakes=4)
    m.add('trim', mirrored(box((0.1, BED_FRONT - BED_BACK - 0.1, 0.12), (0.27, (BED_FRONT + BED_BACK) / 2, BED_FLOOR - 0.16), CHASSIS)))
    if not far:
        for y in (0.2, -0.6, -1.25, -2.0):
            m.add('trim', mirrored(box((0.09, 0.1, 0.3), (0.27, y, 1.07), CHASSIS)), SOFT)
            m.add('trim', box((BED_HALF * 2 - 0.1, 0.08, 0.06), (0, y, BED_FLOOR - 0.13), CHASSIS), SOFT)
        hoop = [(-0.78, BED_FRONT - 0.025, BED_FLOOR + BED_SIDES + 0.38), (-0.78, BED_FRONT - 0.025, ROOF - 0.1), (0.78, BED_FRONT - 0.025, ROOF - 0.1), (0.78, BED_FRONT - 0.025, BED_FLOOR + BED_SIDES + 0.38)]
        m.add('trim', pipe(hoop, 0.025, DARK, 6), 70)
        tank(m, (-0.58, -0.1, 0.98), 0.7, 0.17)
        m.add('trim', soften(box((0.3, 0.6, 0.3), (0.6, -0.1, 1.0), DARK), 0.03, 1))
        for y in (-0.3, 0.1):
            m.add('trim', box((0.16, 0.05, 0.04), (0.38, y, 0.89), CHASSIS), SOFT)
    wing(m, 'trim', [(REAR_AXLE + 0.64, 0.98), (REAR_AXLE + 0.42, 1.22, 0.18), (REAR_AXLE - 0.42, 1.22, 0.18), (REAR_AXLE - 0.64, 0.98)], 0.5, 0.92, DARK)
    mud_flap(m, (0.72, REAR_AXLE - 0.645, 0.98), (0.36, 0.4))

    # The bar under the tail with the lamps in it.
    bumper(m, BED_BACK - 0.1, 0.14, 0.7, 0.17, 0.86, facing=-1, corner=0.05)
    tail = BED_BACK - 0.24
    square_lamp(m, 'lamp.tail', (0.7, tail, 0.785), (0.16, 0.11), -1)
    square_lamp(m, 'lamp.reverse', (0.5, tail, 0.785), (0.1, 0.11), -1, lens=WHITE)

    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, RIMS)

    m.point('plate.front', (0, NOSE + 0.121, 0.68))
    m.point('plate.rear', (0, tail - 0.001, 0.785), (0, 0, 180))
    m.point('hitch', (0, tail - 0.06, 0.66), (0, 0, 180))
    m.point('winch', (0, NOSE + 0.13, 0.58))
    m.point('lamp.beam', (0, NOSE + 0.05, 1.02))
    m.point('seat', (-0.4, 1.3, 1.48))
    m.point('rack', (0, 1.3, ROOF + 0.08))
    m.point('flag', (BED_HALF - 0.025, BED_BACK + 0.14, BED_FLOOR + BED_SIDES))
    m.point('teddy', (-0.35, 1.5, ROOF + 0.08))
    m.point('bed.middle', (0, (BED_FRONT + BED_BACK) / 2, BED_FLOOR))


make('garage', build, __file__)
