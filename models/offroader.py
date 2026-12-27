# The off-roader: a short, upright, flat-sided 4x4 with a rolled shoulder along its body, a
# bonnet standing proud of its wings, round lamps in black plates, black brows over its wheels
# and a white metal roof, with a spare wheel on its back door and a rack on its roof.
# Blender -b --factory-startup -P models/offroader.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.fourbyfour import CHASSIS, SOFT, axle  # noqa: E402
from kit.vehicle.skin import FAR_PANE  # noqa: E402
from kit.vehicle.trail import country_spare, country_wheels, frame, hull, lying, rectangle, seams, surround  # noqa: E402

PAINT = '#ffffff'
CREAM = '#ece6d4'
GLASS = '#16232a'
BLACK = '#24282b'
BROWS = '#2c3033'
SLAT = '#464c50'
HOLLOW = '#15181a'
SEAL = '#1b1e20'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.25, -1.25, 0.8
RADIUS, TYRE, RIM = 0.47, 0.29, 0.25
RIMS = dict(colour=CREAM, windows=8, dish=0.055, hub=0.075, sunk=0.03)

# The lower body: half its width, the height of its sill, the shoulder along its top, its ends.
HALF, SILL, SHOULDER = 0.89, 0.65, 1.325
NOSE, TAIL = 1.8, -1.93
# The cabin stands in from the shoulder and leans in a little to the gutter.
CABIN_HALF, GUTTER = 0.848, 1.985
LEAN = line((SHOULDER, 0.0), (GUTTER, 0.03))
SCREEN_FOOT, SCREEN_TOP = (0.575, 1.44), (0.325, GUTTER)
# The door: its front edge, its back edge, its foot.
DOOR_FRONT, DOOR_BACK, DOOR_FOOT = 0.515, -0.41, 0.74

# The middle of the spare wheel, which hangs a little to the left on the back door.
SPARE = (-0.08, 1.33)

# The wheel arches: the opening's half width and rise over the axle, and the black brow round it.
ARCH = dict(half=0.455, rise=0.6, power=2.7)
BROW = dict(thick=0.085, inside=0.78, outside=0.95, droop=(0.03, 0.045))

SIDE_WINDOW = rectangle((-1.135, 1.705), (1.13, 0.42), 0.055)
DOOR_WINDOW = [(0.425, 1.445, 0.03), (0.215, 1.925, 0.04), (-0.335, 1.925, 0.05), (-0.335, 1.445, 0.04)]
CORNER_WINDOW = rectangle((0.655, 1.7), (0.15, 0.42), 0.05)
BACK_WINDOW = rectangle((0, 1.725), (0.78, 0.5), 0.06)
ROOF_WINDOW = [(-0.78, 2.062, 0.03), (-1.62, 2.062, 0.03), (-1.62, 2.142, 0.03), (-0.78, 2.142, 0.03)]


def tub(far):
    """The lower body, from the faces of the wings to the tail."""

    def rolled(edge):
        at = middle(edge)
        return abs(abs(at.x) - HALF) < 1e-4 and (at.z > 1.2 or at.y > NOSE - 0.02 or at.y < TAIL + 0.02)

    def cuts(solid):
        arches([solid], [(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)], inner=0.5, far=far, **ARCH)
        if far:
            return
        # The black plates that the lamps sit in.
        for side in (-1, 1):
            frame(solid, rectangle((side * 0.655, 1.03), (0.39, 0.36), 0.035), 0.012, BLACK, NOSE)
        # Room for the grille, which stands ahead of the radiator.
        frame(solid, rectangle((0, 1.035), (0.86, 0.37)), 0.07, HOLLOW, NOSE)
        flank, origin = side_plane(HALF, 0, 0)
        seams(solid, [[(DOOR_FRONT, 1.27), (DOOR_FRONT, DOOR_FOOT, 0.03), (DOOR_BACK, DOOR_FOOT, 0.03), (DOOR_BACK, 1.27)]], flank, origin)
        # Over the rolled shoulder the edges of the door run deeper, to follow it in.
        for y in (DOOR_FRONT, DOOR_BACK):
            groove(solid, [(y, 1.25), (y, 1.34)], flank, origin, width=0.015, depth=0.05)
        # The vents behind the front wheels, and the filler's hollow over the back ones.
        window(solid, rectangle((0.68, 1.17), (0.1, 0.17), 0.02), flank, origin, 0.012, colour=HOLLOW)
        window(solid, rectangle((-1.79, 1.13), (0.085, 0.24), 0.04), flank, origin, 0.05, colour=HOLLOW)

    return panel(
        [(NOSE, 0.79), (NOSE, 1.3, 0.09), (0.57, SHOULDER), (TAIL, SHOULDER), (TAIL, 0.73), (-1.72, SILL), (1.0, SILL), (1.71, 0.79)],
        HALF,
        PAINT,
        far,
        edge=0.012,
        corners=[(rolled, 0.05, 3)],
        cuts=cuts,
        pitch=0,
    )


