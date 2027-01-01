# The explorers' truck: a long station wagon of the nineties raised on tyres as high as a man's waist, let down soft for
# driving over snow. A long flat bonnet with a scoop, a wide face behind a bent bull bar with two round lamps on it, broad
# arches of the body's own paint, a high cabin with three windows a side, a row of lamps over the windscreen, a rack with
# a chest, cans and a rolled tent, and a whip aerial at each corner.
# Blender -b --factory-startup -P models/icetruck.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.fourbyfour import CHASSIS, SOFT, axle, can, tubes  # noqa: E402
from kit.vehicle.fittings import loop_of  # noqa: E402
from kit.vehicle.skin import FAR_PANE  # noqa: E402
from kit.vehicle.trail import frame, rectangle, seams, surround  # noqa: E402

PAINT = '#ffffff'
GLASS = '#16232a'
BLACK, HOLLOW, SEAL = '#24282b', '#15181a', '#1b1e20'
BRIGHT, CHEST, CANVAS = '#c3c8c9', '#d9a22e', '#5d6b4a'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.49, -1.48, 0.93
RADIUS, TYRE, RIM = 0.58, 0.45, 0.225
TYRES = dict(lugs=12, depth=0.034, land=0.6, shoulder=0.08)
RIMS = dict(style='steel', colour='#b9bec0', windows=6, dish=0.12, hub=0.085, sunk=0.03)

# The body: half its width, its sill, the line under its windows, its roof, its two ends.
HALF, SILL, BELT, ROOF = 0.93, 0.93, 1.6, 2.24
NOSE, TAIL = 2.36, -2.5
SCREEN_FOOT, SCREEN_TOP = (1.0, 1.61), (0.36, ROOF - 0.03)
LEAN = line((BELT, 0.0), (ROOF, 0.13))
PLAN = line((1.4, HALF), (NOSE, HALF - 0.09))
ARCH = dict(half=0.72, rise=0.73, power=2.3)
SHAPE = dict(lean=LEAN)

DOOR_WINDOW = [(0.7, 1.655, 0.03), (0.27, 2.13, 0.05), (-0.36, 2.15, 0.05), (-0.36, 1.655, 0.04)]
BACK_DOOR_WINDOW = [(-0.47, 1.655, 0.04), (-0.47, 2.15, 0.05), (-1.24, 2.15, 0.05), (-1.24, 1.655, 0.04)]
SIDE_WINDOW = [(-1.36, 1.655, 0.04), (-1.36, 2.15, 0.05), (-2.16, 2.14, 0.06), (-2.32, 1.655, 0.06)]
WINDOWS = (DOOR_WINDOW, BACK_DOOR_WINDOW, SIDE_WINDOW)


def windscreen(length):
    return [(-0.8, 0.05, 0.07), (0.8, 0.05, 0.07), (0.75, length - 0.05, 0.07), (-0.75, length - 0.05, 0.07)]


def rear():
    plane, origin, length = raked_plane((TAIL, BELT), (TAIL + 0.2, ROOF - 0.03), -1)
    return [(-0.72, 0.06, 0.06), (0.72, 0.06, 0.06), (0.67, length - 0.09, 0.07), (-0.67, length - 0.09, 0.07)], plane, origin


