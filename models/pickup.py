# The pickup: a full-size American single-cab pickup of the late seventies, four-wheel drive and
# lifted a little. A groove runs the whole length of its flat sides, and below it a pale panel in
# a bright edge follows the arches; a bright frame over the full width of the nose holds a grille
# of small squares between two square lamps, leaning back under itself; the bonnet is a wide lid
# that comes down to the groove; the cab is short and upright under a drip rail; and behind the cab
# stands a roll bar with a row of lamps.
# Blender -b --factory-startup -P models/pickup.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector  # noqa: E402

from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.pickups import bed_liner, roll_bar  # noqa: E402
from kit.vehicle.skin import Skin, curve, thinned, whole  # noqa: E402
from kit.vehicle.trucks import (  # noqa: E402
    BRIGHT, ahead, bead, blade, cabin, coarse, glazed, grid_bars, hull, inlay, on_top, opened, pocket, ring_of, room, tidied, underneath,
)

PAINT = '#ffffff'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.486, -1.486, 0.845
RADIUS, TYRE, RIM = 0.43, 0.30, 0.215
TYRES = dict(lugs=12, depth=0.022, land=0.62, shoulder=0.05)
RIMS = dict(style='steel', colour='#c3c8c7', windows=8, dish=0.07, hub=0.055, slot=0.42)

# Everything of the body is drawn as it stands on its own springs, and then stood LIFT higher.
LIFT = 0.21
HALF = 1.005


def up(points):
    """Points of the body's own drawing, raised to where it stands."""
    return [(p[0], p[1] + LIFT, *p[2:]) for p in points]


# --- The front: from the nose to the back of the cab, up to the foot of the windows ---------
# The height of the bonnet's edge and of its middle along the vehicle.
EDGE = curve((-0.5, 1.185), (0.6, 1.185), (1.0, 1.168), (1.6, 1.142), (1.95, 1.105), (2.10, 1.065), (2.19, 1.01))
BONNET = curve((-0.5, 1.19), (0.7, 1.19), (0.95, 1.215), (1.5, 1.195), (1.9, 1.150), (2.08, 1.10), (2.19, 1.03))
SILL = curve((-0.5, 0.350), (1.0, 0.352), (2.0, 0.365))


def _between(low, share):
    return lambda y: low + (EDGE(y) - low) * share + LIFT


# The groove's depth, which runs out before the nose.
def _groove(out, deep):
    return lambda y: out - deep * (1 - step(1.98, 2.10, y))


def _dying(out):
    """The same on the bed, where it runs out before the tail."""
    return lambda y: out - 0.018 * step(-2.50, -2.38, y)


FRONT = [
    dict(z=lambda y: SILL(y) + LIFT, half=0.950, nose=2.09, tail=-0.505),
    dict(z=0.40 + LIFT, half=0.972, nose=2.095, tail=-0.507),
    dict(z=0.55 + LIFT, half=0.994, nose=2.10, tail=-0.508),
    dict(z=0.70 + LIFT, half=1.004, nose=2.155, tail=-0.508),
    dict(z=0.86 + LIFT, half=1.004, nose=2.205, tail=-0.508),
    dict(z=0.902 + LIFT, half=1.002, nose=2.216, tail=-0.507),
    dict(z=0.912 + LIFT, half=_groove(1.001, 0.018), nose=2.218, tail=-0.507),
    dict(z=0.948 + LIFT, half=_groove(0.999, 0.018), nose=2.222, tail=-0.506),
    dict(z=0.958 + LIFT, half=0.997, nose=2.222, tail=-0.506),
    dict(z=_between(0.958, 0.30), half=lambda y: 0.990 - 0.012 * step(0.4, 1.0, y), nose=2.205, tail=-0.503),
    dict(z=_between(0.958, 0.70), half=lambda y: 0.976 - 0.008 * step(0.4, 1.0, y), nose=2.190, tail=-0.500),
    dict(z=_between(0.958, 1.0), half=lambda y: 0.955 - 0.040 * step(0.4, 1.0, y), nose=2.165, tail=-0.497),
]
OVER_NOSE = [(0, 0), (0.30, 0.004), (0.60, 0.015), (0.84, 0.032), (0.945, 0.045), (0.985, 0.068), (1.0, 0.115)]
OVER_BACK = [(1.0, 0.05), (0.985, 0.018), (0.94, 0.004), (0.70, 0), (0.45, 0), (0.22, 0), (0, 0)]
FRONT_SIDES = [1.95, 1.75, 1.45, 1.15, 0.95, 0.7, 0.4, 0.0, -0.35]


