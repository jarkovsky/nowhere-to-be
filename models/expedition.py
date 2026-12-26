# The expedition truck: an old bonneted four-wheel-drive lorry on portal axles and huge tyres,
# a short sloping bonnet between flat wings, a narrow upright cab, and a cream living box behind
# it with its spare wheel and ladder on the back. Blender -b --factory-startup -P models/expedition.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.fourbyfour import *  # noqa: E402,F403

PAINT = '#ffffff'
CREAM = '#eee4c8'
HULL = '#d9ccaa'
EDGING = '#b9ad8c'
GLASS = '#16232a'
HUB = '#c8c0a4'
CANVAS = '#8a6446'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.575, -1.575, 1.03
RADIUS, TYRE, RIM = 0.72, 0.5, 0.37
TYRES = dict(lugs=13, depth=0.045)
RIMS = dict(style='steel', colour=HUB, windows=6, dish=0.11, hub=0.13)

# The cab: half its width, the heights of its floor, belt and roof, its two ends.
CAB_HALF = 0.92
FLOOR, BELT, ROOF = 1.3, 2.16, 2.96
CAB_FRONT, CAB_BACK = 0.99, -0.66
SCREEN_FOOT, SCREEN_TOP = (CAB_FRONT, BELT), (0.85, ROOF - 0.02)
CAB_SHAPE = dict(lean=line((BELT, 0.0), (ROOF, 0.07)))

# The bonnet, narrowing from the cab to the nose.
NOSE, BONNET_HALF, NOSE_HALF = 2.3, 0.84, 0.7

# The living box.
BOX_FRONT, BOX_BACK, BOX_FLOOR, BOX_TOP, BOX_HALF = -0.745, -3.62, 1.68, 3.52, 1.08


def rectangle(middle, size, radius):
    """The corners of a rectangle on a plane, rounded by `radius`."""
    (a, b), (w, h) = middle, size
    return [(a - w / 2, b - h / 2, radius), (a + w / 2, b - h / 2, radius), (a + w / 2, b + h / 2, radius), (a - w / 2, b + h / 2, radius)]


def cab_solid(far, plain=False):
    def cuts(solid):
        flank, origin = side_plane(CAB_HALF, BELT, 0)
        screen, screen_origin, screen_length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        # The door's window, the small one behind it and the windscreen.
        steps = 1 if far else 2
        window(solid, [(0.8, 0.07, 0.04), (0.71, 0.66, 0.06), (0.1, 0.66, 0.04), (0.1, 0.07, 0.04)], flank, origin, steps=steps)
        if not far:
            window(solid, [(-0.02, 0.07, 0.04), (-0.02, 0.66, 0.04), (-0.5, 0.66, 0.05), (-0.5, 0.07, 0.04)], flank, origin, steps=steps)
        window(
            solid,
            [(-0.79, 0.07, 0.05), (0.79, 0.07, 0.05), (0.77, screen_length - 0.1, 0.07), (-0.77, screen_length - 0.1, 0.07)],
            screen,
            screen_origin,
            both=False,
            steps=steps,
        )
        if not far:
            low, low_origin = side_plane(CAB_HALF, 0, 0)
            groove(solid, [(0.04, ROOF - 0.1), (0.04, FLOOR + 0.07), (0.89, FLOOR + 0.07), (0.89, BELT - 0.03)], low, low_origin)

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
        [(CAB_FRONT, FLOOR), SCREEN_FOOT, (*SCREEN_TOP, 0.05), (CAB_BACK, ROOF, 0.05), (CAB_BACK, FLOOR)],
        CAB_HALF,
        PAINT,
        far,
        edge=0,
        corners=[(outline, 0.07, 3), (sharp, 0.02, 2)],
        cuts=cuts,
        pitch=0,
        **CAB_SHAPE,
    )


