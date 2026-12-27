# The racing saloon: a small square-cut two-door saloon made into a touring car, with boxed
# arches, four round lamps in a dark grille, a deep front bumper with a splitter, a raised
# spoiler on the edge of its boot and golden mesh wheels.
# Blender -b --factory-startup -P models/racingcar.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.buses import above, between, car_belt, chip, coupe_cage, eye, far_skin, flank, laid, painted, race_rim, through, uprights  # noqa: E402
from kit.vehicle.cars import disc, stand_wheels  # noqa: E402
from kit.vehicle.skin import FAR_PANE, Skin, curve, tidy_flat, whole  # noqa: E402

PAINT = '#ffffff'
GOLD = '#c9a24a'
GREEN, YELLOW, SIGNAL, ORANGE = '#1f4a43', '#e3b23c', '#c8402f', '#e58a3a'
GLASS, GLOSS, BLACK = '#16232a', '#121518', '#0f1113'
CLEAR, RIB, SHADE = '#f4f1e8', '#3a4044', '#8a9094'
BRIGHT, METAL, CARBON = '#c9cdc6', '#8d9290', '#24272b'

FRONT_AXLE, REAR_AXLE, TRACK = 1.2825, -1.2825, 0.725
RADIUS, TYRE, RIM = 0.32, 0.235, 0.232
ARCH = dict(half=0.362, rise=0.350, power=2.3)

# --- The body -------------------------------------------------------------------------------
# Half its outline seen from above, at its widest, from the middle of the nose to the middle of the tail.
ACROSS = 4
PLAN = [
    (0, 2.125), (0.24, 2.116), (0.47, 2.088), (0.665, 2.030), (0.755, 1.925), (0.776, 1.760), (0.796, 1.560), (0.834, 1.260), (0.815, 0.900),
    (0.795, 0.720), (0.790, 0.300), (0.790, -0.150), (0.792, -0.620), (0.812, -0.860), (0.834, -1.050), (0.835, -1.390), (0.806, -1.700),
    (0.774, -1.960), (0.715, -2.120), (0.49, -2.190), (0.25, -2.210), (0, -2.216),
]
# The crease that runs all round it under the windows, over the grille and the lamps.
CREASE = [
    (0, 2.005), (0.24, 1.995), (0.46, 1.967), (0.595, 1.935), (0.655, 1.875), (0.684, 1.750), (0.706, 1.530), (0.735, 1.260), (0.757, 0.930),
    (0.766, 0.700), (0.768, 0.300), (0.768, -0.150), (0.768, -0.620), (0.766, -0.860), (0.761, -1.050), (0.752, -1.390), (0.735, -1.700),
    (0.708, -1.940), (0.655, -2.080), (0.47, -2.125), (0.24, -2.142), (0, -2.146),
]
FOOT = [
    (0, 0.985), (0.22, 0.975), (0.42, 0.935), (0.57, 0.865), (0.655, 0.775), (0.695, 0.660), (0.704, 0.500), (0.708, 0.320), (0.710, 0.140),
    (0.711, -0.040), (0.711, -0.220), (0.710, -0.400), (0.708, -0.600), (0.705, -0.800), (0.701, -0.982), (0.695, -1.164), (0.685, -1.328),
    (0.655, -1.492), (0.55, -1.587), (0.37, -1.619), (0.18, -1.633), (0, -1.637),
]
HEAD = [
    (0, 0.245), (0.16, 0.240), (0.31, 0.225), (0.43, 0.195), (0.505, 0.135), (0.535, 0.020), (0.545, -0.100), (0.550, -0.200), (0.552, -0.290),
    (0.553, -0.380), (0.553, -0.470), (0.553, -0.560), (0.552, -0.647), (0.550, -0.730), (0.546, -0.814), (0.540, -0.907), (0.530, -1.000),
    (0.500, -1.102), (0.41, -1.163), (0.28, -1.191), (0.14, -1.204), (0, -1.209),
]
SHOULDER = curve((2.005, 0.672), (1.967, 0.666), (1.935, 0.656), (1.875, 0.651), (1.75, 0.674), (1.53, 0.708), (1.26, 0.740), (0.9, 0.757), (0.3, 0.765), (-0.5, 0.777), (-1.3, 0.795), (-1.75, 0.810), (-1.93, 0.842), (-2.09, 0.872), (-2.15, 0.876))
FOOT_Z = curve((0.985, 0.885), (0.865, 0.868), (0.775, 0.850), (0.66, 0.820), (0.5, 0.808), (0, 0.820), (-0.6, 0.840), (-1.17, 0.855), (-1.33, 0.862), (-1.49, 0.886), (-1.64, 0.925))
EDGE = curve((0.245, 1.272), (0.135, 1.245), (0, 1.262), (-0.3, 1.278), (-0.7, 1.272), (-1.00, 1.246), (-1.10, 1.228), (-1.21, 1.250))
ROOF = curve((0.245, 1.282), (0, 1.308), (-0.4, 1.322), (-0.8, 1.310), (-1.21, 1.258))
BONNET = curve((2.005, 0.672), (1.95, 0.704), (1.6, 0.782), (1.2, 0.843), (0.985, 0.885))
DECK = curve((-1.64, 0.925), (-1.90, 0.910), (-2.15, 0.884))