def cabin(far, plain=False):
    def cuts(solid):
        flank, origin = side_plane(CABIN_HALF, 0, 0)
        screen, screen_origin, length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        back, back_origin, _ = raked_plane((TAIL, 0), (TAIL, 1), -1)
        window(solid, DOOR_WINDOW, flank, origin)
        window(solid, SIDE_WINDOW, flank, origin)
        window(solid, windscreen(length), screen, screen_origin, both=False)
        window(solid, CORNER_WINDOW, back, back_origin)
        door = [(DOOR_FRONT, 1.3), (DOOR_FRONT - 0.02, 1.47), (0.29, 1.965), (DOOR_BACK, 1.965), (DOOR_BACK, 1.3)]
        seams(solid, [door], flank, origin)

    # Far off the lower body has no rolled edge, and the foot of the cabin's back leans in behind it.
    foot = [(TAIL, SHOULDER), (TAIL + 0.01, 1.28)] if far else [(TAIL, 1.28)]
    return panel(
        [(SCREEN_FOOT[0], 1.28), SCREEN_FOOT, SCREEN_TOP, (TAIL, GUTTER), *foot],
        CABIN_HALF,
        PAINT,
        far or plain,
        edge=0.016,
        corners=[(upright, 0.035, 3)],
        cuts=None if plain or far else cuts,
        pitch=0,
        lean=LEAN,
    )


def far_windows(m, lid):
    """The windows of the far shape: thin panes lying on its plain cabin, and one on each shoulder of its roof."""
    flank, origin = side_plane(CABIN_HALF, 0, 0)
    screen, screen_origin, length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
    back, back_origin, _ = raked_plane((TAIL, 0), (TAIL, 1), -1)
    for outline, frame, at, both in (
        (DOOR_WINDOW, flank, origin, True),
        (SIDE_WINDOW, flank, origin, True),
        (windscreen(length), screen, screen_origin, False),
        (CORNER_WINDOW, back, back_origin, True),
        (BACK_WINDOW, back, back_origin, False),
    ):
        sheet = prism([p[:2] for p in outline], -0.03, 0.012, FAR_PANE, frame, at)
        m.add('trim', rides(mirrored(sheet) if both else sheet, CABIN_HALF, lean=LEAN))
    m.add('trim', lying(lid, [p[:2] for p in ROOF_WINDOW], flank, origin, 0.25, 0.012, FAR_PANE))


def windscreen(length):
    return [(-0.72, 0.125, 0.05), (0.72, 0.125, 0.05), (0.71, length - 0.045, 0.05), (-0.71, length - 0.045, 0.05)]


def roof(far):
    """The metal roof: it rises from the screen to its middle, then runs level to a round stern."""
    if far:
        curve = [(1, 0), (0.95, 0.75), (0.8, 1)]
        stations = [(0.35, 0.83, 0.03), (-0.55, 0.86, 0.185), (-1.86, 0.86, 0.185), (-1.95, 0.84, 0.02)]
    else:
        curve = [(1, 0), (0.988, 0.42), (0.965, 0.68), (0.93, 0.86), (0.88, 0.96), (0.8, 1.0), (0.4, 1.12), (0, 1.16)]
        stations = [
            (0.352, 0.80, 0.008),
            (0.345, 0.835, 0.026),
            (0.315, 0.855, 0.046),
            (0.26, 0.86, 0.06),
            (-0.15, 0.86, 0.128),
            (-0.5, 0.86, 0.176),
            (-0.72, 0.86, 0.185),
            (-1.8, 0.86, 0.185),
            (-1.875, 0.86, 0.168),
            (-1.92, 0.852, 0.13),
            (-1.943, 0.842, 0.075),
            (-1.95, 0.83, 0.0),
        ]
    return hull(stations, 1.98, curve, CREAM)


def face(m):
    """The grille's panel between the wings, and the lamps in their black plates."""
    centre = soften(box((0.9, 0.12, 0.5), (0, NOSE - 0.045, 1.04), PAINT), 0.008, 1)
    front = NOSE + 0.015
    frame(centre, rectangle((0, 1.035), (0.85, 0.36), 0.01), 0.04, HOLLOW, front)
    m.add('painted', centre)
    slats = [box((0.858, 0.024, 0.024), (0, front - 0.015, 0.882 + k * 0.0437), SLAT) for k in range(8)]
    m.add('trim', join(*slats), SOFT, casts=False)
    # Over the front wheels, a small lamp each side.
    m.add('trim', mirrored(box((0.02, 0.06, 0.035), (HALF + 0.004, 1.47, 1.22), AMBER)))
    round_lamp(m, 'trim', (0.79, NOSE - 0.012, 1.155), 0.036, bezel=SLAT, lens=WHITE, proud=0.03, sides=8)
    round_lamp(m, 'trim', (0.79, NOSE - 0.012, 0.96), 0.036, bezel=SLAT, lens=AMBER, proud=0.03, sides=8)


