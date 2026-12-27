# The mountain truck: a small cab-forward carrier folded from flat sheet, one great raked windscreen
# over a short face with two black-ringed lamps in it, a chin cut back beneath, a sill that steps up
# over the front wheels and a roof like a lid, with a low drop-side bed on twin back wheels.
# Blender -b --factory-startup -P models/mountaintruck.py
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
RIMMED = '#b9bbb2'
RUBBERY = '#1d2022'
CREASE = '#83868a'
CASE = '#c9cbc6'

# The wheels: single tyres ahead, twins behind.
FRONT_AXLE, REAR_AXLE, RADIUS, RIM = 1.25, -1.25, 0.45, 0.235
FRONT_TRACK, FRONT_TYRE = 0.72, 0.27
TWIN_TRACK, TWIN_TYRE, TWIN_GAP = 0.65, 0.21, 0.04

# The cab: half its width; the foot of its chin, the face from its foot to the crease under the
# windscreen, the head of the windscreen; its roof, its back, and the front edge of its doors.
CAB_HALF = 0.84
CHIN, FACE_FOOT, CREASE_AT, SCREEN_TOP = (2.02, 0.68), (2.17, 0.9), (2.21, 1.34), (1.745, 2.36)
SILL, ROOF, CAB_BACK, DOOR_FRONT = 0.97, 2.36, 0.56, 1.83
CAB_SHAPE = dict(lean=line((1.62, 0.0), (ROOF, 0.055)), plan=line((DOOR_FRONT, CAB_HALF), (CREASE_AT[0], CAB_HALF - 0.05)))
SCREEN, SCREEN_ORIGIN, SCREEN_LENGTH = raked_plane(CREASE_AT, SCREEN_TOP, 1)
FACE, FACE_ORIGIN, _ = raked_plane(FACE_FOOT, CREASE_AT, 1)
FLANK, FLANK_ORIGIN = side_plane(CAB_HALF, 0, 0)
WINDSCREEN = [(-0.785, 0.05, 0.06), (0.785, 0.05, 0.06), (0.775, SCREEN_LENGTH - 0.055, 0.07), (-0.775, SCREEN_LENGTH - 0.055, 0.07)]
DOOR_WINDOW = [(1.755, 1.65, 0.03), (1.69, 2.25, 0.04), (0.76, 2.25, 0.04), (0.76, 1.65, 0.03)]
QUARTER = [(1.87, 1.6, 0.03), (2.03, 1.43, 0.035), (2.09, 1.46, 0.03), (1.872, 2.0, 0.02)]

# The bed: 1.76 wide inside its boards, as the loads it takes are.
BED_FRONT, BED_BACK, BED_FLOOR, BED_HALF, BED_SIDES = 0.4, -2.12, 1.22, 0.93, 0.31


def cab_solid(far):
    def cuts(solid):
        window(solid, WINDSCREEN, SCREEN, SCREEN_ORIGIN, 0.03, both=False, steps=3, far=far)
        window(solid, DOOR_WINDOW, FLANK, FLANK_ORIGIN, 0.03, steps=2, far=far)
        window(solid, QUARTER, FLANK, FLANK_ORIGIN, 0.03, steps=2, far=far)
        if far:
            return
        back, back_origin, _ = raked_plane((CAB_BACK, 1.6), (CAB_BACK, ROOF), -1)
        window(solid, oblong((0, 0.34), (1.24, 0.5), 0.05), back, back_origin, 0.03, both=False, steps=2, colour='#1b262d')
        # The door, whose foot steps up where the sill does, and the creases pressed in it.
        door = [(0.69, 2.31), (0.69, 1.13), (1.45, 1.13), (1.6, 0.84), (DOOR_FRONT, 0.81), (DOOR_FRONT, 1.62), (1.745, 2.31)]
        groove(solid, door + [(0.705, 2.31)], FLANK, FLANK_ORIGIN, 0.013, 0.011)
        for z, start in ((1.42, 0.78), (1.32, 0.78), (1.22, 0.78), (1.02, 1.6)):
            groove(solid, [(start, z), (1.76, z)], FLANK, FLANK_ORIGIN, 0.009, 0.006, colour=CREASE)
        # Creases across the face between the lamps.
        for k in range(5):
            groove(solid, [(-0.27, 0.09 + k * 0.066), (0.27, 0.09 + k * 0.066)], FACE, FACE_ORIGIN, 0.009, 0.006, both=False, colour=CREASE)

    return panel(
        [CHIN, FACE_FOOT, CREASE_AT, SCREEN_TOP, (CAB_BACK, ROOF), (CAB_BACK, SILL), (1.53, SILL), (1.68, CHIN[1])],
        CAB_HALF,
        PAINT,
        far,
        edge=0,
        corners=[(sharp, 0.014, 1)],
        cuts=cuts,
        slices={1: [DOOR_FRONT], 2: [1.62]},
        pitch=0,
        **CAB_SHAPE,
    )