def cage(far):
    # The boxed arches: how far the body stands in from its widest at the top of an arch, and under it.
    over = curve((1.9, 0.062), (1.6, 0.062), (1.26, 0.070), (0.8, 0.020), (0.7, 0.018), (-0.7, 0.018), (-0.9, 0.040), (-1.1, 0.070), (-1.4, 0.066), (-1.7, 0.048), (-2.1, 0.045))
    under = curve((1.9, 0.045), (1.6, 0.040), (1.4, 0.014), (0.8, 0.004), (-0.8, 0.004), (-1.4, 0.014), (-1.7, 0.034), (-2.1, 0.040))
    rows = [
        car_belt(PLAN, (0.130, 0.190, 0.235), (0.050, 0.050, 0.080)),
        car_belt(PLAN, (0.165, 0.225, 0.265), (0.010, 0.014, 0.020)),
        car_belt(PLAN, (0.320, 0.345, 0.390), (0.0, 0.0, 0.0)),
        car_belt(PLAN, (0.440, 0.455, 0.525), (0.0, 0.0, 0.0)),
        car_belt(PLAN, (0.462, 0.600, 0.545), (0.095, under, 0.055)),
        car_belt(PLAN, (0.620, lambda y: min(0.700, SHOULDER(y) - 0.034), 0.740), (0.100, over, 0.058)),
        [(x, y, SHOULDER(y)) for x, y in CREASE],
    ]
    foot = [(x, y, FOOT_Z(y)) for x, y in FOOT]
    head = [(x, y, EDGE(y)) for x, y in HEAD]
    crease = rows[-1]

    def swell(falls):
        """The bonnet and the lid of the boot are crowned: they fall away to the wings by `falls`."""

        def height(c, x, y, z):
            if c < len(falls):
                return BONNET(y) - falls[c]
            return DECK(y) - (0.022, 0.010, 0.003, 0, 0)[c - 17] if c >= 17 else z

        return height

    rows += [between(crease, foot, 0.30, swell((0, 0.001, 0.005, 0.014, 0.032, 0.056, 0.078))), between(crease, foot, 0.72, swell((0, 0, 0.003, 0.010, 0.030, 0.070))), foot]
    rows += [between(foot, head, 0.5, lambda c, x, y, z: z + 0.006), head]

    def lid(x, y, s, u):
        return EDGE(y) + (ROOF(y) - EDGE(y)) * (1 - u**2.6)

    if far:
        # A few of the belts and of the corners in each carry the shape from far off.
        keep = (0, 2, 4, 6, 8, 10, 12, 14, 16, 17, 19, 21)
        return coupe_cage([[rows[n][c] for c in keep] for n in (0, 3, 4, 6, 8, 9, 11)], 2, lid)
    ends = lambda y: 0.95 if abs(y) > 1.8 else 0.0  # noqa: E731
    made = coupe_cage(rows, ACROSS, lid, sharp={3: ends, 4: lambda y: ends(y) or 0.5, 5: lambda y: ends(y) or 0.5, 6: lambda y: 0.8 if y > 1.9 or y < -2.0 else 0.45, 9: 0.6})
    uprights(made, rows, [(4, 1, 6, 0.8), (18, 1, 7, 0.8), (4, 9, 11, 0.7), (17, 9, 11, 0.5)])
    return through(made, 0.25)


