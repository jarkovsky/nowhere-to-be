# The six-wheeler: a bonneted six-wheel-drive lorry with a crew cab, its lamps in the fronts of
# its wings, a bull bar ahead of a wide grille and an open drop-side bed over the two back axles.
# Blender -b --factory-startup -P models/sixwheeler.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.fourbyfour import *  # noqa: E402,F403

PAINT = '#ffffff'
GLASS = '#16232a'
HUB = '#b4b9b3'

# The wheels: one axle ahead, two under the bed.
FRONT_AXLE, MIDDLE_AXLE, REAR_AXLE, TRACK = 2.575, -1.075, -2.575, 1.05
RADIUS, TYRE, RIM = 0.66, 0.46, 0.34
TYRES = dict(lugs=12, depth=0.04)
RIMS = dict(style='steel', colour=HUB, windows=6, dish=0.1, hub=0.12)

# The cab: half its width, the heights of its floor, belt and roof, its two ends.
CAB_HALF = 1.0
FLOOR, BELT, ROOF = 1.15, 1.98, 2.82
CAB_FRONT, CAB_BACK = 1.75, -0.22
SCREEN_FOOT, SCREEN_TOP = (CAB_FRONT, BELT), (1.57, ROOF - 0.02)
CAB_SHAPE = dict(lean=line((BELT, 0.0), (ROOF, 0.08)))

# The bonnet, narrowing from the cab to the nose.
NOSE, BONNET_HALF, NOSE_HALF = 3.42, 0.86, 0.76

# The bed: 2.16 wide inside its boards, as the loads it takes are.
BED_FRONT, BED_BACK, BED_FLOOR, BED_HALF, BED_SIDES = -0.405, -3.565, 1.66, 1.13, 0.5


def rectangle(middle, size, radius):
    """The corners of a rectangle on a plane, rounded by `radius`."""
    (a, b), (w, h) = middle, size
    return [(a - w / 2, b - h / 2, radius), (a + w / 2, b - h / 2, radius), (a + w / 2, b + h / 2, radius), (a - w / 2, b + h / 2, radius)]


