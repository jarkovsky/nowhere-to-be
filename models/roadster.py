# The roadster: a little open two-seater from the end of the eighties, low and soft as a pebble.
# A long bonnet that falls to a round nose with an oval mouth, lamps that pop up out of it, a
# short tail with rounded lamps, a body-coloured screen frame and the hood folded behind the seats.
# Blender -b --factory-startup -P models/roadster.py
import math
import os
import sys

from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.people.builds import WOMAN  # noqa: E402
from kit.people.seated import at_the_wheel, on_the_rim  # noqa: E402
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.cars import plate_holder, seat, stand_wheels, steering_wheel  # noqa: E402
from kit.vehicle.skin import Skin, curve, thinned, tidy_flat, whole  # noqa: E402
from kit.vehicle.smallcars import band, belted, edging, egg, fat_spoked_rim, lay, screen  # noqa: E402
from kit.vehicle.wheel import facing_left  # noqa: E402

PAINT, GLASS = '#ffffff', '#16232a'
BLACK, INSIDE, SEAT, HOOD, SILL = '#17191b', '#25292c', '#34393d', '#26292c', '#202325'
ALLOY, CHROME = '#c6cac8', '#c9cdc6'
CLEAR, AMBER, MARKER, DARK_RED = '#cfd6d6', '#e08a2c', '#8f2a20', '#5a1715'

FRONT_AXLE, REAR_AXLE, TRACK = 1.1325, -1.1325, 0.715
RADIUS, TYRE, RIM = 0.295, 0.195, 0.188
FRONT_ARCH = dict(half=0.345, rise=0.325, power=2.1)
REAR_ARCH = dict(half=0.345, rise=0.350, power=2.1)

# --- The body -------------------------------------------------------------------------------
# Half its outline seen from above, at its widest, from the middle of the nose to the middle of the tail.
ACROSS = 4
PLAN = [
    (0, 1.970), (0.20, 1.962), (0.40, 1.935), (0.58, 1.875), (0.70, 1.785), (0.772, 1.66), (0.812, 1.48), (0.830, 1.22), (0.836, 0.90),
    (0.8375, 0.5), (0.8375, 0.1), (0.8375, -0.3), (0.8375, -0.7), (0.836, -1.1), (0.828, -1.42), (0.806, -1.65), (0.766, -1.80),
    (0.68, -1.895), (0.55, -1.945), (0.38, -1.972), (0.19, -1.983), (0, -1.985),
]
# The tops of the wings, the doors and the haunches, and the middle of the bonnet and the boot.
EDGE = curve((-1.835, 0.792), (-1.70, 0.814), (-1.36, 0.835), (-1.0, 0.832), (-0.57, 0.820), (0.43, 0.812), (0.75, 0.800), (1.2, 0.745), (1.6, 0.648), (1.80, 0.585))
MIDDLE = curve((-1.835, 0.800), (-1.74, 0.836), (-1.52, 0.862), (-1.1, 0.872), (0.55, 0.846), (0.73, 0.838), (1.0, 0.818), (1.2, 0.794), (1.4, 0.758), (1.6, 0.708), (1.74, 0.663), (1.80, 0.635))


def shoulder(share):
    """A line so far up between the widest place and the top of the side."""
    return lambda y: 0.53 + (EDGE(y) - 0.53) * share


BELTS = [
    ((0.210, 0.205, 0.285), (0.130, 0.050, 0.110)),
    ((0.270, 0.268, 0.335), (0.050, 0.018, 0.040)),
    ((0.360, 0.390, 0.410), (0.012, 0.006, 0.008)),
    ((0.440, 0.470, 0.480), (0.000, 0.000, 0.000)),
    ((0.495, 0.530, 0.548), (0.010, 0.002, 0.020)),
    ((0.548, shoulder(0.34), 0.600), (0.040, 0.010, 0.082)),
    ((0.600, shoulder(0.76), 0.725), (0.100, 0.036, 0.108)),
    ((0.650, EDGE, 0.792), (0.185, 0.098, 0.150)),
]

# --- What is printed on it: seen from the side (y, z), the front or the back (x, z) or from above (x, y) ---
MOUTH = whole([(0, 0.245), (0.20, 0.254), (0.345, 0.286, 0.03), (0.378, 0.338, 0.03), (0.32, 0.376, 0.03), (0, 0.372)])
SIGNAL = [(0.355, 0.530, 0.03), (0.655, 0.538, 0.03), (0.660, 0.592, 0.028), (0.365, 0.586, 0.028)]
TAIL_LAMP = [(0.345, 0.600, 0.05), (0.690, 0.598, 0.05), (0.735, 0.665, 0.04), (0.690, 0.738, 0.05), (0.345, 0.732, 0.06)]
COCKPIT = [(-0.655, -0.86, 0.12), (0.655, -0.86, 0.12), (0.655, 0.36, 0.06), (-0.655, 0.36, 0.06)]
FLOOR = 0.27