def _front():
    def lid(x, y, s, u):
        edge = EDGE(y) + LIFT
        # The bonnet's raised middle, between two soft folds.
        return edge + (BONNET(y) + LIFT - edge) * (1 - u**2.2) + (0.028 * step(0.95, 1.2, y) * (1 - step(1.95, 2.15, y)) if u < 0.6 else 0)

    folds = {2: 0.2, 5: 0.9, 6: 0.9, 7: 0.9, 8: 0.9}
    return hull(FRONT, FRONT_SIDES, OVER_NOSE, OVER_BACK, lid, 0.9, folds, folds=[(2, 0.8)])


# --- The cabin ------------------------------------------------------------------------------
FOOT = [
    (0, 0.965), (0.26, 0.952), (0.50, 0.912), (0.70, 0.84), (0.845, 0.745), (0.915, 0.65), (0.938, 0.50), (0.945, 0.25), (0.945, 0.0), (0.945, -0.25),
    (0.942, -0.43), (0.905, -0.492), (0.72, -0.503), (0.48, -0.505), (0.24, -0.505), (0, -0.505),
]
HEAD = [
    (0, 0.590), (0.21, 0.584), (0.41, 0.565), (0.57, 0.532), (0.675, 0.485), (0.725, 0.41), (0.744, 0.29), (0.752, 0.12), (0.752, -0.05), (0.752, -0.19),
    (0.746, -0.32), (0.705, -0.368), (0.56, -0.380), (0.38, -0.384), (0.19, -0.386), (0, -0.387),
]
CABIN_FOOT, GUTTER = 1.165, 1.640
ROOF = curve((0.6, 1.690), (0.45, 1.716), (0.1, 1.735), (-0.2, 1.730), (-0.4, 1.700))


def _cabin():
    return cabin(FOOT, HEAD, CABIN_FOOT + LIFT, GUTTER + LIFT, lambda y: ROOF(y) + LIFT, bulge=0.012, lip=(0.03, 0.035))


# --- The bed --------------------------------------------------------------------------------
RAIL = curve((-2.62, 1.172), (-0.53, 1.150))
FLOOR = 1.0 - LIFT
INSIDE = dict(front=-0.60, back=-2.555, half=0.905)
FOOT_OF_BED = curve((-2.62, 0.475), (-2.0, 0.432), (-0.53, 0.392))

BED = [
    dict(z=lambda y: FOOT_OF_BED(y) + LIFT, half=0.950, nose=-0.533, tail=-2.560),
    dict(z=lambda y: 0.05 + FOOT_OF_BED(y) + LIFT, half=0.972, nose=-0.531, tail=-2.600),
    dict(z=0.60 + LIFT, half=0.996, nose=-0.530, tail=-2.620),
    dict(z=0.72 + LIFT, half=1.004, nose=-0.530, tail=-2.626),
    dict(z=0.86 + LIFT, half=1.004, nose=-0.530, tail=-2.630),
    dict(z=0.902 + LIFT, half=1.002, nose=-0.530, tail=-2.632),
    dict(z=0.912 + LIFT, half=_dying(1.001), nose=-0.530, tail=-2.632),
    dict(z=0.948 + LIFT, half=_dying(0.999), nose=-0.530, tail=-2.632),
    dict(z=0.958 + LIFT, half=0.998, nose=-0.530, tail=-2.632),
    dict(z=1.04 + LIFT, half=0.993, nose=-0.530, tail=-2.630),
    dict(z=lambda y: RAIL(y) - 0.04 + LIFT, half=0.976, nose=-0.530, tail=-2.622),
    dict(z=lambda y: RAIL(y) + LIFT, half=0.945, nose=-0.533, tail=-2.600),
]
BED_NOSE = [(0, 0), (0.30, 0), (0.60, 0), (0.92, 0), (0.965, 0.003), (0.99, 0.012), (1.0, 0.04)]
BED_TAIL = [(1.0, 0.10), (0.992, 0.040), (0.965, 0.012), (0.90, 0.004), (0.60, 0), (0.30, 0), (0, 0)]
BED_SIDES = [-0.65, -1.0, -1.4, -1.8, -2.2, -2.38, -2.50]


