# The farm pickup: a full-size American single-cab pickup of the middle sixties in muted green. Its
# bonnet is a wide lid that overhangs a nose of its own: a dark slot between two small amber
# lamps, and under it a white panel from side to side, with a round lamp at each end and two
# rows of openings between; the front wings stand out from the sides and sweep down behind the
# wheels; a crease runs from the nose to the tail. Bumpers and wheels are white. In the bed stand
# three milk churns by the tailgate, and a sheepdog sits up behind the cab.
# Blender -b --factory-startup -P models/farmpickup.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector  # noqa: E402

from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.pickups import churn, sheepdog  # noqa: E402
from kit.vehicle.skin import Skin, curve, thinned, whole  # noqa: E402
from kit.vehicle.trucks import (  # noqa: E402
    BRIGHT, ahead, bead, blade, cabin, capped_wheels, coarse, glazed, grid_bars, hull, inlay, opened, pocket, room, tidied, underneath,
)

PAINT = '#6b8a5a'
CREAM = '#efe6cc'
GLASS, RUBBER_SEAL, GRILLE = '#1c2a33', '#17191b', '#131517'
FLOOR_COLOUR = '#4a5a40'
CAN = '#b9bfc0'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.46, -1.46, 0.825
RADIUS, TYRE, RIM = 0.37, 0.235, 0.205

# Everything of the body is drawn as it stands on its own wheels, and then stood LIFT higher.
LIFT = 0.03


def up(points):
    """Points of the body's own drawing, raised to where it stands."""
    return [(p[0], p[1] + LIFT, *p[2:]) for p in points]


# --- The front: from the nose to the back of the cab, up to the foot of the windows ---------
EDGE = curve((-0.4, 1.165), (0.6, 1.165), (1.0, 1.145), (1.6, 1.110), (1.9, 1.075), (2.05, 1.040))
BONNET = curve((-0.4, 1.17), (0.7, 1.175), (0.95, 1.205), (1.5, 1.180), (1.85, 1.130), (2.0, 1.080), (2.06, 1.045))
SILL = curve((-0.4, 0.395), (1.0, 0.380), (2.0, 0.42))
# Where the front wing ends behind its wheel, by height: it stands out from the side up to here.
SWEEP = curve((0.38, 0.74), (0.50, 0.835), (0.63, 0.955), (0.77, 1.12), (0.86, 1.27), (0.90, 1.42))
SIDE = 0.950


def _wing(z, out):
    return lambda y: SIDE + (out - SIDE) * step(SWEEP(z) - 0.03, SWEEP(z) + 0.05, y)


def _between(low, share):
    return lambda y: low + (EDGE(y) - low) * share + LIFT


FRONT = [
    dict(z=lambda y: SILL(y) + LIFT, half=lambda y: _wing(0.39, 0.990)(y) - 0.030, nose=2.050, tail=-0.392),
    dict(z=0.47 + LIFT, half=_wing(0.47, 1.004), nose=2.085, tail=-0.394),
    dict(z=0.57 + LIFT, half=_wing(0.57, 1.012), nose=2.108, tail=-0.395),
    dict(z=0.68 + LIFT, half=_wing(0.68, 1.016), nose=2.118, tail=-0.395),
    dict(z=0.79 + LIFT, half=_wing(0.79, 1.016), nose=2.120, tail=-0.395),
    dict(z=0.872 + LIFT, half=_wing(0.865, 1.010), nose=2.118, tail=-0.395),
    dict(z=0.905 + LIFT, half=_wing(0.90, 0.985), nose=2.108, tail=-0.395),
    dict(z=0.940 + LIFT, half=SIDE - 0.002, nose=2.090, tail=-0.395),
    dict(z=0.992 + LIFT, half=SIDE - 0.004, nose=2.082, tail=-0.395),
    dict(z=1.004 + LIFT, half=SIDE + 0.012, nose=2.098, tail=-0.395),
    dict(z=1.034 + LIFT, half=SIDE + 0.008, nose=2.094, tail=-0.395),
    dict(z=_between(1.034, 0.55), half=0.945, nose=2.070, tail=-0.393),
    dict(z=_between(1.034, 1.0), half=lambda y: 0.915 - 0.015 * step(0.4, 1.0, y), nose=2.020, tail=-0.390),
]
OVER_NOSE = [(0, 0), (0.30, 0.004), (0.60, 0.016), (0.84, 0.034), (0.945, 0.048), (0.985, 0.070), (1.0, 0.115)]
OVER_BACK = [(1.0, 0.05), (0.985, 0.018), (0.94, 0.004), (0.70, 0), (0.45, 0), (0.22, 0), (0, 0)]
FRONT_SIDES = [1.92, 1.70, 1.50, 1.36, 1.22, 1.08, 0.94, 0.82, 0.70, 0.45, 0.10, -0.25]