# --- The windscreen, its lower and its upper edge from the middle to the right -------------
FOOT = [(0, 0.555, 0.850), (0.26, 0.540, 0.848), (0.48, 0.492, 0.838), (0.62, 0.430, 0.826), (0.700, 0.362, 0.812)]
TOP = [(0, 0.040, 1.178), (0.22, 0.032, 1.176), (0.40, 0.012, 1.168), (0.515, -0.018, 1.155), (0.572, -0.052, 1.138)]

# --- The lamps that pop up ------------------------------------------------------------------
# Their lids lie in the bonnet; the game turns them up by TURN about their back edge.
LID = [(0.390, 1.425), (0.690, 1.425), (0.690, 1.705), (0.390, 1.715)]
TURN = 41.5


def lid(x, y, s, u):
    # The bonnet lies a little lower beside its middle, before it rises again to the wings.
    dip = -0.006 * math.sin(math.pi * min(1.0, u)) if y > 0.5 else 0.0
    return EDGE(y) + (MIDDLE(y) - EDGE(y)) * (1 - u**2.6) + dip


def on(body, x, y):
    """The height of the skin above a place."""
    return body.tree.ray_cast(Vector((x, y, 3)), Vector((0, 0, -1)))[0].z


def popups(m, body):
    """The two lamps that pop up, each three parts that turn together about its hinge: a dark box,
    its painted lid, which is a piece of the bonnet itself, and its lens."""
    x0, x1, back, front = LID[0][0], LID[1][0], LID[0][1], LID[2][1]
    x = (x0 + x1) / 2
    hinge = Vector((x, back, on(body, x, back)))
    painted = tidy_flat(body.lift(body.region(LID, 'top', both=False), 0.002, PAINT, thick=0.012), 2.0)
    body.sink(body.region(grown(LID, 0.007), 'top'), 0.17, BLACK, BLACK)
    # The box and the lens are made standing up and folded down.
    long = front - back
    rise = math.radians(TURN) - math.atan2(hinge.z - on(body, x, front), long)
    tip = (long * math.cos(rise), long * math.sin(rise))
    half = (x1 - x0) / 2 - 0.016
    box_ = prism([(0.012, -0.030), (tip[0], tip[1] - 0.022), (tip[0] - 0.012, tip[1] - 0.165), (0.035, -0.050)], -half, half, BLACK)
    # The bonnet falls away to the side, and the box with it.
    for v in box_.verts:
        if v.co.x > 0 and v.co.z > tip[1] - 0.05:
            v.co.z -= 0.040
    middle = (0, tip[0] - 0.012, tip[1] - 0.098)
    lens = move(lathe([(0, -0.02), (0.073, -0.02), (0.073, 0.006), (0.045, 0.014), (0, 0.014)], 14, WARM, axis=1), middle)
    join(box_, move(lathe([(0, -0.02), (0.084, -0.02), (0.084, 0.004), (0, 0.004)], 14, '#4b5256', axis=1), middle))
    for solid in (box_, lens):
        move(turn(solid, 'X', -TURN), hinge)
    for side, sign in (('right', 1), ('left', -1)):
        place = Vector((sign * hinge.x, hinge.y, hinge.z))
        for name, solid in (('popup.%s' % side, box_), ('popup.%s.painted' % side, painted), ('lamp.head.%s' % side, lens)):
            part = copy(solid)
            if sign < 0:
                facing_left(part)
            m.stand(name, move(part, -place), place)
    for solid in (box_, painted, lens):
        solid.free()


def seams(body):
    for line in (
        [(0.445, 0.830), (0.500, 0.77), (0.522, 0.68), (0.526, 0.55), (0.515, 0.27)],
        [(-0.585, 0.835), (-0.607, 0.76), (-0.600, 0.62), (-0.565, 0.48), (-0.490, 0.30)],
        [(1.44, 0.500), (1.62, 0.498), (1.76, 0.496)],
        [(-1.44, 0.545), (-1.62, 0.547), (-1.80, 0.547)],
    ):
        body.seam(line, 'side')
    body.seam(whole([(0, 0.495), (0.735, 0.495)])[1:], 'front')
    body.seam([(-0.76, 0.547), (0.76, 0.547)], 'back', both=False)
    body.seam([(0.655, 0.52), (0.675, 0.90), (0.710, 1.40), (0.705, 1.64), (0.675, 1.715), (0.55, 1.748), (0.30, 1.775), (0, 1.782)], 'top')
    body.seam([(0, -1.105), (0.52, -1.095), (0.600, -1.16), (0.610, -1.60), (0.590, -1.86)], 'top')
    body.seam([(0.318, 0.555), (0.314, 0.715), (0.335, 0.750), (0.40, 0.768), (0.590, 0.782)], 'back')


