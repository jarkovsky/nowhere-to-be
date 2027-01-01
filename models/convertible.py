# The convertible: a big-hearted open sports car of the early sixties in ice blue over ivory, out
# for the day. A wide oval grille low between round lamps, a long bonnet with a scoop, a waist
# that dips along the doors and swells again over the back wheels, a tail that slopes away, wire
# wheels, a picnic basket strapped on its boot, and two people in it unless it is parked.
# Blender -b --factory-startup -P models/convertible.py
import math
import os
import sys

from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.people.builds import WOMAN  # noqa: E402
from kit.people.seated import at_the_wheel  # noqa: E402
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.cars import SKIN, plate_holder, seat, stand_wheels, steering_wheel  # noqa: E402
from kit.vehicle.skin import Skin, curve, thinned, tidy_flat, whole  # noqa: E402
from kit.vehicle.smallcars import band, belted, laced_rim, round_lamp, screen, spot_on, wrapped  # noqa: E402

BLUE, IVORY = '#93b5c4', '#ebe5d2'
BRIGHT, BLACK, GLASS = '#c4c9c7', '#17191b', '#16232a'
FLOOR, SEAT, GRILLE = '#4a3428', '#8a4f35', '#101214'
WICKER, WICKER_LID, CLOTH, STRAP = '#b08a55', '#9a7443', '#c9584a', '#6b4028'
INDICATOR = '#d98a35'

FRONT_AXLE, REAR_AXLE, TRACK = 1.1685, -1.1685, 0.635
RADIUS, TYRE, RIM = 0.335, 0.150, 0.215
FRONT_ARCH = dict(half=0.365, rise=0.375, power=2.1)
REAR_ARCH = dict(half=0.360, rise=0.340, power=2.1)

# --- The body -------------------------------------------------------------------------------
# Half its outline seen from above, at its widest, from the middle of the nose to the middle of the tail.
ACROSS = 4
PLAN = [
    (0, 1.775), (0.18, 1.772), (0.36, 1.748), (0.53, 1.690), (0.655, 1.610), (0.718, 1.50), (0.744, 1.34), (0.752, 1.10), (0.750, 0.70),
    (0.743, 0.20), (0.743, -0.30), (0.755, -0.80), (0.762, -1.12), (0.752, -1.42), (0.718, -1.68), (0.660, -1.88),
    (0.565, -1.985), (0.40, -2.045), (0.20, -2.066), (0, -2.071),
]
# The crests of the wings, dipping along the doors, and the middle of the bonnet and the boot.
EDGE = curve((-1.96, 0.620), (-1.76, 0.738), (-1.52, 0.835), (-1.31, 0.893), (-1.16, 0.893), (-0.98, 0.866), (-0.72, 0.812), (-0.45, 0.805), (0.0, 0.830), (0.4, 0.850), (0.8, 0.853), (1.2, 0.830), (1.42, 0.808), (1.60, 0.755))
MIDDLE = curve((-1.895, 0.725), (-1.73, 0.812), (-1.52, 0.880), (-1.36, 0.910), (0.05, 0.930), (0.4, 0.926), (0.8, 0.905), (1.2, 0.848), (1.5, 0.762), (1.67, 0.696))


def shoulder(share):
    """A line so far up between the widest place and the crest."""
    return lambda y: 0.51 + (EDGE(y) - 0.51) * share


BELTS = [
    ((0.235, 0.212, 0.290), (0.130, 0.065, 0.130)),
    ((0.315, 0.310, 0.360), (0.030, 0.016, 0.032)),
    ((0.480, 0.510, 0.500), (0.000, 0.000, 0.000)),
    ((0.570, shoulder(0.40), 0.580), (0.012, 0.005, 0.030)),
    ((lambda x: 0.640 + 0.085 * x * x, shoulder(0.80), lambda x: 0.665 - 0.06 * x), (0.040, 0.032, 0.085)),
    ((lambda x: 0.692 + 0.130 * x * x, EDGE, lambda x: 0.728 - 0.10 * x), (0.105, 0.098, 0.180)),
]


def lid(x, y, s, u):
    """The bonnet and the boot, each set in a shallow valley between the wings."""
    valley = (0.045 if y > 0 else 0.030) * max(0.0, min(1.0, (abs(y) - 0.2) / 0.5, (1.68 - y if y > 0 else 1.90 + y) / 0.30))
    return EDGE(y) + (MIDDLE(y) - EDGE(y)) * (1 - u**2.4) - valley * max(0.0, math.sin(math.pi * min(1.0, max(0.0, (u - 0.35) / 0.6)))) ** 2


