# The six-wheeler: an old army lorry with a rounded cab, a split windscreen, a round hatch in its
# roof and a stubby bonnet with nine upright slots in its face, its lamps standing on flat wings
# behind one long straight bumper, and an open drop-side bed over two axles on twin tyres.
# Blender -b --factory-startup -P models/sixwheeler.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.fourbyfour import *  # noqa: E402,F403
from kit.vehicle.upright import *  # noqa: E402,F403
from kit.vehicle.wheel import wheel  # noqa: E402

PAINT = '#ffffff'
GLASS = '#16232a'
HUB = '#7d847a'
BOLT = '#5a605b'
TANK = '#565c5c'
BLACK = '#15171a'

# The wheels: one axle ahead on single tyres, two under the bed on twins.
FRONT_AXLE, MIDDLE_AXLE, REAR_AXLE = 2.45, -1.12, -2.3
RADIUS, RIM = 0.54, 0.29
FRONT_TRACK, FRONT_TYRE = 0.95, 0.28
TWIN_TRACK, TWIN_TYRE, TWIN_GAP = 0.86, 0.24, 0.05

# The cab: half its width, the heights of its sill, its belt and its roof, the front of its door
# and its back, the foot and the head of its windscreen.
CAB_HALF = 0.95
SILL, BELT, ROOF = 1.14, 1.95, 2.58
DOOR_FRONT, CAB_FRONT, CAB_BACK = 1.9, 2.06, 0.82
SCREEN_FOOT, SCREEN_TOP = (CAB_FRONT, 1.9), (1.8, ROOF - 0.03)
CAB_SHAPE = dict(lean=line((1.8, 0.0), (BELT, 0.012), (2.3, 0.07), (ROOF, 0.135)), plan=line((DOOR_FRONT - 0.02, CAB_HALF), (CAB_FRONT, CAB_HALF - 0.075)))
SCREEN, SCREEN_ORIGIN, SCREEN_LENGTH = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
FLANK, FLANK_ORIGIN = side_plane(CAB_HALF, 0, 0)
DOOR_WINDOW = [(1.82, 1.95, 0.05), (1.7, 2.36, 0.09), (1.12, 2.38, 0.09), (1.09, 1.95, 0.05)]
# One half of the windscreen, its outer corners round.
HALF_SCREEN = [(0.024, 0.055, 0.03), (0.8, 0.055, 0.13), (0.79, SCREEN_LENGTH - 0.115, 0.16), (0.024, SCREEN_LENGTH - 0.085, 0.03)]

# The bonnet: narrow at its face, straight as far as its seam and swelling out to the cab behind it.
FACE, SEAM_AT, NOSE_FOOT, NOSE_TOP = 2.96, 2.24, 1.3, 1.68
NOSE_HALF, COWL_HALF = 0.5, CAB_HALF - 0.03
NOSE_PLAN = [(CAB_FRONT - 0.12, COWL_HALF), (2.02, 0.87), (2.1, 0.77), (2.18, 0.69), (SEAM_AT, 0.64), (FACE, NOSE_HALF)]

# The bed: 2.16 wide inside its boards, as the loads it takes are.
BED_FRONT, BED_BACK, BED_FLOOR, BED_HALF, BED_SIDES = 0.2, -3.12, 1.5, 1.13, 0.5


def cab_solid(far):
    def cuts(solid):
        window(solid, DOOR_WINDOW, FLANK, FLANK_ORIGIN, 0.03, steps=2, far=far)
        if far:
            window(solid, [(-0.72, 0.05), (0.72, 0.05), (0.7, SCREEN_LENGTH - 0.12), (-0.7, SCREEN_LENGTH - 0.12)], SCREEN, SCREEN_ORIGIN, 0.03, both=False, far=True)
            return
        window(solid, HALF_SCREEN, SCREEN, SCREEN_ORIGIN, 0.034, steps=3)
        back, back_origin, _ = raked_plane((CAB_BACK, BELT), (CAB_BACK, ROOF), -1)
        window(solid, oblong((0, 0.2), (0.7, 0.24), 0.05), back, back_origin, 0.03, both=False, steps=2, colour=BLACK)
        # The door, whose foot sweeps up at the back where the skirt is.
        door = [(1.03, 2.43), (1.03, 1.31), (1.25, 1.29), (1.42, 1.2), (1.6, SILL + 0.05), (DOOR_FRONT, SILL + 0.05), (DOOR_FRONT, 1.9), (1.76, 2.43)]
        groove(solid, door + [(1.046, 2.43)], FLANK, FLANK_ORIGIN, 0.014, 0.011)

    def upright(e):
        return all(abs(v.co.x) > CAB_HALF - 1e-4 and v.co.z > SILL + 0.01 for v in e.verts) and middle(e).y > 1.6 and middle(e).z < ROOF - 0.05

    def roof(e):
        return all(v.co.z > ROOF - 0.05 for v in e.verts) or (all(abs(v.co.x) > CAB_HALF - 1e-4 for v in e.verts) and middle(e).y < 1 and middle(e).z > SILL + 0.01)

    return panel(
        [(CAB_FRONT, SILL), SCREEN_FOOT, SCREEN_TOP, (CAB_BACK, ROOF), (CAB_BACK, SILL)],
        CAB_HALF,
        PAINT,
        far,
        edge=0,
        corners=[(upright, 0.14, 1 if far else 3), (roof, 0.12, 3), (sharp, 0.012, 1)],
        cuts=cuts,
        slices={2: [1.8, BELT, 2.3], 1: [DOOR_FRONT - 0.02]},
        pitch=0,
        crown=lambda y: 0.045,
        span=(2.3, ROOF),
        **CAB_SHAPE,
    )