def tub(far):
    """The body up to the line under its windows, bonnet and all."""

    def rolled(edge):
        at = middle(edge)
        return abs(abs(at.x) - HALF) < 1e-4 and (at.z > 1.3 or at.y > NOSE - 0.06 or at.y < TAIL + 0.02)

    def cuts(solid):
        arches([solid], [(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)], inner=0.5, far=far, **ARCH)
        if far:
            return
        # The face: a black grille between two wide lamps.
        frame(solid, rectangle((0, 1.225), (0.86, 0.22), 0.03), 0.05, HOLLOW, NOSE)
        flank, origin = side_plane(HALF, 0, 0)
        seams(solid, [
            [(0.86, 1.58), (0.86, 1.02, 0.05), (-0.4, 1.02, 0.03), (-0.4, 1.58)],
            [(-0.43, 1.58), (-0.43, 1.02, 0.03), (-0.72, 1.02, 0.1), (-1.0, 1.32, 0.15), (-1.29, 1.42), (-1.29, 1.58)],
        ], flank, origin)
        # The step pressed along its side.
        groove(solid, [(0.72, 1.36), (-0.66, 1.36)], flank, origin, width=0.022, depth=0.012)
        top, top_origin, length = raked_plane((NOSE - 0.1, 1.42), (1.0, 1.6), 1)
        groove(solid, [(-0.8, length), (-0.72, 0.03), (0.72, 0.03), (0.8, length)], top, top_origin, 0.014, 0.012, both=False)

    return panel(
        [(NOSE - 0.02, 1.0), (NOSE, 1.3, 0.05), (NOSE - 0.1, 1.42, 0.05), (1.5, 1.545), (1.0, 1.6), (TAIL, 1.6), (TAIL - 0.02, 1.05), (TAIL + 0.25, SILL), (NOSE - 0.45, SILL)],
        HALF,
        PAINT,
        far,
        edge=0.012,
        corners=[(rolled, 0.06, 2)],
        cuts=cuts,
        slices={} if far else {0: [0.0]},
        pitch=0,
        plan=PLAN,
        crown=lambda y: 0.035 * step(0.95, 1.2, y),
        span=(1.3, 1.62),
    )


def cabin(far, plain=False):
    outline, back, back_origin = rear()

    def cuts(solid):
        flank, origin = side_plane(HALF - 0.015, 0, 0)
        screen, screen_origin, length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        for one in WINDOWS:
            window(solid, one, flank, origin)
        window(solid, windscreen(length), screen, screen_origin, both=False)
        window(solid, outline, back, back_origin, both=False)
        seams(solid, [[(0.79, 1.6), (0.29, 2.18), (-0.41, 2.195), (-0.41, 1.6)], [(-0.42, 2.195), (-1.3, 2.195), (-1.3, 1.6)]], flank, origin)

    return panel(
        [(1.0, 1.56), SCREEN_FOOT, (*SCREEN_TOP, 0.09), (-0.3, ROOF + 0.02), (TAIL + 0.2, ROOF, 0.09), (TAIL, 1.6), (TAIL, 1.56)],
        HALF - 0.015,
        PAINT,
        far or plain,
        edge=0.016,
        corners=[(lambda e: runs(e, 1, 0.2) and middle(e).z > 2.1, 0.07, 2), (upright, 0.04, 2)],
        cuts=None if plain or far else cuts,
        slices={} if far else {0: [0.0]},
        pitch=0,
        crown=lambda y: 0.03,
        span=(BELT, ROOF),
        **SHAPE,
    )


def far_windows(m):
    flank, origin = side_plane(HALF - 0.015, 0, 0)
    screen, screen_origin, length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
    outline, back, back_origin = rear()
    sheets = [(one, flank, origin, True) for one in WINDOWS] + [(windscreen(length), screen, screen_origin, False), (outline, back, back_origin, False)]
    for one, plane, at, both in sheets:
        sheet = prism([p[:2] for p in one], -0.03, 0.012, FAR_PANE, plane, at)
        m.add('trim', rides(mirrored(sheet) if both else sheet, HALF - 0.015, **SHAPE))


