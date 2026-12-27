# The tow truck: a modern wrecker on a big square-faced American chassis cab. Two broad bright bars
# cross a dark grille from lamp to lamp, over a deep bright bumper; the bonnet is high and level, the
# front wheels stand out under wide dark flares, and the back ones are twins. Behind the cab a
# painted service body of lockers falls away towards the tail, with two fins at its front that
# carry the amber light bar; on it stand the boom with its two winches and, folded up at the back,
# the wheel-lift.
# Blender -b --factory-startup -P models/towtruck.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector  # noqa: E402

from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.cabover import fit_road_wheels  # noqa: E402
from kit.vehicle.emergency import ROUND  # noqa: E402
from kit.vehicle.pickups import bed_pocket, spar  # noqa: E402
from kit.vehicle.skin import Skin, curve, thinned, whole  # noqa: E402
from kit.vehicle.trucks import BRIGHT, ahead, blade, cabin, coarse, glazed, hull, inlay, on_top, opened, pocket, ring_of, tidied, underneath  # noqa: E402

PAINT = '#ffffff'
PLASTIC, SEAL, GLASS, GRILLE = '#2b2f32', '#17191b', '#1c2a33', '#121416'
LOUVRE = '#3a3f42'
HOUSING = '#33393d'
ALLOY = '#c3c8c7'
TREAD = '#8b9193'
FRAME = '#26292b'
CABLE = '#7d837f'
ORANGE = '#e2682a'
LENS = '#e8962e'
STEELWORK, ARM, BARS = '#33383b', '#5d6467', '#cf4430'

# The wheels: single ones in front, twins behind.
FRONT_AXLE, REAR_AXLE = 1.84, -1.84
RADIUS, RIM = 0.405, 0.262
FRONT_TRACK, REAR_TRACK = 0.945, 0.935
TYRE, TWINS = 0.235, 0.50

# The service body: its two ends, half its width, its foot, and its top, which falls towards the tail.
BODY_FRONT, BODY_BACK, BODY_HALF, BODY_FOOT = -0.33, -2.78, 1.19, 0.56
BODY_TOP = curve((BODY_BACK, 0.90), (-1.50, 1.175), (BODY_FRONT, 1.175))
DECK_HALF, DECK = 0.66, 0.90

# The boom, from the pin at its foot to its head, and the hinge of the wheel-lift with the angle
# it stands folded at.
BOOM_FOOT, BOOM_HEAD = (0, -0.98, 1.16), (0, -2.66, 2.20)
LIFT_HINGE, LIFT_FOLDED = (0, -2.98, 0.76), -80.2


# --- The front: from the nose to the back of the cab, up to the foot of the windows ---------------
# The height of the wings' upper edge, and of the bonnet's middle, along the vehicle.
EDGE = curve((-0.3, 1.355), (0.95, 1.345), (1.22, 1.400), (1.6, 1.410), (2.2, 1.375), (2.45, 1.350), (2.70, 1.325))
BONNET = curve((-0.3, 1.360), (0.95, 1.380), (1.25, 1.490), (1.7, 1.497), (2.2, 1.470), (2.45, 1.440), (2.60, 1.405), (2.70, 1.360))

FRONT = [
    dict(z=0.575, half=0.930, nose=2.50, tail=-0.255),
    dict(z=0.640, half=0.965, nose=2.56, tail=-0.260),
    dict(z=0.780, half=0.990, nose=2.63, tail=-0.262),
    dict(z=0.880, half=0.998, nose=2.68, tail=-0.263),
    dict(z=0.980, half=1.002, nose=2.695, tail=-0.263),
    dict(z=1.120, half=1.002, nose=2.698, tail=-0.263),
    dict(z=1.250, half=0.994, nose=2.695, tail=-0.262),
    dict(z=lambda y: EDGE(y) - 0.045, half=0.978, nose=2.690, tail=-0.260),
    dict(z=EDGE, half=lambda y: 0.955 - 0.03 * step(1.1, 1.8, y), nose=2.650, tail=-0.256),
]
OVER_NOSE = [(0, 0), (0.30, 0.004), (0.60, 0.016), (0.80, 0.044), (0.925, 0.085), (0.985, 0.150), (1.0, 0.24)]
OVER_BACK = [(1.0, 0.06), (0.985, 0.020), (0.94, 0.004), (0.70, 0), (0.45, 0), (0.22, 0), (0, 0)]
SIDES = [2.35, 2.1, 1.8, 1.5, 1.25, 1.05, 0.8, 0.45, 0.1]