def _bed():
    folds = {5: 0.9, 6: 0.9, 7: 0.9, 8: 0.9, 11: 0.35}
    return hull(BED, BED_SIDES, BED_NOSE, BED_TAIL, lambda x, y, s, u: RAIL(y) + LIFT, -9, folds)


# --- The arches, from the front foot over to the back one --------------------------------------
FRONT_ARCH = up([(1.972, 0.30), (1.968, 0.42), (1.932, 0.545), (1.861, 0.655), (1.751, 0.727), (1.63, 0.750), (1.510, 0.755), (1.38, 0.752), (1.269, 0.738), (1.108, 0.668), (1.007, 0.554), (0.945, 0.455), (0.880, 0.30)])
REAR_ARCH = up([(-0.995, 0.34), (-1.012, 0.43), (-1.055, 0.565), (-1.128, 0.678), (-1.248, 0.755), (-1.35, 0.779), (-1.449, 0.785), (-1.55, 0.783), (-1.64, 0.770), (-1.78, 0.715), (-1.895, 0.610), (-1.985, 0.455), (-2.04, 0.34)])


# --- What is printed on it: from the side (y, z), the front or the back (x, z) ------------------
CREAM = '#ece3ca'
GLASS, RUBBER_SEAL, GRILLE, BAR = '#1c2a33', '#17191b', '#131517', '#989f9f'
STRIPE = '#2b2e30'
SMOKED = '#7c1512'

WINDOW = up([(-0.252, 1.182, 0.03), (-0.236, 1.45), (-0.205, 1.555), (-0.15, 1.590, 0.03), (0.34, 1.590), (0.392, 1.572, 0.02), (0.555, 1.27), (0.562, 1.205, 0.03), (0.52, 1.176, 0.02)])
PANES = [
    up([(-0.236, 1.196, 0.025), (-0.221, 1.45), (-0.192, 1.545), (-0.145, 1.575, 0.02), (0.300, 1.575), (0.300, 1.191)]),
    up([(0.326, 1.575), (0.380, 1.560), (0.538, 1.265), (0.545, 1.21, 0.02), (0.515, 1.190), (0.326, 1.191)]),
]
SCREEN = up(whole([(0, 1.226), (0.60, 1.222), (0.845, 1.215, 0.03), (0.690, 1.595, 0.05), (0.42, 1.618), (0, 1.622)]))
PANE = up(whole([(0, 1.242), (0.60, 1.238), (0.822, 1.232, 0.02), (0.676, 1.580, 0.04), (0.42, 1.602), (0, 1.606)]))
BACK_WINDOW = up(whole([(0, 1.250), (0.690, 1.250, 0.06), (0.612, 1.575, 0.06), (0, 1.582)]))
BACK_PANE = up(whole([(0, 1.270), (0.665, 1.270, 0.05), (0.595, 1.556, 0.05), (0, 1.562)]))
RAIN_RAIL = up([(-0.352, 1.20), (-0.318, 1.40), (-0.282, 1.545), (-0.228, 1.612), (-0.16, 1.630), (0.418, 1.630), (0.55, 1.415), (0.655, 1.215)])

