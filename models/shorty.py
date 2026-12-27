# The shorty: a small, square, upright 4x4 with flat sides, round lamps in a black face, its bonnet
# a flat lid from side to side, square black brows over its wheels, black bumpers with the tail
# lamps let into the back one, a thin black roof and its spare wheel on the back door.
# Blender -b --factory-startup -P models/shorty.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.fourbyfour import CHASSIS, SOFT, axle, let_in, side  # noqa: E402
from kit.vehicle.trail import country_spare, country_wheels, frame, hull, lying, rectangle, seams, surround  # noqa: E402

PAINT = '#ffffff'
CREASE = '#a8a8a8'  # a darker shade of the paint
GLASS = '#16232a'
LID = '#25292c'
BLACK = '#24282b'
PLASTIC = '#2f3437'
FACE = '#1d2022'
RIB = '#30363a'
HOLLOW = '#0d0f10'
SEAL = '#1b1e20'
ALLOY = '#737b7f'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.125, -1.125, 0.705
RADIUS, TYRE, RIM = 0.385, 0.23, 0.215
RIMS = dict(style='spoked', colour=ALLOY, spokes=5, dish=0.05, segments=14, blocks=15)

# The lower body: half its width, the heights of its sill and of the belt under the windows, its ends.
HALF, SILL, BELT = 0.7375, 0.54, 1.15
NOSE, TAIL = 1.565, -1.6
# The cabin stands in a little from the belt and leans in to the roof.
CABIN_HALF, TOP = 0.728, 1.69
LEAN = line((BELT, 0.0), (1.24, 0.008), (TOP, 0.062))
SCREEN_FOOT, SCREEN_TOP = (0.572, 1.295), (0.352, TOP)
BACK_FOOT, BACK_TOP = (TAIL, BELT), (-1.523, TOP)
# The door: its front edge, its back edge, its foot.
DOOR_FRONT, DOOR_BACK, DOOR_FOOT = 0.595, -0.606, 0.565

# The wheel arches: the opening's half width and rise over the axle, and the black brow round it.
ARCH = dict(half=0.442, rise=0.5, power=3.2)
BROW = dict(thick=0.09, inside=0.64, outside=0.8225, droop=(0.03, 0.04))

SIDE_WINDOW = rectangle((-1.037, 1.44), (0.635, 0.395), 0.05)
DOOR_WINDOW = [(0.478, 1.19, 0.03), (0.262, 1.642, 0.04), (-0.504, 1.642, 0.045), (-0.504, 1.232, 0.045), (0.09, 1.232, 0.06), (0.19, 1.19, 0.06)]


def tub(far):
    """The lower body, from the face to the tail."""

    def corner(edge):
        at = middle(edge)
        return runs(edge, 2, 0.1) and at.y > NOSE - 0.01

    def stern(edge):
        return runs(edge, 2, 0.1) and middle(edge).y < TAIL + 0.01

    def rolled(edge):
        at = middle(edge)
        return abs(abs(at.x) - HALF) < 1e-3 and at.z > BELT - 0.03 and not corner(edge)

    def cuts(solid):
        arches([solid], [(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)], inner=0.42, far=far, **ARCH)
        if far:
            return
        flank, origin = side_plane(HALF, 0, 0)
        # The edge of the back door goes on down to the bumper.
        behind, behind_origin, _ = raked_plane((TAIL, 0), (TAIL, 1), -1)
        groove(solid, [(0.61, 0.81), (0.61, 1.12)], behind, behind_origin, both=False, width=0.012)
        groove(solid, [(0.61, 1.11), (0.61, 1.17)], behind, behind_origin, both=False, width=0.015, depth=0.03)
        # The crease along the foot of the door.
        groove(solid, [(DOOR_FRONT - 0.012, 0.7), (DOOR_BACK + 0.012, 0.7)], flank, origin, width=0.014, depth=0.007, colour=CREASE)
        seams(solid, [[(DOOR_FRONT, 1.115), (DOOR_FRONT, DOOR_FOOT, 0.03), (DOOR_BACK, DOOR_FOOT, 0.09), (DOOR_BACK, 1.115)]], flank, origin)
        for y in (DOOR_FRONT, DOOR_BACK):
            groove(solid, [(y, 1.1), (y, 1.17)], flank, origin, width=0.015, depth=0.03)

    return panel(
        [(NOSE, 0.85), (NOSE, 1.145), (0.55, BELT), (TAIL, BELT), (TAIL, 0.79), (-1.545, 0.79), (-1.0, SILL), (1.0, SILL), (1.47, 0.85)],
        HALF,
        PAINT,
        far,
        edge=0.01,
        corners=[(corner, 0.075, 3), (stern, 0.035, 3), (rolled, 0.014, 2)],
        cuts=cuts,
        pitch=0,
    )