def _front():
    def lid(x, y, s, u):
        edge = EDGE(y)
        # The bonnet stands over the wings, with a raised middle between two folds.
        rise = (BONNET(y) - edge) * (1 - u**4)
        return edge + rise - (0.022 * step(1.25, 1.5, y) * (1 - step(2.45, 2.62, y)) if u > 0.6 else 0)

    return hull(FRONT, SIDES, OVER_NOSE, OVER_BACK, lid, 1.35, {8: 0.35}, folds=[(2, 0.6)])


# --- The cabin ------------------------------------------------------------------------------------
FOOT = [
    (0, 1.545), (0.28, 1.530), (0.55, 1.480), (0.76, 1.400), (0.880, 1.290), (0.932, 1.160), (0.953, 0.90), (0.956, 0.55), (0.956, 0.25), (0.956, 0.0),
    (0.950, -0.17), (0.915, -0.238), (0.72, -0.254), (0.48, -0.256), (0.24, -0.256), (0, -0.256),
]
HEAD = [
    (0, 0.610), (0.23, 0.604), (0.45, 0.585), (0.62, 0.550), (0.730, 0.490), (0.785, 0.405), (0.806, 0.27), (0.812, 0.13), (0.812, 0.03), (0.812, -0.06),
    (0.806, -0.13), (0.768, -0.172), (0.61, -0.184), (0.41, -0.188), (0.20, -0.190), (0, -0.190),
]
CABIN_FOOT, CANT = 1.335, 1.905
ROOF = curve((0.62, 1.945), (0.45, 1.978), (0.1, 1.998), (-0.1, 1.990), (-0.25, 1.955))


def _cabin():
    return cabin(FOOT, HEAD, CABIN_FOOT, CANT, ROOF, bulge=0.010, lip=(0.035, 0.035))


# --- What is printed on it: from the side (y, z), the front or the back (x, z) ----------------------
ARCH = [(2.370, 0.40), (2.352, 0.62), (2.300, 0.80), (2.205, 0.920), (2.075, 0.990), (1.930, 1.020), (1.780, 1.022), (1.640, 1.000), (1.510, 0.935), (1.410, 0.820), (1.350, 0.680), (1.318, 0.40)]

WINDOW = [(0.030, 1.372, 0.03), (0.040, 1.60), (0.062, 1.852, 0.04), (0.345, 1.852, 0.03), (0.420, 1.822, 0.03), (0.985, 1.405, 0.02), (0.975, 1.362, 0.02), (0.62, 1.350), (0.55, 1.372)]
PANES = [[(0.052, 1.392, 0.02), (0.062, 1.60), (0.082, 1.832, 0.03), (0.338, 1.832, 0.02), (0.405, 1.805, 0.02), (0.740, 1.558), (0.740, 1.372), (0.63, 1.370), (0.56, 1.392)]]
SCREEN = whole([(0, 1.500), (0.55, 1.488), (0.860, 1.462, 0.03), (0.735, 1.845, 0.05), (0.45, 1.880), (0, 1.888)])
PANE = whole([(0, 1.520), (0.55, 1.508), (0.830, 1.484, 0.02), (0.715, 1.828, 0.04), (0.44, 1.862), (0, 1.870)])
BACK_WINDOW = whole([(0, 1.450), (0.700, 1.450, 0.06), (0.640, 1.835, 0.06), (0, 1.840)])
BACK_PANE = whole([(0, 1.470), (0.675, 1.470, 0.05), (0.618, 1.815, 0.05), (0, 1.820)])

# The face: the dark mouth between the lamps, and the lit blocks of each lamp, a C that holds the end of the grille.
MOUTH = whole([(0, 0.890), (0.640, 0.890), (0.640, 1.300), (0, 1.300)])
LIT = [
    [(0.668, 1.225), (0.945, 1.225), (0.945, 1.280), (0.668, 1.280)],
    [(0.785, 1.112), (0.962, 1.112), (0.962, 1.212), (0.785, 1.212)],
    [(0.785, 0.985), (0.965, 0.985), (0.965, 1.099), (0.785, 1.099)],
    [(0.668, 0.910), (0.955, 0.910), (0.955, 0.972), (0.668, 0.972)],
]