FACE = (up(whole([(0, 0.966), (1.1, 0.966), (1.1, 0.545), (0, 0.545)])), up([(2.135, 0.966), (2.4, 0.966), (2.4, 0.545), (2.02, 0.545), (2.065, 0.72)]))
MOUTH = up(whole([(0, 0.920), (0.580, 0.920, 0.02), (0.624, 0.795), (0.535, 0.598, 0.02), (0, 0.598)]))
LAMP_BOX = up([(0.662, 0.908, 0.03), (0.945, 0.908, 0.03), (0.945, 0.655, 0.03), (0.715, 0.650, 0.03), (0.662, 0.76)])
INDICATOR = up([(0.655, 0.628), (0.975, 0.628), (0.975, 0.572), (0.672, 0.572)])

# The groove, and the pale panel under it, whose foot rises over the arches.
GROOVE = (0.914, 0.946)
RIM_LINE = 0.082


def _pale(arch_line, front, back):
    """The outline of a pale panel between two ends, each a list of (y, z) from the groove down, over the arch between."""
    ring = ring_of([(a, b - LIFT) for a, b in arch_line], RIM_LINE)
    top = max(range(len(ring)), key=lambda i: ring[i][1])
    over = [p for i, p in enumerate(ring) if p[1] > (front[-1] if i < top else back[0])[1] + 0.02]
    return up([*front, *over, *back])


PALE_FRONT = _pale(FRONT_ARCH, [(2.098, 0.900), (2.018, 0.620)], [(0.835, 0.520), (-0.500, 0.520), (-0.500, 0.900)])
PALE_BED = _pale(REAR_ARCH, [(-0.537, 0.900), (-0.537, 0.520), (-0.945, 0.520)], [(-2.10, 0.555), (-2.548, 0.570, 0.04), (-2.552, 0.900, 0.02)])
PALE_TAIL = up(whole([(0, 0.900), (0.872, 0.900), (0.872, 0.615), (0, 0.615)]))


def sides(m, front, house, bed):
    """The groove with its dark stripe, the pale panels in their bright edges, the seams of the doors and the bonnet, and the rail over the doors."""
    if m.far:
        for outline in (PALE_FRONT, PALE_BED):
            m.add('trim', mirrored(prism([p[:2] for p in outline], HALF - 0.05, HALF + 0.004, CREAM)))
        m.add('trim', box((1.74, 0.05, 0.285), (0, -2.614, 0.757 + LIFT), CREAM))
        return
    for skin, ends in ((front, (1.86, -0.51)), (bed, (-0.525, -2.36))):
        skin.print(up([(ends[0], GROOVE[0]), (ends[0], GROOVE[1]), (ends[1], GROOVE[1]), (ends[1], GROOVE[0])]), 'side', STRIPE, facing=0.2)
    for line in (
        [(0.625, 1.20), (0.688, 1.05), (0.707, 0.93), (0.692, 0.62), (0.668, 0.34)],
        [(-0.352, 1.20), (-0.361, 0.92), (-0.366, 0.34)],
        [(0.985, 1.25), (0.985, 0.955)],
    ):
        front.seam(up(line), 'side')
    bed.seam(up([(-0.888, 1.20), (-0.888, 0.590), (0.888, 0.590), (0.888, 1.20)]), 'back', both=False, facing=0.25)


def pale(m, front, bed):
    """The pale panels in their bright edges, and what is bright round the cab."""
    for skin, outline, view in ((front, PALE_FRONT, 'side'), (bed, PALE_BED, 'side'), (bed, PALE_TAIL, 'back')):
        inlay(m, 'trim', skin, skin.region(outline, view, both=view == 'side', facing=0.4), 0.005, CREAM, PAINT, 5.0, thick=0.003)
        m.add('trim', bead(skin, outline, view, 0.019, 0.013, BRIGHT, loop=True), 60, casts=False)
    # The doors' seams run on over the pale panels.
    for y0, y1 in ((0.705, 0.683), (-0.361, -0.364)):
        m.add('trim', bead(front, up([(y0, 0.888), (y1, 0.532)]), 'side', 0.012, 0.012, '#6f6c62', pitch=0.09), casts=False)