def bonnet(far):
    """The bonnet: a flat lid from one side to the other, its foot level and its top falling to the nose."""

    front, turn = NOSE - 0.012, 0.075

    def plan(y):  # round at the nose, as the face under it is
        into = max(0.0, y - (front - turn))
        return HALF - 0.004 - turn + max(0.0, turn**2 - into**2) ** 0.5

    def rolled(edge):
        at = middle(edge)
        return runs(edge, 1, 0.3) and at.z > 1.165 and abs(at.x) > 0.5

    return panel(
        [(front, 1.158), (front, 1.18, 0.01), (1.46, 1.196), (1.1, 1.25), (0.735, 1.293), (0.56, 1.303), (0.56, 1.158)],
        HALF - 0.004,
        PAINT,
        far,
        edge=0.007,
        corners=[(rolled, 0.03, 3)],
        slices={0: [-0.52, -0.46, 0, 0.46, 0.52], 1: [front - turn, front - 0.045, front - 0.02, front - 0.006]},
        plan=plan,
        pitch=0,
        lean=line((1.16, 0.0), (1.3, 0.05)),
        crown=lambda u, y: 0.012 * (1 - step(0.62, 0.72, abs(u))) + 0.008 * (1 - u * u),
    )


def windscreen(length):
    return [(-0.635, 0.02, 0.03), (0.635, 0.02, 0.03), (0.6, length - 0.03, 0.05), (-0.6, length - 0.03, 0.05)]


def back_window(length):
    return [(-0.56, 0.1, 0.05), (0.49, 0.1, 0.05), (0.47, length - 0.1, 0.05), (-0.54, length - 0.1, 0.05)]


def cabin(far, plain=False):
    def cuts(solid):
        flank, origin = side_plane(CABIN_HALF, 0, 0)
        screen, screen_origin, length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        back, back_origin, rise = raked_plane(BACK_FOOT, BACK_TOP, -1)
        window(solid, DOOR_WINDOW, flank, origin, far=far)
        window(solid, SIDE_WINDOW, flank, origin, far=far)
        window(solid, windscreen(length), screen, screen_origin, both=False, far=far)
        window(solid, back_window(rise), back, back_origin, both=False, far=far)
        if far:
            return
        door = [(DOOR_FRONT, 1.12), (DOOR_FRONT, 1.16), (DOOR_FRONT - 0.045, 1.215), (0.318, 1.676), (DOOR_BACK, 1.676), (DOOR_BACK, 1.12)]
        seams(solid, [door], flank, origin)
        # The back door opens on hinges at the right.
        groove(solid, [(0.61, -0.02), (0.61, rise + 0.02)], back, back_origin, both=False, width=0.012)

    return panel(
        [(0.62, 1.1), (0.62, 1.24), SCREEN_FOOT, SCREEN_TOP, BACK_TOP, BACK_FOOT, (TAIL + 0.01, 1.1)],
        CABIN_HALF,
        PAINT,
        far or plain,
        edge=0.014,
        corners=[(lambda e: runs(e, 2, 0.35) and abs(middle(e).x) > 0.5, 0.035, 3)],
        cuts=None if plain else cuts,
        pitch=0,
        lean=LEAN,
    )


def roof(far):
    """The roof: a thin lid with a gutter down each side and a lip over the back window."""
    if far:
        curve = [(1, 0), (0.93, 0.9), (0, 1.3)]
        stations = [(0.36, 0.65, 0.01), (0.25, 0.69, 0.04), (-1.5, 0.69, 0.045), (-1.56, 0.68, 0.01)]
    else:
        curve = [(1, 0), (0.985, 0.45), (0.95, 0.85), (0.89, 1), (0.45, 1.25), (0, 1.35)]
        stations = [
            (0.372, 0.63, 0.0),
            (0.362, 0.662, 0.014),
            (0.32, 0.685, 0.028),
            (0.15, 0.692, 0.042),
            (-0.5, 0.694, 0.052),
            (-1.38, 0.694, 0.05),
            (-1.5, 0.692, 0.036),
            (-1.54, 0.685, 0.018),
            (-1.55, 0.67, 0.0),
        ]
    return hull(stations, 1.682, curve, LID, lip=0.026)