def bonnet(m):
    far = m.far
    wide = COWL_HALF / NOSE_HALF

    def cuts(solid):
        arches([solid], [(FRONT_AXLE, RADIUS)], 0.7, 0.8, inner=0.5, far=far)
        if far:
            window(solid, oblong((0, 1.48), (0.78 * wide, 0.24)), FRONT, (0, FACE, 0), 0.02, both=False, far=True)
            return
        # Nine upright slots with round ends, in a face set in from its edges.
        for k in range(-4, 5):
            window(solid, oblong((k * 0.0905 * wide, 1.475), (0.052 * wide, 0.27), 0.024), FRONT, (0, FACE, 0), 0.06, both=False, steps=1, colour=BLACK)
        groove(solid, [(-0.45 * wide, 1.31), (-0.45 * wide, 1.645), (0.45 * wide, 1.645), (0.45 * wide, 1.31)], FRONT, (0, FACE, 0), 0.012, 0.01, both=False)
        flank, origin = side_plane(COWL_HALF, 0, 0)
        # The lid's edge, the seam behind it and the raised plate in the side.
        groove(solid, [(FACE, 1.665), (SEAM_AT, 1.69), (SEAM_AT, 1.31)], flank, origin, 0.013, 0.012)
        groove(solid, [(2.84, 1.42), (2.86, 1.45), (2.86, 1.57), (2.84, 1.6), (2.4, 1.6), (2.38, 1.57), (2.38, 1.45), (2.4, 1.42), (2.828, 1.42)], flank, origin, 0.01, 0.007, colour='#8a8d8d')
        top, top_origin, _ = raked_plane((2.3, 1.875), (2.06, 1.925), 1)
        groove(solid, [(-COWL_HALF, 0.055), (COWL_HALF, 0.055)], top, top_origin, 0.013, 0.012, both=False)

    def shoulder(e):
        return all(abs(v.co.x) > COWL_HALF - 1e-4 and v.co.z > 1.6 for v in e.verts)

    def corner(e):
        return all(abs(v.co.x) > COWL_HALF - 1e-4 and v.co.y > FACE - 0.01 for v in e.verts)

    m.add(
        'painted',
        panel(
            [(FACE, NOSE_FOOT), (FACE, NOSE_TOP), (FACE - 0.035, 1.72), (2.66, 1.81), (2.3, 1.875), (CAB_FRONT, 1.93), (CAB_FRONT - 0.12, 1.93), (CAB_FRONT - 0.12, NOSE_FOOT)],
            COWL_HALF,
            PAINT,
            far,
            edge=0,
            corners=[(shoulder, 0.16, 3), (corner, 0.05, 1), (sharp, 0.012, 1)],
            cuts=cuts,
            slices={1: [y for y, _ in NOSE_PLAN[1:-1]]},
            pitch=0,
            plan=line(*NOSE_PLAN),
            crown=lambda y: 0.05,
            span=(1.68, 1.95),
        ),
        44,
    )
    # The box under the face, reaching ahead to the deck behind the bumper.
    m.add('painted', box((0.98, 0.5, 0.28), (0, 2.66, 1.18), PAINT))
    if not far:
        # Handles on the lid, a catch on each side, the grab handles by the windscreen.
        for x in (-0.24, 0.24):
            m.add('painted', hoop_handle((x, 2.16, 1.93), (0.0, 0.1), 0.05))
        m.add('trim', mirrored(box((0.02, 0.09, 0.03), (0.64, SEAM_AT, 1.35), STEEL)))