def face(m, front):
    """The bright frame across the nose, the grille of small squares in it, the lamps in their dark boxes and the amber ones under them."""
    if m.far:
        for half, low, high, proud, colour in ((0.995, 0.545, 0.966, 0.0, BRIGHT), (0.60, 0.590, 0.920, 0.026, GRILLE)):
            rake = [(2.222 - 0.27 * (0.966 - z) + proud, z) for z in (low, high)]
            m.add('trim', prism(up([rake[0], rake[1], (rake[1][0] - 0.05, high), (rake[0][0] - 0.05, low)]), -half, half, colour))
        m.add('lamp.head', mirrored(box((0.24, 0.04, 0.20), (0.803, 2.17, 0.782 + LIFT), WARM)))
        return
    for outline, both in ((MOUTH, False), (LAMP_BOX, True), (INDICATOR, True)):
        front.region(outline, 'front', both=both)
    front.corner(*FACE, facing=0.3)
    holes = set(front.region(MOUTH, 'front', both=False)) | set(front.region(LAMP_BOX, 'front')) | set(front.region(INDICATOR, 'front'))
    inlay(m, 'trim', front, [f for f in front.corner(*FACE, facing=0.3) if f not in holes], 0.013, BRIGHT, PAINT, 5.0, casts=True, thick=0.02)
    inlay(m, 'lamp.amber', front, front.region(INDICATOR, 'front'), 0.010, '#e07a1e', PAINT)
    pocket(front.solid, grown(rounded(MOUTH, 2), 0.004), 2.02, GRILLE)
    pocket(front.solid, grown(rounded(LAMP_BOX, 2), 0.004), 2.06, GRILLE, both=True)
    high, low, wide = 0.915 + LIFT, 0.596 + LIFT, line((0.590 + LIFT, 0.530), (0.795 + LIFT, 0.618), (0.920 + LIFT, 0.578))

    def foot(x):
        return low

    def at(x, z):
        return ahead(front, 0.64, z) + 0.006 + 0.018 * (1 - (x / 0.62) ** 2)

    # The bars, and the frame they stand in.
    grid_bars(m, (0.0, 0.196, 0.392), [low + (high - low) * k / 4 for k in (1, 2, 3)], foot, lambda x: high, wide, at, BAR, thick=0.019, deep=0.04)
    edge = [(-0.572, high), (-0.616, 0.795 + LIFT), (-0.528, low), (0.528, low), (0.616, 0.795 + LIFT), (0.572, high)]
    ring = [Vector((x, at(x, z) - 0.012, z)) for x, z in edge]
    m.add('trim', pipe(ring, 0.014, BAR, 4, loop=True, turn=0.785), 70)
    y = ahead(front, 0.80, 0.74 + LIFT)
    m.add('trim', mirrored(soften(box((0.232, 0.05, 0.176), (0.803, y - 0.022, 0.782 + LIFT), BAR), 0.012, 1, where=lambda e: middle(e).y > y - 0.03)))
    m.add('lamp.head', mirrored(soften(box((0.200, 0.05, 0.146), (0.803, y - 0.010, 0.782 + LIFT), WARM), 0.016, 1, where=lambda e: middle(e).y > y - 0.03)))