def bonnet(far):
    def rise(u, y):
        broad = 0.014 * (1 - u * u)
        return broad + 0.02 * (1 - step(0.44, 0.62, abs(u))) * (1 - step(1.0, 1.65, y))

    def along(edge):
        return runs(edge, 1, 0.2) and middle(edge).z > 1.33

    half = 0.735
    return panel(
        [(1.835, 1.27), (1.835, 1.308, 0.03), (1.76, 1.345), (1.65, 1.382), (1.5, 1.41), (1.2, 1.44), (0.575, 1.472), (0.48, 1.475), (0.48, 1.27)],
        half,
        PAINT,
        far,
        edge=0.014,
        corners=[(along, 0.05, 2)],
        slices={0: [-half * 0.62, -half * 0.44, 0, half * 0.44, half * 0.62], 1: [0.9, 1.1, 1.28, 1.45]},
        pitch=0,
        plan=line((0.48, half), (1.835, 0.475)),
        crown=rise,
    )


def back(m):
    """The back door in its raised frame, with its window, and the round lamps either side of it."""
    y = TAIL - 0.034
    door = prism(rounded([(-0.47, 0.87, 0.02), (0.47, 0.87, 0.02), (0.47, 2.085, 0.09), (-0.47, 2.085, 0.09)], 3), y, TAIL + 0.05, PAINT, FRONT)
    soften(door, 0.012, 1, where=lambda e: middle(e).y < y + 1e-4)
    rear, origin, _ = raked_plane((y, 0), (y, 1), -1)
    window(door, BACK_WINDOW, rear, origin, 0.02, both=False)
    m.add('painted', door)
    m.add('glass', pane(BACK_WINDOW, rear, origin, GLASS, sunk=0.012, both=False, deep=0.1))
    # Hinges down its right-hand side.
    for z in (1.12, 1.4, 1.9):
        m.add('trim', box((0.13, 0.024, 0.045), (0.5, y - 0.004, z), BLACK))
    round_lamp(m, 'lamp.tail', (0.68, TAIL, 0.985), 0.056, -1, bezel=BLACK, lens=RED, proud=0.05, sides=12)
    round_lamp(m, 'lamp.tail', (0.79, TAIL, 1.24), 0.038, -1, bezel=BLACK, lens=RED, proud=0.04, sides=10)
    round_lamp(m, 'trim', (0.8, TAIL, 0.985), 0.042, -1, bezel=BLACK, lens=AMBER, proud=0.04, sides=10)