def hoop_handle(at, reach, height):
    """A small bent handle: from `at` to `reach` further along x and y, standing `height` high."""
    (x, y, z), (a, b) = at, reach
    return pipe([(x, y, z - 0.02), (x, y, z + height), (x + a, y + b, z + height - 0.012), (x + a, y + b, z - 0.03)], 0.009, PAINT, 4)


def wheels(m):
    """Single wheels ahead, whose hubs stand out of them, and twins behind, dished deep."""
    far = m.far
    lugs = dict(lugs=12, depth=0.03, land=0.58, shoulder=0.05, bulge=False)
    front = wheel(RADIUS, FRONT_TYRE, RIM, lugs, dict(style='steel', colour=HUB, windows=4, dish=0.05, hub=0.12, slot=0.3, sunk=0.02), plain=far)
    if not far:
        join(front, bolted(0.2, FRONT_TYRE / 2 + 0.035, 0.03, HUB, 8, BOLT, 12))
    back = twins(RADIUS, TWIN_TYRE, TWIN_GAP, RIM, lugs, dict(style='steel', colour=HUB, windows=5, dish=0.15, hub=0.1, slot=0.36, sunk=0.025), far)
    stand_pair(m, 'f', FRONT_AXLE, FRONT_TRACK, RADIUS, front)
    stand_pair(m, 'm', MIDDLE_AXLE, TWIN_TRACK, RADIUS, back)
    stand_pair(m, 'r', REAR_AXLE, TWIN_TRACK, RADIUS, back, like='m')