# --- What is printed on it, seen from the side (y, z), the front or the back (x, z) or from above (x, y) ---
WINDOWS = [(0.662, 0.794), (0.420, 0.992), (0.170, 1.192, 0.03), (0.030, 1.236), (-0.40, 1.254), (-0.80, 1.236), (-0.975, 1.196, 0.05), (-1.150, 1.010), (-1.285, 0.866, 0.03), (-1.250, 0.850), (-0.50, 0.822)]
PANES = [
    [(0.600, 0.812), (0.415, 0.966), (0.180, 1.156, 0.03), (0.030, 1.210), (-0.400, 1.229), (-0.462, 1.229), (-0.462, 0.842)],
    [(-0.548, 1.226), (-0.79, 1.211), (-0.945, 1.174, 0.04), (-1.115, 0.990), (-1.225, 0.876, 0.02), (-0.548, 0.846)],
]
SCREEN = whole([(0, 0.904), (0.35, 0.892), (0.595, 0.862), (0.650, 0.854, 0.02), (0.503, 1.222, 0.03), (0.30, 1.250), (0, 1.260)])
SCREEN_PANE = whole([(0, 0.930), (0.35, 0.918), (0.585, 0.890), (0.614, 0.886, 0.02), (0.480, 1.206, 0.03), (0.30, 1.230), (0, 1.240)])
BACK = whole([(0, 0.940), (0.40, 0.930), (0.600, 0.906, 0.03), (0.480, 1.196, 0.03), (0.28, 1.222), (0, 1.230)])
BACK_PANE = whole([(0, 0.962), (0.40, 0.952), (0.570, 0.930, 0.03), (0.458, 1.180, 0.03), (0.28, 1.203), (0, 1.211)])
PANEL = whole([(0, 0.642), (0.32, 0.640), (0.598, 0.628, 0.02), (0.650, 0.604, 0.02), (0.676, 0.506, 0.02), (0.655, 0.488), (0.32, 0.480), (0, 0.480)])
LAMPS = ((0.432, 0.070), (0.592, 0.066))
REDS = [(0.268, 0.564), (0.268, 0.700), (0.576, 0.698), (0.576, 0.562)]
AMBER = [(0.590, 0.562), (0.590, 0.698), (0.684, 0.692, 0.01), (0.690, 0.566, 0.01)]
TAIL = [(0.254, 0.550), (0.254, 0.714), (0.60, 0.712), (0.698, 0.704, 0.01), (0.704, 0.552, 0.01), (0.60, 0.548)]


def glass(m, body):
    body.ink(body.region(WINDOWS, 'side'), FAR_PANE if m.far else GLOSS)
    screen = lambda at: at.y < 1.03 - 0.25 * abs(at.x)  # noqa: E731
    rear = lambda at: at.y < -0.9  # noqa: E731
    for outline, view, where in ((SCREEN, 'front', screen), (BACK, 'back', rear)):
        body.ink(body.region(outline, view, both=False, facing=0.15, where=where), FAR_PANE if m.far else GLOSS)
    if m.far:
        return
    for pane in PANES:
        m.add('glass', tidy_flat(body.lift(body.region(pane, 'side'), 0.006, GLASS, thick=0.004), 2.0), 60)
    for outline, view, where in ((SCREEN_PANE, 'front', screen), (BACK_PANE, 'back', rear)):
        m.add('glass', tidy_flat(body.lift(body.region(outline, view, both=False, facing=0.15, where=where), 0.006, GLASS, thick=0.004), 2.0), 60)


def livery(m, body):
    """A dark band along the foot of the sides under a bright one, and a plain white disc on each door."""
    for colour, low, high in ((GREEN, 0.265, 0.405), (YELLOW, 0.418, 0.448)):
        band = [(0.90, low), (0.90, high), (-0.90, high), (-0.90, low)]
        if m.far:
            if colour == GREEN:
                body.print(band, 'side', colour)
        else:
            painted(m, body, body.region(band, 'side'), 0.010, colour, 'trim')
    if m.far:
        return
    for radius, colour, proud in ((0.205, GREEN, 0.013), (0.180, CLEAR, 0.017)):
        painted(m, body, body.region([(0.17 + y, 0.535 + z) for y, z in disc(radius, 20)], 'side'), proud, colour, 'trim')