def face(m, front):
    """The dark mouth with its louvres, the two broad bright bars joined at their ends, the lamps round those ends, and the bumper."""
    far = m.far
    if far:
        m.add('trim', box((1.32, 0.05, 0.40), (0, 2.675, 1.095), GRILLE))
        for z in (1.165, 1.045):
            m.add('trim', box((1.46, 0.05, 0.085), (0, 2.695, z), BRIGHT))
        m.add('lamp.head', mirrored(box((0.25, 0.10, 0.38), (0.830, 2.60, 1.095), WARM)))
        m.add('trim', box((1.96, 0.30, 0.27), (0, 2.65, 0.745), BRIGHT))
        m.add('trim', box((1.80, 0.26, 0.20), (0, 2.60, 0.50), PLASTIC))
        return
    wrapped = ([(0.638, 0.895), (1.1, 0.895), (1.1, 1.292), (0.638, 1.292)], [(2.425, 0.895), (3.0, 0.895), (3.0, 1.292), (2.425, 1.292)])
    front.region(MOUTH, 'front', both=False)
    amber = [(2.435, 0.99), (2.535, 0.99), (2.535, 1.275), (2.435, 1.275)]
    for outline in LIT:
        front.region(outline, 'front', facing=0.1)
    front.region(amber, 'side', facing=0.3)
    # Each lamp is a dark box that wraps round the corner, with four bright blocks in it that make the C.
    front.ink(front.corner(*wrapped, facing=0.2), HOUSING)
    for outline in LIT:
        inlay(m, 'lamp.head', front, front.region(outline, 'front', facing=0.1), 0.012, WARM, HOUSING, 8.0, thick=0.012)
    inlay(m, 'lamp.amber', front, front.region(amber, 'side', facing=0.3), 0.012, '#df8425', HOUSING, 8.0, thick=0.012)
    pocket(front.solid, whole([(0, 0.890), (0.640, 0.890), (0.640, 1.300), (0, 1.300)]), 2.58, GRILLE)

    def at(x, proud=0.0):
        return ahead(front, 0.66, 1.10) + 0.028 * (1 - (x / 0.70) ** 2) + proud

    def across(z, tall, half, proud, deep, colour, lean=0.0):
        """A level bar of the grille, bowed as the nose is."""
        xs = (-half, -half * 0.5, half * 0.5, half)
        rings = [[(x, at(x, proud - lean), z + tall / 2), (x, at(x, proud), z - tall / 2), (x, at(x, proud - deep), z - tall / 2), (x, at(x, proud - deep), z + tall / 2)] for x in xs]
        m.add('trim', sweep([[Vector(p) for p in ring] for ring in rings], colour), ROUND if tall < 0.03 else 40)

    for z in (0.918, 0.958, 1.240, 1.280):
        across(z, 0.016, 0.635, 0.0, 0.05, LOUVRE, lean=0.012)
    # The two bars, the upright ends that join them, and the dark vents those hold.
    for z in (1.168, 1.044):
        across(z, 0.082, 0.748, 0.035, 0.08, BRIGHT, lean=0.016 if z > 1.1 else -0.004)
    m.add('trim', mirrored(box((0.024, 0.07, 0.205), (0.742, at(0.742) + 0.004, 1.106), BRIGHT)), ROUND)
    m.add('trim', mirrored(box((0.115, 0.06, 0.150), (0.680, at(0.68) + 0.010, 1.106), GRILLE)), ROUND)
    m.add('trim', mirrored(box((0.022, 0.07, 0.205), (0.612, at(0.612) + 0.006, 1.106), BRIGHT)), ROUND)
    for k in range(3):
        m.add('trim', mirrored(box((0.095, 0.02, 0.012), (0.677, at(0.68) + 0.042, 1.062 + k * 0.044), LOUVRE)), ROUND, casts=False)
    # The bumper: a deep bright blade with a dark slot across its middle, over a dark apron.
    pressed = [(-0.10, 0.625), (0.020, 0.610), (0.055, 0.640), (0.060, 0.780), (0.040, 0.845), (0.010, 0.868), (-0.10, 0.868)]
    bar_ = blade(0.985, 2.745, 0.10, pressed, BRIGHT, facing=1, bow=0.085, corner=0.10, pieces=2)
    m.add('trim', cut(bar_, box((1.10, 0.3, 0.135), (0, 2.86, 0.715), GRILLE)), 30)
    apron = [(-0.14, 0.400), (-0.02, 0.385), (0.020, 0.430), (0.030, 0.560), (0.0, 0.615), (-0.14, 0.615)]
    m.add('trim', blade(0.945, 2.715, 0.14, apron, PLASTIC, facing=1, bow=0.085, corner=0.10, pieces=2), 35)
    top = [(-0.12, 0.860), (0.012, 0.860), (0.0, 0.888), (-0.12, 0.895)]
    m.add('trim', blade(0.92, 2.725, 0.06, top, PLASTIC, facing=1, bow=0.08, corner=0.08, pieces=1), 35, casts=False)
    for side in (-1, 1):
        # The dark ends that carry the bumper round to the flares, and the hooks in its slot.
        m.add('trim', soften(prism([(2.58, 0.44), (2.58, 0.870), (2.36, 0.870), (2.385, 0.44)], side * 0.90, side * 1.035, PLASTIC), 0.02, 1), 60)
        m.add('trim', pipe([(side * 0.40, 2.70, 0.690), (side * 0.40, 2.80, 0.690), (side * 0.36, 2.825, 0.690), (side * 0.32, 2.80, 0.690), (side * 0.32, 2.70, 0.690)], 0.014, DARK, 5), 70)