def face(m, body):
    """The black face across the nose and round its corners, with five upright slots between the lamps."""
    outline = [(-0.715, 1.108, 0.02), (0.715, 1.108, 0.02), (0.715, 0.965, 0.03), (0.63, 0.882, 0.03), (-0.63, 0.882, 0.03), (-0.715, 0.965, 0.03)]
    plate = lying(body, outline, FRONT, (0, NOSE, 0), 0.062, 0.009, FACE, both=False)
    m.add('trim', plate, 30, casts=False)
    y = NOSE + 0.009
    for k in range(5):
        x = (k - 2) * 0.132
        m.add('trim', prism(rounded(rectangle((x, 0.995), (0.066, 0.142), 0.006), 2), -0.01, 0.004, HOLLOW, FRONT, (0, y, 0)), casts=False)
        rim = rectangle((x, 0.995), (0.066, 0.142), 0.006)
        m.add('trim', surround(rim, FRONT, (0, y, 0), 0.011, 0.012, RIB, both=False, steps=1), SOFT, casts=False)
    round_lamp(m, 'trim', (0.645, NOSE - 0.012, 1.03), 0.028, bezel=FACE, lens=AMBER, proud=0.036, sides=8)


def front_bumper(m):
    """The deep black front bumper, wrapped round to the brows, with a mouth, fog lamps and a chin."""
    bar_of = [(0.812, 1.475), (0.812, 1.53), (0.715, 1.63), (0.6, 1.655)]
    outline = bar_of + [(-x, y) for x, y in reversed(bar_of)]
    solid = prism(outline, 0.575, 0.848, PLASTIC, ABOVE)
    if not m.far:
        soften(solid, 0.02, 2)
        frame(solid, rectangle((0, 0.788), (0.78, 0.074), 0.015), 0.03, HOLLOW, 1.655)
        for x in (-0.53, 0.53):
            frame(solid, rectangle((x, 0.725), (0.15, 0.14), 0.02), 0.02, BLACK, 1.655)
    m.add('trim', solid)
    m.add('trim', prism([(0.62, 1.4), (0.6, 1.6), (-0.6, 1.6), (-0.62, 1.4)], 0.515, 0.6, BLACK, ABOVE))
    if not m.far:
        for k in (-1, 0, 1):
            m.add('trim', box((0.014, 0.012, 0.09), (k * 0.195, 1.638, 0.788), RIB), casts=False)
        m.add('trim', box((0.8, 0.012, 0.012), (0, 1.636, 0.788), RIB), casts=False)
        round_lamp(m, 'trim', (0.53, 1.632, 0.725), 0.044, bezel=BLACK, lens=WHITE, proud=0.03, sides=10)


def back_bumper(m):
    """The back bumper, with the lamps let into it: red to the outside, white to the inside."""
    bar_of = [(0.812, -1.5), (0.812, -1.6), (0.73, -1.685), (0.66, -1.695)]
    outline = bar_of + [(-x, y) for x, y in reversed(bar_of)]
    solid = prism(outline, 0.55, 0.8, PLASTIC, ABOVE)
    if not m.far:
        soften(solid, 0.02, 2)
    m.add('trim', solid)
    square_lamp(m, 'lamp.tail', (0.577, -1.692, 0.69), (0.15, 0.105), -1, housing=BLACK, proud=0.014, rim=0.012)
    square_lamp(m, 'lamp.reverse', (0.413, -1.692, 0.69), (0.15, 0.105), -1, housing=BLACK, lens=WHITE, proud=0.014, rim=0.012)