def back(m, bed):
    """The lamps upright at the corners in bright frames, the band across the tailgate and its handle."""
    if m.far:
        m.add('lamp.tail', mirrored(box((0.10, 0.06, 0.30), (0.95, -2.605, 0.83 + LIFT), RED)))
        return
    # Each lamp is a block let into the corner, and shows from the side too.
    for part, x, y, low, high, colour in (
        ('trim', (0.903, HALF + 0.007), 2.643, 0.668, 0.988, BRIGHT),
        ('lamp.tail', (0.920, HALF + 0.012), 2.650, 0.772, 0.970, RED),
        ('lamp.reverse', (0.920, HALF + 0.012), 2.650, 0.712, 0.768, WHITE),
        ('lamp.tail', (0.920, HALF + 0.012), 2.650, 0.686, 0.708, RED),
    ):
        block = box((x[1] - x[0], y - 2.575, high - low), (sum(x) / 2, -(y + 2.575) / 2, (low + high) / 2 + LIFT), colour)
        upright = lambda e, x=x, y=y: abs(e.verts[0].co.z - e.verts[1].co.z) > 0.01 and middle(e).y < -y + 0.01 and middle(e).x > x[0] + 0.01
        m.add(part, mirrored(soften(block, 0.02, 2, where=upright)))
    tail = ahead(bed, 0, 0.756 + LIFT, -1)
    m.add('trim', soften(box((1.32, 0.03, 0.112), (0, tail - 0.002, 0.756 + LIFT), '#a9afae'), 0.006, 1, where=lambda e: middle(e).y < tail - 0.01), casts=False)
    m.add('trim', box((0.20, 0.03, 0.03), (0, ahead(bed, 0, 0.99 + LIFT, -1) - 0.008, 0.985 + LIFT), BRIGHT))
    m.add('trim', mirrored(box((0.03, 0.16, 0.040), (HALF - 0.010, -2.475, 0.930 + LIFT), SMOKED)), casts=False)


def fittings(m, front, house, bed):
    """Mirrors on their arms, handles, wipers, flaps, the exhaust, and the bar behind the cab with its lamps."""
    screen = [Vector((x, ahead(house, x, z), z)) for x, z in up([(-0.70, 1.25), (-0.06, 1.262), (0.04, 1.252), (0.66, 1.300)])]
    for a, b in ((screen[0], screen[1]), (screen[2], screen[3])):
        middle_ = Vector(((a.x + b.x) / 2, 0, (a.z + b.z) / 2))
        middle_.y = ahead(house, middle_.x, middle_.z)
        off = Vector((0, 0.022, 0.006))
        m.add('trim', pipe([a + off, middle_ + off, b + off], 0.010, BRIGHT, 4), 70)
    for z0, z1, y in ((1.00, 1.22, 0.44), (1.235, 1.265, 0.50)):
        m.add('trim', mirrored(pipe(up3([(0.955 if z0 < 1.1 else 0.87, y, z0), (1.085, 0.46, (z0 + z1) / 2 if z0 < 1.1 else z1), (1.105, 0.455, z1)]), 0.011, BRIGHT, 5)), 70)
    m.add('trim', mirrored(soften(box((0.20, 0.06, 0.15), (1.115, 0.45, 1.285 + LIFT), BRIGHT), 0.018, 1)))
    m.add('trim', mirrored(box((0.175, 0.012, 0.125), (1.115, 0.418, 1.285 + LIFT), SILVERED)))
    m.add('trim', mirrored(soften(box((0.034, 0.15, 0.030), (0.988, -0.165, 1.062 + LIFT), BRIGHT), 0.008, 1)))
    for y in (0.90, -2.02):
        mud_flap(m, (0.83, y, 0.62), (0.31, 0.32))
    exhaust(m, (0.62, -2.0, 0.52), (0.62, -2.72, 0.50), 0.035)
    m.add('trim', box((0.10, 0.22, 0.045), (0, -2.70, 0.575), DARK))
    m.add('trim', move(lathe([(0, 0), (0.022, 0), (0.022, 0.03), (0.032, 0.04), (0.032, 0.08), (0, 0.095)], 8, METAL, axis=2), (0, -2.79, 0.59)))


def up3(points):
    return [(x, y, z + LIFT) for x, y, z in points]