def flares(m):
    """The wide dark flares over the front wheels: a band that follows the arch and stands out over the tyre."""
    line = ARCH[1:-1:2] if m.far else [(2.362, 0.44), *ARCH[1:-1], (1.322, 0.44)]
    wide = ring_of(line, 0.115)
    rings = []
    # Its inner edge lies a little inside the arch, clear of the edge of the wing.
    for (y0, z0), (y1, z1) in zip(ring_of(line, -0.005), wide):
        rings.append([Vector((0.93, y0, z0)), Vector((1.072, y0, z0)), Vector((1.085, y0 * 0.6 + y1 * 0.4, z0 * 0.6 + z1 * 0.4)), Vector((1.030, y1, z1)), Vector((0.93, y1, z1))])
    m.add('trim', mirrored(sweep(rings, PLASTIC)), 45)


def cab_fittings(m, front, house):
    """Mirrors, handles, steps, wipers, the five small lamps over the screen and the slot in each wing."""
    for line in (
        [(1.055, 1.34), (1.062, 1.10), (1.095, 0.80), (1.105, 0.62)],
        [(-0.070, 1.34), (-0.075, 1.0), (-0.075, 0.60), (-0.050, 0.590)],
        [(1.325, 0.625), (0.9, 0.612), (-0.05, 0.612)],
    ):
        front.seam(line, 'side')
    front.seam([(2.42, 1.318), (2.2, 1.342), (1.7, 1.372), (1.32, 1.375), (1.16, 1.44)], 'side', facing=0.1)
    # The crease low on the doors.
    front.seam([(1.28, 0.775), (0.6, 0.762), (-0.24, 0.762)], 'side', '#d5d5d5', width=0.016)
    m.add('trim', mirrored(box((0.026, 0.062, 0.265), (1.000, 1.215, 1.135), BRIGHT)), casts=False)
    m.add('trim', mirrored(box((0.026, 0.036, 0.225), (1.006, 1.215, 1.135), GRILLE)), ROUND, casts=False)
    m.add('trim', mirrored(box((0.045, 0.175, 0.042), (1.012, 0.055, 1.205), PLASTIC)), ROUND)
    # Tall mirrors on two arms.
    for z in (1.455, 1.575):
        m.add('trim', mirrored(box((0.26, 0.055, 0.045), (1.045, 0.835, z), PLASTIC)), ROUND)
    m.add('trim', mirrored(soften(box((0.225, 0.125, 0.345), (1.225, 0.840, 1.545), PLASTIC), 0.040, 1)), 60)
    m.add('trim', mirrored(box((0.180, 0.010, 0.285), (1.225, 0.774, 1.545), SILVERED)))
    m.add('lamp.amber', mirrored(box((0.075, 0.02, 0.028), (1.285, 0.898, 1.500), AMBER)), ROUND, casts=False)
    # The steps under the doors.
    m.add('trim', mirrored(soften(box((0.150, 1.30, 0.050), (0.985, 0.62, 0.470), PLASTIC), 0.015, 1)), 60)
    for y in (1.10, 0.12):
        m.add('trim', mirrored(box((0.22, 0.06, 0.10), (0.86, y, 0.52), FRAME)), ROUND)
    # The wipers lie in the dark cowl at the foot of the screen.
    for a, b in ((-0.70, -0.08), (0.02, 0.64)):
        spots = []
        for x, z in ((a, 1.505), ((a + b) / 2, 1.515), (b, 1.528)):
            spots.append(Vector((x, ahead(house, x, z) + 0.012, z + 0.006)))
        m.add('trim', pipe(spots, 0.011, SEAL, 4), 70)
    for x in (-0.56, -0.19, 0.0, 0.19, 0.56):
        y = 0.44 - 0.05 * (x / 0.56) ** 2
        m.add('lamp.amber', box((0.075, 0.095, 0.050), (x, y, on_top(house, x, y) + 0.014), '#e07a1e'), ROUND, casts=False)