def face(m, body):
    """Four round lamps in a dark grille with a pair of small bright-edged grilles in its middle; the deep bumper."""
    if m.far:
        body.print(PANEL, 'front', BLACK, both=False)
        body.print(whole([(0, 0.355), (0.30, 0.350), (0.31, 0.268), (0, 0.272)]), 'front', BLACK, both=False)
        for x, radius in LAMPS:
            eye(m, 'lamp.head', body, x, 0.560, radius, WARM, None, out=0.0)
        return
    front = lambda at: at.y > 1.80  # noqa: E731
    body.sink(body.region(PANEL, 'front', both=False, facing=0.05, where=front), 0.012, BLACK, BLACK)
    ribs = [0.504 + 0.0225 * k for k in range(6)]
    laid(m, body, [[(0.145, z), (0.355, z)] for z in ribs], 'front', width=0.007, proud=0.010, colour=RIB, off=0.001)
    for x, radius in LAMPS:
        eye(m, 'lamp.head', body, x, 0.560, radius, WARM, RIB, out=0.008, sides=16, dome=0.1, turn=0.08 if x < 0.5 else 0.2)
    for way in (1, -1):
        frame = [(way * x, z, 0.022) for x, z in ((0.012, 0.632), (0.126, 0.630), (0.136, 0.600), (0.130, 0.484), (0.020, 0.482), (0.008, 0.520))]
        inner = [(way * x, z, 0.014) for x, z in ((0.022, 0.621), (0.116, 0.619), (0.124, 0.598), (0.119, 0.495), (0.029, 0.493), (0.019, 0.522))]
        painted(m, body, body.region(frame, 'front', both=False), 0.026, BRIGHT, 'trim', bevel=0.003)
        painted(m, body, body.region(inner, 'front', both=False), 0.029, BLACK, 'trim')
        laid(m, body, [[(way * x, 0.505), (way * x, 0.610)] for x in (0.046, 0.070, 0.094)], 'front', both=False, width=0.007, proud=0.036, colour=RIB, off=0.001)
    # The bumper: a slot across it, three openings under that, a vent at each end and the indicators.
    for hole, both in (
        (whole([(0, 0.360), (0.300, 0.352), (0.300, 0.332), (0, 0.340)]), False),
        ([(0.112, 0.300), (0.312, 0.292), (0.312, 0.256), (0.112, 0.262)], True),
        (whole([(0, 0.302), (0.092, 0.301), (0.092, 0.263), (0, 0.264)]), False),
        ([(0.560, 0.312), (0.690, 0.306), (0.686, 0.262), (0.560, 0.262)], True),
    ):
        body.sink(body.region(hole, 'front', both=both, facing=0.1), 0.030, BLACK, PAINT)
    painted(m, body, body.region([(0.512, 0.414), (0.512, 0.362), (0.646, 0.356), (0.646, 0.408)], 'front'), 0.007, ORANGE, 'trim', bevel=0.003)
    laid(m, body, [[(0, 0.383), (0.30, 0.380), (0.490, 0.374)], [(0, 0.383), (-0.30, 0.380), (-0.490, 0.374)]], 'front', width=0.007, proud=0.005, off=0.001, colour=SHADE)
    laid(m, body, [[(-0.725, 0.452), (-0.60, 0.452), (0, 0.454), (0.60, 0.452), (0.725, 0.452)]], 'front', width=0.012, proud=0.008, off=0.002)
    m.add('trim', soften(box((0.022, 0.060, 0.050), (0.385, 2.115, 0.262), SIGNAL), 0.006, 1))


def splitter(m):
    """The flat shelf under the nose."""
    half = [(0, 2.155), (0.26, 2.146), (0.49, 2.116), (0.675, 2.050), (0.755, 1.945), (0.775, 1.780)]
    if m.far:
        half = [half[0], half[2], half[4], half[5]]
    m.add('trim', prism(whole(half + [(0.60, 1.70), (0, 1.70)]), 0.112, 0.132, CARBON, ABOVE))