# --- What is printed on it: seen from the side (y, z), the front or the back (x, z) or from above (x, y) ---
WAIST = [(0.95, 0.674), (0.06, 0.644), (-0.82, 0.563), (-1.93, 0.400)]
MOUTH = whole([(0, 0.402), (0.17, 0.408), (0.30, 0.431), (0.374, 0.475), (0.394, 0.515, 0.02), (0.357, 0.569), (0.26, 0.607), (0.13, 0.625), (0, 0.630)])
COCKPIT = [(-0.590, -1.33, 0.34), (0.590, -1.33, 0.34), (0.590, 0.05, 0.08), (-0.590, 0.05, 0.08)]
FLOOR_AT = 0.26
WHEEL = (-0.30, -0.16, 0.795)

# --- The windscreen, its lower and its upper edge from the middle to the right -------------
FOOT = [(0, 0.090, 0.936), (0.22, 0.082, 0.930), (0.42, 0.058, 0.905), (0.555, 0.022, 0.868), (0.605, 0.000, 0.842)]
TOP = [(0, -0.150, 1.196), (0.20, -0.154, 1.195), (0.38, -0.168, 1.190), (0.505, -0.186, 1.183), (0.548, -0.196, 1.178)]


def seams(body):
    for line in (
        [(0.024, 0.850), (0.075, 0.65), (0.205, 0.215)],
        [(-0.775, 0.840), (-0.730, 0.60), (-0.585, 0.215)],
    ):
        body.seam(line, 'side', width=0.009)
    for half in (
        [(0.13, 1.585), (0.205, 1.525), (0.290, 1.20), (0.400, 0.60), (0.460, 0.12)],
        [(0.23, -1.935), (0.325, -1.865), (0.410, -1.48), (0.370, -1.405)],
    ):
        body.seam([(-x, y) for x, y in reversed(half)] + half, 'top', width=0.009, both=False, facing=0.1)


def face(m, body):
    """The wide oval grille of upright bars in its bright frame, the lamps and the bumper."""
    inner = grown(MOUTH, -0.016)
    round_lamp(m, 'lamp.head', body, (0.560, 0.628), 0.090, WARM, BRIGHT, proud=0.022, deep=0.13, rim=0.018, sides=13, pod=BLUE)
    if m.far:
        body.print(MOUTH, 'front', '#6d7475', both=False)
        return
    frame = [spot_on(body, at, 'front') + Vector((0, 0.002, 0)) for at in rounded(grown(MOUTH, -0.012), 1)]
    m.add('trim', pipe(frame, 0.017, BRIGHT, 5, loop=True), 70)
    body.sink(body.region(inner, 'front', both=False), 0.045, GRILLE, GRILLE)
    for k in range(13):
        x = -0.330 + 0.055 * k
        reach = 1 - (abs(x) / 0.40) ** 2.4
        low, high = 0.512 - 0.092 * reach, 0.512 + 0.104 * reach
        y = 1.740 - 0.22 * x * x
        m.add('trim', bar((x, y, low), (x, y, high), 0.016, 0.022, BRIGHT))
    round_lamp(m, 'trim', body, (0.548, 0.425), 0.032, WHITE, BRIGHT, proud=0.018, deep=0.04, rim=0.008, sides=8)


def bumpers(m):
    front = [(0, 1.826), (0.30, 1.812), (0.52, 1.765), (0.660, 1.692), (0.718, 1.610)]
    back = [(0, -2.128), (0.30, -2.121), (0.50, -2.092), (0.635, -2.028), (0.700, -1.940)]
    for path, z, at in ((front, 0.350, 0.290), (back, 0.395, 0.330)):
        if m.far:
            m.add('trim', wrapped([path[0], path[2], path[4]], [(-0.02, z - 0.035), (0.03, z - 0.035), (0.03, z + 0.035), (-0.02, z + 0.035)], BRIGHT))
            continue
        m.add('trim', wrapped(path, [(-0.012, z - 0.040), (0.014, z - 0.036), (0.028, z), (0.014, z + 0.036), (-0.012, z + 0.040)], BRIGHT), 60)
        way = 1 if path[0][1] > 0 else -1
        y = path[1][1]
        horn = prism(rounded([(y - way * 0.01, z - 0.075), (y + way * 0.036, z - 0.065, 0.02), (y + way * 0.040, z + 0.03, 0.03), (y + way * 0.030, z + 0.115, 0.02), (y - way * 0.005, z + 0.105)], 2), at - 0.024, at + 0.024, BRIGHT)
        m.add('trim', mirrored(horn), 40)