def service_body(m):
    """The painted body of lockers, its top falling to the tail, with a deck let in between them, dark arches over the twins, and the fins at its front."""
    far = m.far
    side = [(BODY_FRONT, BODY_FOOT), (BODY_FRONT, BODY_TOP(BODY_FRONT)), (-1.50, BODY_TOP(-1.5)), (BODY_BACK, BODY_TOP(BODY_BACK)), (BODY_BACK, BODY_FOOT + 0.06), (BODY_BACK + 0.10, BODY_FOOT)]
    solid = prism(side, -BODY_HALF, BODY_HALF, PAINT)
    if not far:
        soften(solid, 0.022, 2)
    bed_pocket(solid, BODY_FRONT - 0.10, BODY_BACK - 0.5, DECK_HALF, DECK, '#5b6163')
    turns = range(-10, 191, 50 if far else 20)
    arch = [(REAR_AXLE + 0.515 * math.cos(math.radians(a)), RADIUS + 0.03 + 0.515 * math.sin(math.radians(a))) for a in turns]
    opened(solid, arch, 0.62)
    m.add('painted', solid, 35)
    # A dark lip round each arch.
    wide = ring_of(arch, 0.055)
    if not far:
        rings = [[Vector((1.10, *a)), Vector((1.222, *a)), Vector((1.222, *b)), Vector((1.10, *b))] for a, b in zip(arch, wide)]
        m.add('trim', mirrored(sweep(rings, PLASTIC)), 45)
    # The fins behind the cab, and the beam between them that the light bar stands on.
    fin = [(BODY_FRONT, 1.10), (BODY_FRONT + 0.015, 2.045), (BODY_FRONT - 0.155, 2.045), (BODY_FRONT - 0.42, 1.10)]
    blade_ = prism(fin, 0.955, 1.055, PAINT)
    m.add('painted', mirrored(blade_ if far else soften(blade_, 0.018, 1)))
    m.add('painted', box((1.96, 0.13, 0.10), (0, BODY_FRONT - 0.070, 1.995), PAINT))
    if far:
        return
    m.add('lamp.amber', mirrored(move(lathe([(0, 0), (0.030, 0), (0.026, 0.012), (0, 0.014)], 8, '#e07a1e', axis=0), (1.055, BODY_FRONT - 0.13, 1.56))), 50, casts=False)
    # The deck's own grey plate, which the paint does not colour.
    m.add('trim', box((DECK_HALF * 2 - 0.02, BODY_FRONT - BODY_BACK - 0.04, 0.02), (0, (BODY_FRONT + BODY_BACK) / 2, DECK), '#5b6163'), casts=False)
    # Bright tread plate along the tops of the lockers, and a bright rail along their outer edge.
    for (y0, z0), (y1, z1) in (((-1.02, 1.175), (-1.50, 1.175)), ((-1.50, 1.175), (BODY_BACK + 0.02, 0.905))):
        m.add('trim', mirrored(bar((0.925, y0, z0 + 0.006), (0.925, y1, z1 + 0.006), 0.50, 0.012, TREAD)), casts=False)
    for (y0, z0), (y1, z1) in (((BODY_FRONT - 0.02, 1.175), (-1.50, 1.175)), ((-1.50, 1.175), (BODY_BACK + 0.02, 0.905))):
        m.add('trim', mirrored(bar((BODY_HALF + 0.004, y0, z0 - 0.036), (BODY_HALF + 0.004, y1, z1 - 0.036), 0.016, 0.066, ALLOY)), casts=False)
    # The doors of the lockers with their latches, the filler, and the lamps on their edges.
    for front, back, low, high in ((-0.40, -1.20, 0.620, 1.060),):
        m.add('painted', mirrored(soften(box((0.026, front - back, high - low), (BODY_HALF + 0.006, (front + back) / 2, (low + high) / 2), PAINT), 0.010, 1, where=lambda e: all(v.co.x > BODY_HALF + 0.01 for v in e.verts))), 30)
        edge = [(front + 0.008, low - 0.008), (front + 0.008, high + 0.008), (back - 0.008, high + 0.008), (back - 0.008, low - 0.008)]
        m.add('trim', mirrored(prism(edge, BODY_HALF - 0.01, BODY_HALF + 0.003, '#4a4f52')), casts=False)
        latch = lathe([(0, 0), (0.070, 0), (0.066, 0.016), (0.046, 0.016), (0.040, 0.004), (0, 0.004)], 10, PLASTIC, axis=0)
        m.add('trim', mirrored(move(latch, (BODY_HALF + 0.018, back + 0.17, (low + high) / 2))), 50, casts=False)
        m.add('trim', mirrored(box((0.016, 0.022, 0.085), (BODY_HALF + 0.026, back + 0.17, (low + high) / 2), BRIGHT)), ROUND, casts=False)
    disc = lathe([(0, -0.01), (0.062, -0.01), (0.062, 0.008), (0.045, 0.012), (0, 0.012)], 8, PLASTIC, axis=0)
    m.add('trim', mirrored(move(disc, (BODY_HALF, -2.50, 0.795))), 50, casts=False)
    lens = lathe([(0, -0.01), (0.036, -0.01), (0.036, 0.014), (0, 0.022)], 8, '#e07a1e', axis=0)
    m.add('lamp.amber', mirrored(move(lens, (BODY_HALF, -0.375, 0.90))), 50, casts=False)
    mud_flap(m, (0.92, BODY_BACK + 0.15, 0.50), (0.50, 0.34))