def tail(m, body):
    """Wide lamps that turn the corner, red and amber, the dark strip round the bumper and two pipes."""
    if m.far:
        painted(m, body, body.region(TAIL, 'back', facing=0.05), 0.006, RED, 'lamp.tail')
        return
    painted(m, body, body.region(TAIL, 'back', facing=0.05), 0.005, BLACK, 'trim', bevel=0.002)
    painted(m, body, body.region([(0.330, 0.564), (0.330, 0.700), *REDS[2:]], 'back', facing=0.05), 0.012, RED, 'lamp.tail', bevel=0.003)
    painted(m, body, body.region([REDS[0], REDS[1], (0.320, 0.700), (0.320, 0.564)], 'back'), 0.012, WHITE, 'lamp.reverse', bevel=0.003)
    painted(m, body, body.region(AMBER, 'back', facing=0.05), 0.012, ORANGE, 'trim', bevel=0.003)
    seam = dict(width=0.009, proud=0.006, off=0.0015)
    laid(m, body, [[(-0.600, 0.716), (-0.606, 0.800), (-0.606, 0.856)], [(0.600, 0.716), (0.606, 0.800), (0.606, 0.856)], [(-0.690, 0.530), (-0.40, 0.528), (0, 0.528), (0.40, 0.528), (0.690, 0.530)]], 'back', **seam)
    laid(m, body, [[(-0.235, 0.552), (-0.235, 0.704), (0.235, 0.704), (0.235, 0.552), (-0.235, 0.552)]], 'back', **seam)
    strip = dict(width=0.020, proud=0.008, off=0.002, colour=BLACK)
    laid(m, body, [[(-0.700, 0.436), (-0.48, 0.432), (0, 0.430), (0.48, 0.432), (0.700, 0.436)]], 'back', **strip)
    laid(m, body, [[(-1.665, 0.446), (-1.90, 0.440), (-2.075, 0.436)]], **strip)
    for x in (-0.44, -0.33):
        exhaust(m, (x, -1.90, 0.205), (x, -2.235, 0.205), 0.036, METAL)


def boot(m):
    """The raised spoiler on the edge of the boot: a blade between two ends that run forward along the wings."""
    slope = [(-2.235, 0.958), (-2.050, 0.976), (-1.930, 0.938), (-1.640, 0.870), (-1.640, 0.835), (-2.120, 0.835), (-2.170, 0.880)]
    ends = prism(rounded([(y, z, 0.006) for y, z in slope], 1), 0.565, 0.612, PAINT)
    for v in ends.verts:
        v.co.x += 0.6 * max(0.0, 0.965 - v.co.z)
    m.add('painted', mirrored(ends if m.far else soften(ends, 0.008, 1)), 40)
    blade = [(-2.240, 0.950), (-2.232, 0.962), (-2.060, 0.982), (-2.030, 0.976), (-2.040, 0.960), (-2.180, 0.938)]
    m.add('painted', prism(blade, -0.58, 0.58, PAINT), 40)
    if not m.far:
        m.add('trim', box((1.12, 0.008, 0.016), (0, -2.238, 0.962), BLACK), casts=False)


def flanks(m, body):
    """The doors, the skirt under them, the handles and the filler's flap."""
    if m.far:
        return
    seam = dict(width=0.009, proud=0.005, off=0.0015)
    laid(m, body, [[(0.660, 0.790), (0.735, 0.745), (0.752, 0.620), (0.752, 0.452)], [(-0.505, 0.818), (-0.505, 0.600), (-0.500, 0.452)]], **seam)
    laid(m, body, [[(1.660, 0.448), (1.900, 0.450)], [(-1.660, 0.478), (-1.90, 0.500), (-2.02, 0.512)]], **seam)
    laid(m, body, [[(-1.690, 0.672), (-1.565, 0.668), (-1.590, 0.552), (-1.705, 0.560), (-1.690, 0.672)]], both=False, **seam)
    skirt = prism(rounded([(0.750, 0.150), (0.806, 0.156, 0.01), (0.822, 0.180, 0.01), (0.818, 0.215, 0.01), (0.785, 0.252)], 2), -0.915, 0.915, PAINT, FRONT)
    m.add('painted', mirrored(skirt), 50)
    x = flank(body, -0.40, 0.712)
    chip(m, 'trim', mirrored(soften(box((0.024, 0.125, 0.032), (x + 0.006, -0.40, 0.712), BLACK), 0.006, 1)))