def build(m):
    far = m.far
    front, house, bed = Skin(_front(), PAINT), Skin(_cabin(), PAINT), Skin(_bed(), PAINT)
    m.skins += [front, house, bed]
    sides(m, front, house, bed)
    opened(front.solid, FRONT_ARCH, 0.55)
    opened(bed.solid, REAR_ARCH, 0.55)
    if not far:
        pale(m, front, bed)
        m.add('trim', bead(house, RAIN_RAIL, 'side', 0.024, 0.016, BRIGHT, pitch=0.16), 60, casts=False)
        m.add('trim', mirrored(box((0.03, 0.17, 0.040), (HALF - 0.014, 1.975, 0.930 + LIFT), AMBER)), casts=False)
        front.print(up([(-0.80, 0.80 - LIFT), (0.80, 0.80 - LIFT), (0.72, 0.94 - LIFT), (0, 0.985 - LIFT), (-0.72, 0.94 - LIFT)]), 'top', RUBBER_SEAL, both=False)
    face(m, front)
    back(m, bed)
    glazed(m, house, WINDOW, 'side', PANES, RUBBER_SEAL, GLASS, flat=2.0)
    glazed(m, house, SCREEN, 'front', [PANE], RUBBER_SEAL, GLASS, both=False, facing=0.2, flat=1.0)
    glazed(m, house, BACK_WINDOW, 'back', [BACK_PANE], RUBBER_SEAL, GLASS, both=False, facing=0.2, flat=1.5)
    room(bed.solid, INSIDE['front'], INSIDE['back'], INSIDE['half'], FLOOR + LIFT - 0.03, PAINT)
    bed_liner(m, INSIDE['front'] - 0.012, INSIDE['back'] + 0.012, INSIDE['half'] - 0.02, FLOOR + LIFT, colour='#5c5148')
    for skin, few in ((front, 310), (house, 175), (bed, 215)):
        m.add('painted', (coarse if skin is house else thinned)(skin.solid, few) if far else tidied(skin.solid, 4.5, [RUBBER_SEAL], 1.0), 50)

    # What is dark under the body and between the cab and the bed, and a bright bumper at each end.
    underneath(m, (FRONT_AXLE, REAR_AXLE), RADIUS, TRACK, 2.05, -2.56, 0.47, 0.63)
    m.add('trim', box((1.80, 0.06, 0.70), (0, -0.518, 0.76 + LIFT), '#26292b'), casts=False)
    for bar_, half, y, wrap, facing, bow, corner in (
        ([(-0.05, 0.372), (0.050, 0.372), (0.090, 0.395), (0.090, 0.505), (0.062, 0.540), (-0.05, 0.548)], 0.955, 2.165, 0.16, 1, 0.045, 0.09),
        ([(-0.06, 0.395), (0.10, 0.395), (0.125, 0.415), (0.125, 0.545), (0.105, 0.565), (-0.06, 0.565)], 0.905, -2.635, 0.06, -1, 0.015, 0.06),
    ):
        if far:
            m.add('trim', box((half * 2 + 0.16, 0.15, 0.17), (0, y + facing * 0.02, 0.47 + LIFT), BRIGHT))
        else:
            m.add('trim', blade(half, y, wrap, up(bar_), BRIGHT, facing=facing, bow=bow, corner=corner), 25)
    roll_bar(m, -0.84, 0.905, RAIL(-0.8) + LIFT, 2.055, (-1.42, RAIL(-1.4) + LIFT), colour='#3a4044', radius=0.036, lamps=(0.20, 0.56), lamp_radius=0.092)
    if not far:
        fittings(m, front, house, bed)
    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, RIMS)

    # The plates lie on the bumpers' flat faces.
    m.point('plate.front', (0, 2.256, 0.450 + LIFT))
    m.point('plate.rear', (0, -2.761, 0.480 + LIFT), (0, 0, 180))
    m.point('hitch', (0, -2.80, 0.62), (0, 0, 180))
    m.point('winch', (0, 2.27, 0.58))
    m.point('lamp.beam', (0, 2.24, 0.782 + LIFT))
    m.point('seat', (-0.42, 0.0, 1.50))
    m.point('rack', (0, 0.04, on_top(house, 0, 0.04) + 0.02))
    m.point('flag', (0.915, -2.42, on_top(bed, 0.91, -2.42)))
    m.point('teddy', (-0.35, 0.08, on_top(house, -0.35, 0.08) - 0.003))
    m.point('bed.middle', (0, (INSIDE['front'] + INSIDE['back']) / 2, FLOOR + LIFT))


make('garage', build, __file__)