def light_bar(m):
    """The amber bar on the beam behind the cab: a long flat base and lid with lit ends, and between them the two lenses that turn."""
    y, z = BODY_FRONT - 0.070, 2.045
    if m.far:
        m.add('trim', box((1.50, 0.24, 0.17), (0, y, z + 0.095), LENS))
        return
    m.add('trim', box((1.56, 0.27, 0.035), (0, y, z + 0.028), PLASTIC))
    m.add('trim', soften(box((1.56, 0.27, 0.030), (0, y, z + 0.180), PLASTIC), 0.010, 1))
    for x, wide in ((0.655, 0.23), (0.0, 0.30)):
        glow = box((wide, 0.235, 0.125), (x, y, z + 0.105), LENS)
        m.add('lamp.amber', mirrored(glow) if x else glow)
    for x, part in ((-0.345, 'lamp.amber.a'), (0.345, 'lamp.amber.b')):
        glass = lathe([(0, -0.062), (0.112, -0.062), (0.112, 0.062), (0, 0.062)], 8, LENS, axis=2, turn=math.pi / 8)
        flat = 0.112 * math.cos(math.pi / 8)
        for end in (-1, 1):
            join(glass, box((0.075, 0.012, 0.095), (0, end * (flat + 0.002), 0), '#fff1c4'))
        m.stand(part, glass, (x, y, z + 0.105))


def boom(m):
    """The boom: a dark box on a post with a ram under it, and in it an arm that carries the two sheaves, with a cable from each winch and a hook on one."""
    far = m.far
    foot, head = Vector(BOOM_FOOT), Vector(BOOM_HEAD)
    along = (head - foot).normalized()
    up = Vector((0, along.z, -along.y))
    up = up if up.z > 0 else -up
    m.add('trim', spar(foot - along * 0.06, foot + along * 1.36, (0.27, 0.32), (0.23, 0.25), STEELWORK, edge=0 if far else 0.02))
    reach = head - foot
    arm = spar(along * 1.30, reach, (0.17, 0.18), (0.16, 0.16), ARM)
    if not far:
        for side in (-1, 1):
            join(arm, box((0.022, 0.26, 0.24), (side * 0.165, reach.y - 0.03, reach.z + 0.01), PLASTIC))
            sheave = Vector((side * 0.115, reach.y - 0.03, reach.z + 0.03))
            join(arm, move(lathe([(0, -0.028), (0.105, -0.028), (0.080, 0), (0.105, 0.028), (0, 0.028)], 10, METAL, axis=0), sheave))
            # The cable from its winch, along the boom and over the sheave.
            join(arm, pipe([Vector((side * 0.17, 0.32, 0.24)), Vector((side * 0.16, 0.0, 0.26)) + along * 0.5, sheave + up * 0.095], 0.011, CABLE, 4))
        join(arm, box((0.36, 0.05, 0.05), (0, reach.y - 0.10, reach.z - 0.08), PLASTIC))
        drop = Vector((0.115, reach.y - 0.135, reach.z + 0.03))
        block = Vector((0.03, -1.955, 0.80))
        join(arm, pipe([drop, block], 0.011, CABLE, 4))
        join(arm, soften(box((0.075, 0.075, 0.12), block, '#c8462c'), 0.018, 1))
        hook = [block + Vector((0, a, b)) for a, b in ((0, -0.05), (0, -0.115), (0.045, -0.175), (0.11, -0.15), (0.115, -0.085))]
        join(arm, pipe(hook, 0.018, METAL, 6))
        # The other cable's hook hangs drawn up under its sheave.
        at = Vector((-0.115, reach.y - 0.135, reach.z + 0.03))
        join(arm, pipe([at, at - Vector((0, 0, 0.24))], 0.011, CABLE, 4))
        join(arm, soften(box((0.07, 0.07, 0.11), at - Vector((0, 0, 0.26)), '#c8462c'), 0.016, 1))
        join(arm, pipe([at + Vector((0, a, b)) for a, b in ((0, -0.30), (0, -0.37), (0.045, -0.42), (0.10, -0.39))], 0.017, METAL, 5))
    m.stand('boom', arm, BOOM_FOOT)
    m.point('boom.hook', (0, -1.96, 0.66), parent='boom')
    if far:
        m.add('trim', box((0.5, 0.5, 0.36), (0, -0.74, 1.10), PLASTIC))
        return
    # The post it turns on, the ram that holds it up, and the two winches ahead of its foot.
    m.add('painted', mirrored(prism([(-0.80, DECK - 0.02), (-0.86, 1.30), (-1.08, 1.30), (-1.30, DECK - 0.02)], 0.145, 0.185, PAINT)))
    m.add('trim', move(lathe([(0, -0.21), (0.045, -0.21), (0.045, 0.21), (0, 0.21)], 8, METAL, axis=0), BOOM_FOOT))
    for side in (-1, 1):
        ram = foot + along * 1.02 + Vector((side * 0.19, 0, -0.04))
        start = Vector((side * 0.19, -1.66, DECK))
        m.add('trim', pipe([start, start.lerp(ram, 0.62)], 0.050, PLASTIC, 8), 70)
        m.add('trim', pipe([start.lerp(ram, 0.6), ram], 0.026, BRIGHT, 6), 70)
        drum = lathe([(0, -0.12), (0.135, -0.12), (0.135, -0.095), (0.085, -0.095), (0.085, 0.095), (0.135, 0.095), (0.135, 0.12), (0, 0.12)], 9, CABLE, axis=0)
        m.add('trim', move(drum, (side * 0.19, -0.64, 1.36)), 50)
        m.add('trim', box((0.10, 0.17, 0.17), (side * 0.38, -0.64, 1.36), PLASTIC), ROUND)
        m.add('trim', box((0.05, 0.24, 0.34), (side * 0.19, -0.64, 1.10), FRAME), ROUND)
    m.add('trim', box((0.80, 0.30, 0.05), (0, -0.64, 1.215), FRAME), ROUND)