def box_solid(m):
    far = m.far

    def cuts(solid):
        # Two windows on the left, one on the right ahead of the door, each in a darker frame.
        for sign, places in ((-1, (-1.5, -2.8)), (1, (-1.5,))):
            for y in places:
                if not far:
                    window(solid, rectangle((y, 2.76), (0.86, 0.6), 0.07), side(sign), (sign * BOX_HALF, 0, 0), 0.008, both=False, steps=3, colour=EDGING)
                window(solid, rectangle((y, 2.76), (0.72, 0.46), 0.05), side(sign), (sign * BOX_HALF, 0, 0), 0.03, both=False, steps=1 if far else 2)
        let_in(m, 'trim', solid, rectangle((-2.98, 2.5), (0.72, 1.46), 0.05), side(1), (BOX_HALF, 0, 0), HULL)

    def outline(edge):
        return all(abs(v.co.x) > BOX_HALF - 1e-4 for v in edge.verts)

    return panel(
        [(BOX_FRONT, BOX_FLOOR, 0.1), (BOX_FRONT, BOX_TOP, 0.12), (BOX_BACK, BOX_TOP, 0.12), (BOX_BACK, BOX_FLOOR, 0.1)],
        BOX_HALF,
        CREAM,
        far,
        edge=0,
        corners=[(outline, 0.07, 2)],
        cuts=cuts,
        pitch=0,
        steps=3,
    )