def face(m):
    """The grille's bars in their bright rim, the lamps, the bumper and the bull bar bent over it."""
    y = NOSE
    for k in range(3):
        m.add('trim', box((0.84, 0.03, 0.022), (0, y - 0.03, 1.165 + k * 0.058), BRIGHT), SOFT, casts=False)
    m.add('trim', box((0.05, 0.035, 0.21), (0, y - 0.025, 1.225), BRIGHT), SOFT, casts=False)
    for side in (-1, 1):
        x = side * 0.62
        m.add('trim', box((0.34, 0.06, 0.215), (x, y - 0.018, 1.225), BLACK))
        m.add('lamp.head', box((0.22, 0.03, 0.16), (x - side * 0.045, y + 0.012, 1.225), '#fff6dc'))
        m.add('trim', box((0.075, 0.03, 0.16), (x + side * 0.115, y + 0.01, 1.225), AMBER))
    # The scoop on the bonnet.
    m.add('painted', soften(prism([(1.78, 1.53), (1.8, 1.585), (1.35, 1.635), (1.28, 1.58)], -0.22, 0.22, PAINT), 0.015, 1))
    m.add('trim', box((0.36, 0.02, 0.03), (0, 1.795, 1.562), HOLLOW))


def bull_bar(m):
    r = 0.034
    y = NOSE + 0.27
    for side in (-1, 1):
        tubes(m, 'trim', [[(side * 0.36, NOSE - 0.15, 0.86), (side * 0.36, y, 0.8), (side * 0.36, y + 0.02, 1.05), (side * 0.37, y - 0.03, 1.42)]], r, BLACK, 5)
        tubes(m, 'trim', [[(side * 0.37, y, 0.82), (side * 0.72, y - 0.04, 0.84), (side * 0.86, y - 0.2, 0.92), (side * 0.86, y - 0.22, 1.1), (side * 0.68, y - 0.1, 1.17), (side * 0.37, y, 1.17)]], r * 0.85, BLACK, 5)
    tubes(m, 'trim', [[(-0.37, y - 0.03, 1.41), (-0.2, y - 0.03, 1.46), (0.2, y - 0.03, 1.46), (0.37, y - 0.03, 1.41)], [(-0.36, y + 0.01, 1.0), (0.36, y + 0.01, 1.0)], [(-0.36, y, 0.81), (0.36, y, 0.81)]], r, BLACK, 5)
    round_lamp(m, 'lamp.head', (0.2, y + 0.005, 1.22), 0.105, bezel=BLACK, lens='#ffe07a', proud=0.05, sides=8)


def roof_rack(m, front, back, half, z):
    """A plainer rack than the kit's: a floor of slats in a frame, and a rail round it on posts."""
    if m.far:
        m.add('trim', box((half * 2, front - back, 0.18), (0, (front + back) / 2, z - 0.06), BLACK))
        return
    for high, thick in ((z, 0.022), (z + 0.1, 0.02)):
        m.add('trim', pipe(loop_of(front, back, half, high, steps=1), thick, BLACK, 4, loop=True), 70)
    for k in range(4):
        m.add('trim', box((half * 2, 0.07, 0.022), (0, back + 0.2 + (front - back - 0.4) * k / 3, z), BLACK))
    for y in (back + 0.14, (front + back) / 2, front - 0.14):
        m.add('trim', mirrored(bar((half, y, ROOF), (half, y, z + 0.1), 0.045, 0.035, BLACK, up=(0, 1, 0))))