def lift(m):
    """The wheel-lift: an arm hinged on the cross member, drawn lying flat and stood folded up, with a slide inside it that carries the crossbar and an L of two bars for each wheel."""
    far = m.far
    hinge = lathe([(0, -0.17), (0.095, -0.17), (0.095, 0.17), (0, 0.17)], 6 if far else 10, DARK, axis=0)
    if not far:
        join(hinge, mirrored(box((0.03, 0.30, 0.22), (0.145, -0.1, 0), DARK)))
    m.stand('lift', hinge, LIFT_HINGE, turn=(LIFT_FOLDED, 0, 0))
    arm = box((0.23, 0.95, 0.18), (0, -0.475, 0), PAINT)
    m.stand('lift.painted', arm if far else soften(arm, 0.02, 1), (0, 0, 0), parent='lift')
    slide = box((0.15, 1.0, 0.12), (0, -0.45, 0), TREAD)
    cross = box((1.94, 0.13, 0.11), (0, -1.0, 0), PLASTIC)
    join(slide, cross if far else soften(cross, 0.018, 1))
    for side in (-1, 1):
        for spot, size in (((side * 0.66, -1.31, -0.01), (0.075, 0.62, 0.075)), ((side * 0.88, -1.62, -0.01), (0.50, 0.075, 0.075))):
            l_arm = box(size, spot, BARS)
            join(slide, l_arm if far else soften(l_arm, 0.014, 1))
        if not far:
            # Bright collars where the bars are pinned, and a red reflector on each end.
            join(slide, box((0.12, 0.15, 0.13), (side * 0.66, -1.0, 0), TREAD))
            join(slide, box((0.02, 0.09, 0.07), (side * 0.975, -1.0, 0), '#c8372c'))
            join(slide, box((0.16, 0.012, 0.045), (side * 0.90, -1.662, -0.01), '#f1f0ea'))
    m.stand('lift.slide', slide, (0, 0, 0), parent='lift')
    m.point('lift.fork', (0, -1.32, 0.04), parent='lift.slide')
    # What it hangs from.
    m.add('trim', box((0.50, 0.30, 0.24), (0, -2.84, 0.74), FRAME))