def build(m):
    far = m.far

    # The frame, the axles on their portals, and what hangs between the rails.
    rails(m, NOSE, BOX_BACK + 0.02, 0.36, 0.99, 1.25, 0.14, cross=(-0.9, -2.4, -3.4))
    for y in (FRONT_AXLE, REAR_AXLE):
        axle(m, y, RADIUS + 0.2, 0.8, offset=0.25, portal=0.2)
    if not far:
        m.add('trim', box((0.74, 1.3, 0.5), (0, 1.62, 1.14), CHASSIS))
        m.add('trim', box((0.5, 1.0, 0.4), (0, 0.4, 1.1), CHASSIS))
        m.add('trim', pipe([(0.25, 1.0, 0.95), (0.25, FRONT_AXLE - 0.15, 0.92)], 0.045, STEEL, 6), 70)
        m.add('trim', pipe([(0.25, -0.1, 1.0), (0.25, REAR_AXLE + 0.2, 0.92)], 0.045, STEEL, 6), 70)
    bumper(m, NOSE, 0.2, 0.9, 0.28, 0.98)
    bumper(m, BOX_BACK + 0.02, 0.18, 0.78, 0.32, 1.0, facing=-1)

    # The bonnet: rounded along its shoulders, crowned, with the grille and the lamps in its face.
    def bonnet_cuts(solid):
        # Room for the front wheels at full lock.
        arches([solid], [(FRONT_AXLE, RADIUS)], 0.8, 0.9, inner=0.4, steps=6, far=far)
        if not far:
            wide = BONNET_HALF / NOSE_HALF
            window(solid, rectangle((0, 1.63), (0.5 * wide, 0.38), 0.03), FRONT, (0, NOSE, 0), 0.05, both=False, colour='#17191b')
            top, top_origin, top_length = raked_plane((NOSE, 1.9), (0.97, 2.09))
            groove(solid, [(0, 0.1), (0, top_length)], top, top_origin, both=False)

    def shoulders(edge):
        return all(abs(v.co.x) > BONNET_HALF - 1e-4 and v.co.z > FLOOR + 0.01 and v.co.y > 1.0 for v in edge.verts)

    m.add(
        'painted',
        panel(
            [(NOSE, FLOOR), (NOSE, 1.9, 0.07), (0.97, 2.09), (0.97, FLOOR)],
            BONNET_HALF,
            PAINT,
            far,
            edge=0,
            corners=[(shoulders, 0.09, 3), (sharp, 0.02, 2)],
            cuts=bonnet_cuts,
            pitch=0,
            plan=line((0.97, BONNET_HALF), (NOSE, NOSE_HALF)),
        ),
    )
    if not far:
        m.add('trim', join(*[box((0.48, 0.02, 0.026), (0, NOSE - 0.022, 1.49 + k * 0.07), METAL) for k in range(5)]), SOFT)
    round_lamp(m, 'lamp.head', (0.475, NOSE - 0.014, 1.6), 0.14)

    # The front wings in paint, flat on top, and the dark ones under the box.
    wing(m, 'painted', [(2.4, 1.44), (2.27, 1.675, 0.08), (0.95, 1.675, 0.1), (0.7, 1.27)], 0.6, 1.3, PAINT, lip=0.05)
    wing(m, 'trim', [(REAR_AXLE + 0.98, 1.22), (REAR_AXLE + 0.72, 1.65, 0.1), (REAR_AXLE - 0.72, 1.65, 0.1), (REAR_AXLE - 0.98, 1.22)], 0.76, 1.3, DARK)
    mud_flap(m, (1.03, REAR_AXLE - 0.985, 1.24), (0.5, 0.6))

    # The cab and its glass, the sill under it and a step under each door.
    m.add('painted', cab_solid(far))
    m.add('glass', shrink(cab_solid(far, plain=True), 0.018))
    m.add('trim', box((1.7, 1.6, 0.1), (0, 0.165, 1.27), CHASSIS))
    if not far:
        m.add('trim', mirrored(box((0.36, 0.48, 0.05), (1.02, 0.3, 1.14), DARK)))
        for y in (0.12, 0.48):
            m.add('trim', mirrored(bar((0.9, y, 1.26), (0.96, y, 1.14), 0.05, 0.04, DARK, up=(0, 1, 0))), SOFT)
        m.add('trim', box((1.5, 0.12, 1.2), (0, (CAB_BACK + BOX_FRONT) / 2, 2.25), DARK))
        handle(m, (CAB_HALF + 0.012, 0.16, BELT - 0.14), 0.2, CREAM)
    screen, screen_origin, _ = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
    wipers(m, screen, screen_origin, 0.79)
    mirror(m, (0.9, 0.8, 2.54), 0.24, (0.2, 0.42), DARK, shell=('painted', PAINT))
    snorkel(m, [(0.76, 1.42, 1.92), (0.95, 1.18, 2.04), (0.963, 0.955, 2.24), (0.905, 0.825, 2.92), (0.905, 0.825, 3.08)], (0.905, 0.825, 3.14))

    # A bar of four lamps over the windscreen.
    if not far:
        m.add('trim', box((1.32, 0.07, 0.05), (0, 0.78, ROOF + 0.085), DARK))
        m.add('trim', mirrored(box((0.06, 0.06, 0.09), (0.5, 0.78, ROOF + 0.02), DARK)))
        for x in (0.17, 0.5):
            m.add('trim', mirrored(box((0.22, 0.09, 0.13), (x, 0.79, ROOF + 0.165), DARK)))
            m.add('lamp.head', mirrored(box((0.18, 0.02, 0.09), (x, 0.84, ROOF + 0.165), WARM)))
        # The windscreen is two panes.
        m.add('painted', bar((0, SCREEN_FOOT[0] + 0.004, BELT + 0.04), (0, SCREEN_TOP[0] + 0.012, ROOF - 0.1), 0.05, 0.03, PAINT, up=(0, 1, 0)))
        tank(m, (-0.84, -0.36, 1.06), 0.72, 0.2)
        m.add('trim', soften(box((0.34, 0.66, 0.36), (0.84, -0.36, 1.07), DARK), 0.03, 1))

    # The living box on its bearers, its glass, and the hatch in its roof.
    m.add('trim', box_solid(m))
    m.add('glass', box((BOX_HALF * 2 - 0.036, 2.2, 0.7), (0, -2.15, 2.74), GLASS))
    m.add('trim', mirrored(box((0.2, BOX_FRONT - BOX_BACK - 0.3, 0.16), (0.45, (BOX_FRONT + BOX_BACK) / 2, BOX_FLOOR - 0.06), CHASSIS)))
    if not far:
        for y in (-1.0, -3.2):
            m.add('trim', mirrored(box((0.24, 0.3, 0.32), (0.42, y, 1.4), CHASSIS)), SOFT)
        m.add('trim', box((0.64, 0.64, 0.07), (0, -1.14, BOX_TOP + 0.03), HULL))
        m.add('glass', box((0.42, 0.42, 0.02), (0, -1.14, BOX_TOP + 0.068), GLASS))
        m.add('trim', box((0.035, 0.05, 0.2), (BOX_HALF + 0.02, -2.7, 2.5), DARK))
        # Marker lamps on the box's top corners.
        m.add('trim', mirrored(box((0.2, 0.03, 0.07), (0.72, BOX_FRONT + 0.005, 3.4), AMBER)))
        m.add('trim', mirrored(box((0.2, 0.03, 0.07), (0.92, BOX_BACK - 0.005, 3.4), '#b8452f')))

    # Lockers under the box behind the wheels, sand ladders on the left and an awning rolled up
    # in its case on the right.
    locker(m, 'trim', (0.44, 0.92, 0.52), (-0.84, -3.06, 1.44), HULL, -1)
    if not far:
        # The steps that hang under the box's door.
        steps = [box((0.04, 0.04, 0.78), (BOX_HALF + 0.01, y, 1.3), DARK) for y in (-3.25, -2.71)]
        steps += [box((0.22, 0.54, 0.04), (BOX_HALF - 0.06, -2.98, z), DARK) for z in (0.96, 1.32)]
        m.add('trim', join(*steps), SOFT)
    sand_ladder(m, (-BOX_HALF, -2.1, 3.2), 2.5, -1, slots=4)
    if not far:
        case = box((0.15, 2.5, 0.17), (BOX_HALF + 0.075, -2.0, 3.3), '#3f4541')
        m.add('trim', soften(case, 0.04, 1))

    # The back: the spare on its bracket, a ladder to the roof, and the lamps in the bumper.
    fit_spare(m, (-0.3, BOX_BACK - 0.04 - TYRE / 2, 2.62), RADIUS, TYRE, RIM, TYRES, RIMS)
    if not far:
        m.add('trim', move(lathe([(0, 0.02), (0.13, 0.02), (0.13, -0.3), (0, -0.3)], 8, DARK, axis=1), (-0.3, BOX_BACK, 2.62)))
    ladder(m, (0.72, BOX_BACK, 1.16), 2.5, 0.4)
    tail = BOX_BACK + 0.02 - 0.18
    square_lamp(m, 'lamp.tail', (0.82, tail, 0.94), (0.2, 0.14), -1)
    square_lamp(m, 'lamp.reverse', (0.56, tail, 0.94), (0.12, 0.14), -1, lens=WHITE)
    if not far:
        m.add('trim', mirrored(box((0.2, 0.03, 0.1), (0.78, NOSE + 0.2, 1.04), AMBER)))

    # The rack on the box, where the roof tent goes, and what rides there when it is not up.
    rack(m, -1.62, -3.5, 0.84, BOX_TOP + 0.13, BOX_TOP + 0.02, rail=0.1, bars=4)
    for x in (-0.45, 0, 0.45):
        can(m, 'cargo', (x, -2.2, BOX_TOP + 0.145))
    if not far:
        roll = lathe([(0, -0.65), (0.11, -0.65), (0.13, -0.5), (0.13, 0.5), (0.11, 0.65), (0, 0.65)], 6, CANVAS, axis=0)
        for x in (-0.36, 0.36):
            join(roll, lathe([(0.135, x - 0.03), (0.14, x - 0.03), (0.14, x + 0.03), (0.135, x + 0.03)], 6, '#e9e2cf', axis=0))
        m.add('cargo', move(roll, (0, -3.2, BOX_TOP + 0.27)), 60)

    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, RIMS)

    m.point('plate.front', (0, NOSE + 0.201, 1.04))
    m.point('plate.rear', (0, tail - 0.001, 0.94), (0, 0, 180))
    m.point('hitch', (0, tail - 0.1, 0.8), (0, 0, 180))
    m.point('winch', (0, NOSE + 0.3, 0.78))
    m.point('lamp.beam', (0, NOSE + 0.05, 1.56))
    m.point('seat', (-0.42, 0.15, 1.85))
    m.point('rack', (0, -2.52, BOX_TOP + 0.15))
    m.point('flag', (0.8, -3.42, BOX_TOP + 0.15))
    m.point('teddy', (-0.45, 0.175, ROOF + 0.03))


make('garage', build, __file__)