def flank(m, body):
    """The bright bead between the two colours, the arrow behind the front wheel, and the handle."""
    m.add('trim', mirrored(band(body, [(0.79, 0.669), (0.06, 0.644), (-0.808, 0.564)], 'side', 0.013, BRIGHT, 0.008)), casts=False)
    m.add('trim', mirrored(band(body, [(-1.530, 0.459), (-1.72, 0.431), (-1.89, 0.406)], 'side', 0.013, BRIGHT, 0.008)), casts=False)
    m.add('trim', mirrored(band(body, [(0.775, 0.692), (0.45, 0.688)], 'side', 0.024, BRIGHT, 0.012)), casts=False)
    m.add('trim', mirrored(band(body, [(-0.545, 0.716), (-0.690, 0.712)], 'side', 0.018, BRIGHT, 0.020, 0.024)), casts=False)


def bonnet(m, body):
    """The scoop on the bonnet, with its bright lip."""
    z = [spot_on(body, (0, y), 'top').z for y in (1.40, 1.02)]
    hump = prism([(1.40, z[0] - 0.02), (1.415, z[0] + 0.034), (1.36, z[0] + 0.046), (1.02, z[1] + 0.004), (1.02, z[1] - 0.02)], -0.165, 0.165, BLUE)
    m.add('painted', soften(hump, 0.012, 2), 50)
    m.add('trim', box((0.290, 0.014, 0.030), (0, 1.411, z[0] + 0.017), BRIGHT))
    m.add('trim', box((0.264, 0.010, 0.016), (0, 1.416, z[0] + 0.017), BLACK))


def cockpit(m, body):
    """A painted dashboard, the big wheel, two seats and the little bench behind them, all in tan."""
    dash = prism(rounded([(0.06, 0.66), (0.06, 0.880, 0.02), (-0.03, 0.872, 0.03), (-0.05, 0.66)], 2), -0.595, 0.595, BLUE)
    m.add('painted', dash, 40)
    steering_wheel(m, WHEEL, 0.185, 24, BLACK, BRIGHT, 0.22)
    for x in (-0.30, 0.30):
        seat(m, (x, -0.52, FLOOR_AT), 0.44, SEAT, 0.46, 14, rest=False, fine=False)
    m.add('trim', box((0.20, 0.95, 0.16), (0, -0.45, FLOOR_AT + 0.08), SEAT))
    m.add('trim', box((0.94, 0.30, 0.20), (0, -1.02, FLOOR_AT + 0.13), SEAT))
    m.add('trim', soften(box((0.94, 0.10, 0.34), (0, -1.20, 0.65), SEAT), 0.04, 1))
    # The bright edge all round the hole.
    line = [Vector((x, y, spot_on(body, (x, y), 'top').z + 0.004)) for x, y in rounded(grown(rounded(COCKPIT, 4), 0.006), 1) if y < 0.0]
    line.sort(key=lambda at: math.atan2(at.x, -(at.y + 0.5)))
    m.add('trim', pipe(line, 0.009, BRIGHT, 4), 70)


def people(m):
    """The one who drives in a cap, and a passenger with their hands in their lap: no lower than
    their knees, which are under the dashboard."""
    at_the_wheel(m, (-0.30, -0.52, 0.47), WHEEL, 'people', radius=0.185, lean=12, top='#54707e', skin=SKIN, hat='cap', hat_colour='#c9b48a', legs='lap', without=('hips',))
    at_the_wheel(m, (0.30, -0.52, 0.47), None, 'people', hands=((0.255, -0.235, 0.60), (0.345, -0.255, 0.60)), lean=14, build=WOMAN, top='#b5674f', bottom='#d8cdb4', skin=SKIN, hair='#6b4630', hairstyle='long', sleeves='short', legs='lap', without=('hips', 'thumbs'))