def build(m):
    far = m.far
    m.add('painted', tub(far))
    # Broad arches in its own paint, over tyres that stand out past the body.
    for y in (FRONT_AXLE, REAR_AXLE):
        m.add('painted', mirrored(flare(y, RADIUS, colour=PAINT, feet=(0.98, 0.94), far=far, thick=0.1, inside=0.8, outside=1.15, droop=(0.03, 0.09), **ARCH)), 50)
    m.add('painted', cabin(far))
    screen, screen_origin, length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
    flank, origin = side_plane(HALF - 0.015, 0, 0)
    if far:
        far_windows(m)
    else:
        m.add('glass', paint(shrink(cabin(far, plain=True), 0.02), GLASS))
        shaped = dict(half=HALF - 0.015, **SHAPE)
        for one in WINDOWS:
            m.add('trim', rides(surround(one, flank, origin, 0.02, 0.005, SEAL, steps=1), **shaped), casts=False)
        m.add('trim', rides(surround(windscreen(length), screen, screen_origin, 0.018, 0.005, SEAL, both=False, steps=1), **shaped), casts=False)
        outline, back, back_origin = rear()
        m.add('trim', rides(surround(outline, back, back_origin, 0.018, 0.005, SEAL, both=False, steps=1), **shaped), casts=False)
        face(m)
        bull_bar(m)

    # Underneath: the frame, the axles and the long springs that a raised one shows.
    m.add('trim', prism([(NOSE - 0.1, 0.98), (NOSE - 0.3, 0.74), (TAIL + 0.35, 0.74), (TAIL + 0.1, 0.95)], -0.44, 0.44, CHASSIS))
    for y in (FRONT_AXLE, REAR_AXLE):
        axle(m, y, RADIUS, 0.78, tube=0.065, diff=0.17, offset=0.22 if y > 0 else 0.0)
        if not far:
            m.add('trim', mirrored(pipe([(0.42, y, RADIUS), (0.42, y, 1.0)], 0.075, '#b04a35', 5)), 70)
    bumper(m, NOSE - 0.04, 0.14, 0.92, 0.2, 0.9, BLACK, corner=0.12, edge=0.02)
    bumper(m, TAIL + 0.02, 0.16, 0.96, 0.18, 0.92, BLACK, facing=-1, corner=0.05, edge=0.02)

    # A tube to step on under each side.
    if not far:
        tubes(m, 'trim', [[(0.8, 0.72, 0.86), (1.02, 0.66, 0.8), (1.02, -0.62, 0.8), (0.8, -0.7, 0.86)]], 0.04, BRIGHT, 5, both=True)
        for y in (0.4, -0.35):
            m.add('trim', mirrored(box((0.3, 0.05, 0.04), (0.88, y, 0.81), CHASSIS)))
        # The back: a door on hinges, the lamps in the corners.
        rear_plane, rear_origin, _ = raked_plane((TAIL - 0.02, 0), (TAIL - 0.02, 1), -1)
        m.add('trim', mirrored(box((0.02, 0.1, 0.05), (HALF + 0.004, 1.94, 1.36), AMBER)), casts=False)
    square_lamp(m, 'lamp.tail', (0.81, TAIL - 0.01, 1.33), (0.13, 0.3), -1)
    square_lamp(m, 'lamp.reverse', (0.6, TAIL - 0.01, 1.12), (0.16, 0.07), -1, lens=WHITE)
    if far:
        m.add('trim', move(lathe([(0, -TYRE / 2), (RADIUS, -TYRE / 2), (RADIUS, TYRE / 2), (0, TYRE / 2)], 8, BLACK, axis=1), (0.12, TAIL - 0.1 - TYRE / 2, 1.52)))
        m.add('trim', move(lathe([(0, 0.05), (0.12, 0.05), (0.12, -0.32), (0, -0.32)], 8, BLACK, axis=1), (0.12, TAIL, 1.52)))
        m.add('trim', box((0.9, 0.07, 0.08), (0.3, TAIL - 0.07, 1.2), BLACK))

    mirror(m, (HALF - 0.03, 0.6, 1.7), 0.16, (0.2, 0.17), BLACK)
    handle(m, (HALF + 0.01, -0.24, 1.48), 0.16, BLACK)
    handle(m, (HALF + 0.01, -1.12, 1.48), 0.16, BLACK)
    wipers(m, screen, screen_origin + screen[1] * 0.06, 0.66)
    snorkel(m, [(0.93, 1.2, 1.44), (0.965, 1.14, 1.5), (0.95, 0.98, 1.68), (0.86, 0.38, 2.22), (0.86, 0.35, 2.34)], (0.86, 0.35, 2.4), BLACK, 0.036)
    mud_flap(m, (0.94, FRONT_AXLE - 0.76, 0.98), (0.42, 0.36))
    mud_flap(m, (0.94, REAR_AXLE - 0.76, 0.98), (0.42, 0.42))
    exhaust(m, (-0.6, -1.9, 0.82), (-0.6, TAIL - 0.1, 0.84), 0.04)

    # The rack: lamps along its front, then a chest, cans and a tent.
    z = ROOF + 0.17
    roof_rack(m, 0.22, -2.1, 0.74, z)
    m.add('trim', box((1.36, 0.06, 0.06), (0, 0.3, z + 0.02), BLACK))
    for x in (0.18, 0.53):
        round_lamp(m, 'lamp.head', (x, 0.33, z + 0.15), 0.105, bezel=BLACK, lens=WARM, proud=0.06, sides=4 if far else 7)
        if not far:
            m.add('trim', mirrored(box((0.03, 0.05, 0.12), (x, 0.31, z + 0.05), BLACK)))
    chest = box((0.92, 0.62, 0.34), (0.16, -0.5, z + 0.19), CHEST)
    m.add('cargo', chest if far else soften(chest, 0.035, 1))
    if not far:
        m.add('cargo', box((0.94, 0.64, 0.02), (0.16, -0.5, z + 0.28), '#b98722'))
        roll = lathe([(0, -0.62), (0.13, -0.62), (0.15, -0.5), (0.15, 0.5), (0.13, 0.62), (0, 0.62)], 8, CANVAS, axis=0)
        m.add('cargo', move(roll, (0, -1.72, z + 0.165)), 60)
        for x in (-0.32, 0.32):
            m.add('cargo', move(lathe([(0.153, -0.03), (0.158, -0.03), (0.158, 0.03), (0.153, 0.03)], 8, '#e9e2cf', axis=0), (x, -1.72, z + 0.165)), casts=False)
        # A shovel along the other side of the chest.
        m.add('cargo', bar((-0.52, 0.0, z + 0.05), (-0.52, -1.1, z + 0.05), 0.035, 0.035, '#a9814f'))
        m.add('cargo', soften(box((0.22, 0.3, 0.02), (-0.52, -1.22, z + 0.05), BRIGHT), 0.006, 1))
    for x in (-0.16, 0.16):
        can(m, 'cargo', (x, -1.18, z + 0.02))
    aerial(m, (0.86, 0.9, 1.6), 1.5, 5)
    aerial(m, (-0.7, -2.1, ROOF), 1.1, 6)

    if far:
        # A tyre and a rim each, with fewer sides than the kit's.
        for y in (FRONT_AXLE, REAR_AXLE):
            m.add('trim', mirrored(move(lathe([(0, -TYRE / 2), (RADIUS, -TYRE / 2), (RADIUS, TYRE / 2), (0, TYRE / 2)], 10, BLACK, axis=0), (TRACK, y, RADIUS))))
            m.add('trim', mirrored(move(lathe([(0, 0), (RIM, 0), (RIM, TYRE / 2 + 0.015), (0, TYRE / 2 + 0.015)], 7, RIMS['colour'], axis=0), (TRACK, y, RADIUS))))
    else:
        # One wheel five times over: it only ever stands here, so those on the left are the right one turned round, and so is the spare.
        m.stand('wheel.fr', wheel(RADIUS, TYRE, RIM, TYRES, RIMS), (TRACK, FRONT_AXLE, RADIUS))
        for name, x, y in (('wheel.rr', TRACK, REAR_AXLE), ('wheel.fl', -TRACK, FRONT_AXLE), ('wheel.rl', -TRACK, REAR_AXLE)):
            m.stand(name, None, (x, y, RADIUS), like='wheel.fr', turn=(0, 0, 0 if x > 0 else 180))
        m.stand('wheel.spare', None, (0.12, TAIL - 0.1 - TYRE / 2, 1.52), like='wheel.fr', turn=(0, 0, -90))

    m.point('plate.front', (0, NOSE + 0.101, 0.92))
    m.point('plate.rear', (-0.52, TAIL - 0.141, 0.96), (0, 0, 180))
    m.point('hitch', (0, TAIL - 0.2, 0.82), (0, 0, 180))
    m.point('lamp.beam', (0, NOSE + 0.3, 1.22))
    m.point('seat', (-0.42, 0.0, 1.78))


make('machine', build, __file__)