def lamps(m, body):
    lay(m, 'trim', body, body.region(SIGNAL, 'front'), 0.006, CLEAR, bevel=0.004)
    if not m.far:
        lay(m, 'trim', body, body.region([(0.555, 0.549, 0.012), (0.640, 0.551, 0.012), (0.640, 0.580, 0.012), (0.555, 0.578, 0.012)], 'front'), 0.009, AMBER, bevel=0.002)
        for y, z, colour in ((1.610, 0.425, AMBER), (-1.640, 0.468, MARKER)):
            lay(m, 'trim', body, body.region([(y - 0.065, z - 0.018, 0.015), (y + 0.065, z - 0.018, 0.015), (y + 0.065, z + 0.018, 0.015), (y - 0.065, z + 0.018, 0.015)], 'side'), 0.006, colour, bevel=0.003)
        lay(m, 'trim', body, body.region(TAIL_LAMP, 'back', facing=0.25), 0.006, DARK_RED, bevel=0.004)
    lay(m, 'lamp.tail', body, body.region([(0.445, 0.612, 0.03), (0.610, 0.612, 0.01), (0.610, 0.722, 0.01), (0.445, 0.720, 0.05)], 'back', facing=0.25), 0.012, RED, bevel=0.005)
    if m.far:
        return
    lay(m, 'lamp.reverse', body, body.region(moved(disc_of(0.030), (0.400, 0.666)), 'back'), 0.012, WHITE, bevel=0.003)
    lay(m, 'trim', body, body.region([(0.620, 0.612, 0.01), (0.682, 0.612, 0.03), (0.716, 0.665, 0.03), (0.682, 0.724, 0.03), (0.620, 0.722, 0.01)], 'back', facing=0.25), 0.012, AMBER, bevel=0.004)
    lay(m, 'trim', body, body.region(whole([(0, 0.763), (0.055, 0.763, 0.01), (0.055, 0.783, 0.01), (0, 0.783)]), 'back', both=False), 0.006, MARKER, bevel=0.003)


def disc_of(radius, sides=12):
    return [(math.cos(2 * math.pi * k / sides) * radius, math.sin(2 * math.pi * k / sides) * radius) for k in range(sides)]


def moved(outline, by):
    return [(a + by[0], b + by[1]) for a, b in outline]


def cockpit(m):
    """The dashboard with a hood over the dials, two seats, a console, and the folded hood."""
    dash = prism(rounded([(0.40, 0.60), (0.40, 0.825, 0.03), (0.20, 0.805, 0.05), (0.17, 0.70, 0.04), (0.24, 0.58)], 2), -0.665, 0.665, INSIDE)
    m.add('trim', dash, 40)
    m.add('trim', soften(box((0.34, 0.15, 0.07), (-0.35, 0.235, 0.822), INSIDE), 0.028, 2))
    steering_wheel(m, (-0.35, 0.09, 0.735), 0.165, 22, BLACK)
    m.add('trim', soften(box((0.17, 0.90, 0.20), (0, -0.25, FLOOR + 0.12), INSIDE), 0.035, 2))
    for x in (-0.35, 0.35):
        seat(m, (x, -0.38, FLOOR), 0.45, SEAT, 0.52, 16)
    # The hood lies folded in a soft roll across the car, its bows inside it.
    for low, high, front, back, half in ((0.80, 0.905, -0.79, -1.075, 0.655), (0.86, 0.945, -0.80, -1.015, 0.625)):
        roll = prism(rounded([(front, low), (front, high - 0.02, 0.03), ((front + back) / 2, high, 0.10), (back, high - 0.03, 0.05), (back, low)], 3), -half, half, HOOD)
        m.add('trim', soften(roll, 0.022, 2))


def driver(m):
    """Whoever drives it, out with the hood down: drawn only while somebody does."""
    at_the_wheel(m, (-0.35, -0.42, 0.475), None, hands=on_the_rim((-0.35, 0.09, 0.735), 0.165, 22), lean=15, casts=False, build=WOMAN, top='#31506b', bottom='#d8cdb4', skin='#e0ad84', hair='#7b5634', hairstyle='long', legs='lap', without=('hips',))