def picnic(m, body):
    """The basket on its rack on the boot, with a cloth under its lid and two straps."""
    pieces = [pipe([(x, y, 0.0) for x, y in rounded([(-0.29, 0.20, 0.06), (0.29, 0.20, 0.06), (0.29, -0.20, 0.06), (-0.29, -0.20, 0.06)], 2)], 0.011, BRIGHT, 4, loop=True)]
    pieces.append(soften(box((0.45, 0.30, 0.15), (0, 0, 0.085), WICKER), 0.028, 1))
    pieces.append(box((0.485, 0.335, 0.042), (0, 0, 0.180), WICKER_LID))
    pieces.append(box((0.465, 0.315, 0.016), (0, 0, 0.156), CLOTH))
    pieces += [box((0.030, 0.343, 0.204), (x, 0, 0.104), STRAP) for x in (-0.15, 0.15)]
    at = Vector((0, -1.640, 0.885))
    for solid in pieces:
        m.add('trim', move(turn(solid, 'X', 9), at))
    for y in (0.17, -0.17):
        foot = spot_on(body, (0.27, at.y + y), 'top')
        m.add('trim', mirrored(bar(foot - Vector((0, 0, 0.01)), (0.27, at.y + y, at.z + y * 0.158), 0.016, 0.012, BRIGHT)))


def build(m):
    far = m.far
    body = Skin(belted(PLAN, BELTS, ACROSS, lid, {0: 0.3}), BLUE)
    m.skins.append(body)
    body.print(WAIST + [(-2.1, 0.375), (-2.1, 0.0), (0.95, 0.0)], 'side', IVORY, facing=0.3)
    if not far:
        seams(body)
    for axle, like in ((FRONT_AXLE, FRONT_ARCH), (REAR_AXLE, REAR_ARCH)):
        arches([body.solid], [(axle, RADIUS)], inner=0.42, far=far, steps=10, **like)
    window(body.solid, COCKPIT, ABOVE, (0, 0, 1.0), 1.0 - (0.55 if far else FLOOR_AT), both=False, colour=FLOOR)
    face(m, body)
    round_lamp(m, 'lamp.tail', body, (0.545, 0.520), 0.040, RED, BRIGHT, 'back', proud=0.022, deep=0.07, rim=0.010, sides=10, pod=BLUE)
    if not far:
        round_lamp(m, 'trim', body, (0.548, 0.622), 0.026, INDICATOR, BLUE, 'back', proud=0.018, deep=0.05, rim=0.008, sides=8)
        bonnet(m, body)
        flank(m, body)
        cockpit(m, body)
        people(m)
        picnic(m, body)
        for line in ([(-0.40, 0.130), (-0.20, 0.150), (0.02, 0.152)], [(0.0, 0.165), (0.20, 0.150), (0.40, 0.125)]):
            m.add('trim', band(body, line, 'top', 0.013, BRIGHT, 0.022, 0.012), casts=False)
        # A round mirror on the driver's door, the boot's handle and the pipes.
        m.add('trim', pipe([(-0.640, 0.02, 0.83), (-0.700, 0.03, 0.93)], 0.009, BRIGHT, 4), 70)
        m.add('trim', move(lathe([(0, -0.018), (0.048, -0.018), (0.054, 0.004), (0, 0.032)], 10, BRIGHT, axis=1), (-0.705, 0.03, 0.955)))
        exhaust(m, (-0.33, -1.70, 0.235), (-0.33, -2.120, 0.225), 0.024, BRIGHT)
        m.add('trim', prism([(1.60, 0.27), (1.3, 0.17), (-1.5, 0.17), (-1.80, 0.30)], -0.42, 0.42, '#202325'))
    m.add('painted', thinned(body.solid, 400) if far else tidy_flat(body.solid, 6.0), 50)
    bumpers(m)

    screen(m, FOOT, TOP, GLASS, BRIGHT, 0.028, 0.024, 'trim', BRIGHT)
    stand_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, dict(segments=16, grooves=0, shoulder=0.04), laced_rim, colour=BRIGHT, spokes=16, sides=13)

    plate_holder(m, (0, 1.850, 0.262), 1, BLACK, (0.44, 0.10))
    plate_holder(m, (0, -2.100, 0.300), -1, BLACK, (0.44, 0.10))
    m.point('lamp.beam', (0, 1.84, 0.62))
    m.point('seat', (-0.30, -0.52, 0.40))


make('traffic', build, __file__, paintable=False)