def build(m):
    far = m.far
    body = tub(far)
    if not far:
        face(m, body)
        # The fuel flap, on the right alone.
        let_in(m, 'painted', body, rectangle((-0.76, 1.035), (0.15, 0.13), 0.02), side(1), (HALF, 0, 0), PAINT, gap=0.008, depth=0.012, proud=0.001)
    m.add('painted', body)
    lid = bonnet(far)
    if not far:  # the dark gaps that it closes on
        flank, origin = side_plane(HALF, 0, 0)
        m.add('trim', lying(lid, [(0.72, 1.163), (0.729, 1.163), (0.771, 1.32), (0.762, 1.32)], flank, origin, 0.12, 0.002, SEAL), casts=False)
        m.add('trim', soften(box((HALF * 2 - 0.02, NOSE - 0.6, 0.03), (0, (NOSE + 0.6) / 2 - 0.02, 1.148), SEAL), 0.06, 2, where=lambda e: runs(e, 2, 0.1)), casts=False)
    m.add('painted', lid, 30)
    for y in (FRONT_AXLE, REAR_AXLE):
        feet = (0.845, 0.5) if y > 0 else (0.5, 0.79)
        m.add('trim', mirrored(flare(y, RADIUS, colour=PLASTIC, feet=feet, far=far, **ARCH, **BROW)), 50)

    # The cabin, its glass, the rubber round it, and the roof.
    m.add('painted', cabin(far))
    screen, screen_origin, length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
    back, back_origin, rise = raked_plane(BACK_FOOT, BACK_TOP, -1)
    if not far:
        m.add('glass', paint(shrink(cabin(far, plain=True), 0.018), GLASS))
        m.add('trim', rides(surround(windscreen(length), screen, screen_origin, 0.018, 0.005, SEAL, both=False), CABIN_HALF, lean=LEAN), casts=False)
        m.add('trim', rides(surround(back_window(rise), back, back_origin, 0.014, 0.005, SEAL, both=False), CABIN_HALF, lean=LEAN), casts=False)
        # The black cowl at the foot of the screen, and three louvres either side of it.
        m.add('trim', box((1.2, 0.09, 0.02), (0, 0.6, 1.304), BLACK), casts=False)
        for k in range(3):
            m.add('trim', mirrored(box((0.012, 0.075, 0.009), (HALF - 0.008, 0.665, 1.185 + k * 0.022), BLACK)), SOFT, casts=False)
        # A small lamp over the front wheels, and the lamp over the back window.
        m.add('trim', mirrored(box((0.02, 0.05, 0.032), (HALF + 0.003, 0.7, 0.99), AMBER)))
    m.add('trim', roof(far))

    # Under the body: the frame, the black sills, the axles.
    m.add('trim', prism([(1.5, 0.56), (1.35, 0.42), (-1.35, 0.42), (-1.52, 0.56), (-1.52, 0.7), (1.5, 0.7)], -0.36, 0.36, CHASSIS))
    m.add('trim', mirrored(box((0.2, 1.24, 0.075), (HALF - 0.09, 0, 0.507), PLASTIC)), SOFT)
    for y in (FRONT_AXLE, REAR_AXLE):
        axle(m, y, RADIUS, 0.6, tube=0.045, diff=0.12, offset=0.16)

    front_bumper(m)
    back_bumper(m)
    round_lamp(m, 'lamp.head', (0.505, NOSE - 0.008, 0.997), 0.092, bezel=RIB, proud=0.036, sides=16)
    country_spare(m, (0, TAIL - 0.105 - TYRE / 2, 1.13), RADIUS, TYRE, RIM, RIMS)

    # Hinges, mirrors, handles and mud flaps.
    if not far:
        m.add('trim', move(lathe([(0, 0.02), (0.09, 0.02), (0.09, -0.2), (0, -0.2)], 8, BLACK, axis=1), (0, TAIL, 1.13)))
        for z in (0.95, 1.21):
            m.add('trim', box((0.12, 0.03, 0.075), (0.62, TAIL - 0.004 + max(0, z - BELT) * 0.143, z), BLACK))
        m.add('trim', box((0.13, 0.025, 0.035), (-0.05, -1.526, 1.648), RED))
    mirror(m, (0.725, 0.455, 1.215), 0.09, (0.17, 0.165), BLACK)
    handle(m, (HALF + 0.01, -0.43, 1.06), 0.15, BLACK)
    wipers(m, screen, screen_origin + screen[1] * 0.02, 0.54)
    mud_flap(m, (0.705, -1.53, 0.56), (0.23, 0.22))
    exhaust(m, (0.42, -1.35, 0.47), (0.42, -1.72, 0.47), 0.028)

    # The rack and what rides on it.
    rack(m, 0.02, -1.46, 0.6, 1.855, 1.745, BLACK, rail=0.075, bars=4)
    duffel(m, (-0.1, -1.04, 1.868), (0.88, 0.56, 0.28))
    crate(m, (0.2, -0.32, 1.868), (0.52, 0.5, 0.24))

    country_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, RIMS)

    m.point('plate.front', (0, 1.656, 0.672))
    m.point('plate.rear', (0, -1.696, 0.675), (0, 0, 180))
    m.point('hitch', (0, -1.75, 0.48), (0, 0, 180))
    m.point('winch', (0, 1.68, 0.6))
    m.point('lamp.beam', (0, NOSE + 0.05, 0.997))
    m.point('seat', (-0.33, -0.05, 1.32))
    m.point('rack', (0, -0.72, 1.873))
    m.point('flag', (0.52, -1.4, 1.94))
    m.point('teddy', (-0.32, -0.08, 1.873))


make('garage', build, __file__)