def fittings(m, body):
    # The mirrors, round as pebbles and in the car's own colour.
    shell_, glass = egg((0.900, 0.105, 0.905), (0.200, 0.115, 0.128), PAINT)
    m.add('painted', mirrored(shell_), 70)
    m.add('trim', mirrored(glass))
    m.add('painted', mirrored(bar((0.765, 0.13, 0.800), (0.865, 0.115, 0.868), 0.06, 0.035, PAINT)))
    # Bright oval pulls for the doors.
    lay(m, 'trim', body, body.region([(-0.525, 0.700, 0.014), (-0.380, 0.700, 0.014), (-0.380, 0.734, 0.014), (-0.525, 0.734, 0.014)], 'side'), 0.007, CHROME, bevel=0.003)
    # The little fixed window behind the screen, with its black post.
    for sign in (1, -1):
        low, high, foot = (sign * 0.700, 0.335, 0.822), (sign * 0.614, 0.092, 1.012), (sign * 0.690, 0.092, 0.822)
        corners = [Vector(low), Vector(high), Vector(foot)]
        m.add('glass', sweep([[c - Vector((0.004, 0, 0)) for c in corners], [c + Vector((0.004, 0, 0)) for c in corners]], GLASS))
        m.add('trim', edging([foot, high], [(sign, 0, 0.3)] * 2, 0.030, 0.022, BLACK))
    # The wipers, and the black trough they stand in.
    for line in ([(-0.50, 0.560), (-0.24, 0.602), (0.06, 0.612)], [(0.02, 0.625), (0.30, 0.610), (0.56, 0.545)]):
        m.add('trim', band(body, line, 'top', 0.018, BLACK, 0.030, 0.014), casts=False)
    m.add('trim', soften(box((0.17, 0.018, 0.055), (0, 0.055, 1.120), BLACK), 0.008, 1))
    exhaust(m, (0.40, -1.70, 0.235), (0.40, -1.985, 0.225), 0.028, ALLOY)
    m.add('trim', prism([(1.6, 0.27), (1.3, 0.16), (-1.5, 0.17), (-1.78, 0.30)], -0.45, 0.45, SILL))
    aerial(m, (0.690, -1.12, 0.840), 0.36, 0)


def build(m):
    far = m.far
    body = Skin(belted(PLAN, BELTS, ACROSS, lid, {0: 0.3, 4: 0.12}), PAINT)
    m.skins.append(body)
    body.print([(FRONT_AXLE, 0), (FRONT_AXLE, 0.268), (REAR_AXLE, 0.268), (REAR_AXLE, 0)], 'side', SILL, facing=0.1)
    if not far:
        seams(body)
        body.print(whole([(0, 0.600), (0.60, 0.555), (0.72, 0.42), (0.660, 0.36), (0, 0.36)]), 'top', BLACK, both=False)
    for axle, like in ((FRONT_AXLE, FRONT_ARCH), (REAR_AXLE, REAR_ARCH)):
        arches([body.solid], [(axle, RADIUS)], inner=0.46, far=far, steps=14, **like)
    window(body.solid, COCKPIT, ABOVE, (0, 0, 0.95), 0.95 - (0.55 if far else FLOOR), both=False, colour=INSIDE)
    lamps(m, body)
    if far:
        body.print(MOUTH, 'front', BLACK, both=False)
    else:
        popups(m, body)
        body.sink(body.region(MOUTH, 'front', both=False), 0.050, BLACK, BLACK)
        cockpit(m)
        driver(m)
        fittings(m, body)
    m.add('painted', thinned(body.solid, 1080) if far else tidy_flat(body.solid), 50)

    screen(m, FOOT, TOP, GLASS, PAINT, 0.050, 0.034, 'painted', BLACK)
    stand_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, dict(segments=24, grooves=0, shoulder=0.04), fat_spoked_rim, colour=ALLOY)

    plate_holder(m, (0, 1.980, 0.438), 1, BLACK, (0.50, 0.09))
    plate_holder(m, (0, -1.915, 0.655), -1, BLACK, (0.50, 0.13))
    m.point('hitch', (0, -2.00, 0.33), (0, 0, 180))
    m.point('winch', (0, 1.95, 0.24))
    m.point('lamp.beam', (0, 2.02, 0.80))
    m.point('seat', (-0.35, -0.38, 0.40))
    m.point('rack', (0, -1.47, 0.875))
    m.point('flag', (0.62, -1.70, 0.825))
    m.point('teddy', (0.35, -0.36, 0.40))


make('garage', build, __file__)