def boxed(m, body):
    """The arches: boxed out, in the body's own paint, most at the opening."""
    wide = 0.075
    for axle in (FRONT_AXLE, REAR_AXLE):
        ring = flare(axle, RADIUS, ARCH['half'], ARCH['rise'], wide, 0.70, 0.85, PAINT, ARCH['power'], steps=14, feet=(0.165, 0.165), edge=0.010, far=m.far)
        for v in ring.verts:
            if v.co.x > 0.8:
                y, z = abs(v.co.y - axle), v.co.z - RADIUS
                past = max(0.0, (y / ARCH['half']) ** ARCH['power'] + (max(z, 0) / ARCH['rise']) ** ARCH['power'] - 1) / 0.55
                v.co.x += flank(body, v.co.y, v.co.z) + 0.016 - 0.013 * min(past, 1) - 0.85
        m.add('painted', mirrored(ring), 40)


def bonnet(m, body):
    if m.far:
        return
    seam = dict(width=0.009, proud=0.006, off=0.0015)
    laid(m, body, [[(0.632, 1.900), (0.655, 1.700), (0.672, 1.500), (0.682, 1.174), (0.680, 0.850)]], 'top', **seam)
    laid(m, body, [[(0, -2.085), (0.30, -2.080), (0.595, -2.045), (0.605, -1.90), (0.600, -1.70)], [(0, -2.085), (-0.30, -2.080), (-0.595, -2.045), (-0.605, -1.90), (-0.600, -1.70)]], 'top', both=False, **seam)
    for x in (0.40, -0.40):
        chip(m, 'trim', move(lathe([(0, 0), (0.016, 0), (0.012, 0.012), (0, 0.012)], 8, BRIGHT, axis=2), (x, 1.80, above(body, x, 1.80))))


def fittings(m, body):
    """Mirrors, wipers and an aerial."""
    shell_ = box((0.170, 0.150, 0.098), (0.830, 0.565, 0.872), PAINT)
    for v in shell_.verts:
        if v.co.y > 0.565:
            v.co.x = 0.815 + (v.co.x - 0.830) * 0.62
            v.co.z = 0.868 + (v.co.z - 0.872) * 0.60
    m.add('painted', mirrored(soften(shell_, 0.028, 2)), 60)
    m.add('trim', mirrored(box((0.128, 0.006, 0.064), (0.830, 0.4885, 0.872), '#8fa3ad')))
    m.add('trim', mirrored(bar((0.660, 0.580, 0.822), (0.770, 0.565, 0.850), 0.090, 0.045, BLACK)))
    laid(m, body, [[(-0.06, 0.924), (0.12, 0.990), (0.27, 1.085), (0.38, 1.170)]], 'front', both=False, width=0.018, proud=0.018, colour=BLACK)
    aerial(m, (0, -1.02, ROOF(-1.02) - 0.012), 0.34)


def build(m):
    far = m.far
    body = far_skin(cage(far), PAINT) if far else Skin(cage(far), PAINT)
    m.skins += [body]
    glass(m, body)
    livery(m, body)
    bonnet(m, body)
    boxed(m, body)
    arches([body.solid], [(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)], inner=0.55, far=far, steps=14, **ARCH)
    face(m, body)
    splitter(m)
    tail(m, body)
    flanks(m, body)
    boot(m)
    m.add('painted', tidy_flat(body.solid, 14 if far else 4.0), 80 if far else 40)
    stand_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, dict(segments=21, grooves=0, shoulder=0.030), race_rim, colour=GOLD, spokes=10, twin=0.095, thin=0.010, hub=0.060, sunk=0.055, edge='#a3a9a8', dish=0.024, nut='#3a3d3f')
    m.point('hitch', (0, -2.26, 0.27), (0, 0, 180))
    m.point('winch', (0, 2.20, 0.22))
    m.point('lamp.beam', (0, 2.08, 0.56))
    m.point('seat', (-0.36, -0.22, 0.62))
    m.point('rack', (0, -0.42, 1.325))
    m.point('flag', (0.50, -2.12, 0.978))
    m.point('teddy', (-0.27, -0.42, 1.312))
    if not far:
        fittings(m, body)


make('garage', build, __file__)