def tail(m):
    """The lamps across the body's tail, the back plate's holder, and the ball under the wheel-lift."""
    y = BODY_BACK
    if m.far:
        m.add('lamp.tail', mirrored(box((0.22, 0.04, 0.09), (0.95, y, 0.78), RED)))
        return
    for part, x, lens in (('lamp.tail', 1.075, RED), ('lamp.tail', 0.935, RED), ('lamp.reverse', 0.795, WHITE)):
        glow = lathe([(0, 0.0), (0.052, 0.0), (0.052, -0.022), (0, -0.030)], 9, lens, axis=1)
        m.add(part, mirrored(move(glow, (x, y, 0.785))), 50)
    m.add('trim', mirrored(box((0.44, 0.022, 0.135), (0.935, y - 0.001, 0.785), PLASTIC)), ROUND, casts=False)
    m.add('trim', mirrored(box((0.44, 0.012, 0.045), (0.93, y - 0.002, 0.675), '#c8372c')), ROUND, casts=False)
    m.add('trim', box((1.10, 0.10, 0.16), (0, y + 0.02, 0.69), FRAME), ROUND)
    m.add('trim', box((0.10, 0.22, 0.05), (0, -3.00, 0.585), DARK), ROUND)
    m.add('trim', move(lathe([(0, 0), (0.025, 0), (0.025, 0.04), (0.05, 0.06), (0.05, 0.1), (0.03, 0.13), (0, 0.13)], 8, METAL, axis=2), (0, -3.07, 0.6)))
    # Two traffic cones and a tool chest, which every such truck carries on its deck.
    for k in range(2):
        cone = lathe([(0, 0), (0.115, 0), (0.115, 0.02), (0.085, 0.02), (0.061, 0.14), (0.041, 0.24), (0.022, 0.33), (0, 0.33)], 8, ORANGE, axis=2)
        paint(cone, '#f1f0ea', lambda at: 0.15 < at.z < 0.23 and math.hypot(at.x, at.y) < 0.07)
        m.add('trim', move(cone, (0.47, -2.02 - k * 0.26, DECK)), 50)
    m.add('trim', soften(box((0.24, 0.52, 0.22), (-0.49, -2.12, DECK + 0.11), '#3f4649'), 0.02, 1), 60)


def build(m):
    far = m.far
    front, house = Skin(_front(), PAINT), Skin(_cabin(), PAINT)
    m.skins += [front, house]
    if not far:
        cab_fittings(m, front, house)
    opened(front.solid, ARCH, 0.60)
    face(m, front)
    flares(m)
    glazed(m, house, WINDOW, 'side', PANES, SEAL, GLASS, flat=4.0)
    glazed(m, house, SCREEN, 'front', [PANE], SEAL, GLASS, both=False, facing=0.2, flat=1.9)
    glazed(m, house, BACK_WINDOW, 'back', [BACK_PANE], SEAL, GLASS, both=False, facing=0.2, flat=1.5)
    if not far:
        # The dark cowl between the bonnet and the screen.
        front.print(whole([(0, 1.335), (0.50, 1.325), (0.84, 1.24), (0.84, 1.10), (0, 1.10)]), 'top', SEAL, both=False)
    for skin, few in ((front, 230), (house, 130)):
        m.add('painted', (coarse if skin is house else thinned)(skin.solid, few) if far else tidied(skin.solid, 7.5, [SEAL], 2.0), 50)

    underneath(m, (FRONT_AXLE, REAR_AXLE), RADIUS, 0.78, 2.45, -2.80, 0.50, 0.68)
    if not far:
        m.add('trim', box((1.70, 0.10, 0.70), (0, -0.295, 0.90), FRAME), ROUND, casts=False)
        exhaust(m, (-0.62, -0.9, 0.44), (-0.95, -1.18, 0.42), 0.045)
    service_body(m)
    light_bar(m)
    boom(m)
    lift(m)
    tail(m)
    fit_road_wheels(m, [('f', FRONT_AXLE, FRONT_TRACK, TYRE, False), ('r', REAR_AXLE, REAR_TRACK, TWINS, True)], RADIUS, RIM, ALLOY, sides=19)

    # The front plate is in the bumper's slot, and the back one beside the wheel-lift.
    m.point('plate.front', (0, 2.815, 0.715))
    m.point('plate.rear', (-0.42, BODY_BACK - 0.034, 0.70), (0, 0, 180))
    m.point('hitch', (0, -3.1, 0.6), (0, 0, 180))
    m.point('winch', (0, 2.80, 0.52))
    m.point('lamp.beam', (0, 2.72, 1.10))
    m.point('seat', (-0.42, 0.35, 1.30))
    m.point('rack', (0, 0.34, on_top(house, 0, 0.24) + 0.02))
    m.point('flag', (1.00, -2.55, BODY_TOP(-2.55)))
    m.point('teddy', (-0.35, 0.16, on_top(house, -0.35, 0.16) - 0.003))


make('garage', build, __file__)