def lid(m):
    """The roof: a lid folded down on every side, and out in a peak over the windscreen."""
    foot, top = ROOF - 0.012, ROOF + 0.095
    m.add(
        'painted',
        panel(
            [(1.82, foot), (1.82, foot + 0.03), (1.7, top), (0.62, top), (CAB_BACK - 0.05, foot + 0.03), (CAB_BACK - 0.05, foot)],
            0.82,
            PAINT,
            m.far,
            edge=0,
            slices={2: [foot + 0.03]},
            pitch=0,
            lean=line((foot, 0.0), (foot + 0.03, 0.0), (top, 0.11)),
        ),
    )


def build(m):
    far = m.far
    # The frame, the axles, and what hangs between the rails.
    rails(m, 2.05, BED_BACK + 0.06, 0.27, 0.62, 0.8, 0.09, cross=(0.2, -0.6, -1.9))
    axle(m, FRONT_AXLE, RADIUS, 0.6, tube=0.055, diff=0.15, offset=0.1)
    axle(m, REAR_AXLE, RADIUS, 0.45, tube=0.055, diff=0.15, offset=0.1)
    if not far:
        m.add('trim', box((0.5, 1.3, 0.36), (0, 1.15, 0.84), CHASSIS))
        m.add('trim', pipe([(0.1, 0.5, 0.62), (0.1, REAR_AXLE + 0.15, RADIUS + 0.04)], 0.035, STEEL, 6), 70)
    # The dark floor of the cab and the well over the front wheels.
    m.add('trim', box((1.6, 0.99, 0.07), (0, 1.065, SILL - 0.02), CHASSIS))
    m.add('trim', mirrored(box((0.42, 0.03, 0.62), (0.6, CAB_BACK + 0.03, 0.7), DARK)))

    m.add('painted', cab_solid(far))
    if not far:
        for outline, frame, origin, both, steps in ((WINDSCREEN, SCREEN, SCREEN_ORIGIN, False, 3), (DOOR_WINDOW, FLANK, FLANK_ORIGIN, True, 2), (QUARTER, FLANK, FLANK_ORIGIN, True, 2)):
            sheet = prism(rounded(grown(outline, -0.012 if outline is QUARTER else -0.02), steps), -0.05, -0.022, GLASS, frame, origin)
            m.add('glass', rides(mirrored(sheet) if both else sheet, CAB_HALF, **CAB_SHAPE))
        # The bright edge between the two panes of the door's window.
        m.add('trim', mirrored(bar((CAB_HALF - 0.015, 1.2, 1.67), (CAB_HALF - 0.058, 1.2, 2.23), 0.024, 0.02, CASE, up=(1, 0, 0))))
    lid(m)
    beacon(m, (0.42, 0.8, ROOF + 0.085))

    # The lamps in the face, each in a thick black ring, with an amber cone outside it.
    for x in (-0.46, 0.46):
        at = FACE_ORIGIN + FACE[1] * 0.225
        ring = [(0, -0.02), (0.145, -0.02), (0.15, 0.03), (0.135, 0.062), (0.112, 0.066), (0.1, 0.045), (0, 0.045)]
        m.add('trim', move(lathe([(0, -0.02), (0.145, -0.02), (0.14, 0.06), (0, 0.06)] if far else ring, 8 if far else 18, RUBBERY, axis=1), (x, at.y, at.z)), 50)
        m.add('lamp.head', move(lathe([(0, 0.04), (0.103, 0.04), (0.098, 0.062), (0.055, 0.078), (0, 0.082)], 8 if far else 16, WARM, axis=1), (x, at.y, at.z)), 60)
        if not far:
            m.add('trim', move(lathe([(0, -0.02), (0.05, -0.02), (0.05, 0.02), (0.034, 0.065), (0, 0.072)], 10, AMBER, axis=1), (x * 1.5, at.y + 0.012, at.z + 0.075)), 40)

    # The bumper: a plain black channel hung ahead of the chin, with a shackle at each side.
    m.add('trim', box((1.62, 0.12, 0.15), (0, 2.31, 0.76), DARK) if far else soften(box((1.62, 0.12, 0.15), (0, 2.31, 0.76), DARK), 0.012, 1))
    for x in (-0.3, 0.3):
        m.add('trim', box((0.07, 0.4, 0.09), (x, 2.12, 0.77), CHASSIS))
        if not far:
            m.add('painted', box((0.05, 0.1, 0.1), (x, 2.2, 0.87), PAINT))
    if not far:
        # A step ahead of each front wheel.
        m.add('trim', mirrored(join(box((0.24, 0.2, 0.03), (0.76, 1.84, 0.44), DARK), box((0.03, 0.03, 0.28), (0.72, 1.9, 0.57), DARK))))

    # Tall mirrors on bars from the doors' front edge, the handles, and one long wiper.
    if not far:
        for sign in (-1, 1):
            m.add('trim', pipe([(sign * 0.8, 1.8, 2.2), (sign * 1.0, 1.86, 2.2), (sign * 1.02, 1.86, 1.66), (sign * 0.84, 1.8, 1.55)], 0.013, DARK, 5), 60)
        m.add('trim', mirrored(soften(box((0.19, 0.06, 0.34), (1.0, 1.845, 1.94), DARK), 0.035, 2)))
        m.add('trim', mirrored(box((0.15, 0.012, 0.28), (1.0, 1.814, 1.94), SILVERED)))
        m.add('trim', mirrored(box((0.02, 0.07, 0.04), (CAB_HALF - 0.006, 0.625, 1.68), AMBER)))
        foot, tip = ((SCREEN_ORIGIN + SCREEN[0] * x + SCREEN[1] * up + SCREEN[2] * off) for x, up, off in ((-0.16, 0.03, 0.02), (0.42, 0.5, -0.004)))
        m.add('trim', bar(tuple(foot), tuple(tip), 0.024, 0.016, DARK, up=tuple(SCREEN[2])))
        m.add('trim', box((0.05, 0.05, 0.05), tuple(foot), DARK))
    handle(m, (CAB_HALF + 0.01, 0.8, 1.55), 0.17)

    # Between the axles: the battery in its tray on the left, the fuel tank on the right.
    case = box((0.36, 0.56, 0.26), (-0.66, 0.0, 0.82), CASE)
    m.add('trim', case if far else soften(case, 0.015, 1))
    fuel = box((0.36, 0.74, 0.34), (0.66, 0.0, 0.8), DARK)
    m.add('trim', fuel if far else soften(fuel, 0.04, 2))
    # The irons that carry them, out from the frame.
    for y in (0.0,) if far else (-0.2, 0.2):
        m.add('trim', mirrored(box((0.3, 0.05, 0.05), (0.45, y, 0.67), CHASSIS)), SOFT)
    if not far:
        m.add('trim', box((0.4, 0.62, 0.05), (-0.66, 0.0, 0.68), DARK))
        m.add('trim', box((0.37, 0.57, 0.05), (-0.66, 0.0, 0.94), DARK))
        m.add('trim', move(lathe([(0, 0), (0.05, 0), (0.05, 0.035), (0, 0.035)], 8, STEEL, axis=2), (0.7, 0.2, 0.965)))
        # The exhaust stands up behind the cab with a cap on it.
        m.add('trim', pipe([(0.6, 0.47, 0.8), (0.6, 0.47, ROOF + 0.12)], 0.035, DARK, 6), 70)
        m.add('trim', move(lathe([(0, 0), (0.065, 0), (0.065, 0.09), (0.03, 0.11), (0, 0.11)], 8, DARK, axis=2), (0.6, 0.47, ROOF + 0.1)), 50)

    # The bed on its subframe, and the round black wings over the back wheels.
    bed(m, 'painted', BED_FRONT, BED_BACK, BED_HALF, BED_FLOOR, BED_SIDES, PAINT, head=0.36, stakes=4)
    m.add('trim', mirrored(box((0.09, BED_FRONT - BED_BACK - 0.1, 0.34), (0.27, (BED_FRONT + BED_BACK) / 2, BED_FLOOR - 0.25), CHASSIS)))
    if not far:
        for y in (0.2, -0.45, -1.25, -2.0):
            m.add('trim', box((BED_HALF * 2 - 0.1, 0.08, 0.06), (0, y, BED_FLOOR - 0.12), CHASSIS), SOFT)
        # A rail along the middle of each side, and the hinges and the catches of its board.
        m.add('painted', mirrored(box((0.02, BED_FRONT - BED_BACK - 0.02, 0.035), (BED_HALF + 0.004, (BED_FRONT + BED_BACK) / 2, BED_FLOOR + 0.1), PAINT)))
        m.add('trim', mirrored(box((0.03, 0.05, 0.13), (BED_HALF + 0.012, BED_FRONT - 0.06, BED_FLOOR + 0.2), STEEL)))
        m.add('trim', mirrored(box((0.03, 0.05, 0.13), (BED_HALF + 0.012, BED_BACK + 0.06, BED_FLOOR + 0.2), STEEL)))
    wing(m, 'trim', [(REAR_AXLE + 0.57, 0.66), (REAR_AXLE + 0.44, 0.94, 0.16), (REAR_AXLE + 0.18, 1.03, 0.2), (REAR_AXLE - 0.18, 1.03, 0.2), (REAR_AXLE - 0.44, 0.94, 0.16), (REAR_AXLE - 0.55, 0.78)], 0.38, 0.91, DARK, lip=0.03)
    mud_flap(m, (0.66, REAR_AXLE - 0.56, 0.82), (0.46, 0.46))
    # The bar under the tail with the lamps in it.
    tail = BED_BACK + 0.02
    m.add('trim', box((1.56, 0.07, 0.15), (0, tail + 0.045, 0.94), DARK))
    m.add('trim', mirrored(box((0.07, 0.3, 0.14), (0.27, tail + 0.2, 0.93), CHASSIS)))
    for x in (0.7, 0.55):
        lens = [(0, 0), (0.06, 0), (0.055, 0.02), (0, 0.028)]
        m.add('lamp.tail' if x > 0.6 else 'lamp.reverse', mirrored(move(turn(lathe(lens, 8 if far else 12, RED if x > 0.6 else WHITE, axis=1), 'Z', 180), (x, tail + 0.012, 0.94))), 50)

    # The wheels: the hubs of the driven front ones stand out dark.
    lugs = dict(lugs=12, depth=0.026, land=0.6, shoulder=0.045)
    rims = dict(style='steel', colour=RIMMED, windows=6, hub=0.09, slot=0.3, sunk=0.02)
    front = wheel(RADIUS, FRONT_TYRE, RIM, lugs, dict(rims, dish=0.06), plain=far)
    if not far:
        join(front, bolted(0.075, FRONT_TYRE / 2 + 0.06, 0.02, DARK, sides=6))
    stand_pair(m, 'f', FRONT_AXLE, FRONT_TRACK, RADIUS, front)
    stand_pair(m, 'r', REAR_AXLE, TWIN_TRACK, RADIUS, twins(RADIUS, TWIN_TYRE, TWIN_GAP, RIM, dict(lugs, bulge=False), dict(rims, dish=0.13), far))

    m.point('plate.front', (-0.42, 2.372, 0.76))
    m.point('plate.rear', (0, tail + 0.009, 0.94), (0, 0, 180))
    m.point('hitch', (0, tail - 0.06, 0.8), (0, 0, 180))
    m.point('winch', (0, 2.38, 0.7))
    m.point('lamp.beam', (0, 2.27, 1.12))
    m.point('seat', (-0.38, 1.25, 1.42))
    m.point('rack', (0, 1.25, ROOF + 0.085))
    m.point('flag', (BED_HALF - 0.025, BED_BACK + 0.14, BED_FLOOR + BED_SIDES))
    m.point('teddy', (-0.35, 1.45, ROOF + 0.085))
    m.point('bed.middle', (0, (BED_FRONT + BED_BACK) / 2, BED_FLOOR))


make('garage', build, __file__)