def _front():
    def lid(x, y, s, u):
        edge = EDGE(y) + LIFT
        return edge + (BONNET(y) + LIFT - edge) * (1 - u**2.2)

    return hull(FRONT, FRONT_SIDES, OVER_NOSE, OVER_BACK, lid, 1.3, {5: 0.4, 6: 0.4, 8: 0.9, 9: 0.9, 10: 0.7}, folds=[(2, 0.5)])


# --- The cabin ------------------------------------------------------------------------------
FOOT = [
    (0, 0.965), (0.26, 0.954), (0.50, 0.920), (0.70, 0.86), (0.835, 0.775), (0.900, 0.68), (0.920, 0.53), (0.925, 0.28), (0.925, 0.02), (0.925, -0.18),
    (0.920, -0.32), (0.885, -0.378), (0.72, -0.392), (0.48, -0.395), (0.24, -0.395), (0, -0.395),
]
HEAD = [
    (0, 0.660), (0.21, 0.654), (0.42, 0.637), (0.585, 0.607), (0.69, 0.562), (0.742, 0.485), (0.762, 0.37), (0.770, 0.20), (0.770, 0.0), (0.770, -0.15),
    (0.765, -0.270), (0.725, -0.330), (0.58, -0.350), (0.38, -0.356), (0.19, -0.358), (0, -0.359),
]
CABIN_FOOT, GUTTER = 1.150, 1.640
ROOF = curve((0.7, 1.690), (0.5, 1.716), (0.15, 1.742), (-0.2, 1.738), (-0.4, 1.715))


def _cabin():
    return cabin(FOOT, HEAD, CABIN_FOOT + LIFT, GUTTER + LIFT, lambda y: ROOF(y) + LIFT, bulge=0.010, lip=(0.03, 0.035))


# --- The bed --------------------------------------------------------------------------------
TAIL = -2.53
RAIL = curve((TAIL, 1.198), (-0.42, 1.158))
FLOOR = 0.80
INSIDE = dict(front=-0.49, back=TAIL + 0.07, half=0.885)
FOOT_OF_BED = curve((TAIL, 0.510), (-1.9, 0.470), (-0.42, 0.395))


def _haunch(out):
    """The bed's lower side stands out from the back wheel to the tail."""
    return lambda y: out + 0.024 * (1 - step(-1.10, -0.95, y))


BED = [
    dict(z=lambda y: FOOT_OF_BED(y) + LIFT, half=_haunch(0.930), nose=-0.415, tail=TAIL + 0.05),
    dict(z=lambda y: 0.06 + FOOT_OF_BED(y) + LIFT, half=_haunch(0.960), nose=-0.413, tail=TAIL + 0.015),
    dict(z=0.66 + LIFT, half=_haunch(0.976), nose=-0.412, tail=TAIL + 0.002),
    dict(z=0.735 + LIFT, half=_haunch(0.978), nose=-0.412, tail=TAIL),
    dict(z=0.752 + LIFT, half=0.975, nose=-0.412, tail=TAIL + 0.004),
    dict(z=0.90 + LIFT, half=0.980, nose=-0.412, tail=TAIL + 0.004),
    dict(z=lambda y: RAIL(y) - 0.130 + LIFT, half=0.978, nose=-0.412, tail=TAIL + 0.002),
    dict(z=lambda y: RAIL(y) - 0.120 + LIFT, half=0.958, nose=-0.412, tail=TAIL + 0.006),
    dict(z=lambda y: RAIL(y) - 0.040 + LIFT, half=0.950, nose=-0.412, tail=TAIL + 0.012),
    dict(z=lambda y: RAIL(y) + LIFT, half=0.925, nose=-0.415, tail=TAIL + 0.034),
]
BED_NOSE = [(0, 0), (0.30, 0), (0.60, 0), (0.92, 0), (0.965, 0.003), (0.99, 0.012), (1.0, 0.04)]
BED_TAIL = [(1.0, 0.10), (0.992, 0.038), (0.965, 0.012), (0.90, 0.004), (0.60, 0), (0.30, 0), (0, 0)]
BED_SIDES = [-0.60, -0.90, -1.08, -1.4, -1.8, -2.15]