def build(m):
    far = m.far
    # The frame and the three axles, the engine and the shafts between them.
    rails(m, 3.12, BED_BACK + 0.3, 0.38, 0.84, 1.08, 0.12, cross=(0.5, -1.7, -2.7))
    axle(m, FRONT_AXLE, RADIUS, 0.8, offset=0.12, diff=0.2)
    for y in (MIDDLE_AXLE, REAR_AXLE):
        axle(m, y, RADIUS, 0.6, offset=0.12, diff=0.2)
    if not far:
        m.add('trim', box((0.7, 1.7, 0.44), (0, 1.9, 1.02), CHASSIS))
        m.add('trim', pipe([(0.12, 1.1, 0.86), (0.12, MIDDLE_AXLE + 0.2, 0.62), (0.12, REAR_AXLE + 0.2, 0.62)], 0.045, STEEL, 6), 70)
        for y in (FRONT_AXLE, (MIDDLE_AXLE + REAR_AXLE) / 2):
            m.add('trim', mirrored(sweep_leaf(y)), SOFT)

    m.add('painted', cab_solid(far), 44)
    if not far:
        for outline, frame, origin, steps in ((DOOR_WINDOW, FLANK, FLANK_ORIGIN, 2), (HALF_SCREEN, SCREEN, SCREEN_ORIGIN, 3)):
            m.add('glass', rides(pane(grown(outline, -0.02), frame, origin, GLASS, 0.024, True, steps, margin=0, deep=0.07), CAB_HALF, slices={2: [2.3]}, **CAB_SHAPE))
        # Hinges over the windscreen and the wipers that hang from between them.
        for x in (0.13, 0.55):
            m.add('painted', mirrored(box((0.05, 0.03, 0.05), (x, SCREEN_TOP[0] + 0.035, SCREEN_TOP[1] - 0.075), PAINT)))
        for x in (-0.5, 0.2):
            foot, tip = SCREEN_ORIGIN + SCREEN[0] * x + SCREEN[1] * (SCREEN_LENGTH - 0.07) + SCREEN[2] * 0.02, SCREEN_ORIGIN + SCREEN[0] * (x + 0.22) + SCREEN[1] * 0.3 + SCREEN[2] * 0.0
            m.add('trim', bar(tuple(foot), tuple(tip), 0.016, 0.014, DARK, up=tuple(SCREEN[2])))
    bonnet(m)
    # The ring of the round hatch in the roof.
    hatch = [(0, 0.0), (0.33, 0.0), (0.33, 0.085), (0.36, 0.09), (0.36, 0.115), (0.3, 0.13), (0, 0.13)]
    m.add('painted', move(lathe(hatch if not far else [(0, 0), (0.35, 0), (0.35, 0.13), (0, 0.13)], 8 if far else 18, PAINT, axis=2), (0.3, 1.32, ROOF - 0.035)), 40)

    # The wings: flat on top, turned down ahead and swept down behind the wheel to a flap.
    wing(m, 'painted', [(3.14, 1.06), (3.1, 1.25, 0.09), (2.98, 1.31, 0.12), (2.05, 1.31, 0.14), (1.86, 1.16, 0.1), (1.73, 0.68)], 0.46, 1.12, PAINT, lip=0.07, edge=0.03)
    mud_flap(m, (0.95, 1.735, 0.74), (0.3, 0.3))
    # The bumper: a long plain channel, the deck behind it, and the hooks on that.
    m.add('painted', box((2.24, 0.16, 0.235), (0, 3.26, 0.975), PAINT) if far else soften(box((2.24, 0.16, 0.235), (0, 3.26, 0.975), PAINT), 0.012, 1))
    m.add('painted', box((1.0, 0.34, 0.03), (0, 3.04, 1.075), PAINT))
    if not far:
        m.add('trim', mirrored(box((0.08, 0.3, 0.16), (0.42, 3.1, 0.97), CHASSIS)))
        m.add('trim', box((0.14, 0.012, 0.045), (0.02, 3.343, 1.0), BLACK))
        for x in (-0.36, 0.36):
            m.add('trim', pipe([(x, 3.08, 1.08), (x, 3.08, 1.15), (x, 3.16, 1.18), (x, 3.2, 1.13)], 0.016, DARK, 5), 60)
    # The lamps in their buckets, and the domed indicators on the wings' shoulders outside them.
    for x in (-0.64, 0.64):
        bucket = lathe([(0, -0.13), (0.06, -0.11), (0.105, -0.02), (0.112, 0.05), (0.095, 0.05), (0.09, 0.03), (0, 0.03)], 8 if far else 14, PAINT, axis=1)
        m.add('painted', move(bucket, (x, 3.09, 1.335)), 50)
        m.add('lamp.head', move(lathe([(0, 0.02), (0.094, 0.02), (0.09, 0.045), (0.05, 0.062), (0, 0.066)], 8 if far else 14, WARM, axis=1), (x, 3.09, 1.335)), 60)
        if not far:
            m.add('trim', box((0.05, 0.05, 0.1), (x, 3.05, 1.24), DARK))
            m.add('trim', move(lathe([(0, -0.03), (0.056, -0.03), (0.058, 0.0), (0.045, 0.04), (0, 0.055)], 10, AMBER, axis=1), (x * 1.42, 3.13, 1.19)), 60)

    # The mirrors on their long bent arms, the door handles.
    if not far:
        for sign in (-1, 1):
            m.add('trim', pipe([(sign * 0.93, 1.83, 1.9), (sign * 1.17, 1.93, 2.02), (sign * 1.17, 1.93, 2.36), (sign * 0.8, 1.79, 2.44)], 0.012, DARK, 5), 60)
        m.add('trim', mirrored(soften(box((0.17, 0.06, 0.26), (1.16, 1.92, 2.19), DARK), 0.03, 1)))
        m.add('trim', mirrored(box((0.135, 0.012, 0.21), (1.16, 1.888, 2.19), SILVERED)))
        m.add('trim', mirrored(bar((CAB_HALF + 0.02, 1.68, 1.8), (CAB_HALF + 0.02, 1.84, 1.8), 0.02, 0.026, STEEL)))
        m.add('trim', mirrored(box((0.03, 0.03, 0.03), (CAB_HALF + 0.004, 1.83, 1.8), STEEL)))
        m.add('trim', mirrored(move(lathe([(0, 0), (0.045, 0), (0.04, 0.016), (0, 0.02)], 8, AMBER, axis=0), (CAB_HALF - 0.004, 0.95, 1.21))))
        # A step under each door.
        m.add('trim', mirrored(join(box((0.24, 0.34, 0.03), (0.9, 1.5, 0.78), DARK), box((0.03, 0.05, 0.3), (0.82, 1.38, 0.93), DARK), box((0.03, 0.05, 0.3), (0.82, 1.62, 0.93), DARK))))

    # Along the frame: two air tanks on the left, a tool chest and the fuel tank on the right.
    tank(m, (-0.72, 1.02, 0.94), 0.66, 0.145, TANK)
    tank(m, (-0.72, 0.02, 0.96), 0.74, 0.145, TANK)
    chest = box((0.46, 0.92, 0.36), (0.72, 0.9, 0.93), PAINT)
    m.add('painted', chest if far else soften(chest, 0.04, 2))
    tank(m, (0.72, -0.06, 0.95), 0.72, 0.17, TANK)
    # The spare wheel standing across behind the cab, in its painted carrier.
    spare = [(RIM, -0.12), (RADIUS - 0.03, -0.09), (RADIUS - 0.03, 0.09), (RIM + 0.06, 0.12), (RIM, 0.11), (RIM - 0.02, 0.05), (0, 0.05), (0, -0.12)]
    m.add('trim', move(lathe(spare if not far else [(0, -0.1), (RADIUS - 0.03, -0.1), (RADIUS - 0.03, 0.1), (0, 0.1)], 8 if far else 18, RUBBER, axis=1), (-0.36, 0.54, 1.66)), 40)
    m.add('painted', mirrored(box((0.05, 0.3, 0.72), (0.93, 0.52, 1.45), PAINT)))
    if not far:
        m.add('trim', box((1.8, 0.1, 0.1), (0, 0.52, 1.12), CHASSIS))
        # The exhaust under the right-hand side.
        m.add('trim', pipe([(0.5, 1.2, 0.76), (0.56, -0.2, 0.74), (0.56, -0.36, 0.74), (1.0, -0.5, 0.74)], 0.04, METAL, 6), 60)

    # The bed on its bearers, the flaps and the lamps under its tail.
    bed(m, 'painted', BED_FRONT, BED_BACK, BED_HALF, BED_FLOOR, BED_SIDES, PAINT, head=0.42, stakes=5)
    m.add('trim', mirrored(box((0.14, BED_FRONT - BED_BACK - 0.2, 0.34), (0.38, (BED_FRONT + BED_BACK) / 2, BED_FLOOR - 0.25), CHASSIS)))
    if not far:
        for k in range(5):
            m.add('trim', box((BED_HALF * 2 - 0.1, 0.1, 0.09), (0, BED_FRONT - 0.2 - k * 0.73, BED_FLOOR - 0.135), CHASSIS), SOFT)
        # The joints between the boards of the sides.
        for z in (BED_FLOOR + 0.13, BED_FLOOR + 0.31):
            m.add('trim', mirrored(box((0.012, BED_FRONT - BED_BACK - 0.06, 0.012), (BED_HALF - 0.003, (BED_FRONT + BED_BACK) / 2, z), '#3a3d3e')), casts=False)
            m.add('trim', box((BED_HALF * 2 - 0.1, 0.012, 0.012), (0, BED_BACK + 0.003, z), '#3a3d3e'), casts=False)
        for y in (BED_FRONT - 0.5, BED_BACK + 0.5):
            m.add('trim', mirrored(move(lathe([(0, 0), (0.04, 0), (0.036, 0.014), (0, 0.016)], 8, AMBER, axis=0), (BED_HALF - 0.002, y, BED_FLOOR - 0.04))), casts=False)
    mud_flap(m, (0.86, REAR_AXLE - RADIUS - 0.1, 1.3), (0.54, 0.62))
    mud_flap(m, (0.86, MIDDLE_AXLE + RADIUS + 0.1, 1.38), (0.54, 0.5))
    tail = BED_BACK + 0.06
    m.add('trim', box((1.9, 0.08, 0.13), (0, tail + 0.05, 1.17), CHASSIS))
    m.add('trim', mirrored(box((0.1, 0.36, 0.13), (0.38, tail + 0.23, 1.17), CHASSIS)))
    square_lamp(m, 'lamp.tail', (0.84, tail, 1.17), (0.2, 0.11), -1)
    square_lamp(m, 'lamp.reverse', (0.62, tail, 1.17), (0.12, 0.11), -1, lens=WHITE)

    wheels(m)

    m.point('plate.front', (0.7, 3.342, 0.97))
    m.point('plate.rear', (0, tail - 0.001, 1.17), (0, 0, 180))
    m.point('hitch', (0, tail - 0.08, 0.96), (0, 0, 180))
    m.point('winch', (0, 3.37, 0.9))
    m.point('lamp.beam', (0, 3.17, 1.335))
    m.point('seat', (-0.42, 1.3, 1.62))
    m.point('rack', (0, 1.35, ROOF + 0.1))
    m.point('flag', (BED_HALF - 0.025, BED_BACK + 0.14, BED_FLOOR + BED_SIDES))
    m.point('teddy', (-0.42, 1.45, ROOF + 0.02))
    m.point('bed.middle', (0, (BED_FRONT + BED_BACK) / 2, BED_FLOOR))


def sweep_leaf(y):
    """A bent leaf spring between the frame and the axle at `y`, on the right."""
    return prism([(y - 0.55, 0.86), (y - 0.2, 0.7), (y + 0.2, 0.7), (y + 0.55, 0.86), (y + 0.55, 0.8), (y + 0.2, 0.62), (y - 0.2, 0.62), (y - 0.55, 0.8)], 0.42, 0.5, CHASSIS)


make('garage', build, __file__)