def cab_solid(far, plain=False):
    def cuts(solid):
        flank, origin = side_plane(CAB_HALF, BELT, 0)
        screen, screen_origin, screen_length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        steps = 1 if far else 2
        # A window in each of the two doors a side, and the windscreen.
        window(solid, [(1.58, 0.07, 0.04), (1.47, 0.68, 0.07), (0.84, 0.68, 0.04), (0.84, 0.07, 0.04)], flank, origin, steps=steps)
        window(solid, [(0.7, 0.07, 0.04), (0.7, 0.68, 0.04), (-0.04, 0.68, 0.06), (-0.04, 0.07, 0.04)], flank, origin, steps=steps)
        window(
            solid,
            [(-0.86, 0.07, 0.05), (0.86, 0.07, 0.05), (0.83, screen_length - 0.1, 0.07), (-0.83, screen_length - 0.1, 0.07)],
            screen,
            screen_origin,
            both=False,
            steps=steps,
        )
        if not far:
            low, low_origin = side_plane(CAB_HALF, 0, 0)
            groove(solid, [(0.77, ROOF - 0.1), (0.77, FLOOR + 0.07), (1.66, FLOOR + 0.07), (1.66, BELT - 0.03)], low, low_origin)
            groove(solid, [(0.77, FLOOR + 0.07), (-0.12, FLOOR + 0.07), (-0.12, ROOF - 0.1)], low, low_origin)

    def outline(edge):
        """The cab's upright corners and the edges of its roof."""
        return all(abs(v.co.x) > CAB_HALF - 1e-4 and v.co.z > FLOOR + 0.01 for v in edge.verts)

    if plain:
        # The glass stops short of the roof's rounded edges.
        top = ROOF - 0.1
        header = SCREEN_FOOT[0] + (SCREEN_TOP[0] - SCREEN_FOOT[0]) * (top - BELT) / (SCREEN_TOP[1] - BELT)
        profile = [(CAB_FRONT, FLOOR + 0.2), SCREEN_FOOT, (header, top), (CAB_BACK, top), (CAB_BACK, FLOOR + 0.2)]
        return panel(profile, CAB_HALF, GLASS, True, **CAB_SHAPE)
    return panel(
        [(CAB_FRONT, FLOOR), SCREEN_FOOT, (*SCREEN_TOP, 0.06), (CAB_BACK, ROOF, 0.06), (CAB_BACK, FLOOR)],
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

    # The frame and the three axles, the engine and the shafts between them.
    rails(m, NOSE, BED_BACK - 0.02, 0.36, 0.92, 1.18, 0.14, cross=(0.6, -1.8, -3.4))
    for y in (FRONT_AXLE, MIDDLE_AXLE, REAR_AXLE):
        axle(m, y, RADIUS, 0.84, offset=0.2, diff=0.2)
    if not far:
        m.add('trim', box((0.74, 1.5, 0.5), (0, 2.6, 1.14), CHASSIS))
        m.add('trim', box((0.5, 1.0, 0.36), (0, 1.3, 1.02), CHASSIS))
        m.add('trim', pipe([(0.2, 0.8, 0.95), (0.2, MIDDLE_AXLE + 0.2, 0.7), (0.2, REAR_AXLE + 0.2, 0.7)], 0.045, STEEL, 6), 70)

    # The bonnet, with room for the wheels under its sides and a wide grille in its face.
    def bonnet_cuts(solid):
        arches([solid], [(FRONT_AXLE, RADIUS)], 0.8, 0.88, inner=0.42, steps=6, far=far)
        if not far:
            wide = BONNET_HALF / NOSE_HALF
            window(solid, rectangle((0, 1.5), (1.16 * wide, 0.5), 0.04), FRONT, (0, NOSE, 0), 0.05, both=False, colour='#17191b')
            top, top_origin, top_length = raked_plane((NOSE, 1.86), (CAB_FRONT - 0.02, 1.98))
            for x in (-0.5, 0.5):
                groove(solid, [(x * wide, 0.12), (x, top_length)], top, top_origin, both=False)

    def shoulders(edge):
        return all(abs(v.co.x) > BONNET_HALF - 1e-4 and v.co.z > FLOOR + 0.01 and v.co.y > CAB_FRONT for v in edge.verts)

    m.add(
        'painted',
        panel(
            [(NOSE, FLOOR + 0.05), (NOSE, 1.86, 0.07), (CAB_FRONT - 0.02, 1.98), (CAB_FRONT - 0.02, FLOOR + 0.05)],
            BONNET_HALF,
            PAINT,
            far,
            edge=0,
            corners=[(shoulders, 0.08, 3), (sharp, 0.02, 2)],
            cuts=bonnet_cuts,
            pitch=0,
            plan=line((CAB_FRONT - 0.02, BONNET_HALF), (NOSE, NOSE_HALF)),
        ),
    )
    if not far:
        bars = [box((1.14, 0.024, 0.04), (0, NOSE - 0.024, 1.33 + k * 0.085), PAINT) for k in range(5)]
        m.add('painted', join(*bars, box((0.05, 0.024, 0.46), (0, NOSE - 0.02, 1.5), PAINT)), SOFT)

    # The wings: flat tops over the front wheels and a valance ahead of each with the lamp in it;
    # one long guard over both back wheels each side.
    wing(m, 'painted', [(3.37, 1.06), (3.37, 1.5, 0.1), (3.22, 1.62, 0.1), (1.9, 1.62, 0.1), (1.78, 1.22)], 0.7, 1.32, PAINT, lip=0.05)
    round_lamp(m, 'lamp.head', (1.0, 3.39, 1.3), 0.115)
    if not far:
        m.add('trim', mirrored(box((0.16, 0.03, 0.07), (1.0, 3.395, 1.13), AMBER)))
    wing(m, 'trim', [(MIDDLE_AXLE + 0.92, 1.24), (MIDDLE_AXLE + 0.72, 1.53, 0.1), (REAR_AXLE - 0.72, 1.53, 0.1), (REAR_AXLE - 0.92, 1.24)], 0.78, 1.3, DARK)
    mud_flap(m, (1.05, REAR_AXLE - 0.925, 1.26), (0.5, 0.56))

    # The bumper and the bull bar.
    bumper(m, NOSE, 0.22, 0.84, 0.26, 1.2)
    bull_bar(m, NOSE + 0.36, 1.08, 1.94, 0.66, lamps=0)
    if not far:
        m.add('trim', mirrored(box((0.06, 0.16, 0.06), (0.66, NOSE + 0.29, 1.07), STEEL)), SOFT)

    # The cab and its glass, the sill under it, a step under the doors and the tanks behind them.
    m.add('painted', cab_solid(far))
    m.add('glass', shrink(cab_solid(far, plain=True), 0.018))
    m.add('trim', box((1.8, 1.95, 0.1), (0, 0.77, 1.12), CHASSIS))
    if not far:
        m.add('trim', mirrored(box((0.3, 1.5, 0.05), (1.02, 0.92, 0.92), DARK)))
        for y in (0.3, 0.92, 1.54):
            m.add('trim', mirrored(bar((0.9, y, 1.1), (0.96, y, 0.93), 0.05, 0.04, DARK, up=(0, 1, 0))), SOFT)
        for y in (0.92, 0.03):
            handle(m, (CAB_HALF + 0.012, y, BELT - 0.14), 0.18, STEEL)
        tank(m, (-0.84, 0.75, 0.74), 1.1, 0.2)
        m.add('trim', soften(box((0.36, 0.9, 0.34), (0.84, 0.75, 0.72), DARK), 0.03, 1))
    screen, screen_origin, _ = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
    wipers(m, screen, screen_origin, 0.86)
    mirror(m, (0.98, 1.58, 2.4), 0.24, (0.2, 0.42), DARK, shell=('painted', PAINT))
    snorkel(m, [(0.8, 2.3, 1.78), (1.0, 2.0, 1.9), (1.04, 1.76, 2.06), (0.985, 1.6, 2.8), (0.985, 1.6, 2.96)], (0.985, 1.6, 3.02))
    if not far:
        # Marker lamps over the windscreen and a pair of horns on the roof's front corner.
        for x in (-0.3, 0, 0.3):
            m.add('trim', box((0.14, 0.05, 0.05), (x, 1.44, ROOF + 0.02), AMBER))
        for x in (-0.78, -0.64):
            m.add('trim', move(lathe([(0, 0), (0.025, 0), (0.03, 0.3), (0.065, 0.42), (0, 0.42)], 6, STEEL, axis=1), (x, 0.96 + (x + 0.78) * 0.5, ROOF + 0.07)), 50)
            m.add('trim', box((0.03, 0.03, 0.06), (x, 1.1, ROOF + 0.02), DARK))
    # The exhaust stands behind the cab on the left.
    m.add('trim', pipe([(-0.5, -0.31, 1.0), (-0.86, -0.31, 1.0), (-0.86, -0.31, 3.06), (-0.86, -0.4, 3.16)], 0.05, METAL, 4 if far else 6), 70)
    if not far:
        m.add('trim', move(lathe([(0.06, 0), (0.075, 0), (0.075, 0.9), (0.06, 0.9)], 6, DARK, axis=2), (-0.86, -0.31, 1.7)), 70)

    # The bed on its bearers, and the lamps and the bumper under its tail.
    bed(m, 'painted', BED_FRONT, BED_BACK, BED_HALF, BED_FLOOR, BED_SIDES, PAINT, head=0.42, stakes=5)
    m.add('trim', mirrored(box((0.16, BED_FRONT - BED_BACK - 0.2, 0.2), (0.36, (BED_FRONT + BED_BACK) / 2, BED_FLOOR - 0.19), CHASSIS)))
    if not far:
        for k in range(5):
            m.add('trim', box((BED_HALF * 2 - 0.1, 0.1, 0.09), (0, BED_FRONT - 0.2 - k * 0.69, BED_FLOOR - 0.135), CHASSIS), SOFT)
        # Bars over the cab's back window, above the head board.
        m.add('trim', pipe([(-0.9, BED_FRONT - 0.03, BED_FLOOR + BED_SIDES + 0.4), (-0.9, BED_FRONT - 0.03, ROOF - 0.05), (0.9, BED_FRONT - 0.03, ROOF - 0.05), (0.9, BED_FRONT - 0.03, BED_FLOOR + BED_SIDES + 0.4)], 0.03, DARK, 6), 70)
        for y in (BED_FRONT - 0.5, BED_BACK + 0.5):
            m.add('trim', mirrored(box((0.02, 0.14, 0.05), (BED_HALF + 0.004, y, BED_FLOOR - 0.05), AMBER)), casts=False)
    bumper(m, BED_BACK + 0.06, 0.16, 0.9, 0.22, 1.12, facing=-1)
    tail = BED_BACK + 0.06 - 0.16
    square_lamp(m, 'lamp.tail', (0.9, tail, 1.01), (0.2, 0.14), -1)
    square_lamp(m, 'lamp.reverse', (0.64, tail, 1.01), (0.12, 0.14), -1, lens=WHITE)

    fit_wheels(m, [('f', FRONT_AXLE), ('m', MIDDLE_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, RIMS)

    m.point('plate.front', (0, NOSE + 0.221, 0.97))
    m.point('plate.rear', (0, tail - 0.001, 1.01), (0, 0, 180))
    m.point('hitch', (0, tail - 0.08, 0.84), (0, 0, 180))
    m.point('winch', (0, NOSE + 0.24, 0.8))
    m.point('lamp.beam', (0, NOSE + 0.05, 1.3))
    m.point('seat', (-0.45, 1.0, 1.72))
    m.point('rack', (0, 0.82, ROOF + 0.02))
    m.point('flag', (BED_HALF - 0.025, BED_BACK + 0.14, BED_FLOOR + BED_SIDES))
    m.point('teddy', (-0.5, 1.2, ROOF + 0.02))
    m.point('bed.middle', (0, (BED_FRONT + BED_BACK) / 2, BED_FLOOR))


make('garage', build, __file__)