def _bed():
    return hull(BED, BED_SIDES, BED_NOSE, BED_TAIL, lambda x, y, s, u: RAIL(y) + LIFT, -9, {3: 0.8, 4: 0.8, 6: 0.8, 7: 0.8, 9: 0.35})


# --- The arches, from the front foot over to the back one --------------------------------------
FRONT_ARCH = up([(1.868, 0.30), (1.862, 0.48), (1.836, 0.61), (1.765, 0.690), (1.660, 0.732), (1.540, 0.745), (1.420, 0.738), (1.290, 0.708), (1.160, 0.640), (1.060, 0.545), (0.985, 0.420), (0.945, 0.30)])
REAR_ARCH = up([(-1.040, 0.30), (-1.055, 0.45), (-1.085, 0.580), (-1.150, 0.660), (-1.260, 0.694), (-1.400, 0.700), (-1.560, 0.700), (-1.690, 0.686), (-1.785, 0.625), (-1.865, 0.520), (-1.930, 0.30)])

# --- What is printed on it: from the side (y, z), the front or the back (x, z) ------------------
WINDOW = up([(-0.128, 1.165, 0.03), (-0.100, 1.56), (-0.050, 1.602, 0.03), (0.430, 1.602, 0.02), (0.610, 1.20), (0.592, 1.165, 0.02)])
PANES = [
    up([(-0.112, 1.180, 0.02), (-0.085, 1.555), (-0.045, 1.588, 0.02), (0.385, 1.588), (0.345, 1.180)]),
    up([(0.412, 1.588), (0.424, 1.586), (0.592, 1.20), (0.584, 1.180, 0.01), (0.372, 1.180)]),
]
SCREEN = up(whole([(0, 1.216), (0.60, 1.214), (0.835, 1.210, 0.03), (0.712, 1.600, 0.05), (0.42, 1.622), (0, 1.626)]))
PANE = up(whole([(0, 1.232), (0.60, 1.230), (0.814, 1.227, 0.02), (0.697, 1.585, 0.04), (0.42, 1.606), (0, 1.610)]))
BACK_WINDOW = up(whole([(0, 1.260), (0.690, 1.260, 0.06), (0.635, 1.575, 0.06), (0, 1.582)]))
BACK_PANE = up(whole([(0, 1.278), (0.668, 1.278, 0.05), (0.617, 1.558, 0.05), (0, 1.564)]))

SLOT = up(whole([(0, 0.982), (0.800, 0.982), (0.800, 0.915), (0, 0.915)]))
PANEL = up(whole([(0, 0.888), (0.910, 0.888, 0.04), (0.935, 0.640, 0.05), (0, 0.628)]))
MOUTH = up(whole([(0, 0.850), (0.600, 0.850, 0.015), (0.600, 0.662, 0.015), (0, 0.662)]))
LAMP = (0.755, 0.757)


def printed(m, front, bed):
    """The seams of the doors, the bonnet and the tailgate."""
    if m.far:
        return
    for line in (
        [(0.700, 1.19), (0.704, 0.98), (0.704, 0.37)],
        [(-0.270, 1.19), (-0.272, 0.37)],
        [(1.010, 1.22), (1.010, 1.000)],
    ):
        front.seam(up(line), 'side')
    front.print(up([(-0.38, 0.988), (-0.38, 0.998), (2.05, 0.998), (2.05, 0.988)]), 'side', RUBBER_SEAL, facing=0.2)
    bed.seam(up([(-0.850, 1.25), (-0.850, 0.610), (0.850, 0.610), (0.850, 1.25)]), 'back', both=False, facing=0.25)