def build(m):
    far = m.far
    m.add('painted', tub(far))
    for y in (FRONT_AXLE, REAR_AXLE):
        feet = (0.79, 0.67) if y > 0 else (0.67, 0.72)
        m.add('trim', mirrored(flare(y, RADIUS, colour=BROWS, feet=feet, far=far, **ARCH, **BROW)), 50)
    m.add('painted', bonnet(far), 30)

    # The cabin, its glass, the rubber round it, and the roof with a window let into each shoulder.
    m.add('painted', cabin(far))
    lid = roof(far)
    screen, screen_origin, length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
    if not far:
        flank, origin = side_plane(CABIN_HALF, 0, 0)
        m.add('glass', paint(shrink(cabin(far, plain=True), 0.018), GLASS))
        shaped = dict(half=CABIN_HALF, lean=LEAN)
        m.add('trim', rides(surround(SIDE_WINDOW, flank, origin, 0.022, 0.006, SEAL), **shaped), casts=False)
        m.add('trim', rides(mirrored(box((0.012, 0.024, 0.4), (CABIN_HALF - 0.014, -1.135, 1.705), SEAL)), **shaped), casts=False)
        m.add('trim', rides(surround(windscreen(length), screen, screen_origin, 0.016, 0.005, SEAL, both=False), **shaped), casts=False)
        m.add('trim', lying(lid, [(a, b, 0.045) for a, b in ((-0.755, 2.046), (-1.645, 2.046), (-1.645, 2.158), (-0.755, 2.158))], flank, origin, 0.25, 0.004, SEAL), casts=False)
        m.add('glass', lying(lid, ROOF_WINDOW, flank, origin, 0.25, 0.008, GLASS))
        # The rib along the side under the back window, and the vents' flaps under the screen.
        for side in (-1, 1):
            flap = rounded(rectangle((side * 0.37, 0.05), (0.66, 0.06), 0.012), 2)
            m.add('painted', prism(flap, -0.02, 0.01, PAINT, screen, screen_origin), casts=False)
        m.add('painted', rides(mirrored(box((0.02, 1.5, 0.026), (CABIN_HALF, -1.175, 1.405), PAINT)), **shaped), casts=False)
    else:
        far_windows(m, lid)
    m.add('trim', lid)

    # Under the body, and the bumpers.
    m.add('trim', prism([(1.8, 0.68), (1.6, 0.5), (-1.6, 0.5), (-1.88, 0.62), (-1.88, 0.8), (1.8, 0.8)], -0.42, 0.42, CHASSIS))
    bumper(m, NOSE - 0.01, 0.15, 0.655, 0.155, 0.95, BLACK, corner=0.035, edge=0.012)
    bumper(m, TAIL + 0.03, 0.08, 0.68, 0.17, 0.85, BLACK, facing=-1, corner=0.01, edge=0.01)
    for y in (FRONT_AXLE, REAR_AXLE):
        axle(m, y, RADIUS, 0.66, tube=0.05, diff=0.14, offset=0.2 if y > 0 else 0.1)

    if not far:
        face(m)
        back(m)
    round_lamp(m, 'lamp.head', (0.61, NOSE - 0.012, 1.055), 0.108, bezel='#3a4145', proud=0.036, sides=16)
    # The reversing lamp stands beside the left tail lamp.
    round_lamp(m, 'lamp.reverse', (0.572, TAIL, 0.985), 0.042, -1, bezel=BLACK, lens=WHITE, proud=0.04, sides=10)
    country_spare(m, (SPARE[0], TAIL - 0.05 - TYRE / 2, SPARE[1]), RADIUS, TYRE, RIM, RIMS)
    if not far:
        m.add('trim', move(lathe([(0, 0.02), (0.1, 0.02), (0.1, -0.15), (0, -0.15)], 8, BLACK, axis=1), (SPARE[0], TAIL - 0.03, SPARE[1])))

    # Mirrors on the doors' hinges, handles, the snorkel, mud flaps and the exhaust.
    mirror(m, (0.86, 0.45, 1.47), 0.13, (0.17, 0.24), BLACK)
    handle(m, (HALF + 0.012, -0.24, 1.17), 0.19, BLACK)
    wipers(m, screen, screen_origin + screen[1] * 0.12, 0.62)
    if not far:
        for z in (0.86, 1.375):
            x = HALF if z < 1.3 else CABIN_HALF
            m.add('trim', mirrored(box((0.03, 0.1, 0.05), (x + 0.004, DOOR_FRONT, z), BLACK)))
    snorkel(m, [(0.89, 0.72, 1.19), (0.935, 0.7, 1.24), (0.925, 0.62, 1.45), (0.885, 0.37, 2.0), (0.885, 0.36, 2.12)], (0.885, 0.355, 2.17), BLACK, 0.034)
    mud_flap(m, (0.8, 0.7, 0.68), (0.29, 0.26))
    mud_flap(m, (0.8, TAIL + 0.03, 0.72), (0.29, 0.36))
    exhaust(m, (-0.55, -1.6, 0.55), (-0.55, TAIL - 0.06, 0.52), 0.035)
    aerial(m, (-0.8, 0.74, 1.32), 0.6, 4)

    # The rack and what rides on it.
    rack(m, 0.12, -1.82, 0.76, 2.285, 2.05, BLACK, rail=0.1)
    duffel(m, (-0.12, -1.2, 2.3), (1.06, 0.68, 0.34))
    crate(m, (0.28, -0.36, 2.3), (0.62, 0.64, 0.28))

    country_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, RIMS)

    # The plates lie on the bumpers' flat faces; the back one beside the spare wheel, not under it.
    m.point('plate.front', (0, NOSE + 0.141, 0.732))
    m.point('plate.rear', (-0.5, TAIL - 0.051, 0.765), (0, 0, 180))
    m.point('hitch', (0, TAIL - 0.12, 0.6), (0, 0, 180))
    m.point('winch', (0, NOSE + 0.16, 0.68))
    m.point('lamp.beam', (0, NOSE + 0.05, 1.055))
    m.point('seat', (-0.38, -0.02, 1.5))
    m.point('rack', (0, -0.85, 2.305))
    m.point('flag', (0.66, -1.76, 2.4))
    m.point('teddy', (-0.38, -0.02, 2.305))


make('garage', build, __file__)