def face(m, front):
    """The dark slot under the lid with an amber lamp at each end, and the white panel with the round lamps and the grille."""
    y = ahead(front, 0.75, LAMP[1] + LIFT)
    if m.far:
        m.add('trim', box((1.84, 0.05, 0.25), (0, 2.096, 0.757 + LIFT), CREAM))
        m.add('trim', box((1.18, 0.05, 0.18), (0, 2.108, 0.757 + LIFT), GRILLE))
        m.add('trim', box((1.60, 0.05, 0.06), (0, 2.080, 0.948 + LIFT), GRILLE))
        round_lamp(m, 'lamp.head', (LAMP[0], y + 0.02, LAMP[1] + LIFT), 0.09)
        return
    front.region(MOUTH, 'front', both=False)
    faces = front.region(PANEL, 'front', both=False)
    mouth = set(front.region(MOUTH, 'front', both=False))
    inlay(m, 'trim', front, [f for f in faces if f in set(front.region(PANEL, 'front', both=False)) - mouth], 0.014, CREAM, PAINT, 5.0, casts=True, thick=0.02)
    pocket(front.solid, grown(MOUTH, 0.004), 2.00, GRILLE)
    pocket(front.solid, SLOT, 2.03, GRILLE)

    def at(x, z):
        return ahead(front, 0.66, z) + 0.012 + 0.020 * (1 - (x / 0.62) ** 2)

    low, high = 0.660 + LIFT, 0.852 + LIFT
    grid_bars(m, [0.0665 + 0.133 * i for i in range(4)], [0.757 + LIFT], lambda x: low, lambda x: high, lambda z: 0.602, at, CREAM, thick=0.022, deep=0.035)
    # Each lamp in the round mouth of a bezel, and the amber ones at the slot's ends.
    ring = lathe([(0.092, -0.02), (0.118, -0.02), (0.110, 0.020), (0.092, 0.014)], 12, BRIGHT, axis=1)
    m.add('trim', mirrored(move(ring, (LAMP[0], y + 0.014, LAMP[1] + LIFT))), 50)
    lens = lathe([(0, -0.02), (0.097, -0.02), (0.094, 0.006), (0, 0.024)], 12, WARM, axis=1)
    m.add('lamp.head', mirrored(move(lens, (LAMP[0], y + 0.014, LAMP[1] + LIFT))), 50)
    y = ahead(front, 0.87, 0.93 + LIFT)
    m.add('trim', mirrored(soften(box((0.170, 0.09, 0.078), (0.845, y - 0.012, 0.944 + LIFT), BRIGHT), 0.014, 1, where=lambda e: middle(e).y > y - 0.03)))
    m.add('lamp.amber', mirrored(box((0.130, 0.03, 0.044), (0.845, y + 0.026, 0.944 + LIFT), AMBER)))


def back(m, bed):
    """The upright lamps in their bright frames and the tailgate's handle."""
    z = 0.915 + LIFT
    if m.far:
        m.add('lamp.tail', mirrored(box((0.075, 0.05, 0.26), (0.905, TAIL - 0.005, z), RED)))
        return
    m.add('trim', mirrored(box((0.084, 0.05, 0.276), (0.906, TAIL + 0.014, z), BRIGHT)))
    m.add('lamp.tail', mirrored(box((0.060, 0.05, 0.246), (0.906, TAIL + 0.006, z), RED)))
    m.add('trim', box((0.16, 0.03, 0.032), (0, TAIL - 0.004, 1.015 + LIFT), BRIGHT))
    # The pressed band across the tailgate.
    m.add('painted', box((1.44, 0.03, 0.150), (0, TAIL + 0.006, 0.900 + LIFT), PAINT), casts=False)


def fittings(m, front, house):
    """Round mirrors on their arms, handles and wipers."""
    for a, b in (((-0.62, 1.245), (-0.02, 1.262)), ((0.06, 1.252), (0.62, 1.290))):
        line_ = [Vector((x, ahead(house, x, z + LIFT) + 0.020, z + LIFT + 0.006)) for x, z in (a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), b)]
        m.add('trim', pipe(line_, 0.010, BRIGHT, 4), 70)
    m.add('trim', mirrored(pipe([(0.92, 0.60, 1.13 + LIFT), (1.03, 0.565, 1.22 + LIFT), (1.05, 0.555, 1.29 + LIFT)], 0.010, BRIGHT, 4)), 70)
    m.add('trim', mirrored(move(lathe([(0, 0), (0.078, 0), (0.078, 0.012), (0.045, 0.034), (0, 0.040)], 9, BRIGHT, axis=1), (1.055, 0.545, 1.35 + LIFT))), 50)
    m.add('trim', mirrored(box((0.034, 0.15, 0.026), (0.962, -0.125, 1.105 + LIFT), BRIGHT)))


def build(m):
    far = m.far
    front, house, bed = Skin(_front(), PAINT), Skin(_cabin(), PAINT), Skin(_bed(), PAINT)
    m.skins += [front, house, bed]
    printed(m, front, bed)
    opened(front.solid, FRONT_ARCH, 0.55)
    opened(bed.solid, REAR_ARCH, 0.55)
    face(m, front)
    back(m, bed)
    if not far:
        front.print(up([(-0.80, 0.80 - LIFT), (0.80, 0.80 - LIFT), (0.72, 0.95 - LIFT), (0, 0.99 - LIFT), (-0.72, 0.95 - LIFT)]), 'top', RUBBER_SEAL, both=False)
        # The edge of the front wing, which sweeps down behind the wheel, and the lip that runs from the back arch to the tail.
        for ridge in (
            [(1.98, 0.885), (1.75, 0.900), (1.46, 0.898), (1.27, 0.858), (1.11, 0.762), (0.96, 0.625), (0.845, 0.500), (0.755, 0.392)],
            [(-0.985, 0.42), (-1.010, 0.57), (-1.080, 0.690), (-1.210, 0.742), (-1.60, 0.752), (-2.44, 0.772)],
        ):
            skin = front if ridge[0][0] > 0 else bed
            m.add('painted', bead(skin, up(ridge), 'side', 0.060, 0.016, PAINT), 60, casts=False)
    glazed(m, house, WINDOW, 'side', PANES, RUBBER_SEAL, GLASS, flat=6.0, deep=0.03)
    glazed(m, house, SCREEN, 'front', [PANE], RUBBER_SEAL, GLASS, both=False, facing=0.2, flat=6.0, deep=0.03)
    glazed(m, house, BACK_WINDOW, 'back', [BACK_PANE], RUBBER_SEAL, GLASS, both=False, facing=0.2, flat=6.0, deep=0.03)
    room(bed.solid, INSIDE['front'], INSIDE['back'], INSIDE['half'], FLOOR, FLOOR_COLOUR)
    for skin, few in ((front, 215), (house, 160), (bed, 120)):
        m.add('painted', (coarse if skin is house else thinned)(skin.solid, few) if far else tidied(skin.solid, 9.0 if skin is front else 11.0, [RUBBER_SEAL], 10.0), 50)

    # What is dark between the cab and the bed, and under the body; and a white bumper at each end.
    underneath(m, (FRONT_AXLE, REAR_AXLE), RADIUS, TRACK, 2.0, TAIL + 0.05, 0.36, 0.48, plain=True)
    m.add('trim', box((1.76, 0.05, 0.62), (0, -0.403, 0.78 + LIFT), '#26292b'), casts=False)
    for low, half, y, wrap, facing in ((0.385, 0.945, 2.115, 0.10, 1), (0.470, 0.930, TAIL - 0.04, 0.05, -1)):
        if far:
            m.add('trim', box((half * 2 + 0.1, 0.11, 0.17), (0, y + facing * 0.02, low + 0.09 + LIFT), CREAM))
        else:
            pressed = [(-0.03, low), (0.040, low), (0.072, low + 0.022), (0.072, low + 0.158), (0.040, low + 0.182), (-0.03, low + 0.182)]
            m.add('trim', blade(half, y, wrap, up(pressed), CREAM, facing=facing, bow=0.035 if facing > 0 else 0.01, corner=0.07, pieces=2), 25)
    if not far:
        fittings(m, front, house)

    # The churns by the tailgate and the dog behind the cab.
    for x in (-0.5, 0.0, 0.5):
        at = (x, INSIDE['back'] + 0.24, FLOOR)
        can = move(lathe([(0, 0), (0.19, 0), (0.19, 0.36), (0.12, 0.56), (0, 0.56)], 6, CAN, axis=2), at) if far else churn(at, segments=7)
        m.add('trim' if far else 'cargo', can, 50)
    if not far:
        m.add('cargo', sheepdog((0.3, INSIDE['front'] - 0.40, FLOOR)))

    capped_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, CREAM, sides=16, grooves=1)

    # The plates lie on the bumpers' flat faces.
    m.point('plate.front', (0, 2.188, 0.475 + LIFT))
    m.point('plate.rear', (0, TAIL - 0.113, 0.560 + LIFT), (0, 0, 180))
    m.point('lamp.beam', (0, 2.15, LAMP[1] + LIFT))
    m.point('seat', (-0.42, 0.12, 1.22))
    m.point('bed.middle', (0, (INSIDE['front'] + INSIDE['back']) / 2, FLOOR))


make('traffic', build, __file__, paintable=False)
